# DOMINO

A trivia roguelike where every answer tips over the next question.

```
Name a European country.                → Germany
Name a German car manufacturer.          → Porsche
Who founded Porsche?                     → Ferdinand Porsche
In which historical empire was he born?  → Austria-Hungary
Name a treaty that carved it up.         → Treaty of Trianon
Which country gained Transylvania?       → Romania
Name an engineer born in Romania.        → Henri Coandă
```

The game has no question list. Questions are generated from a **knowledge graph** of
entities and typed relationships, and the entity you type becomes the subject of
the next question. A run ends when the clock runs out or when the archive can
*prove* your answer wrong.

The bundled archive has over 40,000 entities and 47,000 connections across 23
topics. It combines curated facts with offline snapshots of GeoNames,
OpenFootball, Nobel Prize Outreach and Wikidata. Answers
outside the archive may come back **unverified**, so you can try another answer.

Choose **Start run** to select Mixed topics or focus on one topic, including
League of Legends Esports, Football (Soccer) and Pop Culture. Relaxed, Classic
and Expert start at 90, 60 and 33 seconds respectively. Every mode increases
the challenge as the chain grows. The daily challenge uses the Classic clock.

---

## Run it

```powershell
npm install
npm run dev            # game at http://localhost:5173 (no server, no API key)
npm test               # vitest: matcher, engine determinism, graph integrity, oracle
npm run graph:report   # archive stats + 2,000 simulated runs (--runs=N, --verbose)
npm run server         # optional HTTP API on :8787 (see below)
npm run data:wikidata  # refresh the Wikidata snapshot (network; rarely needed)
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
    relations.ts    every relation: question templates, closedness, explanations
    build.ts        indexes, derived edges, alias keys, common-noun casing
    validate.ts     dangling ids, type mismatches, dead ends
  engine/           pure TypeScript, no DOM, no timers
    normalize.ts    answer keys: case, diacritics, articles, numerals, St/Mt
    matcher.ts      judge(): accept / wrong / duplicate / unverified / empty
    questions.ts    questionsFor(node): every question the graph can ask
    selector.ts     difficulty model + question picker with lookahead
    game.ts         run state machine (start → submit/timeout → over)
    daily.ts        daily seed and number (#001 = 2026-12-01)
    share.ts        spoiler-free scorecard
    source.ts       QuestionSource interface (local graph today, remote later)
  config/difficulty.ts  tiers, timers and every tuning constant
  ui/ audio/ state/ styles/   presentation (React, Framer Motion, Three)
server/index.ts     dependency-free Node HTTP API + optional LLM phrasing
scripts/            graph report, difficulty probe, Wikidata fetcher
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

Edges the build derives automatically:

- borders are made symmetric;
- a capital is a city in its country;
- a birth city implies the birth country;
- a headquarters city implies the headquarters country.

## Validation (`engine/matcher.ts`)

Validation is deterministic and conservative. It runs these steps in order:

1. **Exact.** An exact key match against any name or alias of an open answer.
   "USA", "US" and "America" all count; "Bucuresti" is accepted for Bucharest.
2. **Surname.** A surname of length ≥4 inside the answer set ("Porsche" →
   Ferdinand Porsche). If several answers share it, the best-known one is used.
3. **Duplicate.** An answer already in the chain is flagged and the clock keeps
   running.
4. **Wrong.** An exact archive entity is wrong only if the archive can prove it:
   wrong type, a closed set, or the entity's own complete record contradicts it.
   Ford is recorded as American, so it is wrong for "Name a German car manufacturer".
5. **Fuzzy.** A typo allowance scales with length (0 / 1 / 2 / 3 edits). The
   closest match must be unique and correct. The game credits the answer and
   displays its spelling in a “Did you mean…?” message.
6. Anything else is **unverified**, and the run continues.

Some subjects' lists are known to be partial, such as regional official languages
in India or Spain. The data tags these `open:<relation>`, and the matcher then
never rules an answer out because of them.

## Difficulty

`difficultyOf()` scores a question on a 1–6 scale using five terms:

- the relation's base difficulty;
- the obscurity of its **best-known** valid answer;
- the obscurity of the subject;
- a discount for large answer sets;
- a discount when the answer's name leaks into the question.

Each tier has a target. The selector scores every askable question at the
current node and picks among the top three by weight. The score combines:

- distance from the tier's target (weighted more heavily in later tiers);
- a domain-shift bonus;
- penalties for relation repeats and fatigue (`born_city` and `born_country`
  count as one family);
- a late-tier pull toward answers whose own questions are harder;
- seeded jitter.

A two-step lookahead makes sure every viable answer can itself be asked about.

| Tier | Questions | Timer | Target | Simulated mean |
|---|---|---|---|---|
| I Accessible | 1–3 | 60 s | 1.3 | 1.95 |
| II Intermediate | 4–6 | 50 s | 2.3 | 2.44 |
| III Advanced | 7–10 | 45 s | 3.1 | 2.84 |
| IV Expert | 11–15 | 40 s | 3.9 | 3.18 |
| V Obscure | 16–20 | 35 s | 4.6 | 3.34 |
| VI Nightmare | 21+ | 30 s | 5.3 | 3.33 (q21–30), 3.18 (q31+) |

These numbers are from `npm run graph:report` with 2,000 runs. In those runs an
oracle player always picks a random valid answer and plays 60 deep.

- Difficulty rises steadily through tier V. Tier VI holds level rather than rising.
- 100% of runs reach 30. 2.4% of questions pivot through a neighbour.
- Birthplace relations make up 27% of all questions.

The tier VI target is not reachable with this archive. At the nodes a run
actually visits, the hardest question available averages only about 3.7. The
selector already picks close to that ceiling, so going higher needs more data
rather than more tuning.

Timers live in `TIERS[].seconds`, and all tuning constants are in
`src/config/difficulty.ts`. The table above shows Classic. Relaxed gives 50%
more time and lowers the question target. Expert gives 55% of Classic time and
raises the target.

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

## Prototype vs production

| | This prototype | Production |
|---|---|---|
| Archive | 40,000+ entities in the bundle | Full Wikidata-scale graph in a store |
| Source | `LocalGraphSource`, synchronous | `RemoteSource` with prefetch per viable answer |
| Phrasing | Templates | Templates, optionally reworded by an LLM behind the proxy |
| Unknown answers | Unverified, run continues | Same, plus logging to grow the archive |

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

The [public source credits](public/data-sources.txt) cover the GeoNames cities
and countries, Nobel laureates through 2025 and men's World Cup lineups and
scorers through 2026. The archive also includes winners and hosts for both the
men's and women's World Cups. To regenerate the additional snapshots, run
`npx tsx scripts/import-open-data.ts <dataset-directory>` with the downloaded
`countryInfo.txt` and Nobel API `nobel.json`, the extracted GeoNames text in
`cities/cities15000.txt`, and the OpenFootball archive extracted under
`football/worldcup.json-master`.

Public references for selected topic packs include [Riot's Worlds archive](https://lolesports.com/en-GB/news/worlds-2024),
the [FIFA World Cup archive](https://www.archives.fifa.com/fifa_world_cup),
the [IFAB Laws of the Game](https://theifab.com/laws-of-the-game-documents/),
the [Academy Awards database](https://awardsdatabase.oscars.org/),
the [NOAA weather observations guide](https://www.noaa.gov/education/resource-collections/weather-atmosphere/weather-observations),
and [FIDE's Laws of Chess](https://handbook.fide.com/chapter/E012023).
