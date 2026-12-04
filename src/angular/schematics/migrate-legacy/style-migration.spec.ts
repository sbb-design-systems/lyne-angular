import { describe, expect, it } from 'vitest';

import type { MigrationScope } from '../utils.cjs';

import type { StyleContext, StyleEdit } from './style-migration.cjs';
import { createStyleMigrationRule } from './style-migration.cjs';
import { MigrateLegacyTestUtils } from './test-utils.cjs';

/** Replaces every `RED` with `BLUE`, and records what it visited. */
function setup() {
  const visited: { css: string; kind: StyleContext['kind'] }[] = [];
  const visitor = (css: string, { kind }: StyleContext): StyleEdit[] => {
    visited.push({ css, kind });
    return [...css.matchAll(/RED/g)].map((match) => ({
      offset: match.index,
      length: 3,
      insertion: 'BLUE',
    }));
  };
  return { visited, rule: (scope?: MigrationScope) => createStyleMigrationRule(visitor, scope) };
}

describe('sbb-style-migration', () => {
  it('should visit stylesheet files of every type', async () => {
    const { rule, visited } = setup();
    const css = 'a { color: RED; } b { color: RED; }';
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      { '/src/a.css': css, '/src/a.scss': css, '/src/a.sass': css, '/src/a.less': css },
      rule(),
    );
    for (const file of ['a.css', 'a.scss', 'a.sass', 'a.less']) {
      expect(tree.read(`/src/${file}`)!.toString()).toBe('a { color: BLUE; } b { color: BLUE; }');
    }
    expect(visited.every(({ kind }) => kind === 'file')).toBe(true);
  });

  it('should not touch unrelated files and node_modules', async () => {
    const { rule } = setup();
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      { '/src/a.txt': 'RED', '/src/a.json': 'RED', '/node_modules/a/a.css': 'a { color: RED; }' },
      rule(),
    );
    expect(tree.read('/src/a.txt')!.toString()).toBe('RED');
    expect(tree.read('/src/a.json')!.toString()).toBe('RED');
    expect(tree.read('/node_modules/a/a.css')!.toString()).toBe('a { color: RED; }');
  });

  it('should respect the scope', async () => {
    const { rule } = setup();
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      { '/projects/a/a.css': 'RED', '/projects/b/b.css': 'RED' },
      rule({ root: 'projects/a', excludedRoots: [] } as unknown as MigrationScope),
    );
    expect(tree.read('/projects/a/a.css')!.toString()).toBe('BLUE');
    expect(tree.read('/projects/b/b.css')!.toString()).toBe('RED');
  });

  describe('inline styles', () => {
    const component = (styles: string) =>
      `import { Component } from '@angular/core';\n@Component({ selector: 'a', styles: ${styles} })\nclass A {}\n`;

    it('should visit a string, a template literal and arrays', async () => {
      const { rule } = setup();
      for (const styles of [
        "'a { color: RED; }'",
        '`a { color: RED; }`',
        "['a { color: RED; }', `b { color: RED; }`]",
      ]) {
        const result = await MigrateLegacyTestUtils.migrateTsFile(component(styles), rule());
        expect(result).toBe(component(styles.replace(/RED/g, 'BLUE')));
      }
    });

    it('should escape the insertion for the enclosing literal', async () => {
      const visitor = (css: string): StyleEdit[] => {
        const index = css.indexOf('RED');
        return index < 0 ? [] : [{ offset: index, length: 3, insertion: `"x'\n` }];
      };
      const result = await MigrateLegacyTestUtils.migrateTsFile(
        component(`'a { content: RED; }'`),
        createStyleMigrationRule(visitor),
      );
      expect(result).toBe(component(`'a { content: "x\\'\\n; }'`));
    });

    it('should map edits back over escape sequences', async () => {
      const { rule } = setup();
      const result = await MigrateLegacyTestUtils.migrateTsFile(
        component(`'a { content: "\\u0041"; color: RED; }'`),
        rule(),
      );
      expect(result).toBe(component(`'a { content: "\\u0041"; color: BLUE; }'`));
    });

    it('should ignore non-Component decorators, substitutions and other properties', async () => {
      const { rule, visited } = setup();
      const content = [
        "import { Component } from '@angular/core';",
        "@Other({ styles: 'RED' })",
        "@Component({ styles: `RED ${'x'}`, other: 'RED' })",
        'class A {}',
        '',
      ].join('\n');
      expect(await MigrateLegacyTestUtils.migrateTsFile(content, rule())).toBe(content);
      expect(visited).toEqual([]);
    });
  });

  describe('templates', () => {
    it('should visit style attributes and bindings of external templates', async () => {
      const { rule, visited } = setup();
      const tree = await MigrateLegacyTestUtils.migrateFiles(
        {
          '/src/a.html': [
            '<div style="color: RED"></div>',
            '<div [style]="{ color: \'RED\' }"></div>',
            '<div [style.color]="\'RED\'"></div>',
            '<div [ngStyle]="{ color: \'RED\' }"></div>',
            '<ng-template><i style="color: RED"></i></ng-template>',
          ].join('\n'),
        },
        rule(),
      );
      expect(tree.read('/src/a.html')!.toString()).toBe(
        [
          '<div style="color: BLUE"></div>',
          '<div [style]="{ color: \'BLUE\' }"></div>',
          '<div [style.color]="\'BLUE\'"></div>',
          '<div [ngStyle]="{ color: \'BLUE\' }"></div>',
          '<ng-template><i style="color: BLUE"></i></ng-template>',
        ].join('\n'),
      );
      expect(visited.every(({ kind }) => kind === 'attribute')).toBe(true);
    });

    it('should visit style attributes of inline templates', async () => {
      const { rule } = setup();
      const result = await MigrateLegacyTestUtils.migrateTsFile(
        [
          "import { Component } from '@angular/core';",
          '@Component({',
          '  template: `<div style="color: RED" [style.color]="\\\'RED\\\'"></div>`,',
          '})',
          'class A {}',
          '',
        ].join('\n'),
        rule(),
      );
      expect(result).toContain('style="color: BLUE"');
      expect(result).toContain('[style.color]="\\\'BLUE\\\'"');
    });

    it('should not visit other attributes', async () => {
      const { rule, visited } = setup();
      const html = '<div class="RED" title="RED" [title]="\'RED\'"></div>';
      const tree = await MigrateLegacyTestUtils.migrateFiles({ '/src/a.html': html }, rule());
      expect(tree.read('/src/a.html')!.toString()).toBe(html);
      expect(visited).toEqual([]);
    });
  });
});
