export default defineNuxtConfig({

  modules: ['@nuxt/ui', '@pinia/nuxt', '@nuxt/eslint'],

  // Universal SSR. The catalog renders on the server; authenticated data
  // resolves on the client because the access token is memory-only.
  ssr: true,

  components: [{ path: '~/components', pathPrefix: false }],

  devtools: { enabled: false },

  app: {
    head: {
      htmlAttrs: { lang: 'en-KE' },
      titleTemplate: '%s · Storefront',
      meta: [
        { name: 'description', content: 'Everyday essentials from the Storefront.' },
        { name: 'format-detection', content: 'telephone=no' },
      ],
      link: [
        {
          rel: 'preload',
          href: '/fonts/InterVariable.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: 'anonymous',
        },
      ],
    },
  },

  css: ['~/assets/css/main.css'],

  colorMode: {
    preference: 'system',
    fallback: 'light',
    classSuffix: '',
    storageKey: 'storefront-theme',
    disableTransition: true,
  },

  ui: {
    colorMode: true,
  },

  runtimeConfig: {
    // Server-only: used by SSR public reads.
    apiBase: 'http://localhost:8080',
    public: {
      // Browser calls go directly to the Go API.
      apiBase: 'http://localhost:8080',
      // Used for canonical URLs and Open Graph metadata.
      siteUrl: 'http://localhost:3000',
      demoMode: false,
    },
  },
  compatibilityDate: '2026-12-07',

  typescript: {
    strict: true,
    typeCheck: true,
  },

  eslint: {
    config: {
      stylistic: true,
    },
  },
})
