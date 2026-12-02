import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';
import { noop } from '@angular-devkit/schematics';

import type { MigrationScope } from '../../utils.cjs';
import type { CssMigration } from '../common.cjs';
import { isStyleFile, visitScopedFiles } from '../common.cjs';

/**
 * Creates a rule which replaces CSS custom properties in every stylesheet
 * (`.css`, `.scss`, `.sass`, `.less`) of the workspace (or of the given `scope` only).
 *
 * ```ts
 * createCssMigrationRule([{ from: '--sbb-color-red', to: '--sbb-color-red-default' }]);
 * ```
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

  return (tree: Tree, context: SchematicContext) => {
    visitScopedFiles(tree, scope, (filePath) => {
      const original = isStyleFile(filePath) ? tree.read(filePath)?.toString('utf-8') : null;
      if (!original) {
        return;
      }

      const updated = original.replace(pattern, (match) => replacements.get(match)!);
      if (updated !== original) {
        tree.overwrite(filePath, updated);
        context.logger.info(`  → Updated CSS variables in '${filePath}'.`);
      }
    });
  };
}
