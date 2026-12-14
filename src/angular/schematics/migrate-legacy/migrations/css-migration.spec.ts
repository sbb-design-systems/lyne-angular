import { describe, expect, it } from 'vitest';

import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { createCssMigrationRule } from './css-migration.cjs';

describe(`sbb-css-migration`, () => {
  const rule = createCssMigrationRule([
    { from: '--sbb-a', to: '--sbb-new-a' },
    { from: '--sbb-a-b', to: '--sbb-new-a-b' },
    { from: '--x', to: '--sbb-x' },
    { from: '--sbb-x', to: '--sbb-y' },
    { from: '@sbb-esta/angular', to: '@sbb-esta/lyne-elements' },
  ]);

  const migrate = (css: string) => MigrateLegacyTestUtils.migrateCssFile(css, rule);

  it('should replace declarations and usages in every stylesheet type', async () => {
    const css = 'a { --sbb-a: 1; color: var(--sbb-a); margin: var(--sbb-a, 2px); }';
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      {
        '/src/a.css': css,
        '/src/a.scss': css,
        '/src/a.sass': css,
        '/src/a.less': css,
      },
      rule,
    );
    for (const file of ['a.css', 'a.scss', 'a.sass', 'a.less']) {
      expect(tree.read(`/src/${file}`)!.toString()).toBe(
        'a { --sbb-new-a: 1; color: var(--sbb-new-a); margin: var(--sbb-new-a, 2px); }',
      );
    }
  });

  it('should only replace whole names and prefer the longest one', async () => {
    const result = await migrate(
      'a { b: var(--sbb-a-b) var(--sbb-a-c) var(--sbb-ab) var(--my--sbb-a); }',
    );
    expect(result).toBe(
      'a { b: var(--sbb-new-a-b) var(--sbb-a-c) var(--sbb-ab) var(--my--sbb-a); }',
    );
  });

  it('should ignore other files and node_modules', async () => {
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      {
        '/src/a.ts': 'const a = "--sbb-a";',
        '/node_modules/lib/a.css': 'a { b: var(--sbb-a); }',
      },
      rule,
    );
    expect(tree.read('/src/a.ts')!.toString()).toBe('const a = "--sbb-a";');
    expect(tree.read('/node_modules/lib/a.css')!.toString()).toBe('a { b: var(--sbb-a); }');
  });

  it('should migrate @use statements', async () => {
    const result = await migrate('@use "@sbb-esta/angular" as *; @use "@sbb-esta/angular" as sbb;');
    expect(result).toBe(
      '@use "@sbb-esta/lyne-elements" as *; @use "@sbb-esta/lyne-elements" as sbb;',
    );
  });

  it('should replace in inline styles and style bindings', async () => {
    const content = [
      "import { Component } from '@angular/core';",
      '@Component({',
      "  selector: 'a',",
      '  template: `<div style="color: var(--sbb-a)" [style.margin]="\'var(--sbb-a)\'"></div>`,',
      "  styles: ['a { color: var(--sbb-a); }', `b { color: var(--sbb-a-b); }`],",
      '})',
      'class A {}',
      '',
    ].join('\n');
    const result = await MigrateLegacyTestUtils.migrateTsFile(content, rule);
    expect(result).toBe(
      content.replace(/--sbb-a-b/g, '--sbb-new-a-b').replace(/--sbb-a\)/g, '--sbb-new-a)'),
    );
  });

  it('should replace in style attributes of external templates', async () => {
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      {
        '/src/a.html':
          '<div style="color: var(--sbb-a)" [ngStyle]="{ color: \'var(--sbb-a)\' }"></div>',
      },
      rule,
    );
    expect(tree.read('/src/a.html')!.toString()).toBe(
      '<div style="color: var(--sbb-new-a)" [ngStyle]="{ color: \'var(--sbb-new-a)\' }"></div>',
    );
  });

  it('should not touch other attributes', async () => {
    const html = '<div class="--sbb-a" title="var(--sbb-a)"></div>';
    const tree = await MigrateLegacyTestUtils.migrateFiles({ '/src/a.html': html }, rule);
    expect(tree.read('/src/a.html')!.toString()).toBe(html);
  });

  it('should replace var() usages with a non-variable value', async () => {
    const valueRule = createCssMigrationRule([
      { from: '--m', to: 'color-mix(in srgb, var(--c) 10%, transparent)' },
      { from: '--r', to: '--sbb-r' },
    ]);
    const css = await MigrateLegacyTestUtils.migrateCssFile(
      'a { a: var(--m); b: var( --m , red ); c: var(--r); --m: 1; d: var(--m-x); }',
      valueRule,
    );
    expect(css).toBe(
      'a { a: color-mix(in srgb, var(--c) 10%, transparent); b: color-mix(in srgb, var(--c) 10%, transparent); c: var(--sbb-r); --m: 1; d: var(--m-x); }',
    );
  });

  it.each([
    {
      theme: 'standard',
      isStandardTheme: true,
      expected:
        'a { a: var(--shared-new); b: var(--standard-new); c: var(--lean-only); d: red; e: var(--lean-value); }',
    },
    {
      theme: 'lean',
      isStandardTheme: false,
      expected:
        'a { a: var(--shared-new); b: var(--lean-new); c: var(--lean-only-new); d: var(--standard-value); e: blue; }',
    },
  ])('should apply only unthemed and $theme migrations', async ({ isStandardTheme, expected }) => {
    const themeRule = createCssMigrationRule(
      [
        { from: '--shared', to: '--shared-new' },
        { from: '--themed', to: '--standard-new', theme: 'standard' },
        { from: '--themed', to: '--lean-new', theme: 'lean' },
        { from: '--lean-only', to: '--lean-only-new', theme: 'lean' },
        { from: '--standard-value', to: 'red', theme: 'standard' },
        { from: '--lean-value', to: 'blue', theme: 'lean' },
      ],
      undefined,
      isStandardTheme,
    );
    const css =
      'a { a: var(--shared); b: var(--themed); c: var(--lean-only); d: var(--standard-value); e: var(--lean-value); }';

    expect(await MigrateLegacyTestUtils.migrateCssFile(css, themeRule)).toBe(expected);
  });

  it('should leave styles unchanged when no migrations apply to the theme', async () => {
    const themeRule = createCssMigrationRule(
      [{ from: '--standard-only', to: '--standard-new', theme: 'standard' }],
      undefined,
      false,
    );
    const css = 'a { color: var(--standard-only); }';

    expect(await MigrateLegacyTestUtils.migrateCssFile(css, themeRule)).toBe(css);
  });
});
