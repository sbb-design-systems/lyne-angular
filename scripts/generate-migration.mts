/**
 * Generates the boilerplate of a module migration: `npm run generate-migration <module>`
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const migrateLegacyDir = join(root, 'src/angular/schematics/migrate-legacy');
const modulesDir = join(migrateLegacyDir, 'modules');

function fail(message: string) {
  console.error(message);
  process.exit(1);
}

function moduleMigrationsName(moduleName: string): string {
  return moduleName.toUpperCase().replaceAll('-', '_').concat('_MIGRATIONS');
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  fail(
    'Usage: npm run generate-migration <module>\nExample: npm run generate-migration date-picker',
  );
}

/** `datePicker`, `date_picker` and `Date-Picker` all become `date-picker`. */
const module = args[0]
  .trim()
  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  .replace(/[_\s]+/g, '-')
  .toLowerCase();

if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(module)) {
  fail(`Invalid module name "${args[0]}". Use letters, digits and dashes, e.g. "date-picker".`);
}

const migrationTemplate = `import type {
  AttributeMigration,
  CommentMigration,
  CssMigration,
  ImportRewriteOptions,
  ModuleMigrations,
  SelectorMigration,
  TypeMigration,
} from '../common.cjs';

const importPaths: ImportRewriteOptions[] = [
  // TODO
];

const comments: CommentMigration[] = [
  // TODO
];

const types: TypeMigration[] = [
  // TODO
];

const selectors: SelectorMigration[] = [
  // TODO
];

const attributes: AttributeMigration[] = [
  // TODO
];

const css: CssMigration[] = [
  // TODO
];

export const ${moduleMigrationsName(module)}: Partial<ModuleMigrations> = {
  importPaths,
  comments,
  types,
  selectors,
  attributes,
  css,
  // TODO: create and add custom rules if needed
};
`;

const specTemplate = `import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import { createAttributeMigrationRule } from '../migrations/attribute-migration.cjs';
import { createCommentMigrationRule } from '../migrations/comment-migration.cjs';
import { createCssMigrationRule } from '../migrations/css-migration.cjs';
import { createImportPathMigrationRule } from '../migrations/import-path-migration.cjs';
import { createTemplateSelectorMigrationRule } from '../migrations/template-selector-migration.cjs';
import { createTypeMigrationRule } from '../migrations/type-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { ${moduleMigrationsName(module)} } from './${module}.cjs';

describe('sbb-${module}', () => {
  const defaultMigration: Rule = () => {
    const { importPaths, comments, types, selectors, attributes, css } = ${moduleMigrationsName(module)};
    return chain([
      createImportPathMigrationRule(importPaths),
      createCommentMigrationRule(comments),
      createTypeMigrationRule(types),
      createTemplateSelectorMigrationRule(selectors),
      createAttributeMigrationRule(attributes),
      createCssMigrationRule(css),
    ]);
  };

  const migrateTsFile = (content: string) =>
    MigrateLegacyTestUtils.migrateTsFile(content, defaultMigration);
  const migrateTemplate = (template: string) =>
    MigrateLegacyTestUtils.migrateHtmlFile(template, defaultMigration);
  const migrateCss = (css: string) =>
    MigrateLegacyTestUtils.migrateCssFile(css, defaultMigration);

  describe('should migrate', () => {
    // TODO
  });
});
`;

const files = [
  [join(modulesDir, `${module}.cts`), migrationTemplate],
  [join(modulesDir, `${module}.spec.ts`), specTemplate],
];

// Check everything first, so a conflict never leaves a half generated module behind.
const existing = files.map(([file]) => file).filter((file) => existsSync(file));
if (existing.length) {
  fail(
    `Nothing generated, already exists:\n${existing.map((file) => `  ${relative(root, file)}`).join('\n')}`,
  );
}

mkdirSync(modulesDir, { recursive: true });
for (const [file, content] of files) {
  // Create files
  writeFileSync(file, content, { flag: 'wx' });
  console.log(`Created ${relative(root, file)}`);

  // Update the index; linting is needed to fix import sorting and unneeded quotation mark on the module name.
  const indexPath = join(migrateLegacyDir, 'index.cts');
  const commentedModuleKey = `// '${module}'`;
  let indexContent = readFileSync(indexPath, 'utf8');
  if (indexContent.includes(commentedModuleKey)) {
    const moduleImport = `import { ${moduleMigrationsName(module)} } from './modules/${module}.cjs';\n`;
    indexContent = moduleImport.concat(indexContent.padStart(indexContent.length, ''));
    indexContent = indexContent.replaceAll(
      commentedModuleKey,
      `'${module}': ${moduleMigrationsName(module)}`,
    );
    writeFileSync(indexPath, indexContent, 'utf8');
  }
}
