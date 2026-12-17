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
    const { importPaths, comments, types, attributes, selectors, customRules } = CHIP_MIGRATIONS;
    return chain([
      createImportPathMigrationRule(importPaths),
      createCommentMigrationRule(comments),
      createTypeMigrationRule(types),
      createTemplateSelectorMigrationRule(selectors),
      createAttributeMigrationRule(attributes),
      ...customRules!.map((rule) => rule()),
    ]);
  };

  const migrateTsFile = (content: string) =>
    MigrateLegacyTestUtils.migrateTsFile(content, defaultMigration);
  const migrateTemplate = (template: string) =>
    MigrateLegacyTestUtils.migrateHtmlFile(template, defaultMigration);

  describe('should migrate', () => {
    it('imports', async () => {
      const content = await migrateTsFile(
        "import { SbbChipsModule } from '@sbb-esta/angular/chips';",
      );
      expect(content).toBe("import { SbbChipModule } from '@sbb-esta/lyne-angular/chip';");
    });

    it('types', async () => {
      const content = await migrateTsFile(
        [
          "import { Component, ViewChild } from '@angular/core';",
          "import { SbbChipList, SbbChipsModule } from '@sbb-esta/angular/chips';",
          '',
          '@Component({',
          "  selector: 'app-root',",
          '  imports: [SbbChipsModule],',
          '})',
          'export class AppComponent {',
          '@ViewChild(SbbChipList) chips!: SbbChipList;',
          '}',
        ].join('\n'),
      );

      expect(content).toBe(
        [
          "import { Component, ViewChild } from '@angular/core';",
          "import { SbbChipGroup, SbbChipModule } from '@sbb-esta/lyne-angular/chip';",
          '',
          '@Component({',
          "  selector: 'app-root',",
          '  imports: [SbbChipModule],',
          '})',
          'export class AppComponent {',
          '@ViewChild(SbbChipGroup) chips!: SbbChipGroup;',
          '}',
        ].join('\n'),
      );
    });

    it('selector', async () => {
      const migrated = await migrateTemplate(
        [
          '<sbb-form-field class="sbb-form-field-long" label="Locomotives">',
          '   <sbb-chip-list aria-label="Locomotives" [formControl]="formControl">',
          '       <sbb-chip [value]="locomotiveName1"> {{ locomotiveName1 }} </sbb-chip>',
          '       <sbb-basic-chip [value]="locomotiveName2"> {{ locomotiveName2 }} </sbb-basic-chip>',
          '       <div [sbb-chip] [value]="locomotiveName3"> {{ locomotiveName3 }} </div>',
          '       <div [sbb-basic-chip] [value]="locomotiveName4"> {{ locomotiveName4 }} </div>',
          '       <input placeholder="New locomotive..." sbbChipInput/>',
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
          '       <sbb-chip [value]="locomotiveName4"> {{ locomotiveName4 }} </sbb-chip>',
          '       <input placeholder="New locomotive..."/>',
          '   </sbb-chip-group>',
          '</sbb-form-field>',
        ].join('\n'),
      );
    });

    describe('attribute', () => {
      it('remove sbbChipInput from input', async () => {
        const migrated = await migrateTemplate(
          '<input type="text" placeholder="Add chip..." sbbChipInput/>',
        );
        expect(migrated).toBe('<input type="text" placeholder="Add chip..."/>');
      });

      it('remove [sbb-chip]', async () => {
        const migrated = await migrateTemplate('<div [sbb-chip] [value]="value"></div>');
        expect(migrated).toBe('<sbb-chip [value]="value"></sbb-chip>');
      });

      it('remove [sbb-basic-chip]', async () => {
        const migrated = await migrateTemplate('<div [sbb-basic-chip] [value]="value"></div>');
        expect(migrated).toBe('<sbb-chip [value]="value"></sbb-chip>');
      });

      it('remove sbbChipRemove', async () => {
        const migrated = await migrateTemplate('<button sbbChipRemove></button>');
        expect(migrated).toBe('<button></button>');
      });

      it('remove sbbChipInputFor', async () => {
        const migrated = await migrateTemplate('<input type="text" sbbChipInputFor="chipGroup"/>');
        expect(migrated).toBe('<input type="text"/>');
      });

      it('rename removed to delete on sbb-chip', async () => {
        const migrated = await migrateTemplate('<sbb-chip (removed)="onRemoved()">Chip</sbb-chip>');
        expect(migrated).toBe('<sbb-chip (delete)="onRemoved()">Chip</sbb-chip>');
      });

      it('replace removable="false" with readOnly', async () => {
        const migrated = await migrateTemplate(
          '<sbb-chip removable="false">Read-only chip</sbb-chip>',
        );
        expect(migrated).toBe('<sbb-chip readOnly>Read-only chip</sbb-chip>');
      });
    });

    describe('chip input', () => {
      it('moves config to the parent group', async () => {
        const migrated = await migrateTemplate(
          [
            '<sbb-chip-list>',
            '  <input sbbChipInput sbbChipInputAddOnBlur [sbbChipInputSeparatorKeyCodes]="[13, 188]" (sbbChipInputTokenEnd)="add($event)"/>',
            '</sbb-chip-list>',
          ].join('\n'),
        );
        expect(migrated).toBe(
          [
            '<!-- FIXME: `separatorKeys` accepts keys (e.g. `Enter`, `,`), not key codes. Adjust the migrated value. -->',
            '<sbb-chip-group addOnBlur [separatorKeys]="[13, 188]" (chipInputTokenEnd)="add($event)">',
            '  <input/>',
            '</sbb-chip-group>',
          ].join('\n'),
        );
      });

      it('moves config to the group referenced by sbbChipInputFor', async () => {
        const migrated = await migrateTemplate(
          [
            '<sbb-chip-list #a></sbb-chip-list>',
            '<sbb-chip-list #b></sbb-chip-list>',
            '<input [sbbChipInputFor]="b" [sbbChipInputAddOnBlur]="true"/>',
          ].join('\n'),
        );
        expect(migrated).toBe(
          [
            '<sbb-chip-group #a></sbb-chip-group>',
            '<sbb-chip-group [addOnBlur]="true" #b></sbb-chip-group>',
            '<input/>',
          ].join('\n'),
        );
      });
    });

    describe('comment', () => {
      it('add FIXME for errorStateMatcher', async () => {
        const migrated = await migrateTemplate(
          '<sbb-chip [errorStateMatcher]="myMatcher"></sbb-chip>',
        );
        expect(migrated).toContain(
          'FIXME: `errorStateMatcher` has no counterpart in lyne-angular.',
        );
      });

      it('add FIXME for destroyed event', async () => {
        const migrated = await migrateTemplate('<sbb-chip (destroyed)="onDestroyed()"></sbb-chip>');
        expect(migrated).toContain('FIXME: `destroyed` event does not exist in lyne-angular.');
      });

      it('comment - add FIXME for SBB_CHIPS_DEFAULT_OPTIONS token', async () => {
        const content = await migrateTsFile(
          'import { SBB_CHIPS_DEFAULT_OPTIONS } from "@sbb-esta/angular/chips";',
        );
        expect(content).toContain(
          'FIXME: `SBB_CHIPS_DEFAULT_OPTIONS` token does not exist in lyne-angular.',
        );
      });

      it('comment - add FIXME for SBB_CHIP_TRAILING_ICON token', async () => {
        const content = await migrateTsFile(
          'import { SBB_CHIP_TRAILING_ICON } from "@sbb-esta/angular/chips";',
        );
        expect(content).toContain(
          'FIXME: `SBB_CHIP_TRAILING_ICON` token does not exist in lyne-angular.',
        );
      });

      it('add FIXME for SBB_CHIP_REMOVE token', async () => {
        const content = await migrateTsFile(
          'import { SBB_CHIP_REMOVE } from "@sbb-esta/angular/chips";',
        );
        expect(content).toContain('FIXME: `SBB_CHIP_REMOVE` token does not exist in lyne-angular.');
      });
    });
  });
});
