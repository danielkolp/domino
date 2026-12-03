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
});
