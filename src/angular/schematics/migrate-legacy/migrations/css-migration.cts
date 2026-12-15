import type { Rule } from '@angular-devkit/schematics';
import { noop } from '@angular-devkit/schematics';

import type { MigrationScope } from '../../utils.cjs';
import type { CssMigration, LyneThemeKind } from '../common.cjs';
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
 * A `to` which is not a custom property replaces the whole `var(--from)` usage.
 */
export function createCssMigrationRule(
  migrations?: CssMigration[],
  scope?: MigrationScope,
  isStandardTheme?: boolean,
): Rule {
  if (!migrations || migrations.length === 0) {
    return noop();
  }

  const theme: LyneThemeKind = isStandardTheme ? 'standard' : 'lean';
  const themeFilteredMigrations = migrations.filter((m) => !m.theme || m.theme === theme);
  if (themeFilteredMigrations.length === 0) {
    return noop();
  }

  const escape = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const longestFirst = (names: string[]): string =>
    names
      .sort((a, b) => b.length - a.length)
      .map(escape)
      .join('|');
  const replacements = new Map(themeFilteredMigrations.map(({ from, to }) => [from, to]));
  const isUsageReplacement = ({ from, to }: CssMigration): boolean =>
    from.startsWith('--') && !to.startsWith('--');
  const renamed = themeFilteredMigrations
    .filter((m) => !isUsageReplacement(m))
    .map(({ from }) => from);
  const replaced = themeFilteredMigrations.filter(isUsageReplacement).map(({ from }) => from);

  const alternatives = [
    replaced.length &&
      String.raw`(?<usage>var\(\s*(?<value>${longestFirst(replaced)})\s*(?:,[^()]*)?\))`,
    renamed.length && String.raw`(?<![\w-])(?<name>${longestFirst(renamed)})(?![\w-])`,
  ].filter(Boolean);
  const pattern = new RegExp(alternatives.join('|'), 'g');

  return createStyleMigrationRule(
    (css) =>
      [...css.matchAll(pattern)].map((match) => ({
        offset: match.index,
        length: match[0].length,
        insertion: replacements.get(match.groups!['value'] ?? match.groups!['name'])!,
      })),
    scope,
  );
}
