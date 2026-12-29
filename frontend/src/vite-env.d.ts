/// <reference types="vite/client" />

interface ImportMetaEnv {
  // the Nest server; empty = same origin as the page
  readonly VITE_API_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
