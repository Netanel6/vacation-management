/// <reference types="vite/client" />

// Vuex 4 ships types that its package `exports` does not expose.
declare module "vuex" {
  export * from "vuex/types/index.d.ts";
}

declare module "@fontsource-variable/hanken-grotesk";
