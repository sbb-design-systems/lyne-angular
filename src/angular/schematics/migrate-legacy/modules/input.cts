import type { AttributeMigration, CommentMigration, ModuleMigrations } from '../common.cjs';

const comments: CommentMigration[] = [
  {
    selector: `[sbbInput][errorStateMatcher]`,
    message: `FIXME: the \`sbbInput\` is not supported anymore by Lyne, together with its \`errorStateMatcher\` input.`,
  },
  {
    selector: ['input[sbbInput]', 'textarea[sbbInput]'],
    message:
      'FIXME: the `sbbInput` directive has been removed since not needed anymore for inputs and textareas within a `sbb-form-field`.',
  },
  {
    symbol: 'SbbInputModule',
    message: 'FIXME: the `SbbInputModule` does not exist anymore in Lyne.',
  },
];

const attributes: AttributeMigration[] = [
  { action: 'remove', selector: ['input', 'textarea'], attribute: 'sbbInput' },
];

export const INPUT_MIGRATIONS: Partial<ModuleMigrations> = {
  comments,
  attributes,
};
