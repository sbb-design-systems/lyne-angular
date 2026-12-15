import { BindingType } from '@angular/compiler';
import type { Rule } from '@angular-devkit/schematics';
import { noop } from '@angular-devkit/schematics';

import type { MigrationScope } from '../../utils.cjs';
import type { CssClassMigration } from '../common.cjs';
import {
  createTemplateMigrationRule,
  elementMatches,
  parseSelector,
} from '../template-migration.cjs';

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Creates a rule which renames CSS classes in templates (external and inline). Supported usages:
 * - static `class="a b"`,
 * - `[class.a]="cond"`,
 * - class names within string literals of `[class]` and `[ngClass]` bindings,
 *   e.g. `[ngClass]="{ 'a': cond }"` or `[ngClass]="cond ? 'a b' : ''"`.
 *
 * Only whole class names are replaced: `a` does not touch `a-b`.
 */
export function createCssClassMigrationRule(
  migrations?: CssClassMigration[],
  scope?: MigrationScope,
): Rule {
  if (!migrations || migrations.length === 0) {
    return noop();
  }

  const parsed = migrations.map((migration) => ({
    ...migration,
    selector: parseSelector(migration.selector ?? '*'),
    // A class name ends at whitespace, quotes or the end of the text.
    token: new RegExp(`(?<![\\w-])${escapeRegExp(migration.from)}(?![\\w-])`, 'g'),
  }));

  return createTemplateMigrationRule((element, ctx) => {
    const active = parsed.filter(({ selector }) => elementMatches(element, selector));
    if (!active.length) {
      return;
    }

    const queue = (offset: number, length: number, insertion: string): void => {
      ctx.edits.push({
        offset: ctx.baseOffset + offset,
        length,
        insertion,
        index: ctx.nextIndex(),
      });
    };

    const renameTokens = (text: string, start: number, quotedOnly: boolean): void => {
      for (const { token, to } of active) {
        const segments = quotedOnly
          ? [...text.matchAll(/'[^']*'|"[^"]*"/g)].map((m) => ({ text: m[0], at: m.index }))
          : [{ text, at: 0 }];
        for (const segment of segments) {
          for (const match of segment.text.matchAll(token)) {
            queue(start + segment.at + match.index, match[0].length, to);
          }
        }
      }
    };

    for (const attribute of element.attributes) {
      if (attribute.name === 'class' && attribute.valueSpan) {
        const start = attribute.valueSpan.start.offset;
        renameTokens(ctx.content.slice(start, attribute.valueSpan.end.offset), start, false);
      }
    }

    for (const input of element.inputs) {
      const start = input.sourceSpan.start.offset;
      if (input.type === BindingType.Class) {
        const source = ctx.content.slice(start, input.sourceSpan.end.offset);
        for (const { from, to } of active) {
          const index = source.indexOf(`class.${from}`);
          const end = index + 'class.'.length + from.length;
          if (index >= 0 && !/[\w-]/.test(source[end] ?? '')) {
            queue(start + index + 'class.'.length, from.length, to);
          }
        }
      } else if ((input.name === 'class' || input.name === 'ngClass') && input.valueSpan) {
        const valueStart = input.valueSpan.start.offset;
        renameTokens(ctx.content.slice(valueStart, input.valueSpan.end.offset), valueStart, true);
      }
    }
  }, scope);
}
