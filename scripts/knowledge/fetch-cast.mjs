// CC0, Wikidata P161. Run after npm run build. Cache each successful batch for retries.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
const dir = '.cache/cast';
mkdirSync(dir, { recursive: true });
const file = readdirSync('dist/assets').find(f => /^archive-.*json$/.test(f));
const { entities } = JSON.parse(readFileSync('dist/assets/' + file));
const works = entities.filter(([, , type,, fame,, extra]) => (type === 'show' || type === 'film') && fame >= 4 && /^Q\d+$/.test(extra?.qid));
const ids = [...new Set(works.map(row => row[6].qid))].sort();
const people = new Map();
const cachedOnly = process.argv.includes('--cached');
for (let i = 0; i < ids.length; i += 300) {
  const query = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT DISTINCT ?work ?actor ?name ?count WHERE {
  VALUES ?work { ${ids.slice(i, i+300).map(q=>'wd:'+q).join(' ')} }
  ?work wdt:P161 ?actor .
  ?actor wdt:P31 wd:Q5 ; rdfs:label ?name ; wikibase:sitelinks ?count .
  FILTER(LANG(?name) = "en" && ?count >= 4)
}`;
  const cache = dir + '/' + createHash('sha256').update(query).digest('hex') + '.json';
  if (cachedOnly && !existsSync(cache)) continue;
  for (let n = 0; !existsSync(cache) && n < 4; n++) {
    await wait(n ? 45000 * n : 5000);
    try {
      const r = await fetch('https://qlever.dev/api/wikidata', {method:'POST',body:new URLSearchParams({query}),
        headers:{Accept:'application/sparql-results+json','User-Agent':'DominoTrivia/1.0 (CC0 film credits)'},signal:AbortSignal.timeout(60000)});
      if (!r.ok) throw Error(r.status + ' ' + (await r.text()).slice(0,140));
      const rows = (await r.json()).results.bindings;
      if (!rows.length) throw Error('Empty batch');
      writeFileSync(cache,JSON.stringify(rows));
    } catch (err) { console.error(err.message); }
  }
  if (!existsSync(cache)) throw Error('Run again later to resume at work ' + i);
  for (const { work, actor, name, count } of JSON.parse(readFileSync(cache))) {
    const id = Number(actor.value.split('/Q')[1]);
    const row = people.get(id) ?? [id,name.value,+count.value,[]];
    row[3].push(Number(work.value.split('/Q')[1]));
    people.set(id,row);
  }
  console.log(i,people.size);
}
if (!people.size) throw Error('No credits in cache');
// Direct P161 statements on https://www.wikidata.org/wiki/Q28429653
// include performers below the bulk query's minimum sitelink count.
for (const [id, name, count] of [
  [188492,'Seth MacFarlane',80], [262278,'Adrianne Palicki',40], [239328,'Penny Johnson Jerald',30],
  [316231,'Scott Grimes',31], [7175591,'Peter Macon',11], [513169,'Halston Sage',29],
  [40644990,'J. Lee',4], [572618,'Chad Coleman',31], [229036,'Jessica Szohr',41],
  [16236657,'Anne Winters',22], [51955088,'Mark Jackson',2],
]) {
  const row = people.get(id) ?? [id,name,count,[]];
  if (!row[3].includes(28429653)) row[3].push(28429653);
  people.set(id,row);
}
const out = [...people.values()].sort((a,b)=>a[0]-b[0]);
for (const row of out) row[3].sort((a,b)=>a-b);
console.log(new Set(out.flatMap(r=>r[3])).size,'titles',people.size,'people',out.reduce((n,r)=>n+r[3].length,0),'credits');
writeFileSync('src/knowledge/cast.json','[\n'+out.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n');
