import { DIFFICULTIES, TIERS } from '../config/difficulty';
import { topicLabel } from '../config/topics';
import { dailyNumber, pad3 } from './daily';
import { averageMs, highestTier, type Run } from './game';

/** Wordle-style scorecard. Never reveals answers. */
export function scorecard(run: Run): string {
  const n = run.chain.length;
  const head =
    run.mode === 'daily' && run.dateKey ? `DOMINO #${pad3(dailyNumber(run.dateKey))}`
      : `DOMINO / ${topicLabel(run.topic).toUpperCase()} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label.toUpperCase()}`;
  // One block per answer, grouped in fives; tier changes are marked by a filled/hollow shift.
  const blocks = run.chain.map((l) => (l.tier >= 3 ? '■' : '□'));
  const groups: string[] = [];
  for (let i = 0; i < blocks.length; i += 5) groups.push(blocks.slice(i, i + 5).join(''));
  const tail = run.over?.reason === 'exhausted' ? '✓' : '×';
  const chain = (groups.join(' ') + (groups.length && blocks.length % 5 === 0 ? ' ' : '') + tail).trim();
  const tier = TIERS[highestTier(run)];
  const avg = (averageMs(run) / 1000).toFixed(1);
  const line =
    run.over?.reason === 'exhausted'
      ? '"The archive ran out before I did."'
      : n >= 20
        ? '"Further than most."'
        : '"The chain broke."';
  return [`${head}`, `CHAIN ${n} · TIER ${tier.roman} · ${avg}s avg`, chain, line].join('\n');
}
