import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, relative, resolve } from 'node:path';
import { basename, join } from 'path';
import { fileURLToPath } from 'url';

import {
  AST_NODE_TYPES,
  ESLintUtils,
  type TSESLint,
  type TSESTree,
} from '@typescript-eslint/utils';
import type {
  ClassMember,
  ClassMethod,
  CustomElementDeclaration,
  CustomElementField,
  Declaration,
  JavaScriptModule,
  Package,
} from 'custom-elements-manifest';

/**
 * Use this annotation to skip the JSDoc rule overriding.
 */
const EXCLUDE_JSDOC_OVERRIDE: string = '@excludeJSDocOverride';

const CAMEL_CASE_EVENTS_MAP: Record<string, string> = {
  beforeclose: 'beforeClose',
  beforeopen: 'beforeOpen',
  beforestick: 'beforeStick',
  beforeunstick: 'beforeUnstick',
  chipinputtokenend: 'chipInputTokenEnd',
  dateselected: 'dateSelected',
  didChange: 'didChange',
  filechanged: 'fileChanged',
  focuscoach: 'focusCoach',
  optionselected: 'optionSelected',
  optionselectionchange: 'optionSelectionChange',
  selectcoach: 'selectCoach',
  selectedcoach: 'selectedCoach',
  selectplace: 'selectPlace',
  selectedplaces: 'selectedPlaces',
  tabchange: 'tabChange',
  toggleexpanded: 'toggleExpanded',
};

const EVENTS_WITHOUT_OUTPUT = ['input', 'change', 'validity'];

// Converts camelCase to kebab-case
function toKebabCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Converts a kebab-case filename (without extension) to PascalCase.
 * e.g. "accordion-basic-example" -> "AccordionBasicExample"
 */
function toPascalCase(name: string): string {
  return name.replace(/(^\w|-\w)/g, (s) => s.replace('-', '').toUpperCase());
}

// Given a fileName, it finds the corresponding JS module from the custom-manifest
function getPairedModuleFromManifest(fileName: string): JavaScriptModule | undefined {
  const manifest = fileName.includes('angular-experimental')
    ? elementsExperimentalManifest
    : elementsManifest;
  const name = fileName.split('/').slice(-2).join('/').replace(/.ts$/, '.component.js');
  return manifest.modules.find(
    (module) =>
      module.declarations &&
      module.declarations.length > 0 &&
      (module.path === name || module.path.includes(`/${name}`)),
  );
}

function getClassManifestDeclaration(
  module: JavaScriptModule,
): CustomElementDeclaration & { classGenerics: string } {
  return module.declarations!.find(
    (declaration: Declaration): declaration is CustomElementDeclaration =>
      declaration.kind === 'class' && /^(?!.*Base).*Element/.test(declaration.name),
  )! as CustomElementDeclaration & { classGenerics: string };
}

// Finds the public properties
const isPublicProperties: (e: ClassMember) => e is CustomElementField = (
  e: ClassMember,
): e is CustomElementField =>
  e.privacy === 'public' && e.kind === 'field' && !e.static && !e.readonly;
// Finds the public methods
const isPublicMethod: (e: ClassMember) => e is ClassMethod = (e: ClassMember): e is ClassMethod =>
  e.privacy === 'public' && e.kind === 'method';
// Finds the public getters: readonly is used from CEM to mark getters
const isPublicGetter: (e: ClassMember) => e is CustomElementField = (
  e: ClassMember,
): e is CustomElementField =>
  e.privacy === 'public' && e.kind === 'field' && !e.static && !!e.readonly;

const root = fileURLToPath(new URL('../../', import.meta.url));
const readManifest = (name: string): Package =>
  JSON.parse(
    readFileSync(join(root, `/node_modules/@sbb-esta/${name}/custom-elements.json`), 'utf8'),
  );
const elementsManifest = readManifest('lyne-elements');
const elementsExperimentalManifest = readManifest('lyne-elements-experimental');

const generateStructure = (pkg: Package, projectPath: string) => {
  for (const module of pkg.modules) {
    if (
      module.declarations?.some(
        (d) => d.kind === 'class' && 'customElement' in d && d.customElement,
      )
    ) {
      const directoryPath = dirname(join(projectPath, module.path));
      // A directory can contain multiple elements (e.g. toggle-slide, toggle-slide-checked-label),
      // therefore the component name is derived from the file and not from the directory.
      const componentName = basename(module.path).replace(/\.component\.js$/, '');
      const componentPath = join(directoryPath, `${componentName}.ts`);
      const testPath = join(directoryPath, `${componentName}.spec.ts`);
      const moduleName =
        projectPath !== join(directoryPath, '..')
          ? relative(projectPath, join(directoryPath, '..'))
          : basename(directoryPath);
      const modulePath = join(projectPath, moduleName);
      const commonIndexPath = join(modulePath, 'index.ts');
      const ngPackagePath = join(modulePath, 'ng-package.json');
      const angularModulePath = join(modulePath, `${moduleName}.module.ts`);
      const relativeComponentPath = relative(modulePath, componentPath).replace('.ts', '');
      const exportedName = `SBB_${moduleName.toUpperCase().replaceAll('-', '_')}_EXPORTED_DECLARATIONS`;

      if (!existsSync(directoryPath)) {
        mkdirSync(directoryPath, { recursive: true });
      }

      if (!existsSync(commonIndexPath)) {
        writeFileSync(commonIndexPath, '', 'utf8');
      }

      if (!existsSync(ngPackagePath)) {
        const ngPackageConfig = `{\n  "lib": {\n    "entryFile": "index.ts"\n  }\n}\n`;
        writeFileSync(ngPackagePath, ngPackageConfig, 'utf8');
      }

      if (!existsSync(angularModulePath)) {
        writeFileSync(
          angularModulePath,
          `import { NgModule } from '@angular/core';

const ${exportedName} = [];

@NgModule({
  imports: ${exportedName},
  exports: ${exportedName},
})
export class Sbb${toPascalCase(moduleName)}Module {}

              `,
          'utf8',
        );

        let indexContent = readFileSync(commonIndexPath, 'utf8');

        if (!indexContent.includes(`./${moduleName}.module`)) {
          indexContent += `\nexport * from './${moduleName}.module';`;
          writeFileSync(commonIndexPath, indexContent, 'utf8');
        }
      }

      const hasCommonModule = existsSync(commonIndexPath);

      // If there is a common index, we need to add the export statement for the new module
      // And we need to update the *.module.ts file
      if (hasCommonModule) {
        // Edit index.ts in the common directory
        const indexContent = readFileSync(commonIndexPath, 'utf8');
        if (!indexContent.includes(`from './${relativeComponentPath}';`)) {
          const indexLines = indexContent.split('\n').filter((line) => line.trim() !== '');
          indexLines.push(`export * from './${relativeComponentPath}';`);
          // Sort exports alphabetically, but keep the *.module.ts at the end
          indexLines.sort((a, b) => {
            if (a.includes('.module') && !b.includes('.module')) {
              return 1; // a is a module, b is not
            }
            if (!a.includes('.module') && b.includes('.module')) {
              return -1; // b is a module, a is not
            }
            return a.localeCompare(b); // both are not modules, sort alphabetically
          });

          // Write the updated content back to the index.ts
          writeFileSync(commonIndexPath, `${indexLines.join('\n')}\n`, 'utf8');
        }

        if (existsSync(angularModulePath)) {
          let angularModuleContent = readFileSync(angularModulePath, 'utf8');
          const className = getClassManifestDeclaration(module).name.replace('Element', '');

          const importLine = `import { ${className} } from './${relativeComponentPath}';`;

          // Read the existing imports and alphabetically add the new import
          if (!angularModuleContent.includes(`import { ${className} }`)) {
            const existingImports = angularModuleContent
              .split('\n')
              .filter((line) => line.trim().startsWith('import {'))
              .map((line) => line.trim());
            existingImports.push(importLine);
            existingImports.sort();

            const newImportSection = existingImports.join('\n') + '\n';

            const remainingSection = angularModuleContent
              .split('\n')
              .filter((line) => !line.trim().startsWith('import {'))
              .join('\n');
            angularModuleContent = `${newImportSection}${remainingSection}`;
          }

          // Read the existing EXPORTED_DECLARATIONS array and alphabetically add the new class
          const exportedModulesRegex = new RegExp(`const ${exportedName} = \\[(.*)\\];`, 's');
          const exportedDeclarationsMatch = angularModuleContent.match(exportedModulesRegex);

          if (exportedDeclarationsMatch) {
            const exportedDeclarations = exportedDeclarationsMatch[1]
              .split(',')
              .map((d) => d.trim())
              .filter((d) => d !== '');

            if (!exportedDeclarations.includes(className)) {
              exportedDeclarations.push(className);
              exportedDeclarations.sort();
              angularModuleContent = angularModuleContent.replace(
                exportedModulesRegex,
                `const ${exportedName} = [\n  ${exportedDeclarations.join(',\n  ')},\n];\n`,
              );
            }
          }

          writeFileSync(angularModulePath, angularModuleContent, 'utf8');
        }
      }

      if (!existsSync(componentPath)) {
        writeFileSync(componentPath, '', 'utf8');
      }
      if (!existsSync(testPath)) {
        const testTemplate = readFileSync(
          resolve(process.cwd(), './tools/eslint/test-template.ts'),
          'utf-8',
        );

        writeFileSync(
          testPath,
          testTemplate
            .replaceAll(
              '__name__',
              getClassManifestDeclaration(module).tagName ?? `sbb-${componentName}`,
            )
            .replaceAll(
              '__className__',
              getClassManifestDeclaration(module).name.replace('Element', ''),
            )
            .replaceAll('__angularPath__', `./${componentName}`),
          'utf8',
        );
      }
    }
  }
};

// Scaffolds component files so that the rules are run. We keep it outside the lint rule to avoid running it on every file.
// Only run when the command is explicitly called (does not run on IDE checks).
if (process.argv.some((arg) => arg === 'lint')) {
  generateStructure(elementsManifest, join(root, 'src/angular'));
  generateStructure(elementsExperimentalManifest, join(root, 'src/angular-experimental'));
}

/**
 * The `typescript/eslint-parser` doesn't consider the JSDoc comments as part of the node they refers to,
 * but groups them in a 'comments' array property at Program level (outermost node).
 * This method can be used to retrieve the block comment relative to a specific node.
 *
 * NOTE:
 * we have some method with parameters typed as `any`,
 * and we use the `eslint-disable-next-line @typescript-eslint/no-explicit-any` to skip the check on them;
 * the filter for 'Block' and the specific checks on the `hasNoBlankLine` variable
 * have been added to handle this case.
 *
 * @param sourceCode the linted file
 * @param node the node we are checking for the block comment presence
 */
function getLeadingJSDocBlockComment(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Decorator | TSESTree.ClassElement,
): TSESTree.BlockComment | null {
  const commentsBefore = sourceCode.getCommentsBefore(node);
  if (!commentsBefore.length || commentsBefore.every((c) => c.type === 'Line')) {
    return null;
  }

  const blockComments = commentsBefore.filter((c) => c.type === 'Block');
  const lastComment = commentsBefore[commentsBefore.length - 1];
  const lastBlockComment = blockComments[blockComments.length - 1];
  const hasNoBlankLine =
    node.loc.start.line - lastBlockComment.loc.end.line <= (lastComment.type === 'Line' ? 2 : 1);

  const isJSDoc = lastBlockComment.value.startsWith('*');
  return isJSDoc && hasNoBlankLine ? lastBlockComment : null;
}

/**
 * The `typescript/eslint-parser` doesn't consider the JSDoc comments as part of the node they refers to,
 * but groups them in a 'comments' array property at Program level (outermost node).
 * This method can be used to retrieve the line comment relative to a specific node.
 *
 * @param sourceCode the linted file
 * @param node the node we are checking for the line comment presence
 */
function getLeadingJSDocLineComment(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Decorator | TSESTree.ClassElement,
): TSESTree.LineComment | null {
  const commentsBefore = sourceCode.getCommentsBefore(node);
  if (!commentsBefore.length) {
    return null;
  }

  const lastComment = commentsBefore[commentsBefore.length - 1];
  const isLineComment = lastComment.type === 'Line';
  const hasNoBlankLine = node.loc.start.line - lastComment.loc.end.line <= 1;

  return isLineComment && hasNoBlankLine ? lastComment : null;
}

/**
 * Format the class' JSDoc based on the manifest's data:
 * - description (mandatory)
 * - slots / cssProps / cssParts (facultative)
 */
function createClassJSDoc(
  classManifestDeclaration: CustomElementDeclaration & { classGenerics: string },
): string {
  const slots = classManifestDeclaration.slots;
  const cssProps = classManifestDeclaration.cssProperties;
  const cssParts = classManifestDeclaration.cssParts;
  let classDescr = `/**\n * ${classManifestDeclaration.description?.replaceAll('\n', '\n * ')}\n`;
  if (slots && slots?.length) {
    classDescr += ` *\n${slots.map((slot) => ` * @slot ${slot.name} - ${slot.description}`).join('\n')}\n`;
  }
  if (cssProps) {
    classDescr += `${cssProps
      .map((cssProp) => ` * @cssprop [${cssProp.name}=${cssProp.default}] - ${cssProp.description}`)
      .join('\n')}\n`;
  }
  if (cssParts) {
    classDescr += `${cssParts
      .map((cssPart) => ` * @csspart ${cssPart.name} - ${cssPart.description}`)
      .join('\n')}\n`;
  }
  classDescr += ` */`;
  return classDescr;
}

/**
 * Format the JSDoc for class's internals (properties, methods, getters..)
 */
function createJSDoc(jsdoc?: string): string | null {
  return jsdoc ? `/**\n   * ${jsdoc.replace(/\n/g, '\n   * ')}\n   */` : null;
}

/**
 * Checks if the node has a JSDoc block comment.
 *
 * If not, it reports an error on the node, and it adds the documentation provided;
 * if yes, checks for the `@excludeJSDocOverride` annotation, and if not found
 * it reports an error on the node and it overrides the current documentation with the provided one.
 */
function addMissingJsDoc(
  context: TSESLint.RuleContext<string, unknown[]>,
  node: TSESTree.ClassElement,
  sourceCode: TSESLint.SourceCode,
  jsDoc: string,
  name: string,
): void {
  const nodeCurrentJSDoc = getLeadingJSDocBlockComment(sourceCode, node);
  if (!nodeCurrentJSDoc) {
    context.report({
      node,
      messageId: 'angularMissingIncorrectJSDoc',
      data: { symbol: name },
      fix: (fixer) => fixer.insertTextBefore(node, `${jsDoc}\n  `),
    });
  } else if (!nodeCurrentJSDoc.value.includes(EXCLUDE_JSDOC_OVERRIDE)) {
    const nodeFormattedJSDoc = formatComment(nodeCurrentJSDoc.value);
    const currentFormattedJSDoc = formatComment(jsDoc);
    if (nodeFormattedJSDoc !== currentFormattedJSDoc) {
      context.report({
        node,
        messageId: 'angularMissingIncorrectJSDoc',
        data: { symbol: name },
        fix: (fixer) =>
          fixer.replaceTextRange(
            [nodeCurrentJSDoc.range[0], nodeCurrentJSDoc.range[1] + 1],
            `${jsDoc}\n`,
          ),
      });
    }
  }
}

/**
 * It formats the comment returning only the text.
 */
function formatComment(comment: string): string {
  return comment
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^\s*\* ?/gm, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s\s+/g, ' ')
    .trim();
}

export default ESLintUtils.RuleCreator.withoutDocs({
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      Program(node: TSESTree.Program) {
        const module = getPairedModuleFromManifest(context.filename);
        if (!module) {
          return;
        }
        const classDeclaration = getClassManifestDeclaration(module);

        if (node.body.every((n) => n.type !== AST_NODE_TYPES.ImportDeclaration)) {
          context.report({
            node,
            messageId: 'angularMissingImport',
            data: { symbol: 'Directive' },
            fix: (fixer) =>
              fixer.insertTextAfterRange(
                [node.range[1] - 1, node.range[1] - 1],
                `import { Directive } from '@angular/core';\n`,
              ),
          });
        }

        const classSelector = toKebabCase(classDeclaration.name.replace(/Element$/, ''));
        const className = classDeclaration.name.replace(/Element$/, '');

        if (
          node.body.every(
            (n) =>
              n.type !== AST_NODE_TYPES.ExportNamedDeclaration ||
              !n.declaration ||
              n.declaration.type !== AST_NODE_TYPES.ClassDeclaration ||
              n.declaration.id?.name !== className,
          )
        ) {
          context.report({
            node,
            messageId: 'angularMissingDirective',
            data: { className },
            fix: (fixer) =>
              fixer.insertTextAfter(
                node,
                `@Directive({
  selector: '${classSelector}',
  exportAs: '${className.charAt(0).toLowerCase()}${className.slice(1)}',
})
export class ${className}${classDeclaration.classGenerics ? `<${classDeclaration.classGenerics}>` : ''} {
}`,
              ),
          });
        }
      },
      ['ClassDeclaration > Decorator[expression.callee.name=/^(Directive|Component)/]'](
        node: TSESTree.Decorator,
      ) {
        const module = getPairedModuleFromManifest(context.filename);
        if (!module) {
          return;
        }

        const expectedAngularImports = new Set<string>();
        const expectedRxJsImports = new Set<string>();
        const expectedRxJsInteropImports = new Set<string>();
        const expectedCoreImports = new Set<string>();

        // The class and its public data that must be created in the Angular file
        const classManifestDeclaration = getClassManifestDeclaration(module);
        const elementClassName = classManifestDeclaration.name;
        const publicProperties = classManifestDeclaration.members?.filter(isPublicProperties) ?? [];
        const publicEvents = (classManifestDeclaration.events ?? []).filter(
          (e) => !EVENTS_WITHOUT_OUTPUT.includes(e.name),
        );
        const publicGetters = classManifestDeclaration.members?.filter(isPublicGetter) ?? [];
        const publicMethods =
          classManifestDeclaration.members
            ?.filter(isPublicMethod)
            .filter((m) => !m.name.endsWith('Callback')) ?? [];

        // The Angular class being written on
        const classDeclaration = node.parent as unknown as TSESTree.ClassDeclaration;

        // Documentation check
        const classJSDoc = createClassJSDoc(classManifestDeclaration);
        const classCurrentJSDoc = getLeadingJSDocBlockComment(sourceCode, node);
        if (!classCurrentJSDoc) {
          context.report({
            node,
            messageId: 'angularMissingIncorrectJSDoc',
            data: { symbol: classManifestDeclaration.name },
            fix: (fixer) => fixer.insertTextBefore(node, `${classJSDoc}\n`),
          });
        } else if (!classCurrentJSDoc.value.includes(EXCLUDE_JSDOC_OVERRIDE)) {
          const classFormattedJSDocValue = formatComment(classCurrentJSDoc.value);
          const classCurrentFormattedJSDoc = formatComment(classJSDoc);
          if (classFormattedJSDocValue !== classCurrentFormattedJSDoc) {
            context.report({
              node,
              messageId: 'angularMissingIncorrectJSDoc',
              data: { symbol: classManifestDeclaration.name },
              fix: (fixer) =>
                fixer.replaceTextRange(
                  [classCurrentJSDoc.range[0], classCurrentJSDoc.range[1] + 1],
                  `${classJSDoc}\n`,
                ),
            });
          }
        }

        // Add static block with the define() call if not present
        if (
          classDeclaration.body.body.every(
            (n) =>
              n.type !== AST_NODE_TYPES.StaticBlock ||
              (n as TSESTree.StaticBlock).body.every(
                (s) =>
                  s.type !== AST_NODE_TYPES.ExpressionStatement ||
                  !s.expression ||
                  !sourceCode.getText(s.expression).includes(`${elementClassName}.define()`),
              ),
          )
        ) {
          context.report({
            node: classDeclaration.body,
            messageId: 'angularMissingDefine',
            data: { symbol: elementClassName },
            fix: (fixer) => {
              const startOfBody = classDeclaration.body.range[0] + 1;
              return fixer.insertTextBeforeRange(
                [startOfBody, startOfBody],
                `\n  static {\n    ${elementClassName}.define();\n  }\n\n`,
              );
            },
          });
        }

        // Add imports related to inputs and outputs properties
        if (publicProperties.length) {
          expectedAngularImports.add('Input').add('NgZone');
        }
        if (publicEvents.length) {
          expectedRxJsImports.add('fromEvent');
          expectedRxJsInteropImports.add('outputFromObservable');
          expectedAngularImports.add('type OutputRef');
        }

        // Add the private variables for the native element and the ngZone
        if (
          publicProperties.length ||
          publicMethods.length ||
          publicGetters.length ||
          publicEvents.length
        ) {
          expectedAngularImports.add('ElementRef').add('inject');
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.PropertyDefinition ||
                !n.value ||
                !context.sourceCode
                  .getText(n.value)
                  .replace(/[\n\s]+/g, '')
                  .startsWith('inject(ElementRef'),
            )
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularMissingElementRef',
              fix: (fixer) => {
                const endOfBody = classDeclaration.body.range[1] - 1;
                const genericType = classManifestDeclaration.classGenerics
                  ? `<${classManifestDeclaration.classGenerics.replace(/=.+/, '').trim()}>`
                  : '';
                return fixer.insertTextBeforeRange(
                  [endOfBody, endOfBody],
                  `  #element: ElementRef<${elementClassName}${genericType}> = inject(ElementRef<${elementClassName}${genericType}>);\n`,
                );
              },
            });
          }
          if (
            publicProperties.length &&
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.PropertyDefinition ||
                !n.value ||
                !context.sourceCode.getText(n.value).startsWith('inject(NgZone'),
            )
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularMissingNgZone',
              fix: (fixer) => {
                const endOfBody = classDeclaration.body.range[1] - 1;
                return fixer.insertTextBeforeRange(
                  [endOfBody, endOfBody],
                  `  #ngZone: NgZone = inject(NgZone);\n`,
                );
              },
            });
          }
        }

        // Add properties
        for (const member of publicProperties) {
          const propJSDoc = createJSDoc(member.description);
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.MethodDefinition ||
                n.kind !== 'set' ||
                context.sourceCode.getText(n.key) !== member.name ||
                !context.sourceCode.getText(n).includes('@Input('),
            )
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularMissingInput',
              data: { property: member.name },
              fix: (fixer) => {
                const endOfBody = classDeclaration.body.range[1] - 1;
                let input = '@Input(';
                if (member.type?.text === 'boolean') {
                  expectedCoreImports.add('booleanAttribute');
                  input += `{ transform: booleanAttribute }`;
                }
                if (member.type?.text === 'number') {
                  expectedAngularImports.add('numberAttribute');
                  input += `{ transform: numberAttribute }`;
                }
                input += `)`;

                const type = member.type?.text ?? 'any';
                const setterType = type.match(/(Sbb|HTML)[a-zA-Z]*Element/)
                  ? `string | ${type}`
                  : type;
                const typeCast = type === setterType ? '' : ` as ${type}`;
                return fixer.insertTextBeforeRange(
                  [endOfBody, endOfBody],
                  `
  ${propJSDoc ? `${propJSDoc}\n  ${input}` : input}
  public set ${member.name}(value: ${setterType}) {
    this.#ngZone.runOutsideAngular(() => (this.#element.nativeElement.${member.name} = value${typeCast}));
  }
  public get ${member.name}(): ${type} {
    return this.#element.nativeElement.${member.name};
  }\n`,
                );
              },
            });
          }

          // Documentation check
          const memberNode = classDeclaration.body.body.find(
            (n) =>
              n.type === AST_NODE_TYPES.MethodDefinition &&
              n.kind === 'set' &&
              context.sourceCode.getText(n.key) === member.name &&
              context.sourceCode.getText(n).includes('@Input('),
          );
          if (memberNode && propJSDoc) {
            addMissingJsDoc(context, memberNode, sourceCode, propJSDoc, member.name);
          }
        }

        // Add outputs
        for (const member of publicEvents) {
          const type = member.type?.text.replace(/\s+/g, '');
          const normalizedName = CAMEL_CASE_EVENTS_MAP[member.name] ?? member.name;
          const outputName = `${normalizedName}Output`;
          const outputRegex = new RegExp(
            `outputFromObservable(.*alias:.*'${normalizedName}'.*);`,
            's',
          );
          const eventJSDoc = createJSDoc(member.description);
          const isCamelCase = CAMEL_CASE_EVENTS_MAP[member.name];
          if (isCamelCase) {
            if (
              classDeclaration.body.body.every(
                (n) =>
                  n.type !== AST_NODE_TYPES.PropertyDefinition ||
                  context.sourceCode.getText(n.key) !== outputName,
              )
            ) {
              context.report({
                node: classDeclaration.body,
                messageId: 'angularMissingOutput',
                data: { property: member.name },
                fix: (fixer) => {
                  const endOfBody = classDeclaration.body.range[1] - 1;
                  return fixer.insertTextBeforeRange(
                    [endOfBody, endOfBody],
                    `
  ${eventJSDoc ? `${eventJSDoc}\n` : ''}  public ${outputName}: OutputRef<${type}> = outputFromObservable(fromEvent<${type}>(this.#element.nativeElement, '${member.name}'), { alias: '${normalizedName}' });\n`,
                  );
                },
              });
            }
          } else {
            expectedRxJsImports.add('NEVER');
            if (
              classDeclaration.body.body.every(
                (n) =>
                  n.type !== AST_NODE_TYPES.PropertyDefinition ||
                  !context.sourceCode.getText(n).match(outputRegex),
              )
            ) {
              context.report({
                node: classDeclaration.body,
                messageId: 'angularMissingOutput',
                data: { property: member.name },
                fix: (fixer) => {
                  const endOfBody = classDeclaration.body.range[1] - 1;

                  return fixer.insertTextBeforeRange(
                    [endOfBody, endOfBody],
                    `
  protected _${outputName}: OutputRef<${type}> = outputFromObservable<${type}>(NEVER, { alias: '${normalizedName}' });`,
                  );
                },
              });
            }
            if (
              classDeclaration.body.body.every(
                (n) =>
                  n.type !== AST_NODE_TYPES.PropertyDefinition ||
                  context.sourceCode.getText(n.key) !== outputName,
              )
            ) {
              expectedCoreImports.add('internalOutputFromObservable');
              context.report({
                node: classDeclaration.body,
                messageId: 'angularMissingOutput',
                data: { property: member.name },
                fix: (fixer) => {
                  const endOfBody = classDeclaration.body.range[1] - 1;
                  return fixer.insertTextBeforeRange(
                    [endOfBody, endOfBody],
                    `${eventJSDoc ? `\n  ${eventJSDoc}\n` : ''}  public ${outputName}: OutputRef<${type}> = internalOutputFromObservable(fromEvent<${type}>(this.#element.nativeElement, '${member.name}'));\n`,
                  );
                },
              });
            }
          }

          // Documentation check
          const eventNode = classDeclaration.body.body.find(
            (n) =>
              n.type === AST_NODE_TYPES.PropertyDefinition &&
              context.sourceCode.getText(n.key) === outputName,
          );
          if (eventNode && eventJSDoc) {
            addMissingJsDoc(context, eventNode, sourceCode, eventJSDoc, member.name);
          }

          // Check if output types are corresponding to manifest
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.PropertyDefinition ||
                context.sourceCode.getText(n.key) !== outputName ||
                !context.sourceCode.getText(n).replace(/\s+/g, '').includes(`fromEvent<${type}>`),
            ) ||
            (!isCamelCase &&
              classDeclaration.body.body.every(
                (n) =>
                  n.type !== AST_NODE_TYPES.PropertyDefinition ||
                  context.sourceCode.getText(n.key) !== `_${outputName}` ||
                  !context.sourceCode
                    .getText(n)
                    .replace(/\s+/g, '')
                    .includes(`outputFromObservable<${type}>`),
              ))
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularWrongOutputType',
              data: { property: member.name },
            });
          }

          // Check if type names are corresponding to manifest
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.PropertyDefinition ||
                context.sourceCode.getText(n.key) !== outputName ||
                !context.sourceCode
                  .getText(n)
                  .replace(/\s+/g, '')
                  .includes(`(this.#element.nativeElement,'${member.name}'`) ||
                (isCamelCase &&
                  !context.sourceCode
                    .getText(n)
                    .replace(/\s+/g, '')
                    .includes(`alias:'${normalizedName}'`)),
            ) ||
            (!isCamelCase &&
              classDeclaration.body.body.every(
                (n) =>
                  n.type !== AST_NODE_TYPES.PropertyDefinition ||
                  context.sourceCode.getText(n.key) !== `_${outputName}` ||
                  !context.sourceCode
                    .getText(n)
                    .replace(/\s+/g, '')
                    .includes(`alias:'${normalizedName}'`),
              ))
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularWrongOutputEventName',
              data: { property: member.name, expectedAlias: normalizedName },
            });
          }
        }

        // Add get method
        for (const member of publicGetters) {
          const getterJSDoc = createJSDoc(member.description);
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.MethodDefinition ||
                context.sourceCode.getText(n.key) !== member.name,
            )
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularMissingMethod',
              data: { method: member.name },
              fix: (fixer) => {
                const endOfBody = classDeclaration.body.range[1] - 1;
                return fixer.insertTextBeforeRange(
                  [endOfBody, endOfBody],
                  `
  ${getterJSDoc ? `${getterJSDoc}\n  ` : ''}public get ${member.name}(): ${member.type?.text ?? ``} {
    return this.#element.nativeElement.${member.name};
  }\n`,
                );
              },
            });
          }

          // Documentation check
          const getterNode = classDeclaration.body.body.find(
            (n) =>
              n.type === AST_NODE_TYPES.MethodDefinition &&
              context.sourceCode.getText(n.key) === member.name,
          );
          if (getterNode && getterJSDoc) {
            addMissingJsDoc(context, getterNode, sourceCode, getterJSDoc, member.name);
          }
        }

        // Add methods
        for (const member of publicMethods) {
          const methodJSDoc = createJSDoc(member.description);
          const disableAnyType =
            member.parameters?.some((param) => param.type?.text === 'any') ||
            member.return?.type?.text === 'any'
              ? '\n  // eslint-disable-next-line @typescript-eslint/no-explicit-any'
              : '';
          if (
            classDeclaration.body.body.every(
              (n) =>
                n.type !== AST_NODE_TYPES.MethodDefinition ||
                context.sourceCode.getText(n.key) !== member.name,
            )
          ) {
            context.report({
              node: classDeclaration.body,
              messageId: 'angularMissingMethod',
              data: { method: member.name },
              fix: (fixer) => {
                const endOfBody = classDeclaration.body.range[1] - 1;
                const methodParam = member.parameters
                  ?.map((e) => `${e.name}: ${e.type?.text}`)
                  .join(', ');
                const methodArguments = member.parameters?.map((param) => param.name).join(', ');
                return fixer.insertTextBeforeRange(
                  [endOfBody, endOfBody],
                  `  ${methodJSDoc ? `${methodJSDoc}` : ''}${disableAnyType}
  public ${member.name}(${methodParam ?? ``}): ${member.return?.type?.text ?? ``} {
    return this.#element.nativeElement.${member.name}(${methodArguments ?? ``});
  }\n`,
                );
              },
            });
          }

          // Documentation check
          const methodNode = classDeclaration.body.body.find(
            (n) =>
              n.type === AST_NODE_TYPES.MethodDefinition &&
              context.sourceCode.getText(n.key) === member.name,
          );
          if (methodNode && methodJSDoc) {
            const methodCurrentJSDoc = getLeadingJSDocBlockComment(sourceCode, methodNode);
            const methodAnyComment = getLeadingJSDocLineComment(sourceCode, methodNode);
            if (!methodCurrentJSDoc) {
              context.report({
                node: methodNode,
                messageId: 'angularMissingIncorrectJSDoc',
                data: { symbol: member.name },
                fix: (fixer) =>
                  fixer.insertTextBeforeRange(
                    methodAnyComment ? methodAnyComment!.range : methodNode.range,
                    `${methodJSDoc}\n  `,
                  ),
              });
            } else if (!methodCurrentJSDoc.value.includes(EXCLUDE_JSDOC_OVERRIDE)) {
              const methodFormattedJSDoc = formatComment(methodCurrentJSDoc.value);
              const currentFormattedJSDoc = formatComment(methodJSDoc);
              if (methodFormattedJSDoc !== currentFormattedJSDoc) {
                context.report({
                  node: methodNode,
                  messageId: 'angularMissingIncorrectJSDoc',
                  data: { symbol: member.name },
                  fix: (fixer) =>
                    fixer.replaceTextRange(
                      methodAnyComment ? methodAnyComment!.range : methodCurrentJSDoc.range,
                      `${methodJSDoc}\n`,
                    ),
                });
              }
            }
          }
        }

        // Add other imports
        const program = context.sourceCode.ast;
        const fullElementPath = relative(root, dirname(context.filename)).replace(
          'src/angular',
          'elements',
        );
        // Use the top-level module path (one level after 'elements'/'elements-experimental'),
        // unless the top-level folder has no index.ts – then keep two levels.
        const pathParts = fullElementPath.split('/');
        const srcPackage = pathParts[0].replace('elements', 'src/angular');
        const topLevelSrcPath = join(root, srcPackage, pathParts[1], 'index.ts');
        const elementPath = existsSync(topLevelSrcPath)
          ? pathParts.slice(0, 2).join('/')
          : pathParts.slice(0, 3).join('/');
        const elementImport = `@sbb-esta/lyne-${elementPath}.pure.js`;

        // Lyne element
        if (
          program.body.every(
            (n) =>
              n.type !== AST_NODE_TYPES.ImportDeclaration ||
              n.importKind !== 'value' ||
              n.source.value !== elementImport,
          )
        ) {
          const lastImport = program.body
            .filter((n) => n.type === AST_NODE_TYPES.ImportDeclaration)
            .at(-1)!;
          context.report({
            node: lastImport,
            messageId: 'angularMissingImport',
            data: { symbol: elementClassName },
            fix: (fixer) =>
              fixer.insertTextAfter(
                lastImport,
                `\nimport { ${elementClassName} } from '${elementImport}';`,
              ),
          });
        }

        // Angular imports
        const angularCoreImport = program.body.find(
          (n): n is TSESTree.ImportDeclaration =>
            n.type === AST_NODE_TYPES.ImportDeclaration && n.source.value === '@angular/core',
        );
        if (!angularCoreImport) {
          const imports = Array.from(expectedAngularImports).sort().join(', ');
          context.report({
            node: program,
            messageId: 'angularMissingImport',
            data: { symbol: imports },
            fix: (fixer) =>
              fixer.insertTextBefore(node, `\nimport { ${imports} } from '@angular/core';\n`),
          });
        } else {
          const existingImports = angularCoreImport.specifiers.map((s) =>
            (s as TSESTree.ImportSpecifier).importKind === 'type'
              ? `${(s as TSESTree.ImportSpecifier).importKind} ${((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name}`
              : ((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name,
          );
          const importsToAdd = Array.from(expectedAngularImports).filter(
            (importName) => !existingImports.includes(importName),
          );
          if (importsToAdd.length > 0) {
            const imports = importsToAdd.sort().join(', ');
            context.report({
              node: angularCoreImport,
              messageId: 'angularMissingImport',
              data: { symbol: imports },
              fix: (fixer) =>
                fixer.insertTextAfter(angularCoreImport.specifiers.at(-1)!, `, ${imports}`),
            });
          }
        }

        // Core imports
        if (expectedCoreImports.size > 0) {
          const coreImport = program.body.find(
            (n): n is TSESTree.ImportDeclaration =>
              n.type === AST_NODE_TYPES.ImportDeclaration &&
              n.source.value === '@sbb-esta/lyne-angular/core',
          );
          if (!coreImport) {
            const imports = Array.from(expectedCoreImports).sort().join(', ');
            const lastImport = program.body
              .filter((n) => n.type === AST_NODE_TYPES.ImportDeclaration)
              .at(-1)!;
            context.report({
              node: lastImport,
              messageId: 'angularMissingImport',
              data: { symbol: imports },
              fix: (fixer) =>
                fixer.insertTextBefore(
                  node,
                  `\nimport { ${imports} } from '@sbb-esta/lyne-angular/core';\n`,
                ),
            });
          } else {
            const existingImports = coreImport.specifiers.map(
              (spec) => ((spec as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name,
            );
            const importsToAdd = Array.from(expectedCoreImports).filter(
              (importName) => !existingImports.includes(importName),
            );
            if (importsToAdd.length > 0) {
              const imports = importsToAdd.sort().join(', ');
              context.report({
                node: coreImport,
                messageId: 'angularMissingImport',
                data: { symbol: imports },
                fix: (fixer) =>
                  fixer.insertTextAfter(coreImport.specifiers.at(-1)!, `, ${imports}`),
              });
            }
          }
        }

        // RxJs imports
        if (expectedRxJsImports.size > 0) {
          const rxjsCoreImport = program.body.find(
            (n): n is TSESTree.ImportDeclaration =>
              n.type === AST_NODE_TYPES.ImportDeclaration && n.source.value === 'rxjs',
          );
          if (!rxjsCoreImport) {
            const imports = Array.from(expectedRxJsImports).sort().join(', ');
            const lastImport = program.body
              .filter((n) => n.type === AST_NODE_TYPES.ImportDeclaration)
              .at(-1)!;
            context.report({
              node: program,
              messageId: 'rxJsMissingImport',
              data: { symbol: imports },
              fix: (fixer) =>
                fixer.insertTextBefore(lastImport, `\nimport { ${imports} } from 'rxjs';`),
            });
          } else {
            const existingImports = rxjsCoreImport.specifiers.map((s) =>
              (s as TSESTree.ImportSpecifier).importKind === 'type'
                ? `${(s as TSESTree.ImportSpecifier).importKind} ${((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name}`
                : ((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name,
            );
            const importsToAdd = Array.from(expectedRxJsImports).filter(
              (i) => !existingImports.includes(i),
            );
            if (importsToAdd.length > 0) {
              const imports = importsToAdd.sort().join(', ');
              context.report({
                node: rxjsCoreImport,
                messageId: 'rxJsMissingImport',
                data: { symbol: imports },
                fix: (fixer) =>
                  fixer.insertTextAfter(rxjsCoreImport.specifiers.at(-1)!, `, ${imports}`),
              });
            }
          }
        }

        // RxJs Interop imports
        if (expectedRxJsInteropImports.size > 0) {
          const rxjsInteropImport = program.body.find(
            (n): n is TSESTree.ImportDeclaration =>
              n.type === AST_NODE_TYPES.ImportDeclaration &&
              n.source.value === '@angular/core/rxjs-interop',
          );
          if (!rxjsInteropImport) {
            const imports = Array.from(expectedRxJsInteropImports).sort().join(', ');
            const lastImport = program.body
              .filter((n) => n.type === AST_NODE_TYPES.ImportDeclaration)
              .at(-1)!;
            context.report({
              node: program,
              messageId: 'rxJsInteropMissingImport',
              data: { symbol: imports },
              fix: (fixer) =>
                fixer.insertTextBefore(
                  lastImport,
                  `\nimport { ${imports} } from '@angular/core/rxjs-interop';`,
                ),
            });
          } else {
            const existingImports = rxjsInteropImport.specifiers.map((s) =>
              (s as TSESTree.ImportSpecifier).importKind === 'type'
                ? `${(s as TSESTree.ImportSpecifier).importKind} ${((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name}`
                : ((s as TSESTree.ImportSpecifier).imported as TSESTree.Identifier).name,
            );
            const importsToAdd = Array.from(expectedRxJsInteropImports).filter(
              (i) => !existingImports.includes(i),
            );
            if (importsToAdd.length > 0) {
              const imports = importsToAdd.sort().join(', ');
              context.report({
                node: rxjsInteropImport,
                messageId: 'rxJsInteropMissingImport',
                data: { symbol: imports },
                fix: (fixer) =>
                  fixer.insertTextAfter(rxjsInteropImport.specifiers.at(-1)!, `, ${imports}`),
              });
            }
          }
        }
      },
    };
  },
  meta: {
    docs: {
      description: 'Generate Angular code for Lyne elements.',
    },
    messages: {
      angularMissingImport: 'Missing import {{ symbol }}',
      rxJsMissingImport: 'Missing import {{ symbol }}',
      rxJsInteropMissingImport: 'Missing import {{ symbol }}',
      angularMissingDirective: 'Missing class for {{ className }}',
      angularMissingIncorrectJSDoc: 'Missing or incorrect JSDoc for {{ symbol }}',
      angularMissingDefine: 'Missing static define block for {{ symbol }}',
      angularMissingElementRef: 'Missing ElementRef property',
      angularMissingNgZone: 'Missing NgZone property',
      angularMissingInput: 'Missing input for property {{ property }}',
      angularMissingOutput: 'Missing output for property {{ property }}',
      angularMissingMethod: 'Missing output for method {{ method }}',
      angularWrongOutputType: 'Output type differs from manifest for event {{ property }}',
      angularWrongOutputEventName:
        'Output event name differs from manifest for event {{ property }} and expected alias {{ expectedAlias }}',
    },
    fixable: 'code',
    type: 'problem',
    schema: [],
  },
  defaultOptions: [],
});
