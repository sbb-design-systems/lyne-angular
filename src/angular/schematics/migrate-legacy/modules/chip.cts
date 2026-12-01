import type {
  AttributeMigration,
  CommentMigration,
  ImportRewriteOptions,
  ModuleMigrations,
  SelectorMigration,
  TypeMigration,
} from '../common.cjs';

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
    attribute: '[sbbChipInput]',
    selector: 'input[sbbChipInput]',
  },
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
    action: 'remove',
    attribute: '[sbbChipInputFor]',
    selector: 'input[sbbChipInputFor]',
  },
  {
    action: 'rename',
    selector: 'sbb-chip[removed], sbb-basic-chip[removed]',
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
    selector: '[sbbChipInputSeparatorKeyCodes]',
    message: 'FIXME: use `[separatorKeys]` on the `sbb-chip-group` instead.',
  },
  {
    selector: '[sbbChipInputAddOnBlur]',
    message: 'FIXME: use `[addOnBlur]` on the `sbb-chip-group` instead.',
  },
  {
    selector: '[errorStateMatcher]',
    message: 'FIXME: `errorStateMatcher` has no counterpart in lyne-angular.',
  },
  {
    selector: 'sbb-chip[destroyed]',
    message: 'FIXME: `destroyed` event does not exist in lyne-angular.',
  },
  {
    selector: 'sbb-chip[sbbChipInputTokenEnd]',
    message: 'FIXME: use `(chipInputTokenEnd)` on the `sbb-chip-group` instead.',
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

export const CHIP_MIGRATIONS: Partial<ModuleMigrations> = {
  importPaths,
  types,
  selectors,
  attributes,
  comments,
};
