import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { dailyNumber, pad3 } from '../../engine/daily';
import type { Run, RunSettings } from '../../engine/game';
import {
  boardFor, boardParts, entryFor, markSent, MAX_NAME, placeOf, saveName, savedName, sentAs, submitEntry, topOf, type Row,
} from '../../engine/leaderboard';
import { reportConfig } from '../../engine/report';
import type { Domain } from '../../graph/schema';

const ANSWERS: Record<string, string> = { single: 'One answer', several: 'Several', crazy: 'Crazy' };

/** "Daily № 012" or "Mixed topics · Medium · One answer". */
export function boardLabel(board: string): string {
  const p = boardParts(board);
  if (p.daily) return `Daily № ${pad3(dailyNumber(p.daily))}`;
  const diff = DIFFICULTIES[p.difficulty as Difficulty]?.label ?? p.difficulty;
  return `${topicLabel(p.topic === 'mixed' ? undefined : (p.topic as Domain))} · ${diff} · ${ANSWERS[p.answers ?? ''] ?? p.answers}`;
}

/** The board's top runs; reload() after adding one. */
function useBoard(board: string) {
  const config = reportConfig();
  const [rows, setRows] = useState<Row[] | null | 'loading'>('loading');
  const load = useCallback(async () => {
    if (!config) return;
    setRows((await topOf(board, config)) ?? null);
  }, [board, config?.url, config?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setRows('loading');
    void load();
  }, [load]);
  return { rows, reload: load };
}

function BoardTable({ rows, mine }: { rows: Row[] | null | 'loading'; mine?: { name: string; score: number } }) {
  if (rows === 'loading') return <p className="lb-note">Loading the board…</p>;
  if (rows === null) return <p className="lb-note">Couldn’t load the board. Check your connection.</p>;
  if (!rows.length) return <p className="lb-note">No runs yet. Be the first.</p>;
  return (
    <ol className="lb-table">
      {rows.map((r, i) => {
        const me = !!mine && r.name.toLowerCase() === mine.name.toLowerCase() && r.score === mine.score;
        return (
          <li key={r.id} className={me ? 'me' : undefined} aria-current={me || undefined}>
            <span className="lb-rank">{pad3(i + 1)}</span>
            <span className="lb-name">{r.name}</span>
            <span className="lb-score">{r.score}</span>
            <span className="lb-meta">{r.points} pts · {(r.avg_ms / 1000).toFixed(1)} s</span>
          </li>
        );
      })}
    </ol>
  );
}

type SendState = 'idle' | 'sending' | 'failed';

/** Results page: add this run under a name, and see the board it competes on. Hidden when Supabase isn't set up. */
export function RunLeaderboard({ run, answerName }: { run: Run; answerName(id: string): string }) {
  const config = reportConfig();
  const board = boardFor(run);
  const { rows, reload } = useBoard(board);
  const [sent, setSent] = useState<string | null>(() => sentAs(run));
  const [name, setName] = useState(savedName);
  const [state, setState] = useState<SendState>('idle');
  const [place, setPlace] = useState<{ rank: number; of: number } | null>(null);
  if (!config) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const entry = entryFor(run, name, answerName);
    if (!entry) return;
    setState('sending');
    if (!(await submitEntry(entry, config))) {
      setState('failed');
      return;
    }
    saveName(entry.name);
    markSent(run, entry.name);
    setSent(entry.name);
    setState('idle');
    setPlace(await placeOf(entry, config));
    await reload();
  };

  return (
    <div className="lb">
      {run.chain.length === 0 ? (
        <p className="lb-note">Answer at least one question to get on the board.</p>
      ) : sent ? (
        <p className="lb-note" role="status">
          On the board as <strong>{sent}</strong>
          {place && <>: #{place.rank} of {place.of}</>}.
        </p>
      ) : (
        <form className="atlas-report" onSubmit={submit}>
          <label htmlFor="lb-name" className="caps">Your name on the board</label>
          <div className="atlas-report-row">
            <input
              id="lb-name"
              className="atlas-input"
              value={name}
              maxLength={MAX_NAME}
              onChange={(e) => {
                setName(e.target.value);
                if (state === 'failed') setState('idle');
              }}
              autoComplete="nickname"
              spellCheck={false}
              disabled={state === 'sending'}
            />
            <button type="submit" className="atlas-btn" disabled={state === 'sending' || !name.trim()}>
              {state === 'sending' ? 'Adding' : 'Add my run'}
            </button>
          </div>
          <p className="atlas-report-note" role="status">
            {state === 'failed' ? 'Couldn’t add it. Check your connection and try again.' : 'Shows your name, chain, rarity points and time to everyone.'}
          </p>
        </form>
      )}
      <BoardTable rows={rows} mine={sent ? { name: sent, score: run.chain.length } : undefined} />
    </div>
  );
}

/** Menu: browse the boards. */
export function LeaderboardDialog({ today, settings, onClose }: { today: string; settings: RunSettings; onClose(): void }) {
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [kind, setKind] = useState<'daily' | 'free'>('daily');
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.difficulty ?? 'classic');
  const free = { ...settings, mode: 'free' as const, difficulty };
  const board = kind === 'daily' ? boardFor({ mode: 'daily', dateKey: today }) : boardFor(free);
  const { rows } = useBoard(board);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      // The menu underneath must not react to its own shortcuts while this is open.
      if (e.key.length === 1 || e.key.startsWith('Arrow') || e.key === 'Backspace' || e.key === 'Enter') e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <motion.div
      className="howto lb-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lb-title"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <div className="howto-inner">
        <header className="howto-head">
          <span className="micro" style={{ color: 'var(--muted)' }}>DOMINO</span>
          <button ref={closeRef} className="howto-close" onClick={onClose} aria-label="Close leaderboard">
            Close · Esc
          </button>
        </header>
        <h2 id="lb-title" className="howto-title">Leader<br /><span style={{ marginLeft: '0.9em' }}>board</span></h2>

        <div className="lb-tabs" role="tablist" aria-label="Board">
          {(['daily', 'free'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={kind === k} className="lb-tab" onClick={() => setKind(k)}>
              {k === 'daily' ? 'Today’s Daily' : 'Free play'}
            </button>
          ))}
        </div>
        {kind === 'free' && (
          <div className="lb-tabs" role="radiogroup" aria-label="Difficulty">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
              <button key={d} role="radio" aria-checked={difficulty === d} className="lb-tab small" onClick={() => setDifficulty(d)}>
                {DIFFICULTIES[d].label}
              </button>
            ))}
          </div>
        )}
        <p className="micro lb-board">{boardLabel(board)}{kind === 'free' && ' · topic and answer mode from your run setup'}</p>
        <BoardTable rows={rows} />
      </div>
    </motion.div>
  );
}
