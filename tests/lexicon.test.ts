import { describe, expect, it } from 'vitest';
import { LEXICON } from '../src/knowledge/index';

const aliasesOf = (cat: string, name: string) => LEXICON.find((c) => c.id === cat)?.members.find((m) => m[0] === name)?.[2] ?? [];

// WordNet and ConceptNet synonyms mix senses; scripts/knowledge/clean-lexicon-aliases.ts keeps the right one.
describe('word-list aliases', () => {
  it('drops synonyms of other senses of the word', () => {
    expect(aliasesOf('road_vehicle', 'bus')).not.toContain('jalopy');
    expect(aliasesOf('road_vehicle', 'bus')).not.toContain('busbar');
    expect(aliasesOf('fruit', 'nut')).not.toContain('crackpot');
    expect(aliasesOf('clothing', 'tie')).not.toContain('affiliation');
    expect(aliasesOf('tool', 'tool')).not.toContain('creature');
  });
  it('keeps real synonyms', () => {
    expect(aliasesOf('road_vehicle', 'bicycle')).toContain('bike');
    expect(aliasesOf('road_vehicle', 'taxi')).toContain('cab');
    expect(aliasesOf('clothing', 'tie')).toContain('necktie');
    expect(aliasesOf('mammal', 'dog')).toContain('canis familiaris');
  });
});
