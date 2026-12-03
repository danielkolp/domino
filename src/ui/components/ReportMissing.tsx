import { useRef, useState, type FormEvent } from 'react';
import type { Run } from '../../engine/game';
import { MAX_ANSWER, missingAnswer, reportConfig, sendReport } from '../../engine/report';

type State = 'closed' | 'open' | 'sending' | 'sent' | 'failed';

/** "Should have counted?": file the answer the game refused, for review. Hidden when reports aren't set up. */
export function ReportMissing({ run, matchedName }: { run: Run; matchedName?: string }) {
  const config = reportConfig();
  const [state, setState] = useState<State>('closed');
  const [answer, setAnswer] = useState(run.over?.typed ?? '');
  const input = useRef<HTMLInputElement>(null);
  if (!config || !run.over?.question || run.over.reason === 'exhausted') return null;

  const open = () => {
    setState('open');
    requestAnimationFrame(() => input.current?.select());
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const report = missingAnswer(run, answer, matchedName);
    if (!report) return;
    setState('sending');
    setState((await sendReport(report, config)) ? 'sent' : 'failed');
  };

  if (state === 'closed') {
    return (
      <button type="button" className="atlas-link" onClick={open}>
        Should that have counted? Report a missing answer
      </button>
    );
  }
  if (state === 'sent') {
    return <p className="atlas-report-note" role="status">Thanks. “{answer.trim()}” is in the queue for review.</p>;
  }
  return (
    <form className="atlas-report" onSubmit={submit}>
      <label htmlFor="missing-answer" className="caps">Answer that should count</label>
      <div className="atlas-report-row">
        <input
          id="missing-answer"
          ref={input}
          className="atlas-input"
          value={answer}
          maxLength={MAX_ANSWER}
          onChange={(e) => {
            setAnswer(e.target.value);
            if (state === 'failed') setState('open');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setState('closed');
            }
          }}
          autoComplete="off"
          spellCheck={false}
          disabled={state === 'sending'}
        />
        <button type="submit" className="atlas-btn" disabled={state === 'sending' || !answer.trim()}>
          {state === 'sending' ? 'Sending' : 'Send'}
        </button>
        <button type="button" className="atlas-link" onClick={() => setState('closed')} disabled={state === 'sending'}>
          Cancel
        </button>
      </div>
      <p className="atlas-report-note" role="status">
        {state === 'failed' ? 'Couldn’t send it. Check your connection and try again.' : 'Sends the question and this answer, nothing else.'}
      </p>
    </form>
  );
}
