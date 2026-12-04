import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import type { ModuleMigrations } from '../common.cjs';
import { createAttributeMigrationRule } from '../migrations/attribute-migration.cjs';
import { createCommentMigrationRule } from '../migrations/comment-migration.cjs';
import { createImportPathMigrationRule } from '../migrations/import-path-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { MENU_MIGRATIONS } from './menu.cjs';

describe('sbb-menu', () => {
  const defaultMigration: Rule = () => {
    const { importPaths, comments, attributes, customRules } = MENU_MIGRATIONS as Required<
      Pick<ModuleMigrations, 'importPaths' | 'comments' | 'attributes' | 'customRules'>
    >;
    return chain([
      createImportPathMigrationRule(importPaths),
      createCommentMigrationRule(comments),
      createAttributeMigrationRule(attributes),
      ...customRules.map((rule) => rule()),
    ]);
  };

  const migrateTsFile = (content: string) =>
    MigrateLegacyTestUtils.migrateTsFile(content, defaultMigration);
  const migrateTemplate = (template: string) =>
    MigrateLegacyTestUtils.migrateHtmlFile(template, defaultMigration);

  describe('should migrate', () => {
    it('imports', async () => {
      const content = await migrateTsFile(
        "import { SbbFormFieldModule } from '@sbb-esta/angular/menu';",
      );
      expect(content).toBe("import { SbbFormFieldModule } from '@sbb-esta/lyne-angular/menu';");
    });

    it('attribute', async () => {
      const migrated = await migrateTemplate(
        [
          '<button [sbbContextmenuTriggerFor]="testMenu">Trigger</button>',
          '<sbb-menu #testMenu="sbbMenu" (closed)="closeHandler()">',
          '</sbb-menu>',
        ].join('\n'),
      );
      expect(migrated).toBe(
        [
          '<button [sbbMenu]="testMenu">Trigger</button>',
          '<sbb-menu #testMenu="sbbMenu" (close)="closeHandler()">',
          '</sbb-menu>',
        ].join('\n'),
      );
    });

    describe('comments', () => {
      it('inputs', async () => {
        const migrated = await migrateTemplate(
          [
            '<button [sbbContextmenuTriggerFor]="menu" restoreFocus="false" [sbbMenuTriggerData]="data">Trigger</button>',
          ].join('\n'),
        );
        expect(migrated).toBe(
          [
            `<!-- FIXME: 'sbbMenuTriggerData' has no counterpart in lyne-angular. -->`,
            `<!-- FIXME: 'restoreFocus' has no counterpart in lyne-angular. -->`,
            '<button [sbbMenu]="menu" restoreFocus="false" [sbbMenuTriggerData]="data">Trigger</button>',
          ].join('\n'),
        );
      });

      it('inputs', async () => {
        const migrated = await migrateTemplate(
          [
            '<button [sbbContextmenuTriggerFor]="menu" (menuOpened)="foo1()" (menuClosed)="foo2()">Trigger</button>',
          ].join('\n'),
        );
        expect(migrated).toBe(
          [
            '<!-- FIXME: listen to the `open` event on the menu itself. -->',
            '<!-- FIXME: listen to the `close` event on the menu itself. -->',
            '<button [sbbMenu]="menu" (menuOpened)="foo1()" (menuClosed)="foo2()">Trigger</button>',
          ].join('\n'),
        );
      });
    });

    it('custom rule', async () => {
      const migrated = await migrateTemplate(
        [
          '<sbb-menu>',
          '  <button sbb-menu-item>',
          '    <sbb-icon name="pen-small"></sbb-icon>',
          '    Edit',
          '  </button>',
          '  <hr />',
          '  <a sbb-menu-item href="/settings">',
          '    <sbb-icon [name]="myIcon"></sbb-icon>',
          '    Settings',
          '  </a>',
          '</sbb-menu>',
        ].join('\n'),
      );
      expect(migrated).toBe(
        [
          '<sbb-menu>',
          '  <sbb-menu-button iconName="pen-small">',
          '    Edit',
          '  </sbb-menu-button>',
          '  <sbb-divider></sbb-divider>',
          '  <sbb-menu-link href="/settings" [iconName]="myIcon">',
          '    Settings',
          '  </sbb-menu-link>',
          '</sbb-menu>',
        ].join('\n'),
      );
    });

    it('nested menu', async () => {
      const migrated = await migrateTemplate(
        [
          '<sbb-menu #animals="sbbMenu">',
          '  <button sbb-menu-item [sbbMenuTriggerFor]="vertebrates" type="button">Vertebrates</button>',
          '  <button sbb-menu-item type="button">Invertebrates</button>',
          '</sbb-menu>',
          '<sbb-menu #vertebrates="sbbMenu">',
          '  <button sbb-menu-item type="button">Fishes</button>',
          '  <button sbb-menu-item type="button">Amphibians</button>',
          '  <button sbb-menu-item type="button">Reptiles</button>',
          '  <button sbb-menu-item type="button">Birds</button>',
          '  <button sbb-menu-item type="button">Mammals</button>',
          '</sbb-menu>',
        ].join('\n'),
      );
      expect(migrated).toBe(
        [
          '<sbb-menu #animals="sbbMenu">',
          '  <sbb-menu-button [sbbMenu]="vertebrates" type="button">Vertebrates</sbb-menu-button>',
          '  <sbb-menu-button type="button">Invertebrates</sbb-menu-button>',
          '</sbb-menu>',
          '<sbb-menu #vertebrates="sbbMenu">',
          '  <sbb-menu-button type="button">Fishes</sbb-menu-button>',
          '  <sbb-menu-button type="button">Amphibians</sbb-menu-button>',
          '  <sbb-menu-button type="button">Reptiles</sbb-menu-button>',
          '  <sbb-menu-button type="button">Birds</sbb-menu-button>',
          '  <sbb-menu-button type="button">Mammals</sbb-menu-button>',
          '</sbb-menu>',
        ].join('\n'),
      );
    });
  });
});
