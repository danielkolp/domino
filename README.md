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
League of Legends Esports, Football (Soccer) and Pop Culture. **Easy**, **Medium**
and **Hard** change which questions you get, not the clock: Easy stays on broad
prompts with many answers ("Name a woman."), Hard asks for specific facts from
the start. Every mode uses the same clock and gets harder as the chain grows. The
daily challenge uses Medium.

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

`difficultyOf()` scores a question on a 1–6 scale by how hard it is to come up
with *any* correct answer:

- the relation's base difficulty;
- the obscurity of its **best-known** valid answer;
- the obscurity of the subject (weighted double when the subject is the category
  itself, as in "Name a monotreme.");
- a discount for a big **recall pool**: answers weighted by fame, so "Name a
  woman." (hundreds of famous answers) is easier than "Name a city in Saudi
  Arabia." (93 answers, few famous);
- a surcharge when the question stacks two conditions ("Name an *astronomer*
  born in *Germany*."), however famous the best answer;
- a discount when the answer's name leaks into the question.

Each difficulty mode has its own target per tier and a band around it. The
selector scores every askable question at the current node and picks among the
top three by weight, but only from questions inside the band when the node has
any. If every question about your answer is too hard for the mode (or, on Hard,
far too easy), the game moves to a close neighbour that fits. The score combines:

- distance from the tier's target (weighted more heavily in later tiers);
- a lookahead: how close the likely next answers can get to the target;
- a domain-shift bonus;
- penalties for relation repeats and fatigue (`born_city` and `born_country`
  count as one family) and for "In which city was X born?" lookups;
- seeded jitter.

A two-step lookahead makes sure every viable answer can itself be asked about.

| Tier | Questions | Clock | Easy target / actual | Medium target / actual | Hard target / actual |
|---|---|---|---|---|---|
| I Accessible | 1–3 | 60 s | 1.0 / 1.41 | 1.3 / 1.56 | 2.6 / 2.90 |
| II Intermediate | 4–6 | 50 s | 1.0 / 1.41 | 2.2 / 2.02 | 3.1 / 3.44 |
| III Advanced | 7–10 | 45 s | 1.2 / 1.48 | 2.9 / 2.51 | 3.5 / 3.52 |
| IV Expert | 11–15 | 40 s | 1.5 / 1.54 | 3.4 / 2.83 | 3.9 / 3.75 |
| V Obscure | 16–20 | 35 s | 1.8 / 1.69 | 3.8 / 2.90 | 4.2 / 3.82 |
| VI Nightmare | 21+ | 30 s | 2.1 / 1.85 | 4.1 / 2.89 | 4.4 / 3.66 |

The actual values are from `npm run graph:report -- --difficulty=<relaxed|classic|expert>`
with 2,000 runs. In those runs an oracle player picks a valid answer at random,
weighted towards famous ones, and plays 60 deep. Add `--samples=N` to print
example questions per tier.

- Every run reaches 30 questions in every mode.
- Neighbour pivots: Easy 17%, Medium 4%, Hard 31%. Easy and Hard hop to keep
  the level; Medium almost always asks about your answer itself.
- Birthplace questions: Easy 10%, Medium 25%, Hard 39%. Most of the archive's
  hard material is birthplaces.
- Hard tops out around 3.8. Going higher needs more hard data rather than tuning.

Mode ids stay `relaxed`, `classic` and `expert` for saved settings. Clock and
tuning constants are in `src/config/difficulty.ts`.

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

- **Bulk classes:** `npx tsx scripts/fetch-classes.ts [--fresh]` pulls the top members of ~30 Wikidata classes from QLever into `src/graph/data/classes.snapshot.json` (video games, board games, sports, venues, footballers and clubs, films and cast, characters, foods…). `data/classes.ts` merges them: curated entities win, and a class joins an existing hub with the same noun. The snapshot adds about 4 MB (≈2 MB gzipped) to the bundle.
- **Live check (Wikidata as the answer source):** in free play, an answer the archive can't place is checked against Wikidata (`engine/live.ts`), so the game accepts any true answer, not only bundled ones. This covers every open question:
  - **Banks** ("Name a woman.", "Name a train or railway system."): the bank's Wikidata classes. Hand-written rules in `graph/class-rules.ts` take precedence; every other bank's noun is resolved to classes by `scripts/resolve-wikidata.ts`.
  - **Relations** ("Name a film starring Brad Pitt.", "Name an astronomer born in Germany."): each relation maps to a Wikidata property path in `graph/wikidata-map.ts`. The answer must also be the right type, and for person categories the right occupation.
  - **Characters** count for the work, the work it's based on, its series and its franchise.
  - The typed name must match an item's label or alias exactly. If several matching items pass, the archive's own or best-known one is credited.
  - The clock pauses for up to 4 s of lookups per answer. The daily never looks answers up, so everyone plays the same archive. `VITE_LIVE_LOOKUP=off` disables it.
- **Wikidata links:** `npx tsx scripts/resolve-wikidata.ts` gives every archive entity a Wikidata id (GeoNames cities by GeoNames id, countries by ISO code, the rest by exact label within their type), resolves each bank's noun to classes and each person category to an occupation, and writes `src/graph/data/qids.snapshot.json`. Rerun it after adding data.
- **Name variants:** boilerplate words (Inc., F.C., Ltd…) are optional, a word-for-word beginning of a name counts when only one answer starts that way ("cross country" → "Cross-country skiing"), and dotted abbreviations fold ("F.C." = "FC").
- **Variety:** free runs remember the last ~600 question ids (`Saved.seen`) and steer away from them; the selector penalises answers that sit next to already-visited topics and questions nobody could brainstorm.
- **Several answers:** the run setup has an "Answers" option. With "several", about 45% of suitable questions ask for 2–5 different answers ("Name 3 footballers who played for Arsenal"), with 45% more time per extra answer. The last answer becomes the next subject; the chain tile shows "+N".
- **Crazy (crowd answers):** the "Answers" option "Crazy" makes every question ask for a crowd ("Name 20 women.", "Name 50 common male first names."). The count grows with the chain: Easy 5 → 20, Medium 10 → 50, Hard 20 → 50. The clock is 20 s plus 6 s per answer. Only questions with a big enough pool qualify (in the archive, or a Wikidata-checkable bank with at least half as many bundled answers), and the selector prefers banks with enough well-known answers. Crazy runs keep their own personal best.
- **First names:** "common male first name" and "common female first name" banks hold common names (with short forms). The live check accepts any other given name Wikidata records for that sex.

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
