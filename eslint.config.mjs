import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: [
      'app/types/api.ts',
      'openapi/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'public/fonts/**',
    ],
  },
  {
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
)
