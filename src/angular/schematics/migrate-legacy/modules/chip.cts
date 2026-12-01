import type {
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
];

export const CHIP_MIGRATIONS: Partial<ModuleMigrations> = {
  importPaths,
  types,
  selectors,
};
