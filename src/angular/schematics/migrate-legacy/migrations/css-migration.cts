import type { Rule } from '@angular-devkit/schematics';
import { noop } from '@angular-devkit/schematics';

import type { MigrationScope } from '../../utils.cjs';
import type { CssMigration } from '../common.cjs';
import { createStyleMigrationRule } from '../style-migration.cjs';

/**
 * Creates a rule which replaces CSS custom properties in stylesheets, inline styles
 * and `style` bindings of templates (see {@link createStyleMigrationRule}).
 *
 * ```ts
 * createCssMigrationRule([{ from: '--sbb-color-red', to: '--sbb-color-red-default' }]);
 * ```
 *
 * Only whole names are replaced: `--sbb-a` does not touch `--sbb-a-b`.
 */
export function createCssMigrationRule(migrations?: CssMigration[], scope?: MigrationScope): Rule {
  if (!migrations || migrations.length === 0) {
    return noop();
  }

  const replacements = new Map(migrations.map(({ from, to }) => [from, to]));
  const names = [...replacements.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\w-])(?:${names.join('|')})(?![\\w-])`, 'g');

  return createStyleMigrationRule(
    (css) =>
      [...css.matchAll(pattern)].map((match) => ({
        offset: match.index,
        length: match[0].length,
        insertion: replacements.get(match[0])!,
      })),
    scope,
  );
}
