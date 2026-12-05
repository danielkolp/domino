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

interface ImportMetaEnv {
  /** Supabase project for "Report a missing answer" (see supabase/README.md). Unset: the feature is hidden. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public key (anon or publishable): it can only add reports. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_LIVE_LOOKUP?: string;
  /**
   * "1" turns on the Classic score boards (supabase/migrations/…_classic_scores.sql). Leave unset
   * until that migration is applied: until then Classic runs can't be added to any board.
   */
  readonly VITE_CLASSIC_BOARDS?: string;
}
