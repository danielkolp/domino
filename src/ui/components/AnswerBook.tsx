import { useEffect, useMemo, useRef, useState } from 'react';
import type { Run } from '../../engine/game';
import { key } from '../../engine/normalize';
import type { Question } from '../../engine/questions';
import { rarityLabel } from '../../engine/rarity';
import type { QuestionSource } from '../../engine/source';
import { Pips } from './DominoTile';
import { RichText } from './RichText';

interface Props {
  source: QuestionSource;
  run: Run;
  initial: string;
  close(): void;
}

export function AnswerBook({ source, run, initial, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const questions = useMemo(() => run.usedQuestions.flatMap(id => {
    const q = id === run.over?.question?.id ? run.over.question : source.question(id);
    return q ? [q] : [];
  }), [run, source]);
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex(q => q.id === initial)));
  const q = questions[index];
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="answer-book" ref={ref} aria-labelledby="book-title" onCancel={close}>
      <header>
        <button type="button" aria-label="Previous question" disabled={!index} onClick={() => setIndex(index - 1)}>←</button>
        <h2 id="book-title" aria-live="polite">Clue {index + 1} / {questions.length}</h2>
        <button type="button" aria-label="Next question" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>→</button>
        <button type="button" className="book-close" onClick={close} autoFocus>Close</button>
      </header>
      {q ? <Entries key={q.id} q={q} source={source} run={run} /> : <p>This clue belongs to an older archive.</p>}
    </dialog>
  );
}

function Entries({ q, source, run }: Pick<Props, 'source' | 'run'> & { q: Question }) {
  const rows = useMemo(() => source.answers(q, run.chain), [q, run, source]);
  const [query, search] = useState('');
  const [count, show] = useState(25);
  const term = key(query);
  const hits = useMemo(() => term ? rows.filter(row => row.search.some(s => s.includes(term))) : rows, [term, rows]);
  const chosen = run.chain.find(l => l.questionId === q.id);
  const prompt = chosen?.text ?? (run.over?.question?.id === q.id ? run.over.prompt : undefined) ?? q.text;
  const scope = q.closed ? 'answers' : 'on file';
  return (
    <>
      <div className="book-tools">
        <p className="book-clue"><RichText text={prompt} /></p>
        <input type="search" aria-label="Search answers and aliases" placeholder="Search names and aliases" value={query}
          onChange={e => { search(e.target.value); show(25); }} autoComplete="off" spellCheck={false} />
      </div>
      <div className="book-scroll" key={term} tabIndex={0} aria-label="Matching answers">
        <div className="book-info">
          <strong role="status">{term ? hits.length.toLocaleString() + ' of ' : ''}{rows.length.toLocaleString()} {rows.length === 1 && q.closed ? 'answer' : scope}</strong>
          <a href={q.answerSource ?? './data-sources.txt'} target="_blank" rel="noreferrer">{q.answerSource ? 'Clue source' : 'Archive sources'} ↗</a>
        </div>
        <p className="book-note">Base points before multipliers. {q.answers.length < 5
          ? 'Small sets pay 10 points each.'
          : 'Less familiar answers earn more. Ties share a score.'}
          {!q.closed && ' Other answers may qualify through verification.'}</p>
        {!hits.length && <p>No match in this list.</p>}
        {hits.slice(0, count).map(row => (
          <details key={row.id}>
            <summary>
              <span aria-hidden="true"><Pips count={Math.max(1, Math.ceil(row.points * 0.06))} size={24} /></span>
              <span>{row.name}<small>{row.yours && 'Your answer · '}{rarityLabel(row.points)}</small></span>
              <b>{row.points}</b>
            </summary>
            <div className="book-detail">
              <p><RichText text={source.reason(q, row.id)} /></p>
              {!!row.aliases.length && <p>Also known as {row.aliases.join(' · ')}</p>}
              {row.url && <a href={row.url} target="_blank" rel="noreferrer">Wikidata record ↗</a>}
            </div>
          </details>
        ))}
        {count < hits.length && <button type="button" onClick={() => show(count + 50)}>Show {Math.min(hits.length - count, 50)} more</button>}
      </div>
    </>
  );
}
