import type { Rule } from '@angular-devkit/schematics';
import { noop } from '@angular-devkit/schematics';

import type { MigrationScope } from '../../utils.cjs';
import type { BreakpointMigration } from '../common.cjs';
import type { StyleEdit } from '../style-migration.cjs';
import { createStyleMigrationRule } from '../style-migration.cjs';

const MIXIN_PARAMETERS = ['from', 'to'];
const MIXIN_CALL = /@include\s+(?:(?<namespace>[\w-]+)\.)?mq\s*\(/g;
// The new package is accepted too: the `@use` path is already renamed when this rule runs,
// and its `mq` is still called with legacy names.
const SBB_STYLES_SPECIFIER = /(?:^|[/~])@sbb-esta\/(?:angular|lyne-elements)(?:\/|$)/;
const USE_RULE =
  /@use\s+(['"])(?<specifier>[^'"]+)\1(?:\s+with\s*\((?:[^()]|\([^()]*\))*\))?(?:\s+as\s+(?<alias>\*|[\w-]+))?/g;
const IMPORT_RULE = /@import\s+([^;\n]+)/g;
const MIXIN_ARGUMENT =
  /^(?<prefix>\s*(?:\$(?<parameter>[\w-]+)\s*:\s*)?)(?<quote>['"]?)(?<value>[A-Za-z][\w-]*)\k<quote>\s*$/;

/**
 * Finds out how the `mq` mixin of the SBB styles is reachable in a stylesheet,
 * so that a mixin with the same name of another library (e.g. `sass-mq`) is not migrated.
 */
function resolveMixinAccess(css: string): { namespaces: Set<string>; unqualified: boolean } {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const namespaces = new Set<string>();
  // A `@mixin mq` defined in the file itself wins over everything which is imported.
  let unqualified = false;

  for (const { groups } of source.matchAll(USE_RULE)) {
    if (!SBB_STYLES_SPECIFIER.test(groups!['specifier'])) {
      continue;
    }
    if (groups!['alias'] === '*') {
      unqualified = true;
    } else {
      // Without `as`, the namespace is the last part of the URL, without extension or underscore.
      const defaultNamespace = groups!['specifier']
        .split('/')
        .pop()!
        .replace(/^_/, '')
        .replace(/\.(scss|sass|css)$/, '');
      namespaces.add(groups!['alias'] ?? defaultNamespace);
    }
  }

  for (const [, args] of source.matchAll(IMPORT_RULE)) {
    // `@import` has no namespace: all mixins are global.
    unqualified ||= [...args.matchAll(/(['"])(.+?)\1/g)].some(([, , path]) =>
      SBB_STYLES_SPECIFIER.test(path),
    );
  }

  return { namespaces, unqualified: unqualified && !/@mixin\s+mq\b/.test(source) };
}

/** Splits the arguments of a call starting after the opening parenthesis at `start - 1`. */
function splitArguments(css: string, start: number): { text: string; offset: number }[] {
  const args: { text: string; offset: number }[] = [];
  let depth = 0;
  let quote: string | undefined;
  let argStart = start;

  for (let i = start; i < css.length; i++) {
    const char = css[i];
    if (quote) {
      quote = char === quote ? undefined : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(') {
      depth++;
    } else if (char === ',' && depth === 0) {
      args.push({ text: css.slice(argStart, i), offset: argStart });
      argStart = i + 1;
    } else if (char === ')') {
      if (depth === 0) {
        args.push({ text: css.slice(argStart, i), offset: argStart });
        return args;
      }
      depth--;
    }
  }
  return [];
}

/**
 * Creates a rule which migrates the breakpoints of the legacy SCSS media queries:
 * - names passed to the `mq` mixin (`$from` and `$to`, named or positional) are replaced by the
 *   new breakpoint: `mq($from: desktop)` becomes `mq($from: large)`.
 *   Only calls of the SBB styles are migrated: `ns.mq` requires a `@use '@sbb-esta/angular…' as ns`
 *   (or the default namespace), a bare `mq` requires `@use … as *` or an `@import`.
 * - breakpoint variables are replaced by a lookup of the new breakpoint:
 *   `sbb.$sizeBreakpointDesktop` becomes `sbb.mq-get-breakpoint-width(large)`.
 *   The variable names are specific to the legacy styles, so no import is required.
 *
 * Usages which can not be expressed with the new breakpoints, e.g. an upper bound of `zero`,
 * are left unchanged.
 */
export function createBreakpointMigrationRule(
  migrations?: BreakpointMigration[],
  scope?: MigrationScope,
): Rule {
  if (!migrations || migrations.length === 0) {
    return noop();
  }

  const byName = new Map(migrations.map((migration) => [migration.name, migration]));
  const byVariable = new Map(
    migrations.flatMap((migration) =>
      migration.variable ? [[migration.variable, migration] as const] : [],
    ),
  );
  const variables = [...byVariable.keys()].sort((a, b) => b.length - a.length);
  const variablePattern = variables.length
    ? new RegExp(
        String.raw`(?<namespace>(?:[\w-]+\.)?)\$(?<name>${variables.join('|')})(?![\w-])(?!\s*:)`,
        'g',
      )
    : undefined;

  return createStyleMigrationRule((css, { filePath, kind }) => {
    if (kind === 'attribute' || (kind === 'file' && !/\.s[ac]ss$/.test(filePath))) {
      return [];
    }

    const edits: StyleEdit[] = [];
    const access = resolveMixinAccess(css);

    for (const call of css.matchAll(MIXIN_CALL)) {
      const namespace = call.groups!['namespace'];
      if (namespace ? !access.namespaces.has(namespace) : !access.unqualified) {
        continue;
      }
      splitArguments(css, call.index + call[0].length).forEach((arg, position) => {
        const groups = arg.text.match(MIXIN_ARGUMENT)?.groups;
        const parameter = groups?.['parameter'] ?? MIXIN_PARAMETERS[position];
        const migration = groups && byName.get(groups['value']);
        if (
          !groups ||
          !migration ||
          !MIXIN_PARAMETERS.includes(parameter) ||
          (parameter === 'to' && migration.to === 'zero')
        ) {
          return;
        }
        edits.push({
          offset: arg.offset + groups['prefix'].length,
          length: groups['quote'].length * 2 + groups['value'].length,
          insertion: migration.to,
        });
      });
    }

    for (const match of variablePattern ? css.matchAll(variablePattern) : []) {
      const { to } = byVariable.get(match.groups!['name'])!;
      if (to !== 'zero') {
        edits.push({
          offset: match.index,
          length: match[0].length,
          insertion: `${match.groups!['namespace']}mq-get-breakpoint-width(${to})`,
        });
      }
    }

    return edits;
  }, scope);
}
