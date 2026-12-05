import { compareChains, type ReplyLink } from '../../engine/challenge';

const ROUTE_MARK: Record<ReplyLink[2], string> = { '': '', safe: '', risky: ' ▲', ricochet: ' ↺' };

interface Side {
  name: string;
  score: number;
  length: number;
  rows: readonly ReplyLink[];
}

/**
 * Two runs of one challenge side by side, step by step. The first step where
 * the answers differ is marked: that is where the runs went separate ways.
 * Rows are display only (a result link can be forged).
 */
export function ChallengeCompare({ mine, theirs }: { mine: Side; theirs: Side }) {
  const { divergeAt, rows } = compareChains(mine.rows, theirs.rows);
  const cell = (link?: ReplyLink) =>
    link ? (
      <>
        <span className="compare-answer">{link[0]}</span>
        <span className="compare-pts">+{link[1]}{ROUTE_MARK[link[2]] ?? ''}</span>
      </>
    ) : (
      <span className="compare-none">—</span>
    );
  const verdict = mine.score === theirs.score ? 'Level on score.' : mine.score > theirs.score ? `You win by ${mine.score - theirs.score}.` : `${theirs.name} wins by ${theirs.score - mine.score}.`;
  return (
    <div className="compare">
      <div className="compare-row compare-head">
        <span className="compare-step" />
        {[mine, theirs].map((s, i) => (
          <span key={i} className="compare-side">
            <span className="compare-name">{s.name}</span>
            <span className="compare-score">{s.score}</span>
            <span className="compare-len">chain {s.length}</span>
          </span>
        ))}
      </div>
      <p className="compare-verdict" role="status">
        {verdict}{' '}
        {divergeAt === null ? 'Same answers all the way.' : divergeAt === 0 ? 'Different from the first answer.' : `Same first ${divergeAt} ${divergeAt === 1 ? 'answer' : 'answers'}, then you split.`}
      </p>
      <ol className="compare-rows">
        {rows.map((r) => (
          <li key={r.i} className="compare-row" data-same={r.same} data-split={r.i === divergeAt}>
            <span className="compare-step">{r.i === divergeAt ? 'Split' : r.i + 1}</span>
            <span className="compare-cell">{cell(r.mine)}</span>
            <span className="compare-cell">{cell(r.theirs)}</span>
          </li>
        ))}
      </ol>
      {(mine.length > mine.rows.length || theirs.length > theirs.rows.length) && (
        <p className="compare-note">Long chains are cut after {Math.max(mine.rows.length, theirs.rows.length)} answers.</p>
      )}
      <p className="compare-note">▲ Risky · ↺ Ricochet</p>
    </div>
  );
}
