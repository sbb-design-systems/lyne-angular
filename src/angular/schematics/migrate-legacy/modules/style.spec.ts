import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import { createCommentMigrationRule } from '../migrations/comment-migration.cjs';
import { createCssMigrationRule } from '../migrations/css-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { STYLE_MIGRATIONS } from './style.cjs';

describe('sbb-style', () => {
  const defaultMigration: Rule = () => {
    const { comments, css, customRules } = STYLE_MIGRATIONS;
    return chain([
      createCommentMigrationRule(comments),
      createCssMigrationRule(css),
      ...customRules!.map((rule) => rule()),
    ]);
  };

  const migrateCss = (css: string) => MigrateLegacyTestUtils.migrateCssFile(css, defaultMigration);

  describe('css vars', () => {
    it('should rename variables', async () => {
      expect(await migrateCss('a { color: var(--sbb-color-grey); --sbb-color-grey: 1; }')).toBe(
        'a { color: var(--sbb-color-granite); --sbb-color-granite: 1; }',
      );
    });

    it('should replace variables without a counterpart by their value', async () => {
      expect(
        await migrateCss(
          'a { c: var(--sbb-color-red-alpha40); m: var(--sbb-border-width-negative); }',
        ),
      ).toBe(
        'a { c: color-mix(in srgb, var(--sbb-color-red) 40%, transparent); m: calc(var(--sbb-border-width-2x) * -1); }',
      );
    });

    it('should not touch longer names', async () => {
      const css = 'a { c: var(--sbb-color-grey-light); }';
      expect(await migrateCss(css)).toBe(css);
    });

    it.each([
      ['--sbb-font-bold', 'FIXME: Also add `font-weight: bold`.'],
      ['--sbb-font-light', 'FIXME: Also add `font-weight: 300`.'],
      [
        '--sbb-font-thin',
        'FIXME: Thin font is not supported in Lyne. Add `font-weight: 300` instead.',
      ],
    ])('should rename %s and add a comment', async (name, message) => {
      expect(await migrateCss(`a {\n  font-family: var(${name});\n}`)).toBe(
        `a {\n  /* ${message} */\n  font-family: var(--sbb-font-family);\n}`,
      );
    });

    it('should comment on the removed scaling factor', async () => {
      expect(await migrateCss('a {\n  width: var(--sbb-scaling-factor);\n}')).toBe(
        'a {\n  /* FIXME: This variable does not exist in Lyne. */\n  width: var(--sbb-scaling-factor);\n}',
      );
    });
  });

  describe('breakpoints', () => {
    it.each([
      ['mobileLandscape', 'small'],
      ['tabletPortrait', 'small'],
      ['tabletLandscape', 'small'],
      ['desktop', 'large'],
      ['desktopLarge', 'ultra'],
      ['desktop2k', 'ultra'],
      ['desktopMaxWidth', 'ultra'],
      ['desktop4k', 'ultra'],
      ['desktop5k', 'ultra'],
    ])('should snap the mq breakpoint %s to %s', async (from, to) => {
      const use = "@use '@sbb-esta/angular' as sbb;\n";
      // The css migration renames the `@use` path before the breakpoints are migrated.
      const migratedUse = "@use '@sbb-esta/lyne-elements' as sbb;\n";
      expect(await migrateCss(`${use}@include sbb.mq($from: ${from}) { a: b; }`)).toBe(
        `${migratedUse}@include sbb.mq($from: ${to}) { a: b; }`,
      );
    });

    it('should replace breakpoint variables', async () => {
      expect(
        await migrateCss(
          '@media only screen and (max-width: sbb.$sizeBreakpointTabletLandscape) { a { b: c } }',
        ),
      ).toBe(
        '@media only screen and (max-width: sbb.mq-get-breakpoint-width(small)) { a { b: c } }',
      );
    });
  });

  describe('css classes', () => {
    it('should rename sbb-input-element', async () => {
      expect(
        await MigrateLegacyTestUtils.migrateHtmlFile(
          '<input class="sbb-input-element" />',
          defaultMigration,
        ),
      ).toBe('<input class="sbb-input" />');
    });

    it.each([
      'sbb-text-scaled',
      'sbb-copy',
      'sbb-text-lead',
      'sbb-clean-list',
      'sbb-focused',
      'sbb-readonly',
      'sbb-form-field-invalid',
      'sbb-fieldset',
      'sbb-button-reset',
      'sbb-button-reset-frameless',
    ])('should comment deprecated %s class', async (className) => {
      const html = `<div class="${className}"></div>`;
      const result = await MigrateLegacyTestUtils.migrateHtmlFile(html, defaultMigration);
      expect(result).toBe(
        `<!-- FIXME: CSS class .${className} does not exist in Lyne. -->\n${html}`,
      );
      expect(await MigrateLegacyTestUtils.migrateHtmlFile(result, defaultMigration)).toBe(result);
    });

    it.each([
      ['sbb-link-group', 'sbb-link-list'],
      ['sbb-table-wrapper', 'sbb-table-wrapper'],
    ])('should suggest %s replacement component', async (className, component) => {
      const html = `<div class="${className}"></div>`;
      expect(await MigrateLegacyTestUtils.migrateHtmlFile(html, defaultMigration)).toBe(
        `<!-- FIXME: This class does not exist in Lyne. Use ${component} component. -->\n${html}`,
      );
    });

    it('should not comment on the table wrapper component', async () => {
      const html = '<sbb-table-wrapper></sbb-table-wrapper>';
      expect(await MigrateLegacyTestUtils.migrateHtmlFile(html, defaultMigration)).toBe(html);
    });
  });
});
