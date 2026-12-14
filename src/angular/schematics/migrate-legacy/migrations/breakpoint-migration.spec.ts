import { describe, expect, it } from 'vitest';

import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { createBreakpointMigrationRule } from './breakpoint-migration.cjs';

describe('sbb-breakpoint-migration', () => {
  const rule = createBreakpointMigrationRule([
    { name: 'mobile', variable: 'sizeBreakpointMobilePortrait', to: 'small' },
    { name: 'tablet', variable: 'sizeBreakpointTabletPortrait', to: 'small' },
    { name: 'desktop', variable: 'sizeBreakpointDesktop', to: 'large' },
    { name: 'desktop2k', variable: 'sizeBreakpointDesktop2k', to: 'ultra' },
  ]);
  const migrate = (scss: string) => MigrateLegacyTestUtils.migrateCssFile(scss, rule);
  const USE = "@use '@sbb-esta/angular' as sbb;\n";

  it('should do nothing without migrations', async () => {
    const scss = 'a { @include sbb.mq($from: desktop) { b: c; } }';
    expect(
      await MigrateLegacyTestUtils.migrateCssFile(scss, createBreakpointMigrationRule([])),
    ).toBe(scss);
  });

  describe('mixin', () => {
    const migrateWithUse = (scss: string) => migrate(USE + scss);

    it('should migrate named arguments', async () => {
      expect(
        await migrateWithUse('a { @include sbb.mq($from: tablet, $to: desktop) { b: c; } }'),
      ).toBe(USE + 'a { @include sbb.mq($from: small, $to: large) { b: c; } }');
    });

    it('should migrate positional arguments', async () => {
      expect(await migrateWithUse('a { @include sbb.mq(tablet, desktop) { b: c; } }')).toBe(
        USE + 'a { @include sbb.mq(small, large) { b: c; } }',
      );
    });

    it('should migrate quoted names and drop the quotes', async () => {
      expect(
        await migrateWithUse(
          `@include sbb.mq($to: 'desktop') { a: b; }\n@include sbb.mq($from: "tablet") { a: b; }`,
        ),
      ).toBe(
        USE + `@include sbb.mq($to: large) { a: b; }\n@include sbb.mq($from: small) { a: b; }`,
      );
    });

    it('should keep other arguments', async () => {
      expect(
        await migrateWithUse(
          "@include sbb.mq($from: desktop, $and: '(orientation: landscape)', $height: true) { a: b; }",
        ),
      ).toBe(
        USE +
          "@include sbb.mq($from: large, $and: '(orientation: landscape)', $height: true) { a: b; }",
      );
    });

    it('should not touch numbers, unknown names or other mixins', async () => {
      const scss =
        USE +
        '@include sbb.mq($from: 950px) { a: b; }\n' +
        '@include sbb.mq($from: unknown) { a: b; }\n' +
        '@include sbb.mq($and: desktop) { a: b; }\n' +
        '@include sbb.mq-other($from: desktop) { a: b; }\n' +
        '@include sbb.other($from: desktop) { a: b; }';
      expect(await migrate(scss)).toBe(scss);
    });

    it('should use zero only as lower bound', async () => {
      const zeroRule = createBreakpointMigrationRule([
        { name: 'mobile', variable: 'sizeBreakpointMobilePortrait', to: 'zero' },
      ]);
      expect(
        await MigrateLegacyTestUtils.migrateCssFile(
          USE +
            '@include sbb.mq($from: mobile) { a: b; }\n' +
            '@include sbb.mq($to: mobile) { a: b; }\n' +
            'a { b: sbb.$sizeBreakpointMobilePortrait; }',
          zeroRule,
        ),
      ).toBe(
        USE +
          '@include sbb.mq($from: zero) { a: b; }\n' +
          '@include sbb.mq($to: mobile) { a: b; }\n' +
          'a { b: sbb.$sizeBreakpointMobilePortrait; }',
      );
    });

    describe('origin', () => {
      const mixin = (namespace = '') => `a { @include ${namespace}mq($from: desktop) { b: c; } }`;
      const migrated = (namespace = '') => `a { @include ${namespace}mq($from: large) { b: c; } }`;

      it.each([
        ["@use '@sbb-esta/angular' as sbb;", 'sbb.'],
        ['@use "@sbb-esta/angular/styles" as sbb;', 'sbb.'],
        ["@use '~@sbb-esta/angular' as other;", 'other.'],
        ["@use '@sbb-esta/lyne-elements' as sbb;", 'sbb.'],
        ["@use '../../node_modules/@sbb-esta/angular' as sbb;", 'sbb.'],
        ["@use '@sbb-esta/angular' with ($a: (b: c)) as sbb;", 'sbb.'],
        ["@use '@sbb-esta/angular' as *;", ''],
        ["@use '@sbb-esta/angular';", 'angular.'],
        ["@use '@sbb-esta/angular/styles';", 'styles.'],
        ["@import '@sbb-esta/angular/styles';", ''],
        ["@import 'foo', '~@sbb-esta/angular';", ''],
      ])('should migrate %s with %s', async (use, namespace) => {
        expect(await migrate(`${use}\n${mixin(namespace)}`)).toBe(`${use}\n${migrated(namespace)}`);
      });

      it.each([
        ['without an import', '', 'sbb.'],
        ['without an import and namespace', '', ''],
        ['of another library', "@use 'sass-mq' as sbb;", 'sbb.'],
        ['of another library without namespace', "@use 'sass-mq' as *;", ''],
        ['of a legacy import', "@import 'sass-mq';", ''],
        ['of another namespace', "@use '@sbb-esta/angular' as sbb;", 'other.'],
        ['of a qualified use without namespace', "@use '@sbb-esta/angular' as sbb;", ''],
        ['of a package with a similar name', "@use '@sbb-esta/angular-core' as sbb;", 'sbb.'],
        [
          'in a comment',
          "// @use '@sbb-esta/angular' as sbb;\n/* @use '@sbb-esta/angular' as sbb; */",
          'sbb.',
        ],
        ['of a local mixin', "@use '@sbb-esta/angular' as *;\n@mixin mq($from) {}", ''],
      ])('should not migrate a mixin %s', async (_, use, namespace) => {
        const scss = `${use}\n${mixin(namespace)}`;
        expect(await migrate(scss)).toBe(scss);
      });

      it('should evaluate every file on its own', async () => {
        const tree = await MigrateLegacyTestUtils.migrateFiles(
          {
            '/src/a.scss': `@use '@sbb-esta/angular' as sbb;\n${mixin('sbb.')}`,
            '/src/b.scss': `@use 'sass-mq' as sbb;\n${mixin('sbb.')}`,
          },
          rule,
        );
        expect(tree.read('/src/a.scss')!.toString()).toContain('$from: large');
        expect(tree.read('/src/b.scss')!.toString()).toContain('$from: desktop');
      });
    });
  });

  describe('variables', () => {
    it('should replace variables in media queries', async () => {
      expect(
        await migrate(
          '@media only screen and (max-width: sbb.$sizeBreakpointDesktop) and (min-width: sbb.$sizeBreakpointTabletPortrait) { a { b: c } }',
        ),
      ).toBe(
        '@media only screen and (max-width: sbb.mq-get-breakpoint-width(large)) and (min-width: sbb.mq-get-breakpoint-width(small)) { a { b: c } }',
      );
    });

    it('should keep the namespace of the variable', async () => {
      expect(
        await migrate('a { b: $sizeBreakpointDesktop; c: ns.$sizeBreakpointDesktop2k; }'),
      ).toBe('a { b: mq-get-breakpoint-width(large); c: ns.mq-get-breakpoint-width(ultra); }');
    });

    it('should only replace whole names and ignore declarations', async () => {
      const scss = 'a { b: sbb.$sizeBreakpointDesktopFoo; }\n$sizeBreakpointDesktop: 1px;';
      expect(await migrate(scss)).toBe(scss);
    });
  });

  it('should only migrate scss and sass files', async () => {
    const scss = `${USE}a { @include sbb.mq($from: desktop) { b: c; } }`;
    const tree = await MigrateLegacyTestUtils.migrateFiles(
      { '/src/a.scss': scss, '/src/a.sass': scss, '/src/a.css': scss, '/src/a.less': scss },
      rule,
    );
    expect(tree.read('/src/a.scss')!.toString()).toContain('$from: large');
    expect(tree.read('/src/a.sass')!.toString()).toContain('$from: large');
    expect(tree.read('/src/a.css')!.toString()).toBe(scss);
    expect(tree.read('/src/a.less')!.toString()).toBe(scss);
  });

  it('should migrate inline styles', async () => {
    const content = [
      "import { Component } from '@angular/core';",
      '@Component({',
      "  selector: 'a',",
      '  styles: [`@use "@sbb-esta/angular" as sbb; @include sbb.mq($from: desktop) { a: b; }`],',
      '})',
      'class A {}',
      '',
    ].join('\n');
    expect(await MigrateLegacyTestUtils.migrateTsFile(content, rule)).toContain(
      '@include sbb.mq($from: large) { a: b; }',
    );
  });

  it('should be idempotent', async () => {
    const once = await migrate(`${USE}@include sbb.mq($from: desktop) { a: b; }`);
    expect(await migrate(once)).toBe(once);
  });
});
