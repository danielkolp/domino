import { describe, expect, it } from 'vitest';
import { askableFor } from '../src/engine/questions';
import { checkPattern } from '../src/engine/verify';
import { g } from './helpers';

const all = [...g.entities.keys()].flatMap((id) => askableFor(g, id));
const pattern = (text: string) => {
  const q = all.find((x) => x.text.replace(/\*/g, '') === text);
  expect(q, text).toBeDefined();
  return checkPattern(g, q!)!;
};

// Live checks accept anything that fits the pattern, so each must say what kind of thing fits.
describe('live checks are scoped to the kind of answer asked for', () => {
  it('a country, not anything in that continent', () => {
    expect(pattern('Name an Asian country.')).toMatch(/wdt:P30 wd:Q48 \. .*wd:Q6256/);
  });
  it('a river, not anything in that country', () => {
    expect(pattern('Name a major river that flows through Argentina.')).toContain('wd:Q4022');
  });
  it('a studio album, not a song or a compilation', () => {
    expect(pattern('Name a studio album by ABBA.')).toContain('wdt:P7937 wd:Q208569');
  });
  it('a kind of architectural feature, not one particular building', () => {
    const p = pattern('Name an architectural feature.');
    expect(p).toContain('wdt:P279+ wd:Q391414');
    expect(p).not.toContain('wdt:P31');
  });
  it('a human or animal body part, never a plant part', () => {
    expect(pattern('Name a part of the human body.')).toContain('MINUS { ?x wdt:P279*|wdt:P31/wdt:P279* wd:Q20011319');
  });
  it('an award that is not a title, degree or job', () => {
    expect(pattern('Name an award.')).toContain('wd:Q3320743');
  });
  it('an island, not an island country (Cuba the island is its own item)', () => {
    expect(pattern('Name an island.')).toMatch(/wd:Q23442 .*MINUS \{ \?x wdt:P31\/wdt:P279\* wd:Q6256/);
  });
  it('a football club, not a national team', () => {
    expect(pattern('Name a football club in Sweden.')).toMatch(/wd:Q476028 .*MINUS \{ \?x wdt:P31\/wdt:P279\* wd:Q1194951/);
  });
  it('a historical event, not a holiday, a recurring league or "economy of Australia"', () => {
    const p = pattern('Name a historical event that took place in Australia.');
    expect(p).toContain('wd:Q1190554');
    for (const not of ['wd:Q15275719', 'wd:Q1445650', 'wd:Q74817647']) expect(p).toContain(not);
  });
  it('walks class paths up from the answer, so the query service answers in time', () => {
    expect(pattern('Name a football club in Sweden.')).toMatch(/wdt:P279\* wd:Q476028 \. hint:Prior hint:gearing "forward"/);
  });
});
