import type { CssSelector, TmplAstElement } from '@angular/compiler';
import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';
import { SchematicsException } from '@angular-devkit/schematics';
import { getWorkspace } from '@schematics/angular/utility/workspace';

import type { MigrationEdit, MigrationScope } from '../utils.cjs';

export type LyneThemeKind = 'standard' | 'lean';

const LYNE_THEME_REGEX =
  /(?:^|[/~])@sbb-esta\/lyne-elements\/(lean-(?:off-brand-|safety-)?theme|(?:standard|off-brand|safety)-theme)(?:\.css)?$/;

/**
 * Interface for import path migrations.
 */
export interface ImportRewriteOptions {
  /** Old import path to replace (e.g., '@sbb-esta/angular/button') */
  oldImport: string;
  /** New import path (e.g., '@sbb-esta/lyne-angular/button') */
  newImport: string;
}

/**
 * Interface for CSS migrations: a find/replace of a CSS custom property in stylesheets.
 */
export interface CssMigration {
  /** Old custom property name, including the dashes (e.g., '--sbb-color-red') */
  from: string;
  /**
   * New custom property name (e.g., '--sbb-color-red-default'). Any other value, e.g.
   * 'calc(var(--x) * -1)', replaces the whole `var(--old)` usage (fallback included).
   */
  to: string;
  /** Whether a migration should be restricted to a specific theme */
  theme?: LyneThemeKind;
}

/**
 * Interface for migrations of SCSS breakpoints: the names of the `mq` mixin
 * and the breakpoint variables.
 */
export interface BreakpointMigration {
  /** Old breakpoint name used with the `mq` mixin (e.g., 'desktop') */
  name: string;
  /** Old breakpoint variable without the leading `$` (e.g., 'sizeBreakpointDesktop') */
  variable?: string;
  /**
   * New breakpoint name (e.g., 'large'). The name 'zero' is only applied to lower bounds (`$from`),
   * because a media query up to 0 can not be expressed.
   */
  to: string;
}

/**
 * Interface for CSS class migrations in templates.
 */
export interface CssClassMigration {
  /** Selector of the elements to migrate; defaults to every element (`*`). */
  selector?: string;
  /** Old class name (e.g., 'sbb-old') */
  from: string;
  /** New class name (e.g., 'sbb-new') */
  to: string;
}

/**
 * Base comment interface, used for both templates and symbols.
 */
interface CommentMigrationBase {
  /** Text of the comment. Multiline text is rendered as multiple comment lines. */
  message: string;
}

/**
 * Comments a template element, or an attribute of it, e.g. `<sbb-captcha>`.
 */
export interface ElementCommentMigration extends CommentMigrationBase {
  /**
   * CSS-like selector of the target element, using the Angular selector syntax. Examples:
   * - `'sbb-usermenu'`                     — tag name
   * - `'[sbb-button]'`                     — attribute on any tag
   * - `'button[sbb-button]'`               — tag name combined with an attribute
   * - `'a.link'`                           — class
   * - `'a[href=foo].link'`                 — attribute value and class
   * - `'a:not(.link)'`                     — excluding a class
   * - `'a:not([download])'`                — excluding an attribute
   * - `'a:not([href="/"])'`                — excluding an attribute value
   * - `'a.link[sbb-link]:not([download])'` — any combination of the above
   * - `'a[sbb-link], button[sbb-link]'`    — list of alternatives
   */
  selector: string | string[];
  /** Further restricts the matched elements, e.g. to tell an input from an output of the same name. */
  filter?: (element: TmplAstElement) => boolean;
}

/**
 * Comments every usage of a TypeScript symbol, e.g. `SbbCaptchaModule`.
 */
export interface SymbolCommentMigration extends CommentMigrationBase {
  /** Exported name of the symbol. */
  symbol: string;
  /**
   * Only comment the symbol when it is imported from this module (exact match or sub-path).
   * When omitted, any import of `symbol` is considered.
   */
  importedFrom?: string | string[];
}

/**
 * Comments every usage of a CSS custom property (`--sbb-foo`) or class (`.sbb-foo`) in stylesheets
 * and inline styles.
 */
export interface CssCommentMigration extends CommentMigrationBase {
  /** Name of the CSS custom property (starting with `--`) or of the class (starting with `.`). */
  cssSymbol: string;
}

export type CommentMigration =
  ElementCommentMigration | SymbolCommentMigration | CssCommentMigration;

/** An attribute which should be dropped, optionally only for a specific value. */
export type RemovableAttribute = string | { name: string; value?: string };

/** Attribute span. */
export interface Span {
  start: number;
  end: number;
}

/**
 * Shared options for attribute migrations.
 */
interface AttributeMigrationBase {
  /**
   * CSS-like selector of the element owning the attribute, using the Angular selector syntax. Examples:
   * - `'*'`                                - every element
   * - `'sbb-usermenu'`                     — tag name
   * - `'[sbb-button]'`                     — attribute on any tag
   * - `'button[sbb-button]'`               — tag name combined with an attribute
   * - `'a.link'`                           — class
   * - `'a[href=foo].link'`                 — attribute value and class
   * - `'a:not(.link)'`                     — excluding a class
   * - `'a:not([download])'`                — excluding an attribute
   * - `'a:not([href="/"])'`                — excluding an attribute value
   * - `'a.link[sbb-link]:not([download])'` — any combination of the above
   * - `'a[sbb-link], button[sbb-link]'`    — list of alternatives
   */
  selector: string | string[];

  /**
   * Legacy attribute, input, output or template reference name.
   * Both the camelCase and the dash-case spelling are matched, the original spelling is preserved.
   * `'*'` matches every supported name with the specified `attributeValue`;
   * when the attribute is `'*'`, the selector must not be a wildcard too.
   * Wildcard migrations require `attributeValue`, and do not support `defaultValue`.
   * Bindings whose written key differs from the parsed name are not matched.
   * Template references are matched only by `replace-value` migrations.
   */
  attribute: string;

  /**
   * Value of the legacy attribute, input or output. When omitted, any value is matched.
   * Bindings match a string literal or their written expression, not their runtime value.
   */
  attributeValue?: string;

  /** Whether the rules should exclude outputs */
  excludeOutputs?: boolean;

  /** Whether the rules should be applied exclusively to outputs */
  onlyOutputs?: boolean;
}

export interface RemoveAttributeMigration extends AttributeMigrationBase {
  action: 'remove';
  // Restricted options; `never` type reinforces TS checks
  replaceWith?: never;
  replaceValueWith?: never;
  defaultValue?: never;
}

export interface RenameAttributeMigration extends AttributeMigrationBase {
  action: 'rename';
  /** New attribute name; wildcard replacements that create duplicates are skipped. */
  replaceWith: string;
  // Restricted options; `never` type reinforces TS checks
  replaceValueWith?: never;
  defaultValue?: never;
}

export interface RenameOrAddAttributeMigration extends AttributeMigrationBase {
  action: 'rename-or-add';
  replaceWith: string;
  /** Inserted verbatim between double quotes; must be valid attribute-value HTML. */
  defaultValue: string;
  // Restricted options; `never` type reinforces TS checks
  replaceValueWith?: never;
}

export interface ReplaceAttributeMigration extends AttributeMigrationBase {
  action: 'replace';
  /**
   * Whole replacement attribute, including binding syntax and value, inserted verbatim.
   * For a wildcard, this must describe exactly one supported attribute.
   */
  replaceWith: string;
  // Restricted options; `never` type reinforces TS checks
  replaceValueWith?: never;
  defaultValue?: never;
}

export interface ReplaceAttributeValueMigration extends AttributeMigrationBase {
  action: 'replace-value';
  /**
   * New literal value or binding expression, preserving the attribute name and syntax.
   * HTML special characters, quotes, backslashes and control characters are not supported.
   */
  replaceValueWith: string;
  // Restricted options; `never` type reinforces TS checks
  replaceWith?: never;
  defaultValue?: never;
}

export type AttributeMigration =
  | RemoveAttributeMigration
  | RenameAttributeMigration
  | RenameOrAddAttributeMigration
  | ReplaceAttributeMigration
  | ReplaceAttributeValueMigration;

/**
 * A parsed CSS selector. A comma separated selector list yields one alternative per entry;
 * an element matches if it matches any of them.
 */
export interface ParsedSelector {
  /** The selector as it has been written. */
  source: string;
  alternatives: CssSelector[];
}

export type ParsedAttributeMigration = AttributeMigration & { parsedSelectors: ParsedSelector[] };

/**
 * Interface used for tags migrations.
 * The selected element tag is replaced with the `replaceWith` value
 */
export interface SelectorMigration {
  /**
   * CSS-like selector of the legacy element, using the Angular selector syntax. Examples:
   * - `'sbb-usermenu'`                     — tag name
   * - `'[sbb-button]'`                     — attribute on any tag
   * - `'button[sbb-button]'`               — tag name combined with an attribute
   * - `'a.link'`                           — class
   * - `'a[href=foo].link'`                 — attribute value and class
   * - `'a:not(.link)'`                     — excluding a class
   * - `'a:not([download])'`                — excluding an attribute
   * - `'a:not([href="/"])'`                — excluding an attribute value
   * - `'a.link[sbb-link]:not([download])'` — any combination of the above
   * - `'a[sbb-link], button[sbb-link]'`    — list of alternatives
   */
  selector: string;

  /** Tag name of the new element, e.g. `'sbb-button'`. */
  replaceWith: string;

  /**
   * Attributes to add to the migrated element, written as in a template and inserted verbatim
   * right after the tag name, e.g. `'orientation="vertical"'` or `'size="s" [disabled]="x"'`.
   */
  addAttributes?: string;

  /** Whether the tag should be changed from void to paired (e.g. `<input sbbDateInput />` to `<sbb-date-input></sbb-date-input>`). */
  transformToPairedTag?: boolean;
}

export type ParsedSelectorMigration = SelectorMigration & { parsedSelector: ParsedSelector };

/**
 * Interface for types migrations.
 */
export interface TypeMigration {
  /** Legacy symbol name, e.g. `'SbbBreadcrumbs'`. */
  from: string;

  /** New symbol name, e.g. `'SbbBreadcrumbGroup'`. */
  to: string;

  /**
   * Only migrate the symbol when it is imported from this module (exact match
   * or sub-path). When omitted, any import of `from` is migrated.
   */
  importedFrom?: string | string[];

  /**
   * Whether the migration should skip the import;
   * the use case is changing a custom event to the JavaScript `Event`,
   * which will import the `Event` from a wrong path.
   */
  skipImports?: boolean;
}

/**
 * General interface for migration; it collects all the possible transformation, including custom rules.
 */
export interface ModuleMigrations {
  importPaths: ImportRewriteOptions[];
  comments: CommentMigration[];
  types: TypeMigration[];
  selectors: SelectorMigration[];
  attributes: AttributeMigration[];
  css: CssMigration[];
  customRules: ((scope?: MigrationScope, isStandardTheme?: boolean) => Rule)[];
}

/**
 * It checks whether a non-lean Lyne theme is configured for the project,
 * first in the `angular.json` file (`styles` property under `build` target), then
 * in the imports of the default global stylesheets.
 */
export async function isStandardThemeSet(
  tree: Tree,
  context: SchematicContext,
  projectName: string,
): Promise<boolean> {
  const workspace = await getWorkspace(tree);
  const project = workspace.projects.get(projectName);

  if (!project) {
    throw new SchematicsException(
      `Could not find project ${projectName}; please check your \`angular.json.\``,
    );
  }

  const buildTarget = project.targets.get('build');
  if (!buildTarget) {
    throw new SchematicsException(
      `Could not find build configuration for project ${projectName}; please check your \`angular.json.\``,
    );
  }

  // Styles of the default configuration win, the target options are the fallback.
  const defaultConfiguration = buildTarget.defaultConfiguration;
  const configurationStyles = defaultConfiguration
    ? styleInputs(buildTarget.configurations?.[defaultConfiguration]?.['styles'])
    : [];
  const styles = configurationStyles.length
    ? configurationStyles
    : styleInputs(buildTarget.options?.['styles']);

  let themes = styles.map(lyneThemeKind).filter((theme): theme is LyneThemeKind => Boolean(theme));

  if (themes.length === 0) {
    context.logger.info(
      `No \`@sbb-esta/lyne-elements\` theme found in the \`angular.json\` file for project ${projectName}.`,
    );
    themes = styles.flatMap((style) => {
      const content = tree.read(style)?.toString('utf-8');
      return content
        ? stylesheetImports(content)
            .map(lyneThemeKind)
            .filter((theme): theme is LyneThemeKind => Boolean(theme))
        : [];
    });
  }

  if (themes.includes('lean')) {
    context.logger.info(`Lean theme found for project ${projectName}.`);
    return false;
  } else if (themes.includes('standard')) {
    context.logger.info(`Standard theme found for project ${projectName}.`);
    return true;
  } else {
    context.logger.warn(
      `No \`@sbb-esta/lyne-elements\` theme found in the global styles of project ${projectName}; assuming the standard theme.`,
    );
    return true;
  }
}

/**
 * Resolves the files of the given project: its root directory, without
 * the directories of other projects nested inside it.
 */
export async function getProjectScope(tree: Tree, projectName: string): Promise<MigrationScope> {
  const workspace = await getWorkspace(tree);
  const project = workspace.projects.get(projectName);

  if (!project) {
    throw new SchematicsException(
      `Could not find project ${projectName}; please check your \`angular.json.\``,
    );
  }

  const root = normalizeRoot(project.root);
  const excludedRoots = [...workspace.projects.entries()]
    .filter(([name]) => name !== projectName)
    .map(([, other]) => normalizeRoot(other.root))
    .filter((otherRoot) => otherRoot !== root && isWithin(otherRoot, root));

  return { root, excludedRoots };
}

/** Whether the given file is a TypeScript source file (declaration files excluded). */
export function isTypeScriptFile(filePath: string): boolean {
  return isMigratableFile(filePath) && filePath.endsWith('.ts') && !filePath.endsWith('.d.ts');
}

/** Whether the given file is a stylesheet. */
export function isStyleFile(filePath: string): boolean {
  return isMigratableFile(filePath) && /\.(css|scss|sass|less)$/.test(filePath);
}

/** Whether the given file is an external (`templateUrl`) template. */
export function isHtmlFile(filePath: string): boolean {
  return isMigratableFile(filePath) && filePath.endsWith('.html');
}

/**
 * Visits the files of the given scope, or of the whole workspace when no scope is given.
 * `visitor` receives the absolute tree path (e.g. `/src/app/app.component.ts`).
 */
export function visitScopedFiles(
  tree: Tree,
  scope: MigrationScope | undefined,
  visitor: (filePath: string) => void,
): void {
  if (!scope) {
    tree.visit((filePath) => visitor(filePath));
    return;
  }

  tree.getDir(`/${scope.root}`).visit((filePath) => {
    const relativePath = filePath.replace(/^\/+/, '');
    if (!scope.excludedRoots.some((excluded) => isWithin(relativePath, excluded))) {
      visitor(filePath);
    }
  });
}

/**
 * Applies the given edits to `content` and invokes the (optional) `log`
 * callback of every applied edit.
 *
 * Edits are applied in reverse offset order so that earlier edits never shift
 * the offsets of edits which still have to be applied.
 */
export function applyEdits(content: string, edits: MigrationEdit[]): string {
  let result = content;

  for (const edit of [...edits].sort((a, b) => b.offset - a.offset || b.index - a.index)) {
    result =
      result.slice(0, edit.offset) +
      (edit.insertion ?? '') +
      result.slice(edit.offset + edit.length);
    edit.log?.();
  }

  return result;
}

function styleInputs(value: unknown): string[] {
  if (!value || !Array.isArray(value)) {
    return [];
  }
  return value
    .map((style) => {
      if (typeof style === 'string') {
        return style;
      }
      if (typeof style === 'object' && style !== null && 'input' in style) {
        return style.input;
      }
      return undefined;
    })
    .filter((style): style is string => typeof style === 'string' && style.length > 0);
}

/** Only files which can actually be authored by a consumer are migrated. */
function isMigratableFile(filePath: string): boolean {
  return !filePath.includes('/node_modules/') && !filePath.startsWith('node_modules/');
}

/** Whether the workspace relative `filePath` is `directory` or lies within it. */
function isWithin(filePath: string, directory: string): boolean {
  return directory === '' || filePath === directory || filePath.startsWith(`${directory}/`);
}

/** Normalizes a project root: forward slashes, no leading `./` or `/`, no trailing `/`. */
function normalizeRoot(root: string | undefined): string {
  return (root ?? '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+|\/+$/g, '');
}

/** Classifies an import specifier or `styles` entry as a Lyne theme, if it is one. */
function lyneThemeKind(specifier: string): LyneThemeKind | undefined {
  const match = specifier.trim().match(LYNE_THEME_REGEX);
  if (!match) {
    return undefined;
  }
  return match[1].startsWith('lean-') ? 'lean' : 'standard';
}

/** Extracts the `@import`, `@use` and `@forward` specifiers of a stylesheet, ignoring comments. */
function stylesheetImports(content: string): string[] {
  const withoutComments = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const specifiers: string[] = [];

  for (const [, args] of withoutComments.matchAll(/@(?:import|use|forward)\s+([^;\n]+)/g)) {
    // `@import 'a', 'b';`, `@import url("a");`, `@use 'a' as b;`
    for (const [, , quoted, url] of args.matchAll(/(['"])(.+?)\1|url\(\s*([^'")\s]+)\s*\)/g)) {
      specifiers.push(quoted ?? url);
    }
  }

  return specifiers;
}
