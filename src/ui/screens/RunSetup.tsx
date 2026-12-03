import { useEffect, useRef } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../config/difficulty';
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
                  aria-describedby={`blurb-${id}`}
                  onChange={() => onSettings({ ...settings, difficulty: id })}
                />
                <span>
                  <Pips count={index + 1} size={20} />
                  <strong id={`difficulty-${id}`}>{DIFFICULTIES[id].label}</strong>
                  <small id={`blurb-${id}`}>{DIFFICULTIES[id].blurb}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="setup-label" htmlFor="run-answers">Answers</label>
        <select
          id="run-answers"
          value={settings.answers ?? 'one'}
          onChange={(e) => {
            const value = e.currentTarget.value;
            onSettings({ ...settings, answers: value === 'several' || value === 'crowd' ? value : 'one' });
          }}
        >
          <option value="one">One per question</option>
          <option value="several">Several now and then (Name 3 …)</option>
          <option value="crowd">Crazy: name a crowd every time (Name 20 women)</option>
        </select>
        <button type="submit" className="setup-start">Start run <span aria-hidden>↵</span></button>
      </form>
    </dialog>
  );
}
