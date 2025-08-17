import js from '@eslint/js';
import typescript from '@typescript-eslint/eslint-plugin';
import parser from '@typescript-eslint/parser';
import jscpd from 'eslint-plugin-jscpd';

export default [
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      parser: parser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        project: './tsconfig.json'
      }
    },
    plugins: {
      '@typescript-eslint': typescript,
      'jscpd': jscpd
    },
    rules: {
      // Complexity enforcement from roadmap
      'complexity': ['error', { max: 10 }],
      
      // TypeScript rules
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/prefer-const': 'error',
      
      // DRY enforcement from roadmap
      'jscpd/no-duplicates': ['error', {
        threshold: 5,
        minLines: 3,
        minTokens: 25
      }],
      
      // ESM enforcement
      'prefer-const': 'error',
      'no-var': 'error'
    }
  }
];