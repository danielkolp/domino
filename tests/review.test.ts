import { describe, expect, it } from 'vitest';
import { g, q } from './helpers';
import { judge } from '../src/engine/matcher';
import { key } from '../src/engine/normalize';
import { rarity, scoringRange } from '../src/engine/rarity';
import { reviewAnswers, reviewQuestion, reviewReason } from '../src/engine/review';
import { varietyBank } from '../src/engine/variety-bank';
import { LocalGraphSource } from '../src/engine/source';
import { clueHash } from '../src/engine/game';

describe('answer book', () => {
  it('finds approved answers outside the ordinary list and scopes them to their clue', () => {
    const drinks = q('kg_drink|member_of|inv');
    const rows = reviewAnswers(g, drinks, [], id => g.entities.get(id));
    const coke = rows.find(row => row.search.includes(key('Coke Zero')))!;
    expect(coke.name).toBe('Coca-Cola Zero Sugar');
    expect(reviewReason(g, drinks, coke.id)).toContain('Reviewed');
    expect(coke.points).toBe(rarity(g, drinks, coke.id).points);
  });
  it('gives every entry the same points as play, including ties', () => {
    for (const id of ['food_coffee_drinks|member_of|inv', 'france|capital|fwd', 'periodic_table|member_of|inv']) {
      const question = q(id);
      const rows = reviewAnswers(g, question, [], id => g.entities.get(id));
      for (const row of rows) expect(row.points).toBe(rarity(g, question, row.id).points);
      expect(scoringRange(g, question)).toEqual([rows.at(-1)!.points, rows[0].points]);
    }
  });
  it('retains an accepted live answer in the review for that run alone', () => {
    const source = new LocalGraphSource(g);
    const clue = q('kg_footballer|member_of|inv');
    const run = source.start({ mode: 'free', seed: 'test', roguelike: true,
      opening: { subject: clue.subject, qhash: clueHash(clue.id) } });
    const {run: next} = source.acceptExternal(run, {qid:'Q1000050', label:'Mayk Bullerjahn'}, 'mayk bullerjahn', 800);
    const [row] = source.answers(clue, next.chain);
    expect(row).toMatchObject({yours:true, name:'Mayk Bullerjahn', points:next.chain[0].points, url:'https://www.wikidata.org/wiki/Q1000050'});
    expect(clue.answers).not.toContain(row.id);
  });
  it('recognizes the additional Orville cast with and without punctuation', () => {
    const cast = q('wd_Q28429653|starring|fwd');
    expect(cast.answers.length).toBeGreaterThanOrEqual(11);
    for (const answer of ['J Lee', 'Scott Grimes', 'Halston Sage', 'Anne Winters', 'Peter Macon']) {
      expect(judge(g, cast, answer, new Set()), answer).toMatchObject({kind:'accept'});
    }
  });
  it('reconstructs new questions and verifies their source and complete answer list', () => {
    const bank = [...varietyBank(g).values()].flat();
    const named = (rel: string) => bank.filter(q => q.rel === 'extra_' + rel);
    expect(named('oscar_list')).toHaveLength(128);
    expect(named('oscar_role').length).toBeGreaterThan(600);
    expect(named('champion_title')).toHaveLength(173);
    expect(named('champion_class')).toHaveLength(6);
    expect(named('cup_double').length).toBeGreaterThan(18);
    expect(named('chem_group')).toHaveLength(7);
    expect(named('map_capital').length).toBeGreaterThan(60);
    expect(named('orbit_order')).toHaveLength(8);
    for (const clue of bank) {
      expect(reviewQuestion(g, clue.id), clue.id).toBe(clue);
      if (clue.answerSource) expect(clue.answerSource).toMatch(/^https:\/\//);
    }
  });
});
