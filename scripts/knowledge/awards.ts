/** Rebuild from DLu/oscar_data's tab-separated oscars.csv. See public/data-sources.txt. */
import { readFileSync, writeFileSync } from 'node:fs';
import { key } from '../../src/engine/normalize';
import { getGraph } from '../../src/graph';

const g = getGraph();
const rows = readFileSync(process.argv[2] ?? '.cache/oscars.csv', 'utf8').split(/\r?\n/);
const awards = [];
for (const row of rows) {
  const [ceremony, , group, category, , film, , , name, imdb, winner, role] = row.split('\t');
  if (group !== 'Acting' || +ceremony < 67 || +ceremony > 98) continue;
  const candidates = (g.alias.get(key(name)) ?? []).map(id => g.entities.get(id)!)
    .filter(e => e.type === 'person' && !e.id.startsWith('oscar_'));
  const matches = candidates.filter(e => key(e.name) === key(name));
  const actors = candidates.filter(e => e.domain === 'film' || e.kinds?.includes('actor'));
  const actor = matches.length === 1 ? matches[0] : actors.length === 1 ? actors[0] : null;
  const label = (category.includes('SUPPORTING') ? 'Supporting ' : '') + (category.startsWith('ACTRESS') ? 'Actress' : 'Actor');
  if (!name || !film || !role || !/^nm\d+$/.test(imdb)) throw new Error(row);
  awards.push([+ceremony + 1928, label, actor?.id ?? 'oscar_' + imdb, name, film, role, winner === 'True' ? 1 : 0]);
}
if (awards.length !== 640) throw new Error('Incomplete acting nominations');
console.log('Added names', [...new Set(awards.filter(a => String(a[2]).startsWith('oscar_')).map(a => a[3]))]);
writeFileSync('src/knowledge/acting.json', '[\n' + awards.map(row => JSON.stringify(row)).join(',\n') + '\n]\n');
