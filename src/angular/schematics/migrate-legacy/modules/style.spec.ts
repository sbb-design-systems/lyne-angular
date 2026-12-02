import type { Rule } from '@angular-devkit/schematics';
import { chain } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import { createCssMigrationRule } from '../migrations/css-migration.cjs';
import { MigrateLegacyTestUtils } from '../test-utils.cjs';

import { STYLE_MIGRATIONS } from './style.cjs';

describe('sbb-style', () => {
  const defaultMigration: Rule = () => {
    const { css } = STYLE_MIGRATIONS;
    return chain([createCssMigrationRule(css)]);
  };

  const migrateCss = (css: string) => MigrateLegacyTestUtils.migrateCssFile(css, defaultMigration);

  describe('should migrate css vars', () => {
    it('example test', async () => {
      const result = await migrateCss('--sbb-example-a: 2');
      expect(result).toBe('--sbb-example-b: 2');
    });
  });
});
