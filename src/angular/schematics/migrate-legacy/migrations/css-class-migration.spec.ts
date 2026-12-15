import { describe, expect, it } from 'vitest';

import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { createCssClassMigrationRule } from './css-class-migration.cjs';

describe('sbb-css-class-migration', () => {
  const rule = createCssClassMigrationRule([
    { from: 'old', to: 'new' },
    { selector: 'sbb-button', from: 'only-button', to: 'renamed' },
  ]);
  const migrate = (html: string) => MigrateLegacyTestUtils.migrateHtmlFile(html, rule);

  it('should do nothing without migrations', async () => {
    const html = '<div class="old"></div>';
    expect(
      await MigrateLegacyTestUtils.migrateHtmlFile(html, createCssClassMigrationRule([])),
    ).toBe(html);
  });

  it('should rename static classes', async () => {
    expect(await migrate('<div class="a old  b"></div><i class="old"></i>')).toBe(
      '<div class="a new  b"></div><i class="new"></i>',
    );
  });

  it('should only rename whole class names', async () => {
    const html = '<div class="old-x x-old olds"></div>';
    expect(await migrate(html)).toBe(html);
  });

  it('should rename class bindings', async () => {
    expect(await migrate('<div [class.old]="a" [class.old-x]="b" [class.other]="old"></div>')).toBe(
      '<div [class.new]="a" [class.old-x]="b" [class.other]="old"></div>',
    );
  });

  it('should rename classes in string literals of [class] and [ngClass]', async () => {
    expect(
      await migrate(
        `<div [ngClass]="{ 'old': a, 'b old': c }" [class]="a ? 'old b' : ''" [ngClass]="old"></div>`,
      ),
    ).toBe(
      `<div [ngClass]="{ 'new': a, 'b new': c }" [class]="a ? 'new b' : ''" [ngClass]="old"></div>`,
    );
  });

  it('should respect the element selector', async () => {
    expect(
      await migrate(
        '<sbb-button class="only-button old"></sbb-button><div class="only-button"></div>',
      ),
    ).toBe('<sbb-button class="renamed new"></sbb-button><div class="only-button"></div>');
  });

  it('should ignore other attributes', async () => {
    const html = '<div title="old" id="old" [title]="\'old\'"></div>';
    expect(await migrate(html)).toBe(html);
  });

  it('should migrate inline templates', async () => {
    const result = await MigrateLegacyTestUtils.migrateTsFile(
      [
        "import { Component } from '@angular/core';",
        '@Component({ template: `<div class="old" [ngClass]="{ \\\'old\\\': a }"></div>` })',
        'class A {}',
      ].join('\n'),
      rule,
    );
    expect(result).toContain('class="new"');
    expect(result).toContain("{ \\'new\\': a }");
  });
});
