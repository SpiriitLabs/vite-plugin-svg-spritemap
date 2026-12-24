/** @type {import('stylelint').Config} */
export default {
  // The second config orders declarations: position, layout, box model, typography, then visual
  extends: ['stylelint-config-standard-scss', 'stylelint-config-recess-order', 'stylelint-config-recommended-vue/scss'],
  plugins: ['stylelint-declaration-strict-value'],
  // A rule is switched off for a line only with the reason beside it
  reportDescriptionlessDisables: true,
  rules: {
    // BEM: block, block__element, block--modifier (kebab-case parts).
    // The scss rule, since the core one does not resolve `&__element` and `&--modifier`
    'selector-class-pattern': null,
    'scss/selector-class-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$',
      {
        resolveNestedSelectors: true,
        message: 'Expected the class to follow BEM in kebab-case: block, block__element, block--modifier',
      },
    ],
    'selector-max-id': 0,
    'max-nesting-depth': [
      2,
      {
        ignore: ['pseudo-classes'],
        ignoreAtRules: [
          'include',
          'media',
          'supports',
          'container',
        ],
      },
    ],
    'declaration-no-important': true,
    'value-keyword-case': [
      'lower',
      {
        ignoreProperties: ['--font-sans', '--font-mono'],
      },
    ],
    // A leading underscore marks a module-private Sass member
    'scss/dollar-variable-pattern': '^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$',
    'scss/at-function-pattern': '^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$',
    'scss/at-mixin-pattern': '^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$',
    'custom-property-empty-line-before': null,
    'scss/dollar-variable-empty-line-before': null,
    'at-rule-disallowed-list': [
      ['extend', 'import'],
      {
        message: rule => `${rule} is not allowed: use a mixin or @use`,
      },
    ],
    // Colours and stacking order come from tokens. A Sass variable passes (mixin parameters),
    // and so does a color-mix() whose colours are tokens or `transparent`
    'scale-unlimited/declaration-strict-value': [
      [
        '/color$/',
        'fill',
        'stroke',
        'z-index',
      ],
      {
        ignoreValues: [
          'currentcolor',
          'transparent',
          'inherit',
          'none',
          'auto',
          '/^color-mix\\(in [a-z-]+, (var\\(--[a-z0-9-]+\\)|transparent)( [\\d.]+%)?, (var\\(--[a-z0-9-]+\\)|transparent)( [\\d.]+%)?\\)$/',
        ],
        ignoreFunctions: false,
        disableFix: true,
        // eslint-disable-next-line no-template-curly-in-string -- Stylelint fills in these placeholders
        message: 'Expected a token for "${value}" of "${property}": add one to packages/plugin/src/devtools/styles/_tokens.scss',
      },
    ],
    // No literal colour anywhere, shorthands and gradients included: the token file is the one place that holds them
    'color-no-hex': [
      true,
      { message: 'Expected a colour token instead of a literal colour: add one to packages/plugin/src/devtools/styles/_tokens.scss' },
    ],
    'color-named': [
      'never',
      { message: 'Expected a colour token instead of a named colour: add one to packages/plugin/src/devtools/styles/_tokens.scss' },
    ],
    'function-disallowed-list': [
      [
        'rgb',
        'rgba',
        'hsl',
        'hsla',
        'hwb',
        'lab',
        'lch',
        'oklab',
        'oklch',
        'color',
      ],
      { message: 'Expected a colour token, or a color-mix() of tokens, instead of a colour function' },
    ],
    // Logical properties for margins, paddings and borders. Insets stay free: `left: 50%` with a translate, or a
    // position a script computes, must not flip in a right-to-left language
    'property-disallowed-list': [
      ['/^(margin|padding)-(top|right|bottom|left)$/', '/^border-(top|right|bottom|left)(-|$)/'],
      {
        message: property => `Expected a logical property instead of "${property}" (margin-inline-start, padding-block, border-block-end)`,
      },
    ],
    // Sizes and spacing come from the design in px and are written with rem-calc(). Border and outline widths stay in px
    'declaration-property-unit-disallowed-list': [
      {
        'font-size': ['px'],
        '/^(margin|padding|inset)/': ['px'],
        '/^(row-|column-)?gap$/': ['px'],
      },
      { message: 'Expected rem-calc() of the design\'s px value, written without its unit: rem-calc(16)' },
    ],
    // Shadows come from tokens too, or from a block's own property holding one (--card-shadow). A flat ring passes:
    // no offset, no blur, a token colour. A radius is a token, 0, a percentage, or rem-calc() of the design's value
    'declaration-property-value-allowed-list': [
      {
        'box-shadow': [
          'none',
          '/^var\\(--([a-z0-9-]+-)?shadow(-[a-z0-9-]+)?\\)$/',
          '/^\\$[a-z0-9-]+$/',
          '/^(inset )?0 0 0 \\S+ var\\(--[a-z0-9-]+\\)$/',
        ],
        '/^border(-[a-z]+)*-radius$/': ['/^((0|\\d+%|inherit|var\\(--([a-z0-9-]+-)?radius(-[a-z0-9-]+)?\\)|rem-calc\\([^)]*\\)|\\$[a-z0-9-]+)( (?!$)|$))+$/'],
      },
      { message: 'Expected a --shadow-* token for box-shadow, and --global-radius, --radius-full or rem-calc() for border-radius' },
    ],
  },
  overrides: [
    {
      files: ['packages/plugin/src/devtools/styles/_tokens.scss'],
      rules: { 'color-no-hex': null, 'color-named': null, 'function-disallowed-list': null },
    },
  ],
}
