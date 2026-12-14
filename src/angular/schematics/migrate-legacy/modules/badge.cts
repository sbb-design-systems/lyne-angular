import type {
  AttributeMigration,
  CommentMigration,
  CssClassMigration,
  ImportRewriteOptions,
  ModuleMigrations,
} from '../common.cjs';
import { createCssClassMigrationRule } from '../migrations/css-class-migration.cjs';

export const DEPRECATED_BADGE_ATTRIBUTES = ['sbbBadgeDescription', 'sbbBadgeDisabled'];

const importPaths: ImportRewriteOptions[] = [
  { oldImport: '@sbb-esta/angular/badge', newImport: '@sbb-esta/lyne-angular/badge' },
];

const comments: CommentMigration[] = DEPRECATED_BADGE_ATTRIBUTES.map((attr) => ({
  selector: `[sbbBadge][${attr}]`,
  message: `FIXME: the attribute \`${attr}\` does not exist anymore.`,
})).concat([
  {
    selector: '[sbbBadge][sbbBadgePosition="above"]',
    message: 'FIXME: the `sbbBadgePosition` attribute now accepts only `before` and `after`.',
  },
  ...['.sbb-badge', '.sbb-badge-content', '.sbb-badge-above', '.sbb-badge-after'].map(
    (selector) => ({
      selector,
      message: `FIXME: CSS class ${selector} does not exist in Lyne. Check documentation of badge.`,
    }),
  ),
]);

const attributes: AttributeMigration[] = [
  { action: 'rename', selector: '*', attribute: 'sbbBadge', replaceWith: 'sbb-badge' },
  {
    action: 'rename',
    selector: '*',
    attribute: 'sbbBadgeHidden',
    replaceWith: 'sbb-badge-disabled',
  },
];

const cssClasses: CssClassMigration[] = [{ from: 'sbb-badge-hidden', to: 'sbb-badge-disabled' }];

/**
 * Migrate the badge module from `@sbb-esta/angular` to `@sbb-esta/lyne-angular`.
 */
export const BADGE_MIGRATIONS: Partial<ModuleMigrations> = {
  importPaths,
  comments,
  attributes,
  customRules: [(scope) => createCssClassMigrationRule(cssClasses, scope)],
};
