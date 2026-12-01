import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import { createAttributeMigrationRule } from '../migrations/attribute-migration.cjs';
import { createCommentMigrationRule } from '../migrations/comment-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { DEPRECATED_INPUT_ATTRIBUTES, INPUT_MIGRATIONS } from './input.cjs';

describe('sbb-input', () => {
  const defaultMigration: Rule = () => {
    const { comments, attributes } = INPUT_MIGRATIONS;
    return chain([createCommentMigrationRule(comments), createAttributeMigrationRule(attributes)]);
  };

  const migrateTsFile = (content: string) =>
    MigrateLegacyTestUtils.migrateTsFile(content, defaultMigration);
  const migrateTemplate = (template: string) =>
    MigrateLegacyTestUtils.migrateHtmlFile(template, defaultMigration);

  describe('should migrate', () => {
    describe('comments', () => {
      it('should add comment for module name', async () => {
        const content = await migrateTsFile(
          ["import { SbbInputModule } from '@sbb-esta/angular/input';"].join('\n'),
        );

        expect(content).toContain('FIXME: the `SbbInputModule` does not exist anymore in Lyne.');
      });

      it.each(DEPRECATED_INPUT_ATTRIBUTES)(
        'should add comment for %s attribute',
        async (attribute) => {
          const content = await migrateTemplate(
            [
              '<sbb-form-field>',
              '  <label>Test</label>',
              `  <input sbbInput ${attribute}="attribute"/>`,
              '</sbb-form-field>',
            ].join('\n'),
          );

          expect(content).toContain(
            `<!-- FIXME: the \`sbbInput\` is not supported anymore by Lyne, together with its \`${attribute}\` input. -->`,
          );
        },
      );

      it('should add comment for input with sbbInput', async () => {
        const content = await migrateTemplate(
          [
            '<sbb-form-field>',
            '  <label>Test</label>',
            `  <input sbbInput/>`,
            '</sbb-form-field>',
          ].join('\n'),
        );

        expect(content).toContain(
          `<!-- FIXME: the \`sbbInput\` directive has been removed since not needed anymore for inputs and textareas within a \`sbb-form-field\`. -->`,
        );
      });

      it('should add comment for textarea with sbbInput', async () => {
        const content = await migrateTemplate(
          [
            '<sbb-form-field>',
            '  <label>Test</label>',
            `  <textarea sbbInput></textarea>`,
            '</sbb-form-field>',
          ].join('\n'),
        );

        expect(content).toContain(
          `<!-- FIXME: the \`sbbInput\` directive has been removed since not needed anymore for inputs and textareas within a \`sbb-form-field\`. -->`,
        );
      });
    });

    it('attribute removal', async () => {
      expect(
        await migrateTemplate(
          [
            '<sbb-form-field>',
            '  <label>Test</label>',
            '  <input sbbInput [value]="v" placeholder="Insert value"/>',
            '</sbb-form-field>',
          ].join('\n'),
        ),
      ).toBe(
        [
          '<sbb-form-field>',
          '  <label>Test</label>',
          '  <!-- FIXME: the `sbbInput` directive has been removed since not needed anymore for inputs and textareas within a `sbb-form-field`. -->',
          '  <input [value]="v" placeholder="Insert value"/>',
          '</sbb-form-field>',
        ].join('\n'),
      );
    });
  });
});
