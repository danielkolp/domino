import type { Domain, Entity, EType } from '../schema';

// NASA identifies Sagittarius A* as a supermassive black hole, not a star:
// https://science.nasa.gov/universe/black-holes/
export const rejectsBankItem = (hub: string, qid: string) => hub === 'kg_star' && qid === 'Q237284';

type Entry = Pick<Entity, 'id' | 'name' | 'type' | 'domain' | 'fame' | 'aliases' | 'qid'>;
interface Target {
  find(id: string): string | undefined;
  entity(entry: Entry): string;
  edge(s: string | undefined, rel: string, o: string | undefined, topic: Domain): boolean;
}

/** Hand-checked corrections from the deployed playtest. Add actual graph links,
 * not per-guess overrides, so scoring, example answers and the next clue agree. */
export function archiveCorrections({ find, entity, edge }: Target) {
  const entry = (id: string, name: string, type: EType, domain: Domain, aliases: string[] = [], qid?: string) =>
    entity({ id, name, type, domain, fame: 3, aliases, ...(qid ? { qid } : {}) });
  const member = (s: string | undefined, hub: string, topic: Domain) => edge(s, 'member_of', find(hub), topic);

  // ISRO lists the Chandrayaan-3 spacecraft separately from Chandrayaan-2.
  // https://www.isro.gov.in/ISRO_EN/Chandrayaan3_Details.html
  member(entry('chandrayaan_3', 'Chandrayaan-3', 'vehicle', 'space', ['Chandrayaan3'], 'Q65049774'), 'kg_spacecraft', 'space');

  // Audi's published list of wholly owned subsidiaries: https://www.audi.com/en/sites-194
  edge(entry('audi_sport_gmbh', 'Audi Sport GmbH', 'company', 'technology', ['Audi Sport']), 'owned_by', find('audi'), 'technology');
  // Australia has several similarly named islands. Use the Victoria entity.
  edge(find('Q785760'), 'in_country', find('australia'), 'geography');

  // Zoological Survey of India: https://www.zsi.gov.in/fauna-of-india-special-publications-toc?book_id=009&book_title=Threatened+Animals+of+India&type=spb
  const gaur = entry('gaur_animal', 'Gaur', 'animal', 'nature', ['Indian bison', 'Bos gaurus'], 'Q174296');
  const india = find('india');
  for (const id of [gaur, ...['Q17134', 'Q752467', 'Q506308', 'Q47910', 'Q145016'].map(find)]) {
    edge(id, 'native_to', india, 'nature');
    member(id, 'kg_animal', 'nature');
  }

  for (const id of ['newton', 'darwin', 'marie_curie', 'faraday']) member(find(id), 'kg_scientist', 'science');
  for (const [id, name, aliases] of [
    ['alice_ball', 'Alice Ball', []],
    ['tu_youyou', 'Tu Youyou', ['Youyou Tu']],
    ['mary_anning', 'Mary Anning', []],
    ['katalin_kariko', 'Katalin Karikó', []],
    ['jagadish_chandra_bose', 'Jagadish Chandra Bose', ['J. C. Bose']],
    ['rachel_carson', 'Rachel Carson', []],
  ] as const) {
    member(entry(id, name, 'person', 'science', [...aliases]), 'kg_scientist', 'science');
  }

  // The primary credits cover guest and voice performances as well as leads.
  // https://www.syfy.com/people/will-arnett · https://www.netflix.com/title/81193104
  // https://www.dc.com/movies/the-lego-batman-movie-2017
  const arnett = find('Q355116');
  const murderville = entry('murderville', 'Murderville', 'show', 'film');
  const runningWilde = entry('running_wilde', 'Running Wilde', 'show', 'film');
  for (const id of [murderville, runningWilde, ...['Q23628', 'Q189350', 'Q23013169'].map(find)]) {
    edge(id, 'starring', arnett, 'film');
  }

  // https://www.paramountmovies.com/movies/i-love-you-man
  // https://press.disneyplus.com/news/disney-plus-unveils-first-trailer-and-poster-for-chip-n-dale-rescue-rangers
  // https://catalog.afi.com/Film/59661-SISTER-ACT2BACKINTHEHABIT
  edge(find('Q958257'), 'starring', entry('rob_huebel', 'Rob Huebel', 'person', 'film'), 'film');
  for (const id of [find('Q310292'), entry('corey_burton', 'Corey Burton', 'person', 'film')]) {
    edge(find('Q106075513'), 'starring', id, 'film');
  }
  edge(find('Q1140762'), 'starring', entry('tanya_blount', 'Tanya Blount', 'person', 'film', ['Tanya Trotter']), 'film');

  // https://cajual.bandcamp.com/album/brighter-days-30-year-anniversary-remixes
  const brighter = entry('cajmere_brighter_days', 'Brighter Days', 'song', 'music', ['Brighter Days (Cajmere feat. Dajae)']);
  edge(brighter, 'has_genre', find('Q20502'), 'music');

  // Keep this bank based on fermented finished foods/drinks, not any use of fermentation upstream.
  for (const [name, aliases] of [
    ['Tapai', ['Tape', 'Tapé']],
    ['Natto', ['Nattō']],
    ['Yogurt', ['Yoghurt']],
    ['Doenjang', []],
    ['Gochujang', []],
    ['Fermented black beans', ['Douchi']],
    ['Fermented tofu', ['Fermented bean curd']],
    ['Mead', []],
    ['Makgeolli', []],
    ['Kvass', []],
  ] as const) {
    member(entry(`food_fermented_${name.toLowerCase().replaceAll(' ', '_')}`, name, 'concept', 'food', [...aliases]), 'food_fermented_foods_and_drinks', 'food');
  }
  const shakerato = entry('food_shakerato', 'Caffè shakerato', 'concept', 'food', ['Shakerato', 'Espresso shakerato']);
  member(shakerato, 'food_coffee_drinks', 'food');
  member(shakerato, 'kg_drink', 'food');

  // MusicBrainz treats 2-step as a subgenre, not another name for UK garage.
  member(find('Q1751409'), 'kg_music_genre', 'music');
}
