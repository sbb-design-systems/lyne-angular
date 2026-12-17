import { BindingType, TmplAstElement } from '@angular/compiler';
import type { Rule } from '@angular-devkit/schematics';

import { type MigrationScope } from '../../utils.cjs';
import type {
  AttributeMigration,
  CommentMigration,
  ImportRewriteOptions,
  ModuleMigrations,
} from '../common.cjs';
import {
  createTemplateMigrationRule,
  elementMatches,
  parseSelector,
  queueAttributeRemoval,
} from '../template-migration.cjs';

/**
 * Custom rule for menu migration:
 * - Replaces `button[sbb-menu-item]` with `sbb-menu-button` and `a[sbb-menu-item]` with `sbb-menu-link`
 * - Removes `sbb-menu-item` attribute
 * - Moves a slotted `sbb-icon`'s `name` / `[name]` onto the action element as `iconName` / `[iconName]` and removes `sbb-icon`
 * - Replaces `<hr>` / `<hr />` children inside `sbb-menu` with `<sbb-divider></sbb-divider>`
 */
function createMenuMigrationRule(scope?: MigrationScope): Rule {
  const buttonSelector = parseSelector('button[sbb-menu-item]');
  const anchorSelector = parseSelector('a[sbb-menu-item]');
  const hrSelector = parseSelector('hr');

  return createTemplateMigrationRule((element, context) => {
    const { content, baseOffset, edits, nextIndex, filePath, logger } = context;

    if (elementMatches(element, buttonSelector) || elementMatches(element, anchorSelector)) {
      const isButton = element.name === 'button';
      const targetTag = isButton ? 'sbb-menu-button' : 'sbb-menu-link';
      const log = () =>
        logger.info(
          `  → Migrated '${element.name}[sbb-menu-item]' to '${targetTag}' in ${filePath}`,
        );

      const startSpan = element.startSourceSpan;
      const startTagNameOffset = content.indexOf(element.name, startSpan.start.offset);
      edits.push({
        offset: baseOffset + startTagNameOffset,
        index: nextIndex(),
        length: element.name.length,
        insertion: targetTag,
        log,
      });

      if (element.endSourceSpan) {
        const endSpanStart = element.endSourceSpan.start.offset;
        let endTagNameOffset = endSpanStart + 2;
        while (endTagNameOffset < content.length && /\s/.test(content[endTagNameOffset])) {
          endTagNameOffset++;
        }

        edits.push({
          offset: baseOffset + endTagNameOffset,
          index: nextIndex(),
          length: element.name.length,
          insertion: targetTag,
        });
      }

      const menuItemAttr = element.attributes.find((attr) => attr.name === 'sbb-menu-item');
      if (menuItemAttr) {
        queueAttributeRemoval(
          content,
          baseOffset,
          menuItemAttr.sourceSpan.start.offset,
          menuItemAttr.sourceSpan.end.offset,
          edits,
          nextIndex,
        );
      }

      const iconChild = (element.children as (TmplAstElement | unknown)[]).find(
        (child): child is TmplAstElement =>
          child instanceof TmplAstElement && child.name === 'sbb-icon',
      );

      if (iconChild) {
        const staticName = iconChild.attributes.find((attr) => attr.name === 'name');
        const boundName = iconChild.inputs.find(
          (input) => input.name === 'name' && input.type === BindingType.Property,
        );
        const nameNode = staticName ?? boundName;

        if (nameNode) {
          const isBinding = !!boundName;
          const nameValue = staticName
            ? staticName.value
            : content.slice(
                boundName!.valueSpan?.start.offset ?? 0,
                boundName!.valueSpan?.end.offset ?? 0,
              );

          const insertionPoint = startSpan.end.offset - 1;
          const insertion = isBinding ? ` [iconName]="${nameValue}"` : ` iconName="${nameValue}"`;

          edits.push({
            offset: baseOffset + insertionPoint,
            index: nextIndex(),
            length: 0,
            insertion,
          });
        }

        queueAttributeRemoval(
          content,
          baseOffset,
          iconChild.sourceSpan.start.offset,
          iconChild.sourceSpan.end.offset,
          edits,
          nextIndex,
        );
      }
    }

    if (elementMatches(element, hrSelector)) {
      const startSpan = element.startSourceSpan;

      if (startSpan) {
        edits.push({
          offset: baseOffset + startSpan.start.offset,
          index: nextIndex(),
          length: startSpan.end.offset - startSpan.start.offset,
          insertion: '<sbb-divider></sbb-divider>',
          log: () => logger.info(`  → Replaced '<hr>' with '<sbb-divider>' in ${filePath}`),
        });
      }
    }
  }, scope);
}

const importPaths: ImportRewriteOptions[] = [
  { oldImport: '@sbb-esta/angular/menu', newImport: '@sbb-esta/lyne-angular/menu' },
];

const attributes: AttributeMigration[] = [
  {
    action: 'rename',
    selector: '*[sbbContextmenuTriggerFor]',
    attribute: 'sbbContextmenuTriggerFor',
    replaceWith: 'sbbMenu',
  },
  {
    action: 'rename',
    selector: '*[sbbMenuTriggerFor]',
    attribute: 'sbbMenuTriggerFor',
    replaceWith: 'sbbMenu',
  },
  {
    action: 'rename',
    selector: 'sbb-menu',
    attribute: 'closed',
    replaceWith: 'close',
    onlyOutputs: true,
  },
];

const comments: CommentMigration[] = [
  {
    selector: '[sbbMenuTriggerData]',
    message: `FIXME: 'sbbMenuTriggerData' has no counterpart in lyne-angular.`,
  },
  {
    selector: '[restoreFocus]',
    message: `FIXME: 'restoreFocus' has no counterpart in lyne-angular.`,
  },
  {
    selector: '[menuOpened]',
    message: 'FIXME: listen to the `open` event on the menu itself.',
  },
  {
    selector: '[menuClosed]',
    message: 'FIXME: listen to the `close` event on the menu itself.',
  },
  {
    symbol: 'SBB_MENU_DEFAULT_OPTIONS',
    message: 'FIXME: SBB_MENU_DEFAULT_OPTIONS does not exist in lyne-angular.',
  },
  {
    selector: 'sbb-menu[xPosition]',
    message: 'FIXME: `xPosition has no counterpart in lyne-angular.`',
  },
  {
    selector: 'sbb-menu[yPosition]',
    message: 'FIXME: `yPosition has no counterpart in lyne-angular.`',
  },
  {
    selector: 'ng-template[sbbMenuContent]',
    message: 'FIXME: `lazy loaded menu content does not exist in lyne-angular.`',
  },
];

export const MENU_MIGRATIONS: Partial<ModuleMigrations> = {
  importPaths,
  attributes,
  comments,
  customRules: [(scope?: MigrationScope) => createMenuMigrationRule(scope)],
};
