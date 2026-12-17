import type { TmplAstElement } from '@angular/compiler';

import { visitElements } from '../../utils.cjs';
import type { MigrationScope } from '../../utils.cjs';
import type {
  AttributeMigration,
  CommentMigration,
  ImportRewriteOptions,
  ModuleMigrations,
  SelectorMigration,
  TypeMigration,
} from '../common.cjs';
import { createTemplateMigrationRule, queueAttributeRemovals } from '../template-migration.cjs';

const importPaths: ImportRewriteOptions[] = [
  {
    oldImport: '@sbb-esta/angular/chips',
    newImport: '@sbb-esta/lyne-angular/chip',
  },
];

const types: TypeMigration[] = [
  { from: 'SbbChipsModule', to: 'SbbChipModule' },
  { from: 'SbbChipList', to: 'SbbChipGroup' },
];

const selectors: SelectorMigration[] = [
  { selector: 'sbb-chip-list', replaceWith: 'sbb-chip-group' },
  { selector: 'sbb-basic-chip, [sbb-chip], [sbb-basic-chip]', replaceWith: 'sbb-chip' },
];

const attributes: AttributeMigration[] = [
  {
    action: 'remove',
    selector: '[sbb-chip]',
    attribute: 'sbb-chip',
  },
  {
    action: 'remove',
    selector: '[sbb-basic-chip]',
    attribute: 'sbb-basic-chip',
  },
  {
    action: 'remove',
    selector: '[sbbChipRemove]',
    attribute: 'sbbChipRemove',
  },
  {
    action: 'rename',
    selector: 'sbb-chip[removed]',
    attribute: 'removed',
    replaceWith: 'delete',
    onlyOutputs: true,
  },
  {
    action: 'replace',
    selector: 'sbb-chip[removable="false"]',
    attribute: 'removable',
    replaceWith: 'readOnly',
  },
];

const comments: CommentMigration[] = [
  {
    selector: '[errorStateMatcher]',
    message: 'FIXME: `errorStateMatcher` has no counterpart in lyne-angular.',
  },
  {
    selector: 'sbb-chip[destroyed]',
    message: 'FIXME: `destroyed` event does not exist in lyne-angular.',
  },
  {
    symbol: 'SBB_CHIPS_DEFAULT_OPTIONS',
    message: 'FIXME: `SBB_CHIPS_DEFAULT_OPTIONS` token does not exist in lyne-angular.',
  },
  {
    symbol: 'SBB_CHIP_TRAILING_ICON',
    message: 'FIXME: `SBB_CHIP_TRAILING_ICON` token does not exist in lyne-angular.',
  },
  {
    symbol: 'SBB_CHIP_REMOVE',
    message: 'FIXME: `SBB_CHIP_REMOVE` token does not exist in lyne-angular.',
  },
];

const GROUP_SELECTORS = ['sbb-chip-group'];

/** Input directive attributes moved to the chip group: old name => new name. */
const MOVED_TO_GROUP: Record<string, string> = {
  sbbChipInputSeparatorKeyCodes: 'separatorKeys',
  sbbChipInputAddOnBlur: 'addOnBlur',
  sbbChipInputTokenEnd: 'chipInputTokenEnd',
};

const REMOVED_FROM_INPUT = ['sbbChipInput', 'sbbChipInputFor', ...Object.keys(MOVED_TO_GROUP)];

const SEPARATOR_KEYS_FIXME =
  'FIXME: `separatorKeys` accepts keys (e.g. `Enter`, `,`), not key codes. Adjust the migrated value.';

/**
 * Moves the `sbbChipInput*` configuration from the `<input>` to the `sbb-chip-group`
 * it is connected to (`sbbChipInputFor` template variable, or else the closest parent group),
 * then removes the old directive attributes from the input.
 */
export const chipInputMigration = (scope?: MigrationScope) =>
  createTemplateMigrationRule((element, context) => {
    const { content, baseOffset, edits, nextIndex, rootNodes } = context;
    const nodes = [...element.attributes, ...element.inputs, ...element.outputs];
    if (element.name !== 'input' || !nodes.some((n) => REMOVED_FROM_INPUT.includes(n.name))) {
      return;
    }

    const groups: TmplAstElement[] = [];
    visitElements(rootNodes, (el) => GROUP_SELECTORS.includes(el.name) && groups.push(el));

    const forNode = [...element.attributes, ...element.inputs].find(
      (n) => n.name === 'sbbChipInputFor',
    );
    const ref = forNode?.valueSpan
      ? content.slice(forNode.valueSpan.start.offset, forNode.valueSpan.end.offset).trim()
      : undefined;
    const start = element.sourceSpan.start.offset;
    const group = ref
      ? groups.find((g) => g.references.some((r) => r.name === ref))
      : groups
          .filter((g) => g.sourceSpan.start.offset < start && g.sourceSpan.end.offset > start)
          .pop();

    if (group) {
      const groupStart = group.startSourceSpan.start.offset;
      const insertAt = groupStart + 1 + group.name.length;
      for (const node of nodes) {
        const newName = MOVED_TO_GROUP[node.name];
        if (!newName) {
          continue;
        }
        const text = content.slice(node.sourceSpan.start.offset, node.sourceSpan.end.offset);
        edits.push({
          offset: baseOffset + insertAt,
          index: nextIndex(),
          length: 0,
          insertion: ` ${text.replace(node.name, newName)}`,
        });
        if (node.name === 'sbbChipInputSeparatorKeyCodes') {
          const lineStart = content.lastIndexOf('\n', groupStart - 1) + 1;
          const prefix = content.slice(lineStart, groupStart);
          const blank = /^\s*$/.test(prefix);
          edits.push({
            offset: baseOffset + (blank ? lineStart : groupStart),
            index: nextIndex(),
            length: 0,
            insertion: blank
              ? `${prefix}<!-- ${SEPARATOR_KEYS_FIXME} -->\n`
              : `<!-- ${SEPARATOR_KEYS_FIXME} --> `,
          });
        }
      }
    }

    queueAttributeRemovals(element, REMOVED_FROM_INPUT, content, baseOffset, edits, nextIndex);
  }, scope);

export const CHIP_MIGRATIONS: Partial<ModuleMigrations> = {
  importPaths,
  types,
  selectors,
  attributes,
  comments,
  customRules: [chipInputMigration],
};
