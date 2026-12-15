import type {
  BreakpointMigration,
  CommentMigration,
  CssClassMigration,
  CssMigration,
  ModuleMigrations,
} from '../common.cjs';
import { createBreakpointMigrationRule } from '../migrations/breakpoint-migration.cjs';
import { createCssClassMigrationRule } from '../migrations/css-class-migration.cjs';

const comments: CommentMigration[] = [
  { cssSymbol: '--sbb-font-bold', message: 'FIXME: Also add `font-weight: bold`.' },
  { cssSymbol: '--sbb-font-light', message: 'FIXME: Also add `font-weight: 300`.' },
  {
    cssSymbol: '--sbb-font-thin',
    message: 'FIXME: Thin font is not supported in Lyne. Add `font-weight: 300` instead.',
  },
  { cssSymbol: '--sbb-scaling-factor', message: 'FIXME: This variable does not exist in Lyne.' },
  ...[
    '.sbb-text-scaled',
    '.sbb-copy',
    '.sbb-text-lead',
    '.sbb-clean-list',
    '.sbb-focused',
    '.sbb-readonly',
    '.sbb-form-field-invalid',
    '.sbb-fieldset',
    '.sbb-button-reset',
    '.sbb-button-reset-frameless',
  ].map((selector) => ({
    selector,
    message: `FIXME: CSS class ${selector} does not exist in Lyne.`,
  })),
  {
    selector: '.sbb-link-group',
    message: 'FIXME: This class does not exist in Lyne. Use sbb-link-list component.',
  },
  {
    selector: '.sbb-table-wrapper',
    message: 'FIXME: This class does not exist in Lyne. Use sbb-table-wrapper component.',
  },
];

const css: CssMigration[] = [
  { from: '--sbb-color-aluminum', to: '--sbb-color-aluminium' },
  {
    from: '--sbb-color-cloud-alpha10',
    to: 'color-mix(in srgb, var(--sbb-color-cloud) 10%, transparent)',
  },
  {
    from: '--sbb-color-red-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-red) 40%, transparent)',
  },
  {
    from: '--sbb-color-silver-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-silver) 40%, transparent)',
  },
  {
    from: '--sbb-color-storm-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-storm) 40%, transparent)',
  },
  {
    from: '--sbb-color-iron-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-iron) 40%, transparent)',
  },
  {
    from: '--sbb-color-iron-alpha50',
    to: 'color-mix(in srgb, var(--sbb-color-iron) 50%, transparent)',
  },
  {
    from: '--sbb-color-white-alpha50',
    to: 'color-mix(in srgb, var(--sbb-color-white) 50%, transparent)',
  },
  {
    from: '--sbb-color-white-alpha70',
    to: 'color-mix(in srgb, var(--sbb-color-white) 70%, transparent)',
  },
  { from: '--sbb-color-grey', to: '--sbb-color-granite' },
  { from: '--sbb-color-grey-medium', to: '--sbb-color-smoke' },
  { from: '--sbb-color-background', to: '--sbb-background-color-1' },
  { from: '--sbb-color-call-to-action', to: '--sbb-color-primary' },
  { from: '--sbb-color-call-to-action-hover', to: '--sbb-color-primary125' },
  { from: '--sbb-color-text', to: '--sbb-font-color-default' },
  { from: '--sbb-color-weak-accent', to: '--sbb-color-granite', theme: 'standard' },
  { from: '--sbb-color-weak-accent', to: '--sbb-color-iron', theme: 'lean' },
  { from: '--sbb-color-red_dark-mode', to: '--sbb-color-primary85' },
  {
    from: '--sbb-color-milk-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-milk) 40%, transparent)',
  },
  {
    from: '--sbb-color-white-alpha15',
    to: 'color-mix(in srgb, var(--sbb-color-white) 15%, transparent)',
  },
  {
    from: '--sbb-color-black-alpha50',
    to: 'color-mix(in srgb, var(--sbb-color-black) 50%, transparent)',
  },
  {
    from: '--sbb-color-cement-alpha40',
    to: 'color-mix(in srgb, var(--sbb-color-cement) 40%, transparent)',
  },
  {
    from: '--sbb-color-black-alpha70',
    to: 'color-mix(in srgb, var(--sbb-color-black) 70%, transparent)',
  },
  { from: '--sbb-font-roman', to: '--sbb-font-family' },
  { from: '--sbb-font-bold', to: '--sbb-font-family' },
  { from: '--sbb-font-light', to: '--sbb-font-family' },
  { from: '--sbb-font-thin', to: '--sbb-font-family' },
  { from: '--sbb-border-radius', to: '--sbb-border-radius-1x' },
  { from: '--sbb-border-width', to: '--sbb-border-width-2x' },
  { from: '--sbb-border-width-negative', to: 'calc(var(--sbb-border-width-2x) * -1)' },
  { from: '--sbb-border-width-thin', to: '--sbb-border-width-1x' },
  { from: '--sbb-border-width-thin-negative', to: 'calc(var(--sbb-border-width-1x) * -1)' },
  { from: '--sbb-font-size-constant', to: '--sbb-typo-scale-default' },
  { from: '--sbb-font-size', to: '--sbb-text-font-size-m' },
  { from: '--sbb-line-height-constant', to: '--sbb-typo-line-height-text' },
  { from: '--sbb-line-height', to: '--sbb-typo-line-height-text' },
  { from: '--sbb-line-height-root', to: '--sbb-typo-line-height-text' },
  { from: '--sbb-font-size-small', to: '--sbb-text-font-size-s' },
  { from: '--sbb-line-height-small', to: '--sbb-typo-line-height-text' },
  { from: '--sbb-line-height-medium', to: '--sbb-typo-line-height-text' },
  { from: '--sbb-font-size-large', to: '--sbb-text-font-size-l' },
  { from: '--sbb-divider-thin', to: '--sbb-spacing-fixed-2x', theme: 'standard' },
  { from: '--sbb-divider-thin', to: '--sbb-spacing-fixed-1x', theme: 'lean' },
  { from: '--sbb-divider-small', to: '--sbb-spacing-fixed-6x', theme: 'standard' },
  { from: '--sbb-divider-small', to: '--sbb-spacing-fixed-2x', theme: 'lean' },
  { from: '--sbb-divider-medium', to: '--sbb-spacing-fixed-9x', theme: 'standard' },
  { from: '--sbb-divider-medium', to: '--sbb-spacing-fixed-4x', theme: 'lean' },
  { from: '--sbb-divider-big', to: '--sbb-spacing-fixed-12x', theme: 'standard' },
  { from: '--sbb-divider-big', to: '--sbb-spacing-fixed-6x', theme: 'lean' },
  { from: '--sbb-transition-duration-fast', to: '--sbb-animation-duration-4x' },
  { from: '--sbb-transition-duration-default', to: '--sbb-animation-duration-6x' },
  { from: '--sbb-transition-duration-slow', to: '--sbb-animation-duration-12x' },
  { from: '--sbb-transition-timing-fast-start', to: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  { from: '--sbb-transition-timing-default', to: '--sbb-animation-easing' },
  {
    from: '--sbb-transition-default',
    to: 'var(--sbb-animation-duration-6x) var(--sbb-animation-easing)',
  },
  { from: '@sbb-esta/angular', to: '@sbb-esta/lyne-elements' },
];

const cssClasses: CssClassMigration[] = [{ from: 'sbb-input-element', to: 'sbb-input' }];

// Old breakpoints are snapped to the nearest new one.
const breakpoints: BreakpointMigration[] = [
  { name: 'mobile', variable: 'sizeBreakpointMobilePortrait', to: 'small' },
  { name: 'mobilePortrait', variable: 'sizeBreakpointMobilePortrait', to: 'small' },
  { name: 'mobileLandscape', variable: 'sizeBreakpointMobileLandscape', to: 'small' },
  { name: 'tablet', variable: 'sizeBreakpointTabletPortrait', to: 'small' },
  { name: 'tabletPortrait', variable: 'sizeBreakpointTabletPortrait', to: 'small' },
  { name: 'tabletLandscape', variable: 'sizeBreakpointTabletLandscape', to: 'small' },
  { name: 'desktop', variable: 'sizeBreakpointDesktop', to: 'large' },
  { name: 'desktopLarge', variable: 'sizeBreakpointDesktopLarge', to: 'ultra' },
  { name: 'desktop2k', variable: 'sizeBreakpointDesktop2k', to: 'ultra' },
  { name: 'desktopMaxWidth', variable: 'sizeBreakpointDesktopMaxWidth', to: 'ultra' },
  { name: 'desktop4k', variable: 'sizeBreakpointDesktop4k', to: 'ultra' },
  { name: 'desktop5k', variable: 'sizeBreakpointDesktop5k', to: 'ultra' },
];

export const STYLE_MIGRATIONS: Partial<ModuleMigrations> = {
  comments,
  css,
  customRules: [
    (scope) => createCssClassMigrationRule(cssClasses, scope),
    (scope) => createBreakpointMigrationRule(breakpoints, scope),
  ],
};
