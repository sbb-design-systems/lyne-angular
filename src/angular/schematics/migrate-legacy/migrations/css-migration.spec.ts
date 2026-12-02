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
});
