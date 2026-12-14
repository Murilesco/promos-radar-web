import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

/** @type {import('eslint').Linter.Config[]} */
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { ignores: ['.next/**', 'out/**', 'node_modules/**', 'docs/**', '*.config.mjs', '.claude/**', 'ferramentas/**'] },
  {
    // `_` na frente = "intencionalmente não usado".
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      // Dia tirado de toISOString() é o dia em UTC: depois das 21h no Brasil já é amanhã. Use src/lib/datas.ts.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name=/^(slice|substring|substr)$/][callee.object.callee.property.name='toISOString']",
          message: 'Dia em UTC (vira o dia seguinte à noite). Use hoje()/diaLocal() de src/lib/datas.ts.',
        },
        {
          selector: "MemberExpression[computed=true][object.callee.property.name='split'][object.callee.object.callee.property.name='toISOString']",
          message: 'Dia em UTC (vira o dia seguinte à noite). Use hoje()/diaLocal() de src/lib/datas.ts.',
        },
      ],
    },
  },
]
export default eslintConfig
