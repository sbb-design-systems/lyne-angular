import { BindingType } from '@angular/compiler';
import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';

import type { MigrationScope } from '../utils.cjs';

import { applyEdits, isStyleFile, isTypeScriptFile, visitScopedFiles } from './common.cjs';
import {
  createTemplateMigrationRule,
  decodeInlineTemplate,
  findInlineTemplates,
  toSourceEdit,
} from './template-migration.cjs';

/** A change within a piece of CSS; `offset` is relative to the visited CSS text. */
export interface StyleEdit {
  offset: number;
  length: number;
  insertion: string;
}

/** Where the visited CSS comes from. */
export interface StyleContext {
  filePath: string;
  /** `file`: stylesheet, `inline`: `styles` of `@Component`, `attribute`: `style` binding in a template. */
  kind: 'file' | 'inline' | 'attribute';
}

/**
 * Creates a rule which runs `collectEdits` on every piece of CSS in the workspace
 * (or in the given `scope` only):
 * - stylesheet files (`.css`, `.scss`, `.sass`, `.less`),
 * - inline styles (`@Component({ styles })`), as string or array of strings,
 * - `style` attributes and `[style]`, `[style.x]`, `[ngStyle]` bindings in templates
 *   (external and inline). Bindings are visited as source text, e.g. `{'color': 'var(--a)'}`.
 *
 * It is the shared foundation of the concrete style migrations, which only describe their edits.
 */
export function createStyleMigrationRule(
  collectEdits: (css: string, context: StyleContext) => StyleEdit[],
  scope?: MigrationScope,
): Rule {
  const cssFileRule: Rule = (tree: Tree, context: SchematicContext) => {
    visitScopedFiles(tree, scope, (filePath) => {
      const isStyle = isStyleFile(filePath);
      if (!isStyle) {
        return;
      }

      const original = tree.read(filePath)?.toString('utf-8');
      if (!original) {
        return;
      }

      let index = 0;
      const edits = collectEdits(original, { filePath, kind: 'file' }).map((edit) => ({
        ...edit,
        index: index++,
      }));

      const updated = applyEdits(original, edits);
      if (updated !== original) {
        tree.overwrite(filePath, updated);
        context.logger.info(`  → Updated styles in '${filePath}'.`);
      }
    });
  };

  const inlineCssRule: Rule = (tree: Tree, context: SchematicContext) => {
    visitScopedFiles(tree, scope, (filePath) => {
      const isStyle = isStyleFile(filePath);
      if (!isStyle && !isTypeScriptFile(filePath)) {
        return;
      }

      const original = tree.read(filePath)?.toString('utf-8');
      if (!original) {
        return;
      }

      const edits: { offset: number; length: number; insertion?: string; index: number }[] = [];
      let index = 0;

      for (const style of findInlineTemplates(filePath, original, 'styles')) {
        const decoded = decodeInlineTemplate(style.content, style.quote!);
        if (!decoded) {
          continue;
        }
        const inline = { ...style, quote: style.quote! };
        for (const edit of collectEdits(decoded.text, { filePath, kind: 'inline' })) {
          edits.push(
            toSourceEdit(
              { ...edit, offset: edit.offset + style.start, index: index++ },
              inline,
              decoded,
            ),
          );
        }
      }

      const updated = applyEdits(original, edits);
      if (updated !== original) {
        tree.overwrite(filePath, updated);
        context.logger.info(`  → Updated styles in '${filePath}'.`);
      }
    });
  };

  const templateRule = createTemplateMigrationRule((element, ctx) => {
    const spans = [
      ...element.attributes.filter((attribute) => attribute.name === 'style'),
      ...element.inputs.filter(
        (input) =>
          input.type === BindingType.Style || input.name === 'style' || input.name === 'ngStyle',
      ),
    ].flatMap((node) => (node.valueSpan ? [node.valueSpan] : []));

    for (const span of spans) {
      const start = span.start.offset;
      const css = ctx.content.slice(start, span.end.offset);
      for (const edit of collectEdits(css, { filePath: ctx.filePath, kind: 'attribute' })) {
        ctx.edits.push({
          ...edit,
          offset: ctx.baseOffset + start + edit.offset,
          index: ctx.nextIndex(),
        });
      }
    }
  }, scope);

  return chain([cssFileRule, inlineCssRule, templateRule]);
}
