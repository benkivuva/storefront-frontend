import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'nuxt',
    environmentOptions: {
      nuxt: {
        domEnvironment: 'happy-dom',
      },
    },
    setupFiles: ['./tests/setup.ts'],
    include: [
      'tests/components/**/*.spec.ts',
      'tests/composables/**/*.spec.ts',
      'tests/stores/**/*.spec.ts',
      'tests/utils/**/*.spec.ts',
    ],
    hookTimeout: 120_000,
    testTimeout: 120_000,
    fileParallelism: false,
    maxWorkers: 1,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: [
        'app/components/**/*.vue',
        'app/composables/**/*.ts',
        'app/stores/**/*.ts',
        'app/utils/**/*.ts',
      ],
      exclude: ['app/types/**'],
    },
  },
})
