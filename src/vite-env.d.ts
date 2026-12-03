/// <reference types="vite/client" />

interface Window {
  /** The loading bar in index.html: jump to `reached` (0–1), then creep towards `creepTo` over `creepMs`. */
  __boot?: (reached: number, creepTo: number, creepMs: number) => void;
  /** Fill the loading bar and fade the loading screen out. */
  __bootDone?: () => void;
}

declare module 'virtual:archive-url' {
  /** Address of the prebuilt question archive (see vite.config.ts). */
  const url: string;
  export default url;
}
