/**
 * The app version (package.json; release builds write the tag's version there first, scripts/set-version.mjs),
 * injected at build time by Vite (`define` in vite.config.ts).
 */
declare const __APP_VERSION__: string | undefined;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
