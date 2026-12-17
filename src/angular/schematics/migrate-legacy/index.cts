import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';
import { chain, noop, SchematicsException } from '@angular-devkit/schematics';

import type { ModuleMigrations } from './common.cjs';
import { getProjectScope, isStandardThemeSet } from './common.cjs';
import { createAttributeMigrationRule } from './migrations/attribute-migration.cjs';
import { createCommentMigrationRule } from './migrations/comment-migration.cjs';
import { createCssMigrationRule } from './migrations/css-migration.cjs';
import { createImportPathMigrationRule } from './migrations/import-path-migration.cjs';
import { createTemplateSelectorMigrationRule } from './migrations/template-selector-migration.cjs';
import { createTypeMigrationRule } from './migrations/type-migration.cjs';
import { ACCORDION_MIGRATIONS } from './modules/accordion.cjs';
import { ALERT_MIGRATIONS } from './modules/alert.cjs';
import { AUTOCOMPLETE_MIGRATIONS } from './modules/autocomplete.cjs';
import { BADGE_MIGRATIONS } from './modules/badge.cjs';
import { BREADCRUMB_MIGRATIONS } from './modules/breadcrumb.cjs';
import { BUTTON_MIGRATIONS } from './modules/button.cjs';
import { CAPTCHA_MIGRATIONS } from './modules/captcha.cjs';
import { CHECKBOX_PANEL_MIGRATIONS } from './modules/checkbox-panel.cjs';
import { CHECKBOX_MIGRATIONS } from './modules/checkbox.cjs';
import { CHIP_MIGRATIONS } from './modules/chip.cjs';
import { DATEPICKER_MIGRATIONS } from './modules/datepicker.cjs';
import { DIALOG_MIGRATIONS } from './modules/dialog.cjs';
import { FILE_SELECTOR_MIGRATIONS } from './modules/file-selector.cjs';
import { FORM_FIELD_MIGRATIONS } from './modules/form-field.cjs';
import { HEADER_LEAN_MIGRATIONS } from './modules/header-lean.cjs';
import { ICON_MIGRATIONS } from './modules/icon.cjs';
import { INPUT_MIGRATIONS } from './modules/input.cjs';
import { LOADING_INDICATOR_MIGRATIONS } from './modules/loading-indicator.cjs';
import { MENU_MIGRATIONS } from './modules/menu.cjs';
import { NOTIFICATION_MIGRATIONS } from './modules/notification.cjs';
import { OVERLAY_MIGRATIONS } from './modules/overlay.cjs';
import { PAGINATOR_MIGRATIONS } from './modules/paginator.cjs';
import { RADIO_BUTTON_PANEL_MIGRATIONS } from './modules/radio-button-panel.cjs';
import { RADIO_BUTTON_MIGRATIONS } from './modules/radio-button.cjs';
import { SEARCH_MIGRATIONS } from './modules/search.cjs';
import { SELECT_MIGRATIONS } from './modules/select.cjs';
import { SIDEBAR_MIGRATIONS } from './modules/sidebar.cjs';
import { STATUS_MIGRATIONS } from './modules/status.cjs';
import { STEPPER_MIGRATIONS } from './modules/stepper.cjs';
import { STYLE_MIGRATIONS } from './modules/style.cjs';
import { TABLE_MIGRATIONS } from './modules/table.cjs';
import { TABS_MIGRATIONS } from './modules/tabs.cjs';
import { TAG_MIGRATIONS } from './modules/tag.cjs';
import { TEXTAREA_MIGRATIONS } from './modules/textarea.cjs';
import { TEXTEXPAND_MIGRATIONS } from './modules/textexpand.cjs';
import { TIME_INPUT_MIGRATIONS } from './modules/time-input.cjs';
import { TOAST_MIGRATIONS } from './modules/toast.cjs';
import { TOGGLE_MIGRATIONS } from './modules/toggle.cjs';
import { TOOLTIP_MIGRATIONS } from './modules/tooltip.cjs';
import { USERMENU_MIGRATIONS } from './modules/usermenu.cjs';
import type { MigrateLegacyOptionsSchema } from './schema';

// TODO: Add more migrations as they are implemented
const MODULE_REGISTRY = {
  accordion: ACCORDION_MIGRATIONS,
  alert: ALERT_MIGRATIONS,
  autocomplete: AUTOCOMPLETE_MIGRATIONS,
  badge: BADGE_MIGRATIONS,
  breadcrumb: BREADCRUMB_MIGRATIONS,
  button: BUTTON_MIGRATIONS,
  captcha: CAPTCHA_MIGRATIONS,
  checkbox: CHECKBOX_MIGRATIONS,
  'checkbox-panel': CHECKBOX_PANEL_MIGRATIONS,
  chips: CHIP_MIGRATIONS,
  datepicker: DATEPICKER_MIGRATIONS,
  dialog: DIALOG_MIGRATIONS,
  'file-selector': FILE_SELECTOR_MIGRATIONS,
  'form-field': FORM_FIELD_MIGRATIONS,
  'header-lean': HEADER_LEAN_MIGRATIONS,
  icon: ICON_MIGRATIONS,
  input: INPUT_MIGRATIONS,
  lightbox: OVERLAY_MIGRATIONS,
  'loading-indicator': LOADING_INDICATOR_MIGRATIONS,
  menu: MENU_MIGRATIONS,
  notification: NOTIFICATION_MIGRATIONS,
  'notification-toast': TOAST_MIGRATIONS,
  pagination: PAGINATOR_MIGRATIONS,
  processflow: STEPPER_MIGRATIONS,
  'radio-button': RADIO_BUTTON_MIGRATIONS,
  'radio-button-panel': RADIO_BUTTON_PANEL_MIGRATIONS,
  search: SEARCH_MIGRATIONS,
  select: SELECT_MIGRATIONS,
  sidebar: SIDEBAR_MIGRATIONS,
  status: STATUS_MIGRATIONS,
  styles: STYLE_MIGRATIONS,
  table: TABLE_MIGRATIONS,
  tabs: TABS_MIGRATIONS,
  tag: TAG_MIGRATIONS,
  textarea: TEXTAREA_MIGRATIONS,
  textexpand: TEXTEXPAND_MIGRATIONS,
  'time-input': TIME_INPUT_MIGRATIONS,
  toggle: TOGGLE_MIGRATIONS,
  tooltip: TOOLTIP_MIGRATIONS,
  usermenu: USERMENU_MIGRATIONS,
} satisfies Record<string, Partial<ModuleMigrations>>;

export type LegacyModuleName = keyof typeof MODULE_REGISTRY;

const LEGACY_MODULES = Object.keys(MODULE_REGISTRY) as LegacyModuleName[];

function isLegacyModule(value: string): value is LegacyModuleName {
  return (LEGACY_MODULES as string[]).includes(value);
}

function resolveLegacyModules(module: string[] | undefined): LegacyModuleName[] {
  const requestedModules = module ?? [];

  if (requestedModules.length === 0) {
    return [...LEGACY_MODULES];
  }

  const invalidModules = requestedModules.filter((value) => !isLegacyModule(value));
  if (invalidModules.length > 0) {
    throw new SchematicsException(
      `Unknown legacy module(s): ${invalidModules.join(', ')}. Supported modules: ${LEGACY_MODULES.join(', ')}.`,
    );
  }

  return [...new Set(requestedModules)].filter(isLegacyModule);
}

/** Concatenates one kind of migration over all selected modules, in registry order. */
function collect<K extends keyof ModuleMigrations>(
  modules: LegacyModuleName[],
  key: K,
): ModuleMigrations[K] {
  return modules.flatMap(
    (moduleName) =>
      ((MODULE_REGISTRY[moduleName] as Partial<ModuleMigrations>)[key] ?? []) as unknown[],
  ) as ModuleMigrations[K];
}

export function migrateLegacy(options: MigrateLegacyOptionsSchema): Rule {
  return async (tree: Tree, context: SchematicContext) => {
    // TODO: remove when migration complete
    logExperimentalFeatureWarnMessage(context);

    const [isStandardTheme, scope] = await Promise.all([
      isStandardThemeSet(tree, context, options.project),
      // Only the files of the selected project are migrated, not the whole workspace.
      getProjectScope(tree, options.project),
    ]);
    context.logger.info(
      `Migrating project ${options.project} (${scope.root || 'workspace root'}` +
        `${scope.excludedRoots.length ? `, excluding ${scope.excludedRoots.join(', ')}` : ''}).`,
    );
    const modules = resolveLegacyModules(options.module);
    const aggregatedMigrations: ModuleMigrations = {
      importPaths: collect(modules, 'importPaths'),
      comments: collect(modules, 'comments'),
      types: collect(modules, 'types'),
      selectors: collect(modules, 'selectors'),
      attributes: collect(modules, 'attributes'),
      css: collect(modules, 'css'),
      customRules: collect(modules, 'customRules'),
    };
    return chain([
      aggregatedMigrations.importPaths.length > 0
        ? createImportPathMigrationRule(aggregatedMigrations.importPaths, scope)
        : noop(),
      aggregatedMigrations.comments.length > 0
        ? createCommentMigrationRule(aggregatedMigrations.comments, scope)
        : noop(),
      aggregatedMigrations.types.length > 0
        ? createTypeMigrationRule(aggregatedMigrations.types, scope)
        : noop(),
      aggregatedMigrations.selectors.length > 0
        ? createTemplateSelectorMigrationRule(aggregatedMigrations.selectors, scope)
        : noop(),
      aggregatedMigrations.attributes.length > 0
        ? createAttributeMigrationRule(aggregatedMigrations.attributes, scope)
        : noop(),
      aggregatedMigrations.css.length > 0
        ? createCssMigrationRule(aggregatedMigrations.css, scope, isStandardTheme)
        : noop(),
      ...aggregatedMigrations.customRules.map((ruleFactory) => ruleFactory(scope, isStandardTheme)),
    ]);
  };
}

function logExperimentalFeatureWarnMessage(context: SchematicContext): void {
  const message = `WARNING: this migration util is still experimental, and it is subject to change in future releases. Use it at your own risk until marked as production-ready.`;
  const horizontalLine = '─'.repeat(message.length + 8);
  const emptyLine = `│${' '.repeat(message.length + 8)}│`;
  context.logger.warn(
    `╭${horizontalLine}╮\n${emptyLine}\n│    ${message}    │\n${emptyLine}\n╰${horizontalLine}╯`,
  );
}
