import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { TIERS } from '../../config/difficulty';
import { Pips } from '../components/DominoTile';
import '../../styles/screens.css';

const RULES: Array<{ head: string; body: ReactNode }> = [
  { head: 'Answer', body: <>Type your answer and press <strong>Enter</strong>.</> },
  { head: 'Chain', body: <>The next question usually follows your answer. If you answer “Japan,” it might ask for Japan’s capital.</> },
  { head: 'Time', body: <>The run ends when you give a wrong answer or run out of time.</> },
  {
    head: 'Spelling',
    body: <>Close spellings, other names, plurals and accents all count. If the archive doesn’t know your answer, the game checks Wikidata for it while the clock runs.</>,
  },
  {
    head: 'Several',
    body: <>In <strong>Several</strong> mode a question asks for more than one answer: “Name 3 footballers.” Every correct answer counts, in any order, and you get extra time for each one.</>,
  },
  { head: 'Rarity', body: <>A less obvious answer scores more: 10 points for the one everyone says, up to 100 for a deep cut. The chain is still the record.</> },
  { head: 'Once', body: <>Each answer can be used <strong>once</strong> per run.</> },
];

const range = (from: number, to: number) => (to === Infinity ? `${from}+` : `${from}–${to}`);

export function HowTo({ onClose }: { onClose(): void }) {
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'Enter') {
        // Enter on the close button or anywhere in the dialog closes it.
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      // The screen underneath must not react to its own shortcuts while this is open.
      if (e.key.length === 1 || e.key.startsWith('Arrow') || e.key === 'Backspace') e.stopPropagation();
      if (e.key === 'Tab' && root.current) {
        const f = root.current.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!root.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    // Capture phase so the screen underneath never sees these keys.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <motion.div
      ref={root}
      className="howto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-title"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <div className="howto-inner">
        <header className="howto-head">
          <span className="micro" style={{ color: 'var(--muted)' }}>
            DOMINO
          </span>
          <button ref={closeRef} className="howto-close" onClick={onClose} aria-label="Close how to play">
            Close · Esc
          </button>
        </header>

        <h2 id="howto-title" className="howto-title">
          How to
          <br />
          <span style={{ marginLeft: '0.9em' }}>play</span>
        </h2>

        <ol className="howto-rules">
          {RULES.map((r, i) => (
            <motion.li
              key={r.head}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 + i * 0.06 }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex items-center justify-center"
                  style={{ background: 'var(--ink)', borderRadius: 3, width: 26, height: 26 }}
                  aria-hidden
                >
                  <Pips count={i + 1} size={24} color="#0d0d0c" />
                </span>
                <span className="micro" style={{ color: 'var(--muted)' }}>
                  {String(i + 1).padStart(3, '0')} / {r.head}
                </span>
              </div>
              <p>{r.body}</p>
            </motion.li>
          ))}
        </ol>

        <table className="howto-tiers">
          <caption className="micro" style={{ textAlign: 'left', color: 'var(--muted)', paddingBottom: 10 }}>
            Clock by tier, the same in every mode
          </caption>
          <thead>
            <tr>
              <th scope="col">Tier</th>
              <th scope="col">Difficulty</th>
              <th scope="col">Questions</th>
              <th scope="col" className="num" style={{ textAlign: 'right' }}>
                Clock
              </th>
            </tr>
          </thead>
          <tbody>
            {TIERS.map((t) => (
              <tr key={t.index}>
                <td>
                  <span className="inline-flex items-center gap-3">
                    <Pips count={t.index + 1} size={26} color="var(--accent)" />
                    {t.roman}
                  </span>
                </td>
                <td className="lbl">{t.label}</td>
                <td>{range(t.from, t.to)}</td>
                <td className="num">{t.seconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>

        <button className="howto-go" onClick={onClose}>
          Back to menu
        </button>
      </div>
    </motion.div>
  );
}
