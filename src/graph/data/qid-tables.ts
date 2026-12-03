import manual from './qids.manual.json';
import snapshot from './qids.snapshot.json';
import { useQidTables, type QidTables } from './qids';

/** Loads the resolver's snapshot, with the hand-checked ids winning. Imported for its effect. */
const snap = snapshot as QidTables;
useQidTables({ ...snap, entities: { ...snap.entities, ...(manual as Record<string, string>) } });
