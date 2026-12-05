import { DIFFICULTIES, TIERS } from '../config/difficulty';
import { topicLabel } from '../config/topics';
import { dailyNumber, pad3 } from './daily';
import { averageMs, highestTier, type Run } from './game';
import { rarityTotal } from './rarity';
import { scoreOf } from './score';

/** Wordle-style scorecard. Never reveals answers. */
export function scorecard(run: Run): string {
  const n = run.chain.length;
  const head =
    run.mode === 'daily' && run.dateKey ? `DOMINO #${pad3(dailyNumber(run.dateKey))}`
      : `DOMINO / ${topicLabel(run.topic).toUpperCase()} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label.toUpperCase()}${run.crowd ? ' · CRAZY' : run.multi ? ' · SEVERAL' : ''}`;
  // One block per answer, grouped in fives; tier changes are marked by a filled/hollow shift.
  const blocks = run.chain.map((l) => (l.tier >= 3 ? '■' : '□'));
  const groups: string[] = [];
  for (let i = 0; i < blocks.length; i += 5) groups.push(blocks.slice(i, i + 5).join(''));
  const tail = run.over?.reason === 'exhausted' ? '✓' : '×';
  const chain = (groups.join(' ') + (groups.length && blocks.length % 5 === 0 ? ' ' : '') + tail).trim();
  const tier = TIERS[highestTier(run)];
  const avg = (averageMs(run) / 1000).toFixed(1);
  // Runs saved before rarity scoring have no points.
  const rarity = run.chain.some((l) => l.points !== undefined) ? ` · RARITY ${rarityTotal(run.chain)}` : '';
  // Classic leads with the multiplied score; ▲ marks a Risky answer. Daily and Crazy keep their card.
  if (run.classic) {
    const marks = run.chain.map((l) => (l.route === 'risky' ? '▲' : l.tier >= 3 ? '■' : '□'));
    const rows: string[] = [];
    for (let i = 0; i < marks.length; i += 5) rows.push(marks.slice(i, i + 5).join(''));
    const line = (rows.join(' ') + (rows.length && marks.length % 5 === 0 ? ' ' : '') + tail).trim();
    return [`${head} · CLASSIC`, `SCORE ${scoreOf(run.chain)} · CHAIN ${n} · TIER ${tier.roman} · ${avg}s avg`, line].join('\n');
  }
  return [head, `CHAIN ${n}${rarity} · TIER ${tier.roman} · ${avg}s avg`, chain].join('\n');
}
