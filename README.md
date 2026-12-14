# DOMINO

[Play Domino](https://danielkolp.github.io/domino/) · [Archive sources](public/data-sources.txt)

A trivia roguelike where every answer tips over the next question. **Rarer answers score more.** Each clue shows the range of points its archive can pay, including your active multiplier. A common answer keeps the chain going. A deep cut can earn 100 points before bonuses.

```
Name a European country.                → Germany
Name a German car manufacturer.          → Porsche
Who founded Porsche?                     → Ferdinand Porsche
In which historical empire was he born?  → Austria-Hungary
Name a treaty that carved it up.         → Treaty of Trianon
Which country gained Transylvania?       → Romania
Name an engineer born in Romania.        → Henri Coandă
```

The game generates questions from an open-data knowledge graph and adds written, source-linked clues for specific topics.

| Source | What it supplies |
|---|---|
| [Wikidata](https://www.wikidata.org/) (CC0) | ~120 categories (footballers, actors, video games, films, stadiums, companies, dishes …), their members' aliases, and facts: nationality, clubs, cast, director, developer, genre, country, manufacturer … |
| [WordNet 3.1](https://wordnet.princeton.edu/) + [ConceptNet 5.7](https://conceptnet.io/) | everyday nouns and their taxonomy ("type of road vehicle", "fruit", "tool"), synonyms accepted as aliases |
| GeoNames, OpenFootball, Nobel Prize Outreach | cities and countries, World Cup lineups, laureates |
| [Academy Awards records](https://github.com/DLu/oscar_data), [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) | acting nominees, winners and roles from 1995–2026 ceremonies, champion titles and class tags in patch 16.23 |
| Curated modules | hand-checked links for history, science, literature, art, language … |
| Live Wikidata lookup | answers the bundled archive has never heard of (see *Validation*) |

In Classic you start with three lives, or one on Deathwish. Each wrong answer costs a life. An unverified guess costs no lives. The game ends when you lose your last life or exhaust a chain.

## Check an answer

After a run, select **Explore answers & points**. Use the arrows to revisit any clue, including skipped questions. Search names and aliases, then expand a row for the explanation and any linked record. The book puts your answers first, including ones verified during play. For open questions it lists the bundled answers and accepted additions from this run. New answers can still qualify online.

Rarity compares an answer's fame with the other answers to that clue. The archive estimates fame using reference coverage and curated rankings. Ties split the difference. Clues with fewer than five archive entries usually pay 10 points. The results tiles show the score after bonuses. The answer book lists the base points.

Run `npm run report:answers` to regenerate the searchable source data as two compressed JSON Lines files in `.cache/catalog/`. Join each entry in `questions.jsonl.gz` to `names.jsonl.gz` by answer ID. The export includes directed relationships, clue-specific aliases, approved answers, source references and flags for online and football-roster verification. The full paged football index lives in `public/data/football-roster/`. Spelling tolerance, ambiguous surnames and partial matches are evaluated at play time.

The acting import uses `npx tsx scripts/knowledge/awards.ts path/to/oscars.csv`. After building, `node scripts/knowledge/fetch-cast.mjs` resumes Wikidata cast queries from the local cache. The checked-in snapshot covers 971 works. The script waits between queries and retains completed batches when the public endpoint is busy.

Choose **Start run** to pick a topic, a difficulty and **One** or **Several** answers per
question. In *Several* mode a question asks for a list ("Name 3 footballers.", "Name 4
Brazilian footballers.", "Name 7 women."): every correct answer counts, in any order, and the
clock grows with the number of answers. **Crazy** asks for a crowd every question ("Name 20
women.", "Name 50 common male first names."): 10 at first on Medium, rising to 50, with 20 s
plus 6 s per answer on the clock. Easy, Medium, Hard, Expert and Deathwish change
which clues the game asks. All five modes use the same clock, starting at 60 seconds
for one answer. The daily challenge uses the Medium clue profile.

---

## Run it

```powershell
npm install
npm run dev            # game at http://localhost:5173 (no server, no API key)
npm test               # vitest: matcher, engine determinism, graph integrity, oracle
npm run graph:report   # archive stats + 2,000 simulated runs (--runs=N, --verbose)
npm run server         # optional HTTP API on :8787 (see below)
npm run sim            # print oracle-player chains to eyeball question quality
npm run data:knowledge # re-download the Wikidata snapshot (network, ~30 min; resumable)
npm run data:lexicon -- <wordnet-dict> <conceptnet-en.tsv>   # rebuild the WordNet/ConceptNet lexicon
npm run data:wikidata  # refresh the older curated Wikidata snapshot (rarely needed)
```

`npx tsx scripts/difficulty-probe.ts` prints a histogram of question difficulty
with random samples from each band.

## Map

```
src/
  graph/            the archive
    schema.ts       Entity / Edge / DataModule types
    dsl.ts          entities(), links(), facts(): compact data authoring
    data/*.ts       curated modules, one per domain
    data/wikidata.* CC0 snapshot + merge rules (curated always wins)
    data/knowledge.ts  merges the big Wikidata/WordNet snapshot: hubs, aliases, facets → edges
    relations.ts    every relation: question templates, closedness, explanations
    build.ts        indexes, derived edges, alias keys, common-noun casing
    validate.ts     dangling ids, type mismatches, dead ends
  engine/           pure TypeScript, no DOM, no timers
    normalize.ts    answer keys: case, diacritics, soccer=football, UK/US spelling, plurals, aliases
    matcher.ts      judge(): accept / wrong / duplicate / unverified / empty
    verify.ts       live Wikidata check for answers the archive lacks
    plural.ts       "Name a footballer" → "Name 3 footballers" for Several mode
    questions.ts    questionsFor(node): every question the graph can ask
    selector.ts     difficulty model + question picker with lookahead
    game.ts         run state machine (start → submit/timeout → over)
    daily.ts        daily seed and number (#001 = 2026-12-01)
    share.ts        spoiler-free scorecard
    source.ts       QuestionSource interface (local graph today, remote later)
  knowledge/        shipped snapshots: wd/*.json (Wikidata), lexicon.json (WordNet + ConceptNet), spec.ts (what to fetch)
  config/difficulty.ts  tiers, timers, quality floors and every tuning constant
  ui/ audio/ state/ styles/   presentation (React, Framer Motion, Three)
server/index.ts     dependency-free Node HTTP API + optional LLM phrasing
scripts/            graph report, chain simulator, knowledge fetch + lexicon build
tests/              vitest suites
```

## How questions are made

Each relation in `relations.ts` defines:

- a forward template ("Who founded *X*?");
- an inverse template ("Name a company founded by *Y*."), which can be split into
  groups ("Name a *physicist* born in Ulm.", "Name a *German car manufacturer*.");
- a base difficulty;
- **closedness**: whether the archive's list is complete enough to prove an
  answer wrong;
- a one-line explanation shown after the run.

`facts()` rows can also carry hand-written, edge-specific questions ("Which
country gained Transylvania under the Treaty of Trianon?"). These always have a
single answer.

**Category questions** ("Name a footballer.") come from hubs: every Wikidata category
(and every WordNet/ConceptNet noun class) is a hub whose members are all valid answers,
so the answer set is thousands long, not a handful. **Facet questions** ("Name a Brazilian
footballer.", "Name a footballer who played for Santos.", "Name a film directed by Nolan.")
come from the facts attached to entities: nationality, club, cast, developer, genre,
country, manufacturer and so on.

The next question is linked to your answer in two ways:

- a question about the answer itself ("Which club did Pelé play for?"), or
- a **sibling** question about something the answer is linked to, which always contains
  the answer in its own answer set: after Pelé, "Name a Brazilian footballer." Siblings
  must stay in the answer's own topic.

When an answer has nothing left to ask, the chain pivots in stages: related facts, then
explicitly related topic hubs (footballer ↔ football club ↔ stadium), then earlier
subjects. A pivot never jumps to an unrelated domain while a related one exists.

What the picker will not ask:

- the same prompt twice in a run, or about the same subject twice while a fresh one exists;
- anything whose answer is named in the question, or in the previous two questions
  ("What is the opposite of luge?" → *skeleton* → "the opposite of skeleton?");
- a question nobody could brainstorm: its best-known valid answer must be reasonably
  famous (`QUALITY.answerFame`), and one-answer riddles must be about very famous things;
- a fourth question in a row about countries, treaties or the same topic hub.

Edges the build derives automatically:

- borders are made symmetric;
- a capital is a city in its country;
- a birth city implies the birth country;
- a headquarters city implies the headquarters country.

## Validation (`engine/matcher.ts`)

Validation is deterministic and conservative; it only ends a run when the archive can
*prove* an answer wrong. The steps, in order:

1. **Exact.** An exact key match against any name or alias of an open answer. Keys fold
   case, accents (`ê`, `ø`, `ł`, `ß`, `Æ`), punctuation and apostrophes, `&`/`and`,
   roman/arabic numerals, `St`/`Mt`, `+`/`#` (so C++ ≠ C), **soccer = football**, and
   UK/US spellings (colour/color, aluminium/aluminum). Aliases come from Wikidata, WordNet
   synonyms and generated variants: "Apple" for *Apple Inc.*, "FC Barcelona" → "Barcelona",
   "Fortnite: Battle Royale" → "Fortnite", initialisms such as "GTA V".
2. **Duplicate.** An answer already in the chain is flagged; the clock keeps running.
3. **Plural / singular.** "snakes and ladders", "strawberries".
4. **Surname.** A surname of length ≥4 inside the answer set ("Porsche", "Zidane").
5. **Part of a longer name.** The typed words are a run inside one open answer's name:
   "cross country" → *Cross-country skiing*. If the name fits multiple eligible answers, the player is asked to be more specific.
   Generic words alone ("new", "united") and bare first names never match.
6. **Wrong.** An exact archive entity is wrong only if the archive can prove it: wrong
   a reviewed complete set excludes it, or the entity's own complete record contradicts it. Open
   categories (footballers, video games …) never prove anything wrong by themselves.
7. **Fuzzy.** A typo allowance scales with length. The closest match must be unique.
8. Anything else is **unverified**.

**Answer lists.** Domino combines reviewed lists with imported Wikidata, GeoNames, OpenFootball, Nobel, WordNet and ConceptNet data. A question has its own eligible answers and aliases. Reviewed lists cover the full stated scope, such as a named league season. Broader example lists can grow over time. Run `npm run graph:report -- --coverage --runs=0` to audit question families.

**Live check.** In Free Play, Domino sends an unresolved submitted answer to Wikidata only when it can check the exact condition in the clue (see *Coverage* below). It pauses the timer for at most three seconds per answer and lets players retry if the lookup fails. Daily play uses the bundled answer lists. Set `VITE_LIVE_LOOKUP=off` to disable live checks.

Some subjects' lists are known to be partial, such as regional official languages
in India or Spain. The data tags these `open:<relation>`, and the matcher then
never rules an answer out because of them.

## Difficulty

The game is meant to make you brainstorm, not to give up at once, so the questions are kept
within reach and the pressure comes from the clock and the chain.

`difficultyOf()` scores a question on a 1–6 scale by how hard it is to come up with *any*
correct answer (for a list, with N of them):

- the relation's base difficulty;
- the obscurity of its **best-known** valid answer (for a list, of the N-th best-known);
- the obscurity of the subject, weighted double when the subject is the category itself
  ("Name a monotreme.");
- a discount for a big **recall pool**: answers weighted by fame, so "Name a woman."
  (thousands of famous answers) is easier than "Name a city in Saudi Arabia.";
- a surcharge when the question stacks two conditions ("Name an *astronomer* born in
  *Germany*."), however famous the best answer;
- a discount when the answer's name leaks into the question.

`QUALITY` in `src/config/difficulty.ts` sets the standard clue pool's minimums:

- the best-known valid answer must be reasonably famous (fame 3 of 5 up to tier III, 2 after);
- the subject must be well known, so you are never asked about an obscure person or place;
- one-answer questions are only asked about very famous things;
- "Name a … born in X" with a single possible answer is never asked;
- questions with several valid answers are preferred, and openers are brainstorms.

Each tier then aims for a target difficulty, and the selector picks among the top three
questions. Scores combine: distance from the tier target, same-topic and neighbouring-topic
bonuses (an unrelated jump is penalised), penalties for repeated relations, subject types
and topic hubs, a bonus for large answer sets, and seeded jitter. Birthplace relations are
down-weighted because the archive has more of them than anything else.

| Tier | Questions | Timer | Easy target / actual | Medium target / actual | Hard target / actual |
|---|---|---|---|---|---|
| I Accessible | 1–3 | 60 s | 1.0 / 1.10 | 1.2 / 1.39 | 1.8 / 1.73 |
| II Intermediate | 4–6 | 55 s | 1.0 / 1.19 | 1.8 / 1.75 | 2.4 / 2.26 |
| III Advanced | 7–10 | 50 s | 1.1 / 1.15 | 2.3 / 1.97 | 2.9 / 2.54 |
| IV Expert | 11–15 | 45 s | 1.4 / 1.35 | 2.8 / 2.38 | 3.4 / 3.03 |
| V Obscure | 16–20 | 40 s | 1.6 / 1.45 | 3.2 / 2.45 | 3.8 / 3.33 |
| VI Nightmare | 21+ | 35 s | 1.7 / 1.68 | 3.6 / 2.72 | 4.2 / 3.26 |

`npm run graph:report -- --difficulty=<relaxed|classic|hard|expert|deathwish>` plays oracle
runs (a player who always answers correctly) and reports what the archive actually offers.
The actual values above are from 40 runs of 60 questions per mode:

- every run reached 60 questions in every mode;
- 73–83% of questions have three or more valid answers;
- birthplace questions are 5% (Easy), 9% (Medium) and 10% (Hard) of all questions;
- Medium and Hard fall short of their late targets: the quality floors above keep obscure
  subjects out, so the hardest material left is stacked conditions and cast lists.

Easy favors familiar subjects and broad answer sets. Medium follows the targets in the
table. Hard, Expert and Deathwish raise those targets in order. Deathwish also allows
lesser-known subjects and answers. In Several mode a question with N answers gets
`1 + 0.55 × (N − 1)` times the tier clock in every difficulty.

## Daily challenge

- **Seed.** `DAILY-YYYY-MM-DD`. The same date gives the same opening and the
  same transitions for the same answers.
- **Number.** Daily #001 is 2026-12-01.
- **Determinism.** Every random choice in a run comes from
  `hash(seed | answers so far | salt)`, so a run replays exactly.
- **Scorecard.** Shows only chain length, tier glyphs and timing, never answers.

## Server (optional)

The browser game runs the engine locally. `server/index.ts` shows the production
shape:

- **Stateless.** The client sends its `Run` and gets the next `Run` back.
- **Endpoints.** `GET /api/health`, `POST /api/start`, `POST /api/submit`,
  `POST /api/timeout`.
- **No forged answer sets.** The server rebuilds the active question from the
  graph by id before judging. Whatever answer set the client sends is ignored.
- **LLM phrasing, off by default.** Enable it with `DOMINO_LLM_PHRASING=1` and
  `ANTHROPIC_API_KEY` set. The key stays on the server.
- **What the LLM may do.** It may only reword a question. It never sees the
  answers and is never asked whether an answer is right. Any failure or timeout
  (2.5 s) falls back to the generated text.
- **Configuration.** `PORT` (default 8787), `CORS_ORIGIN` (default
  `http://localhost:5173`), `DOMINO_LLM_MODEL` (default `claude-haiku-5-5`).

## Coverage, live checking and multi-answer questions

- **Live check (Wikidata as the answer source):** in free play, an answer the archive can't place is checked against Wikidata (`engine/verify.ts`), so the game accepts any true answer, not only bundled ones. The typed name is resolved through Wikidata labels and aliases (or an exact Wikipedia title), then proved with one SPARQL query (WDQS; if it is slow or down, QLever runs as well and the first answer wins) or, for direct facts, the item's own statements. The checks, in order:
  - **Direct statements:** a category's own Wikidata conditions (`wd` on the hub) or the relation's property (`WD_PROP`).
  - **Banks** without their own conditions ("Name a landmark building or monument.", "Name a bird."): hand-written rules in `graph/class-rules.ts`, else the classes `scripts/resolve-wikidata.ts` found for the bank's noun.
  - **Other relations** ("Name an astronomer born in Germany.", "Name a German car manufacturer.", "Name a ruler of Prussia.", "Name a World Cup won by Brazil."): a Wikidata property path in `graph/wikidata-map.ts`, narrowed to the answer's type and the question's group (the group's category conditions, class rule, resolved classes or occupation).
  - **Footballers** ("Name a footballer who played for Arsenal."): the on-demand roster under `public/data/football-roster` is checked first, then Wikidata.
  - **World Cup lineups and scorers** use the bundled OpenFootball data, which is complete for all 23 editions; they are not looked up.
  - **Characters** count for the work, the work it's based on, its series and its franchise (Homer Simpson for *The Simpsons Movie*).
  - If several items with that exact name pass, they are all correct answers: the archive's own or the best-known one is credited ("solitaire").
- **How much is covered:** the game only asks a question it can judge for every possible answer: a complete reviewed list, a live check against Wikidata that accepts anything Wikidata says fits, or a complete record (World Cup lineups and scorers, 1930–2026, from OpenFootball). Questions that fit none of these stay in the archive for answer matching but are never asked (`askableFor` in `src/engine/questions.ts`). In 40 oracle runs of 40 questions per difficulty:

  | Difficulty | Complete list | Live-checked | Complete record |
  |---|---|---|---|
  | Easy | 12.4% | 86.4% | 1.2% |
  | Medium | 6.9% | 92.1% | 0.9% |
  | Hard | 8.3% | 91.0% | 0.8% |

  Hand-checked Wikidata ids for clue subjects the resolver can't place go in `src/graph/data/qids.manual.json`; they win over the snapshot and the resolver never rewrites them.
- **Question variety:** `npm run report:variety -- [runs] [length] [difficulty]` plays simulated runs back to back (with the app's memory of recent questions) and reports repeated wordings, distinct openers, and how questions spread over relations and topics. The picker tires of a topic that filled the recent chain, lets a long single-topic stretch leave for a neighbouring topic, and picks the opener at random across topics (Easy and Medium mix in category openers such as "Name a philosopher.").
- **Thin answer lists:** `npm run report:banks -- [limit] [out.tsv]` counts, for each open list question the game asks (banks first, then the best-known subjects), how many well-known items (in 10+ Wikipedias) Wikidata says fit, next to how many the archive bundles. The live check already accepts the rest, but a chain can only continue from bundled answers, so the top rows are the lists worth expanding. Counts are cached, so reruns resume.
- **Wikidata links:** `npx tsx scripts/resolve-wikidata.ts` finds a Wikidata id for archive entities that have none (GeoNames cities by GeoNames id, countries by ISO code, the rest by exact label within their type, rejecting barely-linked namesakes of famous entities), resolves each bank's noun to classes and each person category to an occupation, and writes `src/graph/data/qids.snapshot.json`. These ids are only used to ask Wikidata about clues; the knowledge import merges records on reviewed ids (`Entity.qid`) alone. Rerun it after adding data.
- **Crazy (crowd answers):** the "Answers" option "Crazy" makes every question ask for a crowd ("Name 20 women.", "Name 50 common male first names."). The count grows with the chain: Easy 5 → 20, Medium 10 → 50, Hard 15 → 50, Expert 20 → 50, Deathwish 25 → 50; when no question has that many answers left, the round asks for the largest number that fits. The clock is 20 s plus 6 s per answer, and every answer is a link in the chain. Crazy runs keep their own personal best.
- **First names:** "common male first name" and "common female first name" banks hold common names (with short forms). The live check accepts any other given name Wikidata records for that sex.

## Prototype vs production

| | This prototype | Production |
|---|---|---|
| Archive | About 210,000 entities, built once by `vite build` into one JSON file (~7.7 MB gzipped, `src/graph/archive.ts`) that the page preloads and opens in about 0.2 s | Full Wikidata-scale graph in a store |
| Source | `LocalGraphSource`, synchronous | `RemoteSource` with prefetch per viable answer |
| Phrasing | Templates | Templates, optionally reworded by an LLM behind the proxy |
| Unknown answers | Checked live against Wikidata from the browser; otherwise unverified and the run continues | Same check server-side, plus logging to grow the archive |

## Deploying

Pushing to `main` publishes the game to GitHub Pages through `.github/workflows/pages.yml`
(build, upload, deploy; run `npm test` locally before pushing). In the repository settings, **Pages → Source** must be
**GitHub Actions**. The site is served at `https://<user>.github.io/domino/`; the build uses
a relative base (`base: './'`), so the same output works under any path.

Players can report answers the game refused; reports go to Supabase once it's set up
(see [`supabase/README.md`](supabase/README.md)). Without it the button is hidden.

If a deploy fails with `Failed to create deployment (status: 422)`, an earlier run for the
same commit is still pending: let it finish, or push a new commit, which supersedes it.

## Data and attribution

Curated data was hand-written for this project. Part of the archive comes from
[Wikidata](https://www.wikidata.org/) and is available under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/). That part covers
people's birthplaces, Nobel laureates, element discoverers, eponyms and moons,
and lives in `src/graph/data/wikidata.snapshot.json`. The merge rules are:

- Curated entries always win.
- A person merges with a curated person only on their label or a full-name alias.
- A place is imported only when its country resolves unambiguously.
- Conflicting birth records are dropped rather than guessed.

The [public source credits](public/data-sources.txt) (which also cover WordNet and ConceptNet) cover the GeoNames cities
and countries, Nobel laureates through 2025 and men's World Cup lineups and
scorers through 2026. The archive also includes winners and hosts for both the
men's and women's World Cups. To regenerate the additional snapshots, run
`npx tsx scripts/import-open-data.ts <dataset-directory>` with the downloaded
`countryInfo.txt` and Nobel API `nobel.json`, the extracted GeoNames text in
`cities/cities15000.txt`, and the OpenFootball archive extracted under
`football/worldcup.json-master`.

To merge an additional QLever class export into the supported answer banks, run
`npx tsx scripts/knowledge/import-class-supplement.ts <classes.snapshot.json>`.
To refresh the Wikidata relationships between entries already in the archive,
run `npx tsx scripts/knowledge/fetch-relationships.ts`.
To rebuild the on-demand association football roster under `public/data/football-roster`,
run `npx tsx scripts/knowledge/fetch-football-roster.ts`. The fetch resumes from
`.cache/football-roster` if the data endpoint pauses a download.
To rebuild the offline species banks, run
`python scripts/knowledge/build-species.py <AviList JSON> <MDD CSV> <AmphibiaWeb TSV>`
with the editions linked in [public/data-sources.txt](public/data-sources.txt).

Public references for selected topic packs include [Riot's Worlds archive](https://lolesports.com/en-GB/news/worlds-2024),
the [FIFA World Cup archive](https://www.archives.fifa.com/fifa_world_cup),
the [IFAB Laws of the Game](https://theifab.com/laws-of-the-game-documents/),
the [Academy Awards database](https://awardsdatabase.oscars.org/),
the [NOAA weather observations guide](https://www.noaa.gov/education/resource-collections/weather-atmosphere/weather-observations),
and [FIDE's Laws of Chess](https://handbook.fide.com/chapter/E012023).
