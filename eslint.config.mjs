import coreWebVitalsConfig from 'eslint-config-next/core-web-vitals';
import typescriptConfig from 'eslint-config-next/typescript';

const eslintConfig = [
  ...coreWebVitalsConfig,
  ...typescriptConfig,
  {
    ignores: [
      '.next/*',
      '.claude/*',
      'prisma/generated/*',
      'test-results/*',
      'playwright-report/*',
      'blob-report/*',
    ],
  },
];

export default eslintConfig;
