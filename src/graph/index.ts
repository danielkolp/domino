import { buildGraph, type Graph } from './build';
import { answerBanks } from './data/answer-banks';
import art from './data/art';
import architecture from './data/architecture';
import coverage from './data/coverage';
import film from './data/film';
import food from './data/food';
import games from './data/games';
import geography from './data/geography';
import history from './data/history';
import language from './data/language';
import literature from './data/literature';
import lol from './data/lol';
import math from './data/math';
import music from './data/music';
import myth from './data/myth';
import nature from './data/nature';
import { knowledgeModule } from './data/knowledge';
import { listsModule } from './data/lists';
import { openDataModule } from './data/open-data';
import philosophy from './data/philosophy';
import pop from './data/pop';
import science from './data/science';
import soccer from './data/soccer';
import sports from './data/sports';
import technology from './data/technology';
import transport from './data/transport';
import weather from './data/weather';
import { wikidataModule } from './data/wikidata';
import type { DataModule } from './schema';

const topicPacks = [lol, soccer, pop, sports, food, games, transport, weather, architecture];

/** Hand-curated modules — the factual authority. */
export const CURATED: DataModule[] = [
  geography,
  history,
  science,
  technology,
  myth,
  philosophy,
  math,
  literature,
  music,
  film,
  art,
  language,
  nature,
  ...topicPacks.map((pack) => pack.data),
  coverage,
];
CURATED.push(answerBanks(CURATED));

/** Curated graph + Wikidata snapshot (merged under curated precedence). */
export function allModules(): DataModule[] {
  const existing = [...CURATED, wikidataModule(CURATED)];
  const withOpen = [...existing, openDataModule(existing)];
  const withLists = [...withOpen, listsModule(withOpen)];
  return [...withLists, knowledgeModule(withLists)];
}

let cached: Graph | null = null;
export function getGraph(): Graph {
  if (!cached) cached = buildGraph(allModules());
  return cached;
}

/** Opening subjects: broad hubs that yield accessible first questions. */
export const STARTERS = [
  'europe',
  'asia',
  'africa',
  'south_america',
  'solar_system',
  'periodic_table',
  'olympians',
  'shakespeare',
  'beatles',
  'eu',
  'germany',
  'italy',
  'japan',
  'france',
  'renaissance',
];

export const FREE_STARTERS = [...STARTERS, ...topicPacks.flatMap((pack) => pack.starters.slice(0, 2))];
