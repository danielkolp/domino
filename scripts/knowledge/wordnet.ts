/** Minimal WordNet 3.1 (dict files from the `wordnet-db` npm package) reader. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface Synset {
  offset: string;
  lemmas: string[];
  hyper: string[];
  hypo: string[];
  gloss: string;
}

export interface WordNet {
  synsets: Map<string, Synset>;
  /** lemma (lower-case, spaces) → synset offsets in sense order. */
  senses: Map<string, string[]>;
  /** lemma → SemCor tag count (sum over senses). */
  freq: Map<string, number>;
  /** `${offset}|${lemma}` → SemCor tag count for that exact sense. */
  senseFreq: Map<string, number>;
}

export function loadWordNet(dir: string): WordNet {
  const synsets = new Map<string, Synset>();
  const lines = readFileSync(resolve(dir, 'data.noun'), 'utf8').split('\n');
  for (const line of lines) {
    if (!line || line.startsWith('  ')) continue;
    const [head, gloss = ''] = line.split(' | ');
    const f = head.split(' ');
    const offset = f[0];
    const wCnt = parseInt(f[3], 16);
    const lemmas: string[] = [];
    let i = 4;
    for (let k = 0; k < wCnt; k++, i += 2) lemmas.push(f[i].replace(/\(.*\)$/, '').replace(/_/g, ' ').toLowerCase());
    const pCnt = parseInt(f[i++], 10);
    const hyper: string[] = [];
    const hypo: string[] = [];
    for (let k = 0; k < pCnt; k++, i += 4) {
      const sym = f[i];
      const off = f[i + 1];
      const pos = f[i + 2];
      if (pos !== 'n') continue;
      if (sym === '@' || sym === '@i') hyper.push(off);
      else if (sym === '~' || sym === '~i') hypo.push(off);
    }
    synsets.set(offset, { offset, lemmas, hyper, hypo, gloss: gloss.trim() });
  }
  const senses = new Map<string, string[]>();
  for (const line of readFileSync(resolve(dir, 'index.noun'), 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue;
    const f = line.split(' ');
    const lemma = f[0].replace(/_/g, ' ');
    const synCnt = parseInt(f[2], 10);
    const pCnt = parseInt(f[3], 10);
    const start = 4 + pCnt + 2;
    const offs = f.slice(start, start + synCnt);
    senses.set(lemma, offs);
  }
  const freq = new Map<string, number>();
  const senseFreq = new Map<string, number>();
  for (const line of readFileSync(resolve(dir, 'index.sense'), 'utf8').split('\n')) {
    if (!line) continue;
    const [sk, offset, , cnt] = line.split(' ');
    const m = /^(.+?)%1:/.exec(sk);
    if (!m) continue;
    const lemma = m[1].replace(/_/g, ' ').toLowerCase();
    freq.set(lemma, (freq.get(lemma) ?? 0) + Number(cnt));
    senseFreq.set(`${offset}|${lemma}`, Number(cnt));
  }
  return { synsets, senses, freq, senseFreq };
}

/** All descendants (hyponyms, transitively) of a synset, including itself. */
export function descendants(wn: WordNet, root: string): Synset[] {
  const seen = new Set<string>();
  const out: Synset[] = [];
  const stack = [root];
  while (stack.length) {
    const off = stack.pop()!;
    if (seen.has(off)) continue;
    seen.add(off);
    const s = wn.synsets.get(off);
    if (!s) continue;
    out.push(s);
    stack.push(...s.hypo);
  }
  return out;
}
