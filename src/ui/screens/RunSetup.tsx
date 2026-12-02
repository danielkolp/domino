import { useEffect, useRef } from 'react';
import { DIFFICULTIES, runTier, type Difficulty } from '../../config/difficulty';
import { isTopic, topicLabel } from '../../config/topics';
import type { RunSettings } from '../../engine/game';
import { DOMAINS, type Domain } from '../../graph/schema';
import { Pips } from '../components/DominoTile';

const featured: Domain[] = ['lol', 'soccer', 'pop'];
const otherTopics = DOMAINS.filter((topic) => !featured.includes(topic))
  .sort((a, b) => topicLabel(a).localeCompare(topicLabel(b)));
const difficulties = Object.keys(DIFFICULTIES) as Difficulty[];

interface Props {
  settings: RunSettings;
  onSettings(settings: RunSettings): void;
  onStart(): void;
  onClose(): void;
}

export function RunSetup({ settings, onSettings, onStart, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const topicInput = useRef<HTMLSelectElement>(null);
  const difficulty = settings.difficulty ?? 'classic';

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    topicInput.current?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="run-setup"
      aria-labelledby="run-setup-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      <form onSubmit={(e) => { e.preventDefault(); onStart(); }}>
        <header className="run-setup-head">
          <h2 id="run-setup-title">Set up a run</h2>
          <button type="button" onClick={onClose}>Back <kbd>Esc</kbd></button>
        </header>
        <label className="setup-label" htmlFor="run-topic">Topic</label>
        <select
          id="run-topic"
          ref={topicInput}
          value={settings.topic ?? ''}
          onChange={(e) => {
            const topic = e.currentTarget.value;
            onSettings({ ...settings, topic: isTopic(topic) ? topic : undefined });
          }}
        >
          <option value="">Mixed topics</option>
          <optgroup label="Featured topics">
            {featured.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
          </optgroup>
          <optgroup label="More topics">
            {otherTopics.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
          </optgroup>
        </select>
        <fieldset className="setup-difficulty">
          <legend className="setup-label">Answers per question</legend>
          <div className="difficulty-options">
            {([false, true] as const).map((multi) => (
              <label key={String(multi)} className="difficulty-option">
                <input
                  className="sr-only"
                  type="radio"
                  name="answers"
                  value={multi ? 'multi' : 'single'}
                  checked={!!settings.multi === multi}
                  aria-labelledby={`answers-${multi ? 'multi' : 'single'}`}
                  onChange={() => onSettings({ ...settings, multi })}
                />
                <span>
                  <Pips count={multi ? 3 : 1} size={20} />
                  <strong id={`answers-${multi ? 'multi' : 'single'}`}>{multi ? 'Several' : 'One'}</strong>
                  <small>{multi ? 'Name 3 footballers…' : 'Name a footballer'}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="setup-difficulty">
          <legend className="setup-label">Difficulty</legend>
          <div className="difficulty-options">
            {difficulties.map((id, index) => (
              <label key={id} className="difficulty-option">
                <input
                  className="sr-only"
                  type="radio"
                  name="difficulty"
                  value={id}
                  checked={id === difficulty}
                  aria-labelledby={`difficulty-${id}`}
                  aria-describedby={`clock-${id}`}
                  onChange={() => onSettings({ ...settings, difficulty: id })}
                />
                <span>
                  <Pips count={index + 1} size={20} />
                  <strong id={`difficulty-${id}`}>{DIFFICULTIES[id].label}</strong>
                  <small id={`clock-${id}`}>{runTier(1, id).seconds}s to start</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="setup-start">Start run <span aria-hidden>↵</span></button>
      </form>
    </dialog>
  );
}
