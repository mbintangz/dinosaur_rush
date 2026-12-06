import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/logic/**/*.ts', 'office/src/data/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'three', message: 'Layer logic/data harus murni: jangan import three.' }] }],
      'no-restricted-globals': ['error', 'window', 'document'],
    },
  },
);
