<!-- keywords: migration, migrate, sbb-angular, legacy, schematic, upgrade -->

# Migration from sbb-angular

This guide gives an overview of the differences between `@sbb-esta/angular` (sbb-angular) and `@sbb-esta/lyne-angular`, and explains how to use the automatic migration.

## Main changes

`@sbb-esta/lyne-angular` is a thin Angular wrapper around the Lyne Web Components (`@sbb-esta/lyne-elements`).
This is only an overview; always check the documentation of each component for the full API.

- **Import paths**
  Every module has its own entry point, e.g. `@sbb-esta/angular/button` becomes `@sbb-esta/lyne-angular/button`.
  Some modules were renamed, see the [list of modules](#supported-modules).
- **Selectors and attributes**
  Several elements and attributes were renamed or removed, e.g. `sbb-chip-list` → `sbb-chip-group`, `sbb-loading-indicator[mode]` → `[size]`.
  Directives that decorated native elements (`sbbButton`, `sbbChipRemove`, ...) are mostly replaced by dedicated elements.
- **Structure changes**
  Some components need a different content structure, e.g. the content of `sbb-expansion-panel` must be wrapped in `sbb-expansion-panel-content`,
  and chip input settings (`sbbChipInput*`) now live on `sbb-chip-group`.
- **Types and services**
  Classes, interfaces and tokens were renamed (e.g. `SbbChipList` → `SbbChipGroup`); a few services and configuration tokens (e.g. dialog, tooltip) have a different API.
- **Styles**
  CSS custom properties and CSS classes were renamed or replaced, and the legacy Sass API is not available anymore. See the theming guide.

## Automatic migration

A schematic migrates most of the differences listed above.

> Be aware that migrations cannot handle every case and may produce code which does not compile.
> Always review the changes.

### What it does

- Rewrites import paths, and renames types/classes.
- Renames and removes selectors, attributes, inputs and outputs in external and inline templates.
- Renames CSS custom properties and CSS classes in templates, stylesheets, inline styles and `style` attributes.
- Restructures templates where required (e.g. `sbb-expansion-panel-content`).
- Adds a `FIXME` comment where the migration is not possible or not safe, e.g. when a feature has no counterpart or the value needs a manual conversion.
  Search for `FIXME` after running the migration.

### Prerequisites

- Install `@sbb-esta/lyne-angular` and `@sbb-esta/lyne-elements` (follow the "Getting started").
- Commit or stash your changes, so the result can be reviewed with a diff.

### Run the migration

```bash
ng generate @sbb-esta/lyne-angular:migrate-legacy

# In a multi-project angular workspace, specify the project to migrate
ng generate @sbb-esta/lyne-angular:migrate-legacy --project my-app
```

Without `--module`, all supported modules are migrated. Use `--module` to select the modules by their name in the **old** library:

```bash
ng generate @sbb-esta/lyne-angular:migrate-legacy --project my-app --module button checkbox
```

<br>

| Option      | Description                                                                        |
| ----------- | ---------------------------------------------------------------------------------- |
| `--project` | The project to migrate. Only the files of this project are changed.                |
| `--module`  | Space-separated list of legacy modules to migrate. Omit it to migrate all of them. |

### Migrate big projects one module at a time

In a big project, running the migration on everything produces a huge diff, which is hard to review.
We suggest to migrate one module (or a few related ones) at a time:

1. Run the migration for a single module, e.g. `--module button`.
2. Review the diff and resolve the `FIXME` comments.
3. Build and test the application, then commit.
4. Repeat for the next module.

Modules can be migrated in any order, but migrate components which are used together (e.g. `form-field` with `input`, `select`, `datepicker`) in the same step to keep the templates consistent.
The `styles` module migrates CSS variables and classes and can be run independently.

### After the migration

- Remove the old `@sbb-esta/angular` dependency once nothing uses it anymore.

## Supported modules

Use the name of the legacy module (first column) with `--module`.

| Legacy module        | Lyne entry point                            |
| -------------------- | ------------------------------------------- |
| `accordion`          | `@sbb-esta/lyne-angular/accordion`          |
| `alert`              | `@sbb-esta/lyne-angular/alert`              |
| `autocomplete`       | `@sbb-esta/lyne-angular/autocomplete`       |
| `badge`              | `@sbb-esta/lyne-angular/badge`              |
| `breadcrumb`         | `@sbb-esta/lyne-angular/breadcrumb`         |
| `button`             | `@sbb-esta/lyne-angular/button`             |
| `checkbox`           | `@sbb-esta/lyne-angular/checkbox`           |
| `checkbox-panel`     | `@sbb-esta/lyne-angular/checkbox-panel`     |
| `chips`              | `@sbb-esta/lyne-angular/chip`               |
| `datepicker`         | `@sbb-esta/lyne-angular/datepicker`         |
| `dialog`             | `@sbb-esta/lyne-angular/dialog`             |
| `file-selector`      | `@sbb-esta/lyne-angular/file-selector`      |
| `form-field`         | `@sbb-esta/lyne-angular/form-field`         |
| `header-lean`        | `@sbb-esta/lyne-angular/header`             |
| `icon`               | `@sbb-esta/lyne-angular/icon`               |
| `lightbox`           | `@sbb-esta/lyne-angular/overlay`            |
| `loading-indicator`  | `@sbb-esta/lyne-angular/loading-indicator`  |
| `menu`               | `@sbb-esta/lyne-angular/menu`               |
| `notification`       | `@sbb-esta/lyne-angular/notification`       |
| `notification-toast` | `@sbb-esta/lyne-angular/toast`              |
| `pagination`         | `@sbb-esta/lyne-angular/paginator`          |
| `processflow`        | `@sbb-esta/lyne-angular/stepper`            |
| `radio-button`       | `@sbb-esta/lyne-angular/radio-button`       |
| `radio-button-panel` | `@sbb-esta/lyne-angular/radio-button-panel` |
| `select`             | `@sbb-esta/lyne-angular/select`             |
| `sidebar`            | `@sbb-esta/lyne-angular/sidebar`            |
| `status`             | `@sbb-esta/lyne-angular/status`             |
| `table`              | `@sbb-esta/lyne-angular/table`              |
| `tabs`               | `@sbb-esta/lyne-angular/tabs`               |
| `tag`                | `@sbb-esta/lyne-angular/tag`                |
| `time-input`         | `@sbb-esta/lyne-angular/time-input`         |
| `toggle`             | `@sbb-esta/lyne-angular/toggle`             |
| `tooltip`            | `@sbb-esta/lyne-angular/tooltip`            |
| `usermenu`           | `@sbb-esta/lyne-angular/header`             |
| `input`              | -                                           |
| `search`             | -                                           |
| `textarea`           | -                                           |
| `textexpand`         | -                                           |
| `captcha`            | -                                           |
| `styles`             | -                                           |
