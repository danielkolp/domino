import { rngFrom, shuffle } from '../engine/rng';
import { DOMAINS, type Domain } from '../graph/schema';

export const TOPICS: Record<Domain, { label: string; color: string }> = {
  geography: { label: 'Geography', color: '#2F8F9D' },
  history: { label: 'History', color: '#C8432B' },
  science: { label: 'Science', color: '#A37223' },
  space: { label: 'Space', color: '#3B5B8C' },
  math: { label: 'Mathematics', color: '#565753' },
  literature: { label: 'Literature', color: '#8A5A44' },
  music: { label: 'Music', color: '#618336' },
  film: { label: 'Film', color: '#B8742C' },
  philosophy: { label: 'Philosophy', color: '#55606B' },
  language: { label: 'Languages', color: '#A37B1F' },
  technology: { label: 'Technology', color: '#3D6B5A' },
  nature: { label: 'Nature', color: '#708D36' },
  art: { label: 'Art', color: '#B5577A' },
  myth: { label: 'Mythology', color: '#9C6B3F' },
  sports: { label: 'Sports', color: '#A63F3E' },
  food: { label: 'Food & Drink', color: '#B16636' },
  games: { label: 'Games', color: '#6D56A5' },
  transport: { label: 'Transport', color: '#426D87' },
  weather: { label: 'Weather', color: '#487A82' },
  architecture: { label: 'Architecture', color: '#986C54' },
  soccer: { label: 'Football (Soccer)', color: '#468044' },
  lol: { label: 'League of Legends Esports', color: '#5266A6' },
  pop: { label: 'Pop Culture', color: '#AC467A' },
};

export function isTopic(value: unknown): value is Domain {
  return typeof value === 'string' && DOMAINS.includes(value as Domain);
}

export function topicLabel(topic?: Domain): string {
  return topic ? TOPICS[topic].label : 'Mixed topics';
}

const ROTATION = shuffle(rngFrom('featured-topics'), [...DOMAINS]);

/** Three topics to put up front, changing every day and working through them all. */
export function featuredTopics(day: number, count = 3): Domain[] {
  return Array.from({ length: count }, (_, i) => ROTATION[(day * count + i) % ROTATION.length]);
}
