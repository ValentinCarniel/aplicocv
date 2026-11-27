/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTHOR_NAME?: string
  readonly VITE_AUTHOR_LINKEDIN?: string
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
