import coreWebVitalsConfig from 'eslint-config-next/core-web-vitals';
import typescriptConfig from 'eslint-config-next/typescript';

// Tailwind palette colors and color literals; app/globals.css is the only place that defines colors.
const rawColor =
  '/(^|[^a-z])(bg|text|border|ring|fill|stroke|from|via|to|outline|shadow|divide|decoration|accent|caret|placeholder)-((red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]|white|black|.(#|rgb|hsl|oklch))/';
const message = 'Use a color token from app/globals.css, such as text-success or bg-warning-muted.';

const eslintConfig = [
  ...coreWebVitalsConfig,
  ...typescriptConfig,
  {
    files: ['app/**/*.tsx', 'components/**/*.tsx', 'lib/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${rawColor}]`, message },
        { selector: `TemplateElement[value.raw=${rawColor}]`, message },
      ],
    },
  },
  { ignores: ['.next/*', '.claude/*', 'prisma/generated/*', 'test-results/*', 'playwright-report/*', 'blob-report/*'] },
];

export default eslintConfig;
