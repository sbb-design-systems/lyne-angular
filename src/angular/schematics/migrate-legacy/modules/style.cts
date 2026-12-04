import type { CssMigration, ModuleMigrations } from '../common.cjs';

const css: CssMigration[] = [
  { from: '@sbb-esta/angular', to: '@sbb-esta/lyne-elements' },
  { from: '--sbb-example-a', to: '--sbb-example-b' },
];

export const STYLE_MIGRATIONS: Partial<ModuleMigrations> = {
  css,
};
