import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import { createAttributeMigrationRule } from '../migrations/attribute-migration.cjs';
import { createCommentMigrationRule } from '../migrations/comment-migration.cjs';
import { createImportPathMigrationRule } from '../migrations/import-path-migration.cjs';
import { createTemplateSelectorMigrationRule } from '../migrations/template-selector-migration.cjs';
import { createTypeMigrationRule } from '../migrations/type-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { CHIP_MIGRATIONS } from './chip.cjs';

describe('sbb-chip', () => {
  const defaultMigration: Rule = () => {
    const { importPaths, comments, types, attributes, selectors } = CHIP_MIGRATIONS;
    return chain([
      createImportPathMigrationRule(importPaths),
      createCommentMigrationRule(comments),
      createTypeMigrationRule(types),
      createTemplateSelectorMigrationRule(selectors),
      createAttributeMigrationRule(attributes),
    ]);
  };

  const migrateTsFile = (content: string) =>
    MigrateLegacyTestUtils.migrateTsFile(content, defaultMigration);
  const migrateTemplate = (template: string) =>
    MigrateLegacyTestUtils.migrateHtmlFile(template, defaultMigration);

  describe('should migrate', () => {
    it('imports', async () => {
      const content = await migrateTsFile(
        "import { SbbFormFieldModule } from '@sbb-esta/angular/chips';",
      );
      expect(content).toBe("import { SbbFormFieldModule } from '@sbb-esta/lyne-angular/chip';");
    });

    it('selector', async () => {
      const migrated = await migrateTemplate(
        [
          '<sbb-form-field class="sbb-form-field-long" label="Locomotives">',
          '   <sbb-chip-list aria-label="Locomotives" [formControl]="formControl">',
          '       <sbb-chip [value]="locomotiveName1"> {{ locomotiveName1 }} </sbb-chip>',
          '       <sbb-chip [value]="locomotiveName2"> {{ locomotiveName2 }} </sbb-chip>',
          '       <sbb-chip [value]="locomotiveName3"> {{ locomotiveName3 }} </sbb-chip>',
          '       <input placeholder="New locomotive..." sbbChipInput />',
          '   </sbb-chip-list>',
          '</sbb-form-field>',
        ].join('\n'),
      );
      expect(migrated).toBe(
        [
          '<sbb-form-field class="sbb-form-field-long" label="Locomotives">',
          '   <sbb-chip-group aria-label="Locomotives" [formControl]="formControl">',
          '       <sbb-chip [value]="locomotiveName1"> {{ locomotiveName1 }} </sbb-chip>',
          '       <sbb-chip [value]="locomotiveName2"> {{ locomotiveName2 }} </sbb-chip>',
          '       <sbb-chip [value]="locomotiveName3"> {{ locomotiveName3 }} </sbb-chip>',
          '       <input placeholder="New locomotive..." sbbChipInput />',
          '   </sbb-chip-group>',
          '</sbb-form-field>',
        ].join('\n'),
      );
    });
  });
});
