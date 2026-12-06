import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { distance, key, tolerance } from '../src/engine/normalize';
import { buildGraph } from '../src/graph/build';
import { entities, facts, module } from '../src/graph/dsl';
import { questionsFor } from '../src/engine/questions';
import { g, none, q } from './helpers';

describe('normalize', () => {
  it('folds diacritics and transliteration quirks', () => {
    expect(key('Coandă')).toBe(key('Coanda'));
    expect(key('Dvořák')).toBe(key('Dvorak'));
    expect(key('Łódź')).toBe('lodz');
    expect(key('Straße')).toBe('strasse');
  });
  it('drops leading articles, punctuation and case', () => {
    expect(key('The Treaty of Trianon')).toBe(key('treaty of trianon'));
    expect(key('  Austria-Hungary ')).toBe(key('austria hungary'));
    expect(key('Rock & Roll')).toBe(key('rock and roll'));
  });
  it('treats arabic and roman numerals alike', () => {
    expect(key('Franz Joseph 1')).toBe(key('Franz Joseph I'));
    expect(key('Mehmed 2')).toBe(key('Mehmed II'));
  });
  it('expands St and Mt', () => {
    expect(key('St Petersburg')).toBe(key('Saint Petersburg'));
  });
  it('scales typo tolerance with length', () => {
    expect(tolerance(4)).toBe(0);
    expect(tolerance(6)).toBe(1);
    expect(tolerance(10)).toBe(2);
    expect(tolerance(16)).toBe(3);
    expect(distance('porshce', 'porsche')).toBe(1); // transposition
  });
});

describe('judge', () => {
  const founded = q('porsche|founded_by|fwd');

  it.each([
    ['uk|city_in|inv', 'Wrexham'],
    ['south_america|in_continent|inv', 'Suriname'],
    ['canada|borders|fwd', 'Denmark'],
    ['nobel_medicine|won|inv', 'Tu Youyou'],
    ['soccer_2022_world_cup|scored_at|inv', 'Alphonso Davies'],
    ['soccer_2022_world_cup|started_at|inv', 'Alphonso Davies'],
    ['games_chess_pieces_and_rules|member_of|inv', 'en passant'],
    ['games_chess_pieces_and_rules|member_of|inv', 'e.p.'],
    ['kg_drink|member_of|inv', 'latte'],
    ['kg_drink|member_of|inv', 'flat white'],
    ['wd_Q1303|named_after|fwd', 'Moscow'],
    ['wd_Q1303|named_after|fwd', 'Moscow region'],
    ['paris|born_city|inv|philosopher', 'Simone Weil'],
    ['paris|born_city|inv|philosopher', 'Gilles Deleuze'],
    ['paris|born_city|inv|philosopher', 'Gabriel Marcel'],
    ['lex_mammal|member_of|inv', 'cat'],
    ['lex_bird|member_of|inv', 'penguin'],
    ['soccer_world_cup_2026|world_cup_host|fwd', 'Canada'],
    ['soccer_world_cup_2026|world_cup_host|fwd', 'Mexico'],
    ['soccer_world_cup_2026|world_cup_host|fwd', 'United States'],
    ['soccer_world_cup_2026|world_cup_winner|fwd', 'Spain'],
    ['soccer_women_world_cup_2023|world_cup_winner|fwd', 'Spain'],
    ['soccer_world_cup_1974|world_cup_winner|fwd', 'West Germany'],
  ])('credits %s with the expanded archive', (id, answer) => {
    expect(judge(g, q(id), answer, none).kind).toBe('accept');
  });

  it.each([
    ['soccer_la_liga_2026', 20],
    ['soccer_premier_league_2026', 20],
    ['lol_worlds_champions', 11],
    ['lol_worlds_finalists', 20],
    ['pop_animated_oscar_winners', 25],
    ['games_chess_pieces_and_rules', 9],
  ])('serves the full reviewed set for %s', (hub, count) => {
    const question = q(`${hub}|member_of|inv`);
    expect(question.closed).toBe(true);
    expect(question.answerSource).toMatch(/^https:\/\//);
    expect(question.answers).toHaveLength(count);
    for (const id of question.answers) expect(judge(g, question, g.entities.get(id)!.name, none)).toMatchObject({ kind: 'accept', id });
  });

  it('credits Barcelona aliases and a clear typo as one club, scoped to the clue', () => {
    const league = q('soccer_la_liga_2026|member_of|inv');
    for (const name of ['Barcelona', 'Barça', 'FCB', 'F.C. Barcelona', 'Fútbol Club Barcelona']) {
      expect(judge(g, league, name, none)).toEqual({ kind: 'accept', id: 'soccer_fc_barcelona', how: 'exact' });
    }
    expect(judge(g, league, 'Barcelna', none)).toEqual({ kind: 'accept', id: 'soccer_fc_barcelona', how: 'fuzzy' });
    expect(judge(g, league, 'Barça', new Set(['soccer_fc_barcelona']))).toEqual({ kind: 'duplicate', id: 'soccer_fc_barcelona' });
    expect(judge(g, league, 'Barcelona Atlètic', none).kind).not.toBe('accept');
  });

  it('asks for a qualifier without choosing a different club after one was used', () => {
    const league = q('soccer_premier_league_2026|member_of|inv');
    expect(judge(g, league, 'Manchester', none)).toEqual({ kind: 'ambiguous' });
    expect(judge(g, league, 'Manchester', new Set(['soccer_manchester_united']))).toEqual({ kind: 'ambiguous' });
    expect(judge(g, league, 'Man Utd', none)).toMatchObject({ kind: 'accept', id: 'soccer_manchester_united' });
    expect(judge(g, league, 'MCFC', none)).toMatchObject({ kind: 'accept', id: 'soccer_bank_manchestercity' });
  });

  it('credits common coffee drinks under alternate names and treats the list as open', () => {
    const coffee = q('food_coffee_drinks|member_of|inv');
    expect(coffee.closed).toBe(false);
    for (const name of ['Latte', 'flat white', 'frappe', 'Cafe au lait', 'cafe con leche', 'iced coffee', 'Dalgona coffee']) {
      expect(judge(g, coffee, name, none).kind).toBe('accept');
    }
    expect(judge(g, coffee, 'Borgward', none).kind).toBe('unverified');
  });

  it('credits short transpositions and ambiguous place names when the clue resolves them', () => {
    expect(judge(g, q('games_chess_pieces_and_rules|member_of|inv'), 'pwan', none)).toEqual({
      kind: 'accept', how: 'fuzzy', id: 'games_pawn',
    });
    expect(judge(g, q('uk|city_in|inv'), 'Lnodon', none)).toEqual({ kind: 'accept', how: 'fuzzy', id: 'london' });
    expect(judge(g, q('wd_Q1303|named_after|fwd'), 'Mosocw', none)).toEqual({
      kind: 'accept', how: 'fuzzy', id: 'wd_Q1697',
    });
  });

  it('keeps Moscow and the Moscow region distinct outside the naming clue', () => {
    expect(judge(g, q('russia|capital|fwd'), 'Moscow', none)).toMatchObject({ kind: 'accept', id: 'moscow' });
    expect(judge(g, q('russia|capital|fwd'), 'Moscow Oblast', none)).toMatchObject({ kind: 'wrong' });
  });

  it('distinguishes the birthplace of Albert Camus from the Paris answers', () => {
    expect(judge(g, q('paris|born_city|inv|philosopher'), 'Albert Camus', none)).toEqual({ kind: 'wrong', id: 'camus' });
    expect(judge(g, q('dreans|born_city|inv|philosopher'), 'Albert Camus', none)).toMatchObject({ kind: 'accept' });
  });

  it('accepts exact names and aliases', () => {
    expect(judge(g, founded, 'Ferdinand Porsche', none)).toMatchObject({ kind: 'accept', id: 'ferdinand_porsche' });
    const usa = q('usa|in_continent|fwd');
    expect(judge(g, usa, 'north america', none)).toMatchObject({ kind: 'accept' });
    const bordersCanada = q('canada|borders|fwd');
    for (const name of ['USA', 'US', 'America', 'United States of America']) {
      expect(judge(g, bordersCanada, name, none)).toMatchObject({ kind: 'accept', id: 'usa' });
    }
  });

  it('accepts unique surnames and asks for clarification when founders share one', () => {
    expect(judge(g, { ...founded, answers: ['ferdinand_porsche'] }, 'Porsche', none)).toMatchObject({ kind: 'accept', id: 'ferdinand_porsche', how: 'surname' });
    // Two founders share the name: ask which, or take the far better known of them. Never refuse it.
    const both = judge(g, founded, 'Porsche', none);
    if (both.kind === 'accept') expect(both.id).toBe('ferdinand_porsche');
    else expect(both).toEqual({ kind: 'ambiguous' });
  });

  it('accepts diacritic-free and lightly misspelled answers', () => {
    const born = q('coanda|born_city|fwd');
    expect(judge(g, born, 'Bucuresti', none)).toMatchObject({ kind: 'accept', id: 'bucharest' });
    expect(judge(g, born, 'Bucharst', none)).toMatchObject({ kind: 'accept', id: 'bucharest', how: 'fuzzy' });
    const coanda = q('romania|born_country|inv|engineer');
    expect(judge(g, coanda, 'Henri Coandă', none)).toMatchObject({ kind: 'accept', id: 'coanda' });
    expect(judge(g, coanda, 'henri coanda', none)).toMatchObject({ kind: 'accept', id: 'coanda' });
  });

  it('marks provably wrong answers as wrong', () => {
    const germanCars = q('germany|hq_country|inv|automaker');
    // Ford is recorded as an American company → provably not German.
    expect(judge(g, germanCars, 'Ford', none)).toMatchObject({ kind: 'wrong', id: 'ford' });
    // The city's existence does not disprove a manufacturer with the same name.
    expect(judge(g, germanCars, 'Berlin', none)).toEqual({ kind: 'unverified' });
    // Closed set: Germany's capital.
    expect(judge(g, q('germany|capital|fwd'), 'Munich', none)).toMatchObject({ kind: 'wrong', id: 'munich' });
  });

  it('never kills a run for an uncatalogued answer', () => {
    const germanCars = q('germany|hq_country|inv|automaker');
    expect(judge(g, germanCars, 'Borgward', none)).toEqual({ kind: 'unverified' });
    expect(judge(g, germanCars, 'asdfgh', none)).toEqual({ kind: 'unverified' });
  });

  it('does not accept a typo that is closer to a different archive entity', () => {
    // "Austira" is one transposition from Austria (an archive country), not from Australia.
    const oceania = q('oceania|in_continent|inv');
    const v = judge(g, oceania, 'Austira', none);
    expect(v.kind).not.toBe('accept');
  });

  it('keeps an equally close spelling match unverified', () => {
    const graph = buildGraph([module(
      entities('games', [
        ['start', 'Start', 'concept', 5],
        ['maren', 'Maren', 'concept', 4],
        ['mabel', 'Mabel', 'concept', 4],
      ]),
      facts([['start', 'archive_fact', 'maren', { q: 'Who won the match?' }]]),
    )]);
    const [question] = questionsFor(graph, 'start');
    expect(judge(graph, question, 'Marel', none)).toEqual({ kind: 'unverified' });
  });

  it('flags answers already in the chain as duplicates, not failures', () => {
    const european = q('europe|in_continent|inv');
    expect(judge(g, european, 'Germany', new Set(['germany']))).toMatchObject({ kind: 'duplicate', id: 'germany' });
  });

  it('never rules out a regional official language (open lists)', () => {
    // India's archive list (Hindi, English) is partial: Tamil is a scheduled language.
    expect(judge(g, q('india|official_language|fwd'), 'Tamil', none)).toEqual({ kind: 'unverified' });
    expect(judge(g, q('tamil|official_language|inv'), 'India', none)).toEqual({ kind: 'unverified' });
    // France's list is complete, so German is provably wrong there.
    expect(judge(g, q('france|official_language|fwd'), 'German', none)).toMatchObject({ kind: 'wrong' });
  });

  it('treats empty input as empty', () => {
    expect(judge(g, founded, '   ', none)).toEqual({ kind: 'empty' });
  });
});

describe('landmark bank', () => {
  it('accepts world-famous landmarks', () => {
    // The hand-written landmark bank is folded into the broad attractions category.
    const landmark = questionsFor(g, 'kg_attraction').find((x) => x.rel === 'member_of' && x.dir === 'inv')!;
    for (const typed of ['great wall of china', 'CN Tower', 'Chichén Itzá', 'chichen itza', 'Machu Picchu', 'Statue of Liberty', 'the pyramids', 'Big Ben']) {
      expect(judge(g, landmark, typed, none).kind, typed).toBe('accept');
    }
  });
});

describe('World Cup editions', () => {
  it('accepts the usual ways of writing an edition', () => {
    const won = q('france|world_cup_winner|inv');
    for (const typed of ["2018 men's FIFA world cup", '2018 FIFA World Cup', 'World Cup 2018', '1998 World Cup', '2018 mens world cup']) {
      expect(judge(g, won, typed, none).kind, typed).toBe('accept');
    }
  });
});
