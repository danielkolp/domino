declare const __BUILD__: string | undefined;

/** This build: package version and commit ("0.1.0+e40c451"). "dev" outside a Vite or test build. */
export const BUILD: string = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
