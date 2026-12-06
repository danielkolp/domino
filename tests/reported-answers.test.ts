import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { g, none } from './helpers';

/**
 * Answers players reported as missing (Dec 2026), each against the exact clue they met.
 * Wikidata files people under their narrowest job (Tiger Woods is a "professional golfer",
 * Fernando Alonso a "Formula One driver"), so the banks follow occupations down to subclasses.
 */
const clue = (id: string) => {
  const q = questionsFor(g, id.split('|')[0]).find((x) => x.id === id);
  if (!q) throw new Error(`No clue ${id}`);
  return q;
};
const verdict = (id: string, typed: string) => judge(g, clue(id), typed, none).kind;

describe('reported answers now count', () => {
  const accepted: [clue: string, typed: string[]][] = [
    ['kg_golfer|member_of|inv', ['Tiger Woods']],
    ['spain|citizen_of|inv|racing driver', ['Fernando Alonso', 'Carlos Sainz']],
    ['usa|citizen_of|inv|mixed martial artist', ['Nate Diaz', 'Ben Askren', 'Sean Strickland', 'Kayla Harrison']],
    ['sports_soccer|sport_of|inv|sports venue', ['Maracanã', 'Maracana', 'Santiago Bernabéu', 'Santiago Bernabeu']],
    ['the_scream|held_in|fwd', ['The National Museum', 'National Museum', 'Munch Museum']],
    ['wd_Q464169|starring|inv', ['Succession']],
    // Igor Tamm was a Soviet citizen, born in Vladivostok.
    ['wd_Q155759|citizen_of|fwd', ['Russia', 'Soviet Union']],
    // Wikidata gives a species' range, not only where it is found nowhere else.
    ['russia|native_to|inv', ['Siberian tiger', 'Amur leopard', 'Eurasian brown bear']],
  ];
  for (const [id, typed] of accepted) {
    it(id, () => {
      for (const t of typed) expect(verdict(id, t), t).toBe('accept');
    });
  }
});

describe('reported answers that are rightly refused', () => {
  it("Baldur's Gate is a role-playing game, not an adventure game", () => {
    expect(verdict('wd_Q23916|has_genre|inv|video game', "Baldur's Gate")).not.toBe('accept');
  });

  it('Cyprus is not an island in Turkey; Milnor and Feynman are not New York mathematicians', () => {
    expect(verdict('turkey|in_country|inv|island', 'Cyprus')).not.toBe('accept');
    expect(verdict('new_york|born_city|inv|mathematician', 'John Milnor')).not.toBe('accept');
    expect(verdict('new_york|born_city|inv|mathematician', 'Richard Feynman')).not.toBe('accept');
  });
});

describe('a list pieced together from other clues is never complete', () => {
  it('World War I has no single place, and naming it elsewhere never ends a run', () => {
    expect(questionsFor(g, 'ww1').some((q) => q.rel === 'event_place' && q.dir === 'fwd')).toBe(false);
    const events = clue('france|event_place|inv');
    for (const t of ['World War I', 'World War II']) expect(judge(g, events, t, none).kind, t).not.toBe('wrong');
  });

  it('the Zambezi flows through more than one country', () => {
    const zambezi = [...g.entities.values()].find((e) => e.name === 'Zambezi River');
    const q = questionsFor(g, zambezi!.id).find((x) => x.rel === 'river_country' && x.dir === 'fwd');
    if (q) expect(q.closed).toBe(false);
    expect(zambezi!.tags).toContain('open:river_country');
  });
});
