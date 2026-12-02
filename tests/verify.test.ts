import { describe, expect, it } from 'vitest';
import { nameMatches } from '../src/engine/verify';

describe('live check name matching', () => {

  it('accepts a Wikidata label with a typo (Billie "Eillish")', () => {
    expect(nameMatches(['Billie Eillish'], 'billie eilish')).toBe(true);
  });

  it('accepts a fuller alias that starts with the typed name', () => {
    expect(nameMatches(['Billie Eilish Pirate Baird O\'Connell'], 'Billie Eilish')).toBe(true);
  });

  it('accepts exact and accent-insensitive names', () => {
    expect(nameMatches(['Wyatt Sanford'], 'wyatt sanford')).toBe(true);
    expect(nameMatches(['Beyoncé'], 'beyonce')).toBe(true);
  });

  it('rejects unrelated names and very short typos', () => {
    expect(nameMatches(['Billie Eilish discography'], 'Billie Jean')).toBe(false);
    expect(nameMatches(['Cat'], 'cut')).toBe(false);
  });
});
