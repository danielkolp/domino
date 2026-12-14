import { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../config/difficulty';
import { featuredTopics, topicLabel } from '../../config/topics';
import { dailyNumber, todayKey } from '../../engine/daily';
import type { RunSettings } from '../../engine/game';
import { DOMAINS, type Domain } from '../../graph/schema';
import { Pips } from '../components/DominoTile';
import { CollectionButton } from '../components/GoldTile';
import { TopicPicker } from '../components/TopicPicker';
import { useMedia } from '../hooks/useMedia';

const byLabel = [...DOMAINS].sort((a, b) => topicLabel(a).localeCompare(topicLabel(b)));
const difficulties = Object.keys(DIFFICULTIES) as Difficulty[];

const ANSWER_MODES = [
  { id: 'single', label: 'One', detail: 'Name a footballer', pips: 1 },
  { id: 'multi', label: 'Several', detail: 'Up to 7 answers', pips: 3 },
  { id: 'crowd', label: 'Crazy', detail: 'Name 20 women', pips: 6 },
] as const;

function answerMode(settings: RunSettings): (typeof ANSWER_MODES)[number]['id'] {
  return settings.crowd ? 'crowd' : settings.multi ? 'multi' : 'single';
}

interface Props {
  settings: RunSettings;
  onSettings(settings: RunSettings): void;
  onStart(): void;
  onClose(): void;
}

export function RunSetup({ settings, onSettings, onStart, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const phone = useMedia('(max-width: 767px), (pointer: coarse) and (max-height: 570px)');
  const difficulty = settings.difficulty ?? 'classic';
  const featured = featuredTopics(dailyNumber(todayKey()));
  const otherTopics = byLabel.filter((topic) => !featured.includes(topic));
  // Each option plays its scene when it is picked (the current choices once on opening).
  const [plays, setPlays] = useState<Record<string, number>>(() => ({ [answerMode(settings)]: 1, [difficulty]: 1 }));
  const play = (id: string) => setPlays((previous) => ({ ...previous, [id]: (previous[id] ?? 0) + 1 }));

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
          {phone ? (
            <select
              aria-labelledby="run-topic-label"
              value={settings.topic ?? ''}
              onChange={(e) => onSettings({ ...settings, topic: (e.target.value || undefined) as Domain | undefined })}
            >
              <option value="">All topics</option>
              <optgroup label="Featured topics">
                {featured.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
              </optgroup>
              <optgroup label="More topics">
                {otherTopics.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
              </optgroup>
            </select>
          ) : <TopicPicker
            value={settings.topic}
            labelledBy="run-topic-label"
            groups={[
              { label: 'Featured topics', topics: featured },
              { label: 'More topics', topics: otherTopics },
            ]}
            onChange={(topic) => onSettings({ ...settings, topic })}
          />}
          <fieldset className="setup-difficulty">
            <legend className="setup-label">Answers per question</legend>
            <div className="difficulty-options">
              {ANSWER_MODES.map((mode) => (
                <label key={mode.id} className="difficulty-option">
                  <input
                    className="sr-only"
                    type="radio"
                    name="answers"
                    value={mode.id}
                    checked={answerMode(settings) === mode.id}
                    aria-labelledby={`answers-${mode.id}`}
                    onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) play(mode.id); }}
                    onChange={() => {
                      play(mode.id);
                      onSettings({ ...settings, multi: mode.id === 'multi' || undefined, crowd: mode.id === 'crowd' || undefined });
                    }}
                  />
                  <span>
                    {plays[mode.id] ? <OptionScene key={plays[mode.id]} kind={mode.id} /> : null}
                    <Pips count={mode.pips} size={20} />
                    <strong id={`answers-${mode.id}`}>{mode.label}</strong>
                    <small>{mode.detail}</small>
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
                    onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) play(id); }}
                    onChange={() => {
                      play(id);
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
                        <DeathwishScene key={plays[id] ?? 0} />
                      </>
                    ) : (
                      <>
                        {plays[id] ? <OptionScene key={plays[id]} kind={id} /> : null}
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
        <div className="setup-reward">
          <strong>Rarer answers score more</strong>
          <CollectionButton onPick={topic => onSettings({ ...settings, topic })}/>
        </div>
        <button type="submit" className="setup-start">Start run <span aria-hidden>↵</span></button>
      </form>
    </dialog>
  );
}

/** How many particles each option's scene uses; the styles live in screens.css. */
const SCENE_PARTS: Record<string, number> = {
  single: 1, multi: 3, crowd: 14, relaxed: 7, classic: 2, hard: 9, expert: 3,
};

/**
 * A short animation behind an option when it is picked, rising in intensity like
 * the choices themselves: one domino drops, three topple, a crowd rains down;
 * Easy drifts, Medium sweeps, Hard throws sparks, Expert crackles.
 */
function OptionScene({ kind }: { kind: string }) {
  return (
    <span className="option-scene" data-scene={kind} aria-hidden="true">
      {Array.from({ length: SCENE_PARTS[kind] ?? 0 }, (_, i) => <i key={i} />)}
    </span>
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
