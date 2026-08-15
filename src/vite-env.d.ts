/// <reference types="vite/client" />

/**
 * Typed demo configuration.
 *
 * Without this, `import.meta.env` is untyped and src/config/app.ts fails to
 * compile. Declaring the variables individually also means a typo in a name is
 * caught at build time rather than showing up as a role button that silently
 * never renders.
 */
interface ImportMetaEnv {
  readonly VITE_ORG_NAME?: string;
  readonly VITE_ORG_DEPARTMENT?: string;
  readonly VITE_PRODUCT_NAME?: string;
  readonly VITE_STAFF_EMAIL_DOMAIN?: string;

  readonly VITE_DEMO_MODE?: string;
  readonly VITE_DEMO_STUDENT_EMAIL?: string;
  readonly VITE_DEMO_STUDENT_PASSWORD?: string;
  readonly VITE_DEMO_FACULTY_EMAIL?: string;
  readonly VITE_DEMO_FACULTY_PASSWORD?: string;
  readonly VITE_DEMO_MANAGER_EMAIL?: string;
  readonly VITE_DEMO_MANAGER_PASSWORD?: string;
  readonly VITE_DEMO_ADMIN_EMAIL?: string;
  readonly VITE_DEMO_ADMIN_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
