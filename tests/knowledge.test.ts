import { describe, expect, it } from 'vitest';
import { accept, needFor, roundSeconds, startRun, submit, timeout, type Run } from '../src/engine/game';
import { judge } from '../src/engine/matcher';
import { key, stemKey } from '../src/engine/normalize';
import { pluralPrompt, pluralWord } from '../src/engine/plural';
import { questionsFor } from '../src/engine/questions';
import { mulberry32 } from '../src/engine/rng';
import { canVerify, checkPattern, verifyOnline } from '../src/engine/verify';
import { runTier } from '../src/config/difficulty';
import { LocalGraphSource } from '../src/engine/source';
import { footballPage, lookupFootballRoster, type FootballPage } from '../src/knowledge/football-roster';
import { g, none } from './helpers';

/** The "Name a …" question of a category hub, by hub id. */
function hubQ(id: string) {
  const q = questionsFor(g, id).find((x) => x.rel === 'member_of' && x.dir === 'inv');
  if (!q) throw new Error(`no category question for ${id}`);
  return q;
}
const name = (id: string) => g.entities.get(id)?.name;

describe('category coverage: every reasonable answer is accepted', () => {
  it.each([
    ['kg_video_game', ['Fortnite', 'Minecraft', 'Grand Theft Auto V', 'GTA 5', 'GTA VI', 'GTA 6', 'Pac-Man', 'Elden Ring', 'Stardew Valley', 'Celeste', 'Among Us', 'Tetris']],
    ['kg_board_game', ['snakes and ladders', 'Snakes & Ladders', 'Monopoly', 'Scrabble', 'chess', 'Risk', 'Ludo']],
    ['kg_sports_venue', ['BC Place', 'BC Place Stadium', 'B.C. Place', 'Wembley Stadium', 'Old Trafford', 'Camp Nou', 'Fenway Park']],
    ['kg_footballer', ['Messi', 'Lionel Messi', 'Pelé', 'Pele', 'Cristiano Ronaldo', 'Zidane', 'Mbappé', 'Haaland', 'Beckham']],
    ['kg_actor', ['Harrison Ford', 'Tom Hanks', 'Keanu Reeves', 'Timothée Chalamet']],
    ['kg_film', ['Titanic', 'Inception', 'The Godfather', 'Casablanca']],
    ['kg_company', ['apple', 'Apple Inc.', 'Microsoft', 'Google', 'Toyota']],
  ])('%s', (hub, answers) => {
    const q = hubQ(hub);
    for (const a of answers) expect(judge(g, q, a, none).kind, `${hub}: ${a}`).toBe('accept');
  });

  it('accepts "Cross country" for Cross-country skiing and "soccer" for football', () => {
    const q = hubQ('kg_sport');
    const v = judge(g, q, 'cross country', none);
    expect(v.kind).toBe('accept');
    if (v.kind === 'accept') expect(name(v.id)).toMatch(/cross.country skiing/i);
    expect(judge(g, q, 'soccer', none).kind).toBe('accept');
    expect(judge(g, q, 'football', none).kind).toBe('accept');
  });

  it('keeps soccer distinct from other football codes', () => {
    const q = hubQ('kg_sport');
    const soccer = judge(g, q, 'Soccer', none);
    expect(soccer).toMatchObject({ kind: 'accept', id: 'sports_soccer' });
    expect(judge(g, q, 'Australian rules football', none)).toMatchObject({ kind: 'accept', id: 'wd_Q50776' });
  });

  it('credits common names under the correct identity', () => {
    for (const variant of ['Apple', 'Apple Inc.', 'Apple Computer']) {
      expect(judge(g, hubQ('kg_company'), variant, none)).toMatchObject({ kind: 'accept', id: 'apple' });
    }
    expect(judge(g, hubQ('kg_sports_venue'), 'BC Place Stadium', none)).toMatchObject({ kind: 'accept', id: 'wd_Q612227' });
    expect(judge(g, hubQ('kg_sport'), 'football', none)).toEqual(judge(g, hubQ('kg_sport'), 'soccer', none));
    expect(judge(g, hubQ('kg_sport'), 'American football', none)).toMatchObject({ kind: 'accept', id: 'sports_american_football' });
    expect(judge(g, hubQ('kg_woman'), 'Beyonce', none)).toMatchObject({ kind: 'accept', id: 'pop_beyonce' });
    expect(judge(g, hubQ('kg_woman'), 'Marie Curie', none)).toMatchObject({ kind: 'accept', id: 'marie_curie' });
  });

  it('folds accents and unusual letters people cannot type', () => {
    expect(key('Beyoncé')).toBe(key('Beyonce'));
    expect(key('Zürich')).toBe(key('Zurich'));
    expect(key('Ångström')).toBe(key('Angstrom'));
    expect(key('Bjørk')).toBe(key('Bjork'));
    expect(key('Łukasz')).toBe(key('Lukasz'));
    expect(key('Ægir')).toBe(key('Aegir'));
    expect(key('Đoković')).toBe(key('Djokovic') === key('Dokovic') ? key('Djokovic') : key('Dokovic'));
    expect(key('São Paulo')).toBe(key('Sao Paulo'));
    expect(key("Lord’s")).toBe(key("Lord's"));
    expect(key('Mt. Everest')).toBe(key('Mount Everest'));
    expect(key('C++')).not.toBe(key('C'));
    expect(key('C#')).not.toBe(key('C'));
  });

  it('accepts plurals, British spellings and corporate suffixes', () => {
    expect(stemKey('snakes and ladders')).toBe(stemKey('snake and ladder'));
    expect(key('colour')).toBe(key('color'));
    expect(key('aluminium')).toBe(key('aluminum'));
    const q = hubQ('lex_fruit');
    expect(judge(g, q, 'strawberries', none).kind).toBe('accept');
  });

  it('accepts a few common names for one answer', () => {
    const q = hubQ('kg_sport');
    for (const a of ['ice hockey', 'baseball', 'basketball']) expect(judge(g, q, a, none).kind, a).toBe('accept');
  });

  it('merges supplemental classes by identity and preserves familiar names', () => {
    const film = hubQ('kg_film');
    expect(judge(g, film, 'Titanic', none)).toMatchObject({ kind: 'accept', id: 'titanic' });
    expect(judge(g, film, 'Titanic (1953)', none)).toMatchObject({ kind: 'accept', id: 'wd_Q1197729' });
    for (const [hub, input] of [
      ['kg_fictional_character', 'Dobby'],
      ['kg_footballer', 'Sergio Ramos'],
      ['kg_footballer', 'Jakub Blaszczykowski'],
      ['kg_mountain', 'Muztagh Ata'],
    ]) {
      expect(judge(g, hubQ(hub), input, none).kind, input).toBe('accept');
    }
    expect(judge(g, hubQ('kg_video_game'), 'Microsoft Word', none).kind).not.toBe('accept');
    expect(judge(g, hubQ('kg_footballer'), 'Ernest Hemingway', none).kind).not.toBe('accept');
  });

  it('can check coffee drinks against the coffee-specific category', () => {
    const q = hubQ('food_coffee_drinks');
    expect(q.closed).toBe(false);
    expect(checkPattern(g, q)).toBe('{ ?x wdt:P279+ wd:Q37756327 . hint:Prior hint:gearing "forward" . }');
    expect(judge(g, q, 'latte', none).kind).toBe('accept');
  });
});

describe('national teams are accepted however people name them', () => {
  it('Guatemala men\'s national team = Guatemala national football team', () => {
    const team = [...g.entities.values()].find((e) => e.type === 'team' && /^Guatemala men.s national (association )?football team$/.test(e.name));
    expect(team, 'the team exists').toBeTruthy();
    const player = (g.in.get(team!.id) ?? []).find((e) => e.rel === 'plays_for')!.s;
    const q = questionsFor(g, player).find((x) => x.rel === 'plays_for' && x.dir === 'fwd')!;
    for (const a of ['guatemala mens national team', "Guatemala men's national team", 'Guatemala national football team', 'Guatemala national team', 'Guatemala soccer team', 'Guatemala'])
      expect(judge(g, q, a, none).kind, a).toBe('accept');
  });
});

describe('type questions list types, not models', () => {
  it('"Name a type of road vehicle" accepts car, truck, bus and no car model is an answer', () => {
    const q = hubQ('lex_road_vehicle');
    expect(q.text).toBe('Name a type of road vehicle.');
    for (const a of ['car', 'truck', 'bus', 'bicycle', 'motorcycle', 'taxi']) expect(judge(g, q, a, none).kind, a).toBe('accept');
    expect(q.answers.every((id) => g.entities.get(id)!.type !== 'vehicle')).toBe(true);
    expect(q.answers.some((id) => /camry|f-150|model t/i.test(name(id) ?? ''))).toBe(false);
  });
  it('"Name a type of aircraft" accepts generic aircraft', () => {
    const q = hubQ('lex_aircraft');
    for (const a of ['airplane', 'plane', 'jet', 'glider', 'helicopter']) expect(judge(g, q, a, none).kind, a).toBe('accept');
    expect(judge(g, q, 'Boeing 747', none).kind).not.toBe('accept');
    expect(judge(g, hubQ('lex_road_vehicle'), 'BMW 3 Series', none).kind).not.toBe('accept');
    const pickup = judge(g, hubQ('lex_road_vehicle'), 'pickup', none);
    expect(pickup).toEqual(judge(g, hubQ('lex_road_vehicle'), 'pickup truck', none));
  });
});

describe('only one "Name a video game" exists, and it is the big one', () => {
  it('has thousands of answers; no hand-written duplicate prompt', () => {
    const q = hubQ('kg_video_game');
    expect(q.answers.length).toBeGreaterThan(2000);
    const dup = [...g.entities.values()].filter((e) => e.type === 'hub' && e.noun === 'video game' && !e.tags.includes('merged'));
    expect(dup).toHaveLength(1);
  });
});

describe('facts link questions to answers', () => {
  it('recognizes scientific and common names from the offline species checklists', () => {
    const bird = hubQ('lex_bird');
    const mammal = hubQ('lex_mammal');
    const amphibian = hubQ('amphibians');
    for (const [q, names, minimum] of [
      [bird, ['Corncrake', 'Corn Crake', 'Crex crex'], 11172],
      [mammal, ['Sunda Colugo', 'Sunda Flying Lemur', 'Galeopterus variegatus'], 6904],
      [amphibian, ['Japanese Giant Salamander', 'Andrias japonicus'], 9014],
      [amphibian, ['Amolops guangzhouensis', '广州湍蛙'], 9014],
    ] as const) {
      expect(q.answers.length).toBeGreaterThanOrEqual(minimum);
      const first = judge(g, q, names[0], none);
      expect(first.kind).toBe('accept');
      if (first.kind !== 'accept') continue;
      for (const alias of names.slice(1)) {
        expect(judge(g, q, alias, new Set([first.id]))).toMatchObject({ kind: 'duplicate', id: first.id });
      }
    }
    expect(judge(g, bird, 'Dodo', none).kind).toBe('accept');
    expect(judge(g, bird, 'Emu', none)).toMatchObject({ kind: 'accept', id: 'emu' });
    expect(judge(g, bird, 'Bald eagle', none)).toMatchObject({ kind: 'accept', id: 'bald_eagle' });
    expect(judge(g, bird, 'Dromaius novaehollandiae', new Set(['emu']))).toMatchObject({ kind: 'duplicate', id: 'emu' });
    expect(judge(g, bird, 'Japanese Giant Salamander', none).kind).toBe('unverified');
    expect(judge(g, hubQ('monotremes'), 'Ornithorhynchus anatinus', none)).toMatchObject({ kind: 'accept', id: 'platypus' });
  });

  it('credits a shared checklist name once and accepts distinct scientific answers', () => {
    const q = hubQ('amphibians');
    const common = judge(g, q, 'Green Toad', none);
    expect(common.kind).toBe('accept');
    if (common.kind !== 'accept') throw new Error('Missing shared checklist name');
    const used = new Set([common.id]);
    expect(judge(g, q, 'Green Toad', used)).toMatchObject({ kind: 'duplicate', id: common.id });
    const first = judge(g, q, 'Anaxyrus debilis', none);
    const second = judge(g, q, 'Bufotes viridis', none);
    expect(first.kind).toBe('accept');
    expect(second.kind).toBe('accept');
    expect(first).not.toEqual(second);
  });

  it('keeps wild boar distinct from the domestic pig', () => {
    const q = hubQ('lex_mammal');
    const domestic = judge(g, q, 'Sus domesticus', none);
    expect(domestic.kind).toBe('accept');
    if (domestic.kind !== 'accept') throw new Error('Missing domestic pig');
    const used = new Set([domestic.id]);
    const wild = judge(g, q, 'Sus scrofa', used);
    expect(wild.kind).toBe('accept');
    if (wild.kind !== 'accept') throw new Error('Missing wild boar');
    expect(g.entities.get(wild.id)?.taxon).toBe('Sus scrofa');
    expect(judge(g, q, 'Wild boar', new Set([wild.id]))).toMatchObject({ kind: 'duplicate', id: wild.id });
  });

  it('keeps a Several Answers chain moving after it credits checklist birds', () => {
    let run = startRun(g, { mode: 'free', seed: 'CHECKLIST-BIRDS', difficulty: 'relaxed', topic: 'nature', multi: true, starters: ['lex_bird'] });
    expect(run.active?.prompt).toBe('Name 3 birds.');
    for (const [i, answer] of ['Corncrake', 'Raphus cucullatus', 'Harpy Eagle'].entries()) {
      const result = submit(g, run, answer, 1000);
      expect(result.verdict.kind, answer).toBe('accept');
      run = result.run;
      expect(run.chain).toHaveLength(i + 1);
    }
    expect(run.active?.n).toBe(2);
    expect(run.active?.picked.domain).toBe('nature');
  });

  it('accepts additional Wikidata credits in both directions and under common names', () => {
    const question = (subject: string, rel: string, dir = 'fwd') =>
      questionsFor(g, subject).find((q) => q.rel === rel && q.dir === dir)!;
    const cast = judge(g, question('wd_Q100361490', 'starring'), 'Jonah Hill', none);
    expect(cast.kind).toBe('accept');
    if (cast.kind === 'accept') {
      expect(judge(g, question(cast.id, 'starring', 'inv'), "Don't Look Up", none).kind).toBe('accept');
    }
    expect(judge(g, question('wd_Q100255008', 'appears_in'), 'Arcane', none).kind).toBe('accept');
    expect(judge(g, question('soccer_lionel_messi', 'plays_for'), 'Barcelona', none)).toMatchObject({
      kind: 'accept', id: 'soccer_fc_barcelona',
    });
    expect(judge(g, question('wd_Q102225', 'director'), 'Mike Newell', none).kind).toBe('accept');
    expect(question('wd_Q102225', 'director').closed).toBe(false);
  });

  it('credits Harrison Ford for all five Indiana Jones films', () => {
    const films = [...g.entities.values()].filter(
      (e) => e.type === 'film' && /^(Raiders of the Lost Ark|Indiana Jones and the (Last Crusade|Temple of Doom|Kingdom of the Crystal Skull|Dial of Destiny))$/.test(e.name),
    );
    expect(new Set(films.map((film) => film.name)).size).toBe(5);
    for (const film of films) {
      const q = questionsFor(g, film.id).find((x) => x.rel === 'starring' && x.dir === 'fwd')!;
      expect(judge(g, q, 'Harrison Ford', none).kind, film.name).toBe('accept');
    }
  });

  it('credits players in official match data even when Wikidata did not supply them', () => {
    const q = hubQ('kg_footballer');
    expect(q.answers.length).toBeGreaterThan(11000);
    const nameFromRecords = q.answers.find((id) => id.startsWith('worldcup_player_') && !g.entities.get(id)?.qid);
    expect(nameFromRecords).toBeDefined();
    expect(judge(g, q, name(nameFromRecords!)!, none).kind).toBe('accept');
    for (const athlete of ['Lionel Messi', 'Aitana Bonmati', 'Simone Biles', 'Michael Phelps', 'Serena Williams']) {
      expect(judge(g, hubQ('kg_sportsperson'), athlete, none).kind, athlete).toBe('accept');
    }
  });
  it('nationality + occupation questions have large, correct answer sets', () => {
    const brazil = g.entities.get([...g.entities.values()].find((e) => e.type === 'country' && e.name === 'Brazil')!.id)!;
    const q = questionsFor(g, brazil.id).find((x) => x.rel === 'citizen_of' && x.group === 'footballer');
    expect(q?.text).toBe('Name a Brazilian footballer.');
    expect(q!.answers.length).toBeGreaterThan(100);
    expect(judge(g, q!, 'Pelé', none).kind).toBe('accept');
    expect(judge(g, q!, 'Neymar', none).kind).toBe('accept');
  });
});

/* ------------------------------------------------------------------ */

function play(seed: string, steps: number, opts: Partial<Parameters<typeof startRun>[1]> = {}) {
  const rng = mulberry32(seed.length * 7919 + seed.charCodeAt(seed.length - 1));
  let run: Run = startRun(g, { mode: 'free', seed, ...opts });
  const asked: { text: string; subject: string; need?: number }[] = [];
  while (run.active && !run.over && asked.length < steps) {
    const a = run.active;
    asked.push({ text: a.prompt ?? a.picked.question.text, subject: a.subject, need: a.need });
    let guard = 0;
    while (run.active && run.active.n === a.n && !run.over && guard++ < (a.need ?? 1) + 3) {
      const pool = run.active.picked.viable.filter((id) => !run.used.includes(id));
      const id = pool[Math.floor(rng() * pool.length)];
      if (!id) return { run, asked };
      const res = submit(g, run, g.entities.get(id)!.name, 2000);
      if (res.verdict.kind !== 'accept') return { run, asked };
      run = res.run;
    }
  }
  return { run, asked };
}

describe('questions are varied, linked, and never give the answer away', () => {
  it('different runs open differently', () => {
    const prompts = new Set<string>();
    for (let i = 0; i < 40; i++) prompts.add(startRun(g, { mode: 'free', seed: `OPEN-${i}` }).active!.picked.question.text);
    expect(prompts.size).toBeGreaterThanOrEqual(25);
  });

  it('uses recent Free Play history to choose a different opener with the same seed', () => {
    const opts = { mode: 'free', seed: 'RECENT', topic: 'games' } as const;
    const first = startRun(g, opts).usedPrompts![0];
    const fresh = startRun(g, { ...opts, recentPrompts: [first] });
    expect(fresh.usedPrompts![0]).not.toBe(first);
    const daily = startRun(g, { mode: 'daily', seed: 'NO-HISTORY' });
    expect(startRun(g, { mode: 'daily', seed: 'NO-HISTORY', recentPrompts: daily.usedPrompts }).active).toEqual(daily.active);
  });

  it('never repeats a prompt or a subject within a run', () => {
    for (let i = 0; i < 12; i++) {
      const { asked } = play(`REPEAT-${i}`, 30);
      const texts = asked.map((a) => a.text);
      expect(new Set(texts).size, texts.join('\n')).toBe(texts.length);
      const subjects = asked.map((a) => a.subject);
      expect(new Set(subjects).size, subjects.join(', ')).toBe(subjects.length);
    }
  });

  it('never asks for something the previous question already named, nor puts the answer in the question', () => {
    for (let i = 0; i < 12; i++) {
      const rng = mulberry32(i + 99);
      let run = startRun(g, { mode: 'free', seed: `LEAK-${i}` });
      let previousText = '';
      for (let step = 0; step < 25 && run.active; step++) {
        const a = run.active;
        const text = key(a.prompt ?? a.picked.question.text);
        const pool = a.picked.viable;
        const id = pool[Math.floor(rng() * pool.length)];
        const ans = key(name(id)!);
        if (ans.length >= 4) {
          expect(text.includes(ans), `answer "${name(id)}" is in "${a.picked.question.text}"`).toBe(false);
          expect(previousText.includes(ans) && step > 0, `answer "${name(id)}" was in the previous question`).toBe(false);
        }
        previousText = text;
        const res = submit(g, run, name(id)!, 2000);
        expect(res.verdict.kind).toBe('accept');
        run = res.run;
      }
    }
  });

  it('never loops back to something already in the chain', () => {
    for (let i = 0; i < 12; i++) {
      const { run } = play(`LOOP-${i}`, 30);
      const answers = run.chain.map((l) => l.answer);
      expect(new Set(answers).size).toBe(answers.length);
      for (const l of run.chain) expect(run.used.filter((u) => u === l.subject).length).toBe(1);
    }
  });

  it('keeps pivots inside related topics', async () => {
    const { nearDomain } = await import('../src/config/difficulty');
    // Its own graph: other tests here accept live answers into the shared one, which reshapes the walks.
    const { buildGraph } = await import('../src/graph/build');
    const { allModules } = await import('../src/graph/index');
    const g = buildGraph(allModules());
    let pivots = 0;
    let far = 0;
    // Thirty walks: with fifteen, any change to the data reshuffled the walks enough to swing the rate by 0.03.
    for (let i = 0; i < 30; i++) {
      let run = startRun(g, { mode: 'free', seed: `PIVOT-${i}` });
      const rng = mulberry32(i);
      for (let step = 0; step < 25 && run.active; step++) {
        const a = run.active;
        const from = run.chain[run.chain.length - 1]?.answer;
        if (a.via && from) {
          pivots++;
          const d1 = g.entities.get(from)!.domain;
          const d2 = g.entities.get(a.subject)!.domain;
          if (!nearDomain(d1, d2) && !nearDomain(d2, d1)) far++;
        }
        const pool = a.picked.viable;
        run = submit(g, run, name(pool[Math.floor(rng() * pool.length)])!, 1000).run;
      }
    }
    expect(pivots).toBeGreaterThan(20);
    // Most far pivots are a person to their country (Vivaldi → Vienna, Borges → Argentina): about a quarter.
    expect(far / pivots).toBeLessThan(0.3);
  }, 150_000);

  it('asks questions a person can brainstorm: most have several answers and famous ones', () => {
    let total = 0;
    let multi = 0;
    let famous = 0;
    for (let i = 0; i < 12; i++) {
      const { run } = play(`EASY-${i}`, 12);
      void run;
      let r = startRun(g, { mode: 'free', seed: `EASY-${i}` });
      const rng = mulberry32(i + 5);
      for (let step = 0; step < 12 && r.active; step++) {
        const q = r.active.picked.question;
        total++;
        if (q.answers.length >= 3) multi++;
        if (Math.max(...q.answers.map((id) => g.entities.get(id)!.fame)) >= 3) famous++;
        const pool = r.active.picked.viable;
        r = submit(g, r, name(pool[Math.floor(rng() * pool.length)])!, 1000).run;
      }
    }
    expect(multi / total).toBeGreaterThan(0.6);
    expect(famous / total).toBeGreaterThan(0.9);
  });
});

describe('multiple-answer mode', () => {
  it('asks "Name N …" and needs N distinct answers before moving on', () => {
    const run0 = startRun(g, { mode: 'free', seed: 'MULTI-1', multi: true });
    const a = run0.active!;
    expect(a.need).toBeGreaterThanOrEqual(2);
    expect(a.prompt).toMatch(new RegExp(`^Name ${a.need} .+\\.$`));
    expect(a.picked.open).toBeGreaterThanOrEqual(a.need! + 2);

    let run = run0;
    const pool = a.picked.viable;
    for (let i = 0; i < a.need!; i++) {
      const res = submit(g, run, name(pool[i])!, 1000);
      expect(res.verdict.kind).toBe('accept');
      run = res.run;
      if (i < a.need! - 1) {
        expect(run.active!.n, 'still the same round').toBe(a.n);
        expect(run.active!.got).toHaveLength(i + 1);
        expect(res.progress).toEqual({ got: i + 1, need: a.need });
        // The same answer twice is a duplicate, not progress.
        expect(submit(g, run, name(pool[i])!, 1000).verdict.kind).toBe('duplicate');
      }
    }
    expect(run.chain).toHaveLength(a.need!);
    expect(run.active!.n).toBe(a.n + 1);
  });

  it('plays a seven-answer round, keeps aliases as one answer, and then advances', () => {
    let run = startRun(g, { mode: 'free', seed: 'SEVEN', startAt: 21, multi: true, starters: ['kg_woman'] });
    expect(run.active?.prompt).toBe('Name 7 women.');
    const question = run.active!.picked.question;
    const first = submit(g, run, 'Beyonce', 1000);
    expect(first.progress).toEqual({ got: 1, need: 7 });
    expect(submit(g, first.run, 'Beyoncé', 1000).verdict.kind).toBe('duplicate');
    const rest = first.run.active!.picked.viable.filter((id) => id !== 'pop_beyonce').slice(0, 6);
    run = first.run;
    for (const id of rest) {
      const result = submit(g, run, name(id)!, 1000);
      expect(result.verdict.kind).toBe('accept');
      run = result.run;
    }
    expect(run.chain).toHaveLength(7);
    expect(run.active?.picked.question.id).not.toBe(question.id);
    expect(run.active?.need).toBeGreaterThan(1);
  });

  it('a wrong answer, or the clock, ends the round with progress recorded', () => {
    const run0 = startRun(g, { mode: 'free', seed: 'MULTI-2', multi: true });
    const a = run0.active!;
    const first = submit(g, run0, name(a.picked.viable[0])!, 1000).run;
    const over = timeout(g, first, '');
    expect(over.over?.reason).toBe('timeout');
    expect(over.over?.progress).toEqual({ got: 1, need: a.need });
  });

  it('gives lists more time than single questions', () => {
    const t = runTier(1);
    expect(roundSeconds(t, 1)).toBe(t.seconds);
    expect(roundSeconds(t, 3)).toBeGreaterThan(t.seconds * 1.8);
    expect(needFor(runTier(1))).toBeLessThan(needFor(runTier(30)));
  });

  it('plays 20 rounds without running dry', () => {
    const { run, asked } = play('MULTI-LONG', 20, { multi: true });
    expect(asked.length).toBeGreaterThanOrEqual(15);
    expect(run.chain.length).toBeGreaterThan(asked.length);
  });

  it('pluralises prompts: "Name 3 Brazilian footballers.", "Name 7 women."', () => {
    const brazil = [...g.entities.values()].find((e) => e.type === 'country' && e.name === 'Brazil')!;
    const q = questionsFor(g, brazil.id).find((x) => x.rel === 'citizen_of' && x.group === 'footballer')!;
    expect(pluralPrompt(g, q, 3)).toBe('Name 3 Brazilian footballers.');
    expect(pluralPrompt(g, hubQ('kg_woman'), 7)).toBe('Name 7 women.');
    expect(pluralPrompt(g, hubQ('kg_footballer'), 3)).toBe('Name 3 footballers.');
    expect(pluralWord('city')).toBe('cities');
    expect(pluralWord('businessperson')).toBe('businesspeople');
    expect(pluralWord('human')).toBe('humans');
    expect(pluralWord('goalkeeper')).toBe('goalkeepers');
    expect(pluralWord('monarch')).toBe('monarchs');
    const germany = [...g.entities.values()].find((e) => e.id === 'germany')!;
    const border = questionsFor(g, germany.id).find((x) => x.rel === 'borders')!;
    expect(pluralPrompt(g, border, 3)).toBe('Name 3 countries that share a land border with Germany.');
    const spielberg = [...g.entities.values()].find((e) => e.name === 'Steven Spielberg')!;
    const starring = questionsFor(g, spielberg.id).find((x) => x.rel === 'starring' && x.dir === 'inv')!;
    expect(pluralPrompt(g, starring, 2)).toBe('Name 2 films or television series with Steven Spielberg in the cast.');
  });
});

describe('live verification against Wikidata', () => {
  const fake = (search: unknown[], matches: string[]) =>
    (async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.includes('wbsearchentities')) return new Response(JSON.stringify({ search }));
      return new Response(JSON.stringify({ results: { bindings: matches.map((m) => ({ x: { value: `http://www.wikidata.org/entity/${m}` } })) } }));
    }) as unknown as typeof fetch;

  it('builds a machine-checkable condition for category and relation questions', () => {
    expect(canVerify(g, hubQ('kg_video_game'))).toBe(true);
    expect(checkPattern(g, hubQ('kg_video_game'))).toContain('wd:Q7889');
    const brazil = [...g.entities.values()].find((e) => e.type === 'country' && e.name === 'Brazil')!;
    const q = questionsFor(g, brazil.id).find((x) => x.rel === 'citizen_of' && x.group === 'footballer')!;
    const pattern = checkPattern(g, q);
    if (brazil.qid) expect(pattern).toContain('wdt:P27');
  });

  it('accepts an answer Wikidata confirms and rejects one it does not', async () => {
    const q = hubQ('kg_video_game');
    const hit = await verifyOnline(g, q, 'Obscure Indie Game', {
      fetchFn: fake([{ id: 'Q1', label: 'Obscure Indie Game', description: 'video game' }, { id: 'Q2', label: 'Obscure' }], ['Q1']),
    });
    expect(hit).toEqual({ qid: 'Q1', label: 'Obscure Indie Game', description: 'video game' });
    const miss = await verifyOnline(g, q, 'Obscure Person', { fetchFn: fake([{ id: 'Q9', label: 'Obscure Person' }], []) });
    expect(miss).toBeNull();
  });

  it('checks documented aliases and refuses search-only matches', async () => {
    const q = hubQ('kg_video_game');
    const hits = [
      { id: 'Q1', label: 'Game Number One', match: { text: 'Common Alias' } },
      { id: 'Q2', label: 'Game Number Two', match: { text: 'Common Alias' } },
    ];
    expect(await verifyOnline(g, q, 'Common Alias', { fetchFn: fake(hits, ['Q1']) })).toMatchObject({ qid: 'Q1' });
    // Two items that both pass are both right ("solitaire" the game and the genre): credit one.
    expect(['Q1', 'Q2']).toContain((await verifyOnline(g, q, 'Common Alias', { fetchFn: fake(hits, ['Q1', 'Q2']) }))?.qid);
    expect(await verifyOnline(g, q, 'Game Number', { fetchFn: fake(hits, ['Q1']) })).toBeNull();
    expect(await verifyOnline(g, q, 'Common Alias', { fetchFn: fake(hits, ['Q1']), signal: AbortSignal.abort() })).toBeNull();
    expect(checkPattern(g, { ...q, closed: true })).toBeNull();
    expect(checkPattern(g, { ...q, subject: 'paris', dir: 'inv', rel: 'born_city', group: 'missing group' })).toBeNull();
  });

  it('finds a name typed differently from every title, and only that name', async () => {
    const q = hubQ('kg_video_game');
    const page = (title: string, id: string) => ({ title, ns: 0, pageprops: { wikibase_item: id } });
    const requests: string[] = [];
    const fetchFn = (async (input: URL | RequestInfo) => {
      const url = String(input);
      requests.push(url);
      if (url.includes('wbsearchentities')) return Response.json({ search: [] });
      if (url.includes('generator=search')) {
        return Response.json({ query: { pages: [page('Obscure Indie Sequel', 'Q8'), page('Obscure Indie (video game)', 'Q7')] } });
      }
      if (url.includes('wikipedia')) return Response.json({ query: { pages: [{ title: 'x', missing: true }] } });
      return Response.json({ results: { bindings: [{ x: { value: 'http://www.wikidata.org/entity/Q7' } }, { x: { value: 'http://www.wikidata.org/entity/Q8' } }] } });
    }) as typeof fetch;
    // "game" is the question's own word, and word order doesn't matter.
    await expect(verifyOnline(g, q, 'the indie game Obscure', { fetchFn })).resolves.toMatchObject({ qid: 'Q7', label: 'Obscure Indie (video game)' });
    expect(requests.some((u) => u.includes('generator=search'))).toBe(true);
    // Nothing beyond the question's words: no search at all.
    requests.length = 0;
    await expect(verifyOnline(g, q, 'video game', { fetchFn })).resolves.toBeNull();
    expect(requests.some((u) => u.includes('generator=search'))).toBe(false);
  });

  it('can prove a matching athlete through direct statements when the query service is unavailable', async () => {
    const claim = (id: string) => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } });
    const fetchFn = (async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.includes('wbsearchentities')) return Response.json({ search: [{ id: 'Q9', label: 'Verified Athlete' }] });
      if (url.includes('wbgetentities')) {
        return Response.json({ entities: { Q9: { claims: { P31: [claim('Q5')], P106: [claim('Q937857')] } } } });
      }
      return new Response(null, { status: 503 });
    }) as typeof fetch;
    await expect(verifyOnline(g, hubQ('kg_sportsperson'), 'Verified Athlete', { fetchFn })).resolves.toMatchObject({ qid: 'Q9' });
  });

  it('checks a film’s credits directly when the query service is down, respecting statement ranks', async () => {
    const question = questionsFor(g, 'titanic').find((q) => q.dir === 'fwd' && q.rel === 'starring')!;
    const claim = (id: string, rank: string) => ({ rank, mainsnak: { datavalue: { value: { id } } } });
    const fetchFn = (async (input: URL | RequestInfo) => {
      const url = new URL(String(input));
      const search = url.searchParams.get('search');
      if (search) return Response.json({ search: [{ id: search === 'Missing Credit' ? 'Q9' : 'Q10', label: search }] });
      if (url.searchParams.get('ids') === 'Q44578') {
        return Response.json({ entities: { Q44578: { claims: {
          P161: [claim('Q9', 'normal'), claim('Q99', 'preferred'), claim('Q10', 'deprecated')],
        } } } });
      }
      return new Response(null, { status: 503 });
    }) as typeof fetch;
    await expect(verifyOnline(g, question, 'Missing Credit', { fetchFn })).resolves.toMatchObject({ qid: 'Q9' });
    await expect(verifyOnline(g, question, 'Removed Credit', { fetchFn })).resolves.toBeNull();
  });

  it('requires a city to be a city and supports exact taxonomic scopes', async () => {
    const q = questionsFor(g, 'france').find((question) => question.dir === 'inv' && question.rel === 'city_in')!;
    expect(checkPattern(g, q)).toContain('wdt:P31/wdt:P279* wd:Q515');
    const claim = (id: string) => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } });
    const fetchFn = (async (input: URL | RequestInfo) => {
      const url = new URL(String(input));
      if (url.searchParams.has('search')) return Response.json({ search: [{ id: 'Q9', label: 'French Museum' }] });
      if (url.searchParams.get('ids') === 'Q9') {
        return Response.json({ entities: { Q9: { claims: { P17: [claim('Q142')], P31: [claim('Q33506')] } } } });
      }
      return new Response(null, { status: 503 });
    }) as typeof fetch;
    await expect(verifyOnline(g, q, 'French Museum', { fetchFn })).resolves.toBeNull();
    expect(checkPattern(g, hubQ('lex_bird'))).toBe('{ ?x wdt:P171+ wd:Q5113 . hint:Prior hint:gearing "forward" . }');
    expect(checkPattern(g, hubQ('amphibians'))).toBe('{ ?x wdt:P171+ wd:Q10908 . hint:Prior hint:gearing "forward" . }');
  });

  it('uses a second query provider for taxonomy when Wikidata’s query service is unavailable', async () => {
    const fetchFn = (async (input: URL | RequestInfo) => {
      const url = new URL(String(input));
      if (url.searchParams.has('search')) return Response.json({ search: [{ id: 'Q9', label: 'An obscure bird' }] });
      if (url.hostname === 'qlever.dev') {
        expect(url.searchParams.get('query')).toContain('wdt:P171+ wd:Q5113');
        expect(url.searchParams.get('query')).toContain('PREFIX wdt:');
        return Response.json({ results: { bindings: [{ x: { value: 'http://www.wikidata.org/entity/Q9' } }] } });
      }
      return new Response(null, { status: 503 });
    }) as typeof fetch;
    await expect(verifyOnline(g, hubQ('lex_bird'), 'An obscure bird', { fetchFn })).resolves.toMatchObject({ qid: 'Q9' });
  });

  it('can prove an exact Wikipedia redirect that Wikidata search missed', async () => {
    const fetchTitle = (disambiguation?: string, tofragment?: string) =>
      (async (input: URL | RequestInfo) => {
        const url = new URL(String(input));
        if (url.searchParams.has('search')) return new Response(null, { status: 429 });
        if (url.hostname === 'en.wikipedia.org') {
          return Response.json({ query: {
            redirects: [{ from: 'Sunda colugo', to: 'Sunda flying lemur', tofragment }],
            pages: [{ title: 'Sunda flying lemur', ns: 0, pageprops: { wikibase_item: 'Q9', disambiguation } }],
          } });
        }
        return Response.json({ results: { bindings: [{ x: { value: 'http://www.wikidata.org/entity/Q9' } }] } });
      }) as typeof fetch;
    const q = hubQ('lex_mammal');
    await expect(verifyOnline(g, q, 'Sunda colugo', { fetchFn: fetchTitle() })).resolves.toMatchObject({ qid: 'Q9', label: 'Sunda colugo' });
    await expect(verifyOnline(g, q, 'Sunda colugo', { fetchFn: fetchTitle('') })).resolves.toBeNull();
    await expect(verifyOnline(g, q, 'Sunda colugo', { fetchFn: fetchTitle(undefined, 'A section') })).resolves.toBeNull();
  });

  it('fails closed on network trouble', async () => {
    const boom = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await verifyOnline(g, hubQ('kg_video_game'), 'Fortnite', { fetchFn: boom })).toBeNull();
  });

  it('credits a verified answer and continues the chain', () => {
    let run = startRun(g, { mode: 'free', seed: 'EXT-1' });
    const q = run.active!.picked.question;
    expect(q.answers.length).toBeGreaterThan(0);
    // Pretend the archive missed an answer: the external path adds an entity and continues.
    const id = 'ext_QTEST';
    g.entities.set(id, { id, name: 'Test Answer', type: q.answerTypes[0], domain: 'pop', fame: 3, aliases: [], tags: [] });
    const res = accept(g, run, id, 'test answer', 1500, 'external');
    run = res.run;
    expect(res.verdict).toEqual({ kind: 'accept', id, how: 'external' });
    expect(run.chain[0].verified).toBe('external');
    expect(run.chain[0].answer).toBe(id);
    g.entities.delete(id);
  });
});

describe('submitted answer checks', () => {
  it('keeps live answers out of the bundled archive and daily rounds', async () => {
    const source = new LocalGraphSource(g);
    const run = source.start({ mode: 'free', seed: 'EXT-2', topic: 'soccer', starters: ['kg_footballer'] });
    const daily = source.start({ mode: 'daily', seed: 'DAILY-CHECK' });
    const size = g.entities.size;
    const answer = { qid: 'Q999999999', label: 'Previously unlisted answer' };
    expect(source.canVerify(daily)).toBe(false);
    expect(await source.verify(daily, answer.label)).toEqual({ status: 'no-match' });
    expect(source.acceptExternal(daily, answer, answer.label, 1000).verdict.kind).toBe('unverified');
    const result = source.acceptExternal(run, answer, answer.label, 1000);
    expect(result.verdict.kind).toBe('accept');
    expect(result.run.active).toBeTruthy();
    expect(result.run.active?.subject).toBe('kg_football_club');
    expect(result.run.active?.topicPivot).toBeUndefined();
    expect(source.entity('ext_Q999999999')?.name).toBe(answer.label);
    expect(g.entities.size).toBe(size);
    expect(source.start({ mode: 'daily', seed: 'DAILY-CHECK' })).toEqual(daily);
  });
  it('verifies a roster answer and its spelling variants without sending the guess to a third-party search', async () => {
    const source = new LocalGraphSource(g);
    let run = source.start({ mode: 'free', seed: 'ROSTER', topic: 'soccer', multi: true, starters: ['kg_footballer'] });
    const player = [998765432, 'Fábia Roster Test', [7156], [155], 1] as const;
    const original = globalThis.fetch;
    const requests: string[] = [];
    globalThis.fetch = (async (input: URL | RequestInfo) => {
      const url = String(input);
      requests.push(url);
      return Response.json({ fabiarostertest: [player], fabiarostert: [player] });
    }) as typeof fetch;
    try {
      const checked = await source.verify(run, 'Fabia Roster Test');
      const result = checked.status === 'match' ? checked.answer : null;
      expect(result).toEqual({ qid: 'Q998765432', label: 'Fábia Roster Test', linked: ['Q7156', 'Q155'] });
      expect(requests).toEqual([expect.stringMatching(/\/data\/football-roster\/[0-9a-f]{2}\.json$/)]);
      expect(await source.verify(run, 'Fábia Roster Test')).toEqual({ status: 'match', answer: result });
      expect(requests).toHaveLength(1);
      run = source.acceptExternal(run, result!, 'Fabia Roster Test', 1000).run;
      const alias = await source.verify(run, 'Fabia Roster T');
      expect(alias.status).toBe('match');
      expect(source.acceptExternal(run, alias.status === 'match' ? alias.answer : result!, 'Fabia Roster T', 1000).verdict.kind).toBe('duplicate');
    } finally {
      globalThis.fetch = original;
    }
  });

  it('uses the roster facts to resolve a shared name within the clue’s scope', async () => {
    const brazil = questionsFor(g, 'brazil').find((q) => q.rel === 'citizen_of' && q.group === 'footballer')!;
    const barcelona = questionsFor(g, 'soccer_fc_barcelona').find((q) => q.rel === 'plays_for' && q.group === 'footballer')!;
    const name = 'Roster Same Name';
    const hash = footballPage(key(name));
    const pages = new Map<string, FootballPage>([[hash, {
      rostersamename: [[995000001, name, [7156], [155], 1], [995000002, name, [8682], [414]]],
    }]]);
    const signal = new AbortController().signal;
    await expect(lookupFootballRoster(g, brazil, name, pages, signal)).resolves.toMatchObject({ qid: 'Q995000001' });
    await expect(lookupFootballRoster(g, barcelona, name, pages, signal)).resolves.toMatchObject({ qid: 'Q995000001' });
    await expect(lookupFootballRoster(g, hubQ('kg_woman'), name, pages, signal)).resolves.toMatchObject({ qid: 'Q995000001' });
    await expect(lookupFootballRoster(g, hubQ('kg_footballer'), name, pages, signal)).resolves.toBeNull();
    await expect(lookupFootballRoster(g, hubQ('kg_video_game'), name, pages, signal)).resolves.toBeNull();
  });
  it('asks Wikidata once per answer text, and peek never changes the run', async () => {
    const source = new LocalGraphSource(g);
    const run = source.start({ mode: 'free', seed: 'CACHE-1' });
    const original = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async (input: URL | RequestInfo) => {
      calls++;
      const url = String(input);
      if (url.includes('wbsearchentities')) return new Response(JSON.stringify({ search: [{ id: 'Q9', label: 'Zzyzx Test' }] }));
      return new Response(JSON.stringify({ results: { bindings: [{ x: { value: 'http://www.wikidata.org/entity/Q9' } }] } }));
    }) as unknown as typeof fetch;
    try {
      if (!source.canVerify(run)) return; // this opening has no machine-checkable condition
      expect(source.peek(run, 'zzyzx test')).toBe('unverified');
      const first = await source.verify(run, 'zzyzx test');
      const afterProof = calls;
      const again = await source.verify(run, 'Zzyzx  Test');
      expect(first.status === 'match' && first.answer.qid).toBe('Q9');
      expect(again).toEqual(first);
      expect(afterProof).toBeGreaterThanOrEqual(2);
      expect(calls).toBe(afterProof); // a confirmed guess is cached
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('men’s World Cup editions', () => {
  const q = hubQ('soccer_men_s_fifa_world_cup');
  it('lists all 23 tournaments, 1930–2026, as a complete list', () => {
    expect(q.closed).toBe(true);
    expect(q.answers).toHaveLength(23);
  });
  it.each([
    ['2006 men\'s FIFA world cup', 'soccer_world_cup_2006'],
    ['2002 men\'s world cup', 'soccer_world_cup_2002'],
    ['World Cup 2018', 'soccer_world_cup_2018'],
    ['Germany 2006', 'soccer_world_cup_2006'],
    ['Qatar 2022', 'soccer_2022_world_cup'],
  ])('accepts %s', (typed, id) => {
    expect(judge(g, q, typed, none)).toMatchObject({ kind: 'accept', id });
  });
});

describe('Name an animal', () => {
  const q = questionsFor(g, 'kg_animal').find((x) => x.text === 'Name an animal.')!;
  it('accepts everyday animals, from species banks, word lists and the added list', () => {
    for (const t of ['dog', 'cow', 'whale', 'rabbit', 'crab', 'snail', 'octopus', 'butterfly', 'snake', 'starfish', 'skunk']) {
      expect(judge(g, q, t, none).kind, t).toBe('accept');
    }
  });
  it('leaves breeds out and checks the rest against Animalia', () => {
    expect(judge(g, q, 'Labrador Retriever', none).kind).not.toBe('accept');
    expect(checkPattern(g, q)).toContain('wd:Q729');
  });
});

describe('Name a rock song', () => {
  const q = questionsFor(g, 'wd_Q11399').find((x) => x.text === 'Name a rock song.')!;
  it('counts subgenres, the performer’s genre, and titles two rock songs share', () => {
    for (const t of ['Smells Like Teen Spirit', 'Bohemian Rhapsody', 'Wonderwall', 'Hey Jude', 'Stairway to Heaven', 'One']) {
      expect(judge(g, q, t, none).kind, t).toBe('accept');
    }
  });
  it('checks live through subgenres and the performer', () => {
    const p = checkPattern(g, q)!;
    expect(p).toContain('wdt:P136/wdt:P279* wd:Q11399');
    expect(p).toContain('wdt:P175/wdt:P136');
  });
});

describe('Name a businessperson and Name a star', () => {
  const ask = (hub: string, text: string) => questionsFor(g, hub).find((x) => x.text === text)!;
  it('counts entrepreneurs, magnates, executives and investors', () => {
    const q = ask('kg_businessperson', 'Name a businessperson.');
    for (const t of ['Elon Musk', 'Jeff Bezos', 'Warren Buffett', 'Henry Ford', 'Steve Jobs', 'Jack Ma']) expect(judge(g, q, t, none).kind, t).toBe('accept');
  });
  it('counts every kind of star, and double and multiple stars', () => {
    const q = ask('kg_star', 'Name a star.');
    for (const t of ['Sirius', 'Betelgeuse', 'Polaris', 'Alpha Centauri', 'Proxima Centauri', 'Sun', 'Mira']) expect(judge(g, q, t, none).kind, t).toBe('accept');
    expect(checkPattern(g, q)).toContain('wd:Q50053');
  });
});
