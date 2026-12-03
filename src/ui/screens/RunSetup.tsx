import { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import type { RunSettings } from '../../engine/game';
import { DOMAINS, type Domain } from '../../graph/schema';
import { Pips } from '../components/DominoTile';
import { TopicPicker } from '../components/TopicPicker';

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
  const [ignition, setIgnition] = useState(0);
  const ignite = () => setIgnition((previous) => previous + 1);
  const difficulty = settings.difficulty ?? 'classic';

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLElement>('.topic-button')?.focus();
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
        <div className="setup-controls">
          <span className="setup-label" id="run-topic-label">Topic</span>
          <TopicPicker
            value={settings.topic}
            labelledBy="run-topic-label"
            groups={[
              { label: 'Featured topics', topics: featured },
              { label: 'More topics', topics: otherTopics },
            ]}
            onChange={(topic) => onSettings({ ...settings, topic })}
          />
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
                    <small>{multi ? 'Up to 7 answers' : 'Name a footballer'}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="setup-difficulty">
            <legend className="setup-label">Difficulty</legend>
            <div className="difficulty-options mode-options">
              {difficulties.map((id, index) => (
                <label key={id} className="difficulty-option" data-mode={id}>
                  <input
                    className="sr-only"
                    type="radio"
                    name="difficulty"
                    value={id}
                    checked={id === difficulty}
                    aria-labelledby={`difficulty-${id}`}
                    aria-describedby={`mode-detail-${id}`}
                    onFocus={(event) => {
                      if (id === 'deathwish' && event.currentTarget.matches(':focus-visible')) ignite();
                    }}
                    onChange={() => {
                      if (id === 'deathwish') ignite();
                      onSettings({ ...settings, difficulty: id });
                    }}
                  />
                  <span>
                    {id === 'deathwish' ? (
                      <>
                        <span className="deathwish-copy">
                          <strong id={`difficulty-${id}`}>{DIFFICULTIES[id].label}</strong>
                          <small id={`mode-detail-${id}`}>{DIFFICULTIES[id].detail}</small>
                        </span>
                        <DeathwishScene key={ignition} />
                      </>
                    ) : (
                      <>
                        <Pips count={index + 1} size={20} />
                        <strong id={`difficulty-${id}`}>{DIFFICULTIES[id].label}</strong>
                        <small id={`mode-detail-${id}`}>{DIFFICULTIES[id].detail}</small>
                      </>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <button type="submit" className="setup-start">Start run <span aria-hidden>↵</span></button>
      </form>
    </dialog>
  );
}

function DeathwishScene() {
  return (
    <span className="deathwish-scene" aria-hidden="true">
      <span className="deathwish-flames">
        <i /><i /><i /><i /><i /><i /><i />
      </span>
      <span className="deathwish-embers">
        <i /><i /><i /><i /><i />
      </span>
      <span className="deathwish-skulls">
        <i /><i />
      </span>
    </span>
  );
}
