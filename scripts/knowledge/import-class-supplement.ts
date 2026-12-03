import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WD, type WdRow } from '../../src/knowledge/index';

interface ClassSnapshot {
  entities: [qid: string, label: string, type: string, domain: string, sitelinks: number, aliases: string][];
  memberOf: [qid: string, category: string][];
}

// These imports use the same category definitions as the existing banks.
// Occupation claims alone are too broad for a professional footballer clue.
const categories: Record<string, string> = {
  video_game: 'video_game', board_game: 'board_game', card_game: 'card_game',
  sports_venue: 'sports_venue', film: 'film', fictional_character: 'fictional_character',
  mountain: 'mountain', island: 'island', car_maker: 'car_maker',
  woman: 'woman', dog_breed: 'dog_breed', football_player: 'footballer',
};
const reviewedFootballers = new Set(['Q483309', 'Q165772', 'Q19509544', 'Q151025', 'Q54105', 'Q48568974']);
const exclusions = new Set(['Q2918660']); // Duolingo is a language-learning app.
const input = process.argv[2];
if (!input) throw new Error('Usage: tsx scripts/knowledge/import-class-supplement.ts <classes.snapshot.json>');
const snapshot = JSON.parse(readFileSync(input, 'utf8')) as ClassSnapshot;
const items = new Map(snapshot.entities.map((row) => [row[0], row]));
const prior = new Map(Object.values(categories).map((category) => [category, new Set(WD[category].map(([id]) => id))]));
const supplement: Record<string, WdRow[]> = {};

for (const [qid, group] of snapshot.memberOf) {
  const category = categories[group];
  const source = items.get(qid);
  if (!category || !source || exclusions.has(qid)) continue;
  if (group === 'football_player' && !reviewedFootballers.has(qid)) continue;
  const id = Number(qid.slice(1));
  const have = prior.get(category)!;
  if (have.has(id)) continue;
  have.add(id);
  const [, label, , , sitelinks, aliases] = source;
  const names = aliases.split('|').filter((name) => name && name.length <= 60 && name !== label);
  (supplement[category] ??= []).push([id, label, sitelinks, names, {}]);
}

const output = fileURLToPath(new URL('../../src/knowledge/class-supplement.json', import.meta.url));
writeFileSync(output, JSON.stringify(supplement) + '\n');
console.log(Object.fromEntries(Object.entries(supplement).map(([category, rows]) => [category, rows.length])));
