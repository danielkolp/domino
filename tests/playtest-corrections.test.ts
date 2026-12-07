import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { verifyAnswer } from '../src/engine/verify';
import { g, none, q } from './helpers';

const outcome = (id: string, input: string, used = none) => judge(g, q(id), input, used);
const name = (result: ReturnType<typeof judge>) => result.kind === 'accept' ? g.entities.get(result.id)?.name : null;
describe('live playtest answer corrections', () => {
  it('does not count a black hole as a star in the archive or through live lookup', async () => {
    const id = 'kg_star|member_of|inv';
    for (const input of ['Sagittarius A*', 'Sgr A*', 'Jupiter']) expect(outcome(id, input).kind).not.toBe('accept');
    expect(outcome(id, 'Vega').kind).toBe('accept');
    const fetchFn = async (url: RequestInfo | URL) => {
      if (!String(url).includes('wbsearchentities')) throw new Error('Known black hole must be filtered before a proof query');
      return Response.json({ search: [{ id: 'Q237284', label: 'Sagittarius A*' }] });
    };
    await expect(verifyAnswer(g, q(id), 'Sagittarius A*', { fetchFn })).resolves.toEqual({ status: 'no-match' });
  });

  it('credits distinct spacecraft and never corrects a wrong mission number', () => {
    const id = 'kg_spacecraft|member_of|inv';
    const three = outcome(id, 'Chandrayaan-3');
    expect(name(three)).toBe('Chandrayaan-3');
    expect(three.kind).toBe('accept');
    if (three.kind !== 'accept') throw new Error('Chandrayaan-3 did not count');
    expect(outcome(id, 'Chandrayaan 3', new Set([three.id])).kind).toBe('duplicate');
    expect(name(outcome(id, 'Chandrayaan-2', new Set([three.id])))).toBe('Chandrayaan-2');
    expect(outcome(id, 'Chandrayan-9').kind).not.toBe('accept');
    expect(name(outcome(id, 'Chandrayan-3'))).toBe('Chandrayaan-3');
  });

  it('removes ordinary coffees from the fermented bank and keeps them as drinks', () => {
    const id = 'food_fermented_foods_and_drinks|member_of|inv';
    for (const input of ['Caffè americano', 'Cappuccino', 'Espresso']) {
      expect(outcome(id, input).kind).not.toBe('accept');
      expect(outcome('food_coffee_drinks|member_of|inv', input).kind).toBe('accept');
      expect(q(id).answers.map((a) => g.entities.get(a)?.name)).not.toContain(input);
    }
    for (const input of ['Tapai', 'Kimchi', 'Kombucha']) expect(outcome(id, input).kind).toBe('accept');
    expect(outcome('food_coffee_drinks|member_of|inv', 'shakerato').kind).toBe('accept');
    expect(outcome('kg_cheese|member_of|inv', 'Oka').kind).toBe('accept');
    expect(outcome('lex_dessert|member_of|inv', 'mämmi').kind).toBe('accept');
  });

  it('accepts sourced occupation, native range, cast and ownership links', () => {
    const groups: [string, string[]][] = [
      ['kg_scientist|member_of|inv', ['Marie Curie', 'Charles Darwin', 'Isaac Newton', 'Michael Faraday', 'Alice Ball', 'Tu Youyou', 'Mary Anning', 'Katalin Karikó', 'Jagadish Chandra Bose', 'Rachel Carson']],
      ['india|native_to|inv', ['gaur', 'gharial', 'Indian pangolin', 'barasingha', 'Indian rhinoceros', 'sloth bear']],
      ['wd_Q355116|starring|inv', ['The Sopranos', '30 Rock', 'The LEGO Batman Movie', 'Murderville', 'Running Wilde']],
      ['wd_Q958257|starring|fwd', ['Rob Huebel']],
      ['wd_Q106075513|starring|fwd', ['Corey Burton', 'Jim Cummings']],
      ['wd_Q1140762|starring|fwd', ['Tanya Blount']],
      ['audi|owned_by|inv', ['Audi Sport GmbH', 'Audi Sport']],
      ['australia|in_country|inv|island', ['Phillip Island']],
    ];
    for (const [id, answers] of groups) for (const a of answers) expect.soft(outcome(id, a).kind, a).toBe('accept');
    expect(outcome('india|native_to|inv', 'emperor penguin').kind).not.toBe('accept');
    expect(outcome('audi|owned_by|inv', 'BMW').kind).not.toBe('accept');
  });

  it('counts spelled-out numbers as the same answer, without changing math boundaries', () => {
    const square = 'math_squares_under_200|member_of|inv';
    const prime = 'math_primes_under_100|member_of|inv';
    const digits = outcome(square, '196');
    expect(outcome(square, 'one hundred and ninety-six')).toMatchObject(digits);
    if (digits.kind === 'accept') expect(outcome(square, 'one hundred ninety six', new Set([digits.id])).kind).toBe('duplicate');
    expect(outcome(prime, 'ninety-seven').kind).toBe('accept');
    expect(outcome(prime, 'one').kind).not.toBe('accept');
    expect(outcome(square, 'two hundred').kind).not.toBe('accept');
  });

  it('uses distinct canonical ids for UK garage and 2-step garage', () => {
    const id = 'kg_music_genre|member_of|inv';
    const uk = outcome(id, 'UK garage');
    if (uk.kind !== 'accept') throw new Error('UK garage did not count');
    const twoStep = outcome(id, '2-step garage', new Set([uk.id]));
    expect(twoStep.kind).toBe('accept');
    if (twoStep.kind === 'accept') expect(twoStep.id).toBe('wd_Q1751409');
  });
});
