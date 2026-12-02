import type { Graph } from './build';
import { REL } from './relations';
import type { DataModule } from './schema';
import { questionsFor } from '../engine/questions';

export interface Issue {
  level: 'error' | 'warn';
  msg: string;
}

/** Static checks on raw modules (before build): dangling ids, bad relations, type mismatches. */
export function checkModules(modules: DataModule[]): Issue[] {
  const issues: Issue[] = [];
  const ids = new Map<string, string>();
  for (const m of modules)
    for (const e of m.entities) {
      if (ids.has(e.id)) issues.push({ level: 'error', msg: `duplicate id ${e.id}` });
      ids.set(e.id, e.type);
    }
  for (const m of modules)
    for (const e of m.edges) {
      const def = REL[e.rel];
      if (!def) {
        issues.push({ level: 'error', msg: `unknown relation ${e.rel} (${e.s} -> ${e.o})` });
        continue;
      }
      const st = ids.get(e.s);
      const ot = ids.get(e.o);
      if (!st) issues.push({ level: 'error', msg: `unknown subject ${e.s} (${e.rel} ${e.o})` });
      if (!ot) issues.push({ level: 'error', msg: `unknown object ${e.o} (${e.s} ${e.rel})` });
      if (st && !def.subj.includes(st as never))
        issues.push({ level: 'error', msg: `${e.rel}: subject ${e.s} is ${st}, expected ${def.subj.join('/')}` });
      if (ot && !def.obj.includes(ot as never))
        issues.push({ level: 'error', msg: `${e.rel}: object ${e.o} is ${ot}, expected ${def.obj.join('/')}` });
    }
  return issues;
}

/** Graph-level checks: entities nobody can ask about, and entities that lead nowhere. */
export function checkGraph(g: Graph): Issue[] {
  const issues: Issue[] = [];
  for (const e of g.entities.values()) {
    const qs = questionsFor(g, e.id);
    if (qs.length === 0) issues.push({ level: 'warn', msg: `dead end: ${e.id} has no outgoing questions` });
  }
  return issues;
}
