import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TOPICS, topicLabel } from '../../config/topics';
import type { Domain } from '../../graph/schema';

interface Group {
  label: string;
  topics: Domain[];
}

interface Props {
  value: Domain | undefined;
  groups: Group[];
  onChange(topic: Domain | undefined): void;
  labelledBy: string;
}

type Option = { value: Domain | undefined; label: string; color?: string };

/**
 * A drop-down that is drawn by the game, not the browser or OS: the same look and the
 * same large touch targets everywhere. Behaves like a listbox combobox: arrow keys, Home/End,
 * type-ahead, Enter to choose, Esc to close (without closing the dialog it lives in).
 */
export function TopicPicker({ value, groups, onChange, labelledBy }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const options = useMemo<Option[]>(
    () => [
      { value: undefined, label: 'Mixed topics' },
      ...groups.flatMap((g) => g.topics.map((t) => ({ value: t, label: topicLabel(t), color: TOPICS[t].color }))),
    ],
    [groups],
  );
  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const [active, setActive] = useState(selected);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const choose = (i: number) => {
    onChange(options[i].value);
    close();
  };
  const openList = () => {
    setActive(selected);
    setOpen(true);
  };

  // Focus the list when it opens; keep the active option in view.
  useEffect(() => {
    if (open) {
      list.current?.focus({ preventScroll: true });
      list.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // Click or tap outside closes.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive((a) => Math.min(last, a + 1)); break;
      case 'ArrowUp': e.preventDefault(); setActive((a) => Math.max(0, a - 1)); break;
      case 'Home': e.preventDefault(); setActive(0); break;
      case 'End': e.preventDefault(); setActive(last); break;
      case 'Enter':
      case ' ': e.preventDefault(); choose(active); break;
      case 'Tab': close(false); break;
      case 'Escape': e.preventDefault(); e.stopPropagation(); close(); break;
      default:
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
          const now = Date.now();
          typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
          const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
          if (hit >= 0) setActive(hit);
        }
    }
  };

  let index = -1;
  return (
    <div className="topic-picker" ref={root}>
      <button
        ref={button}
        type="button"
        className="topic-button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={labelledBy}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            openList();
          }
        }}
      >
        <i className="topic-dot" style={{ background: options[selected].color ?? 'var(--accent)' }} aria-hidden />
        <span className="topic-name">{options[selected].label}</span>
        <svg className="topic-chevron" data-open={open} width="14" height="9" viewBox="0 0 14 9" aria-hidden>
          <path d="M1 1.5 7 7.5 13 1.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      {open && (
        <div
          ref={list}
          id={`${id}-list`}
          className="topic-list"
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelledBy}
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onListKey}
        >
          {[{ label: '', topics: [] as Domain[], first: true }, ...groups].map((group, gi) => (
            <div key={group.label || 'all'} role="group" aria-label={group.label || undefined}>
              {group.label && <div className="topic-group">{group.label}</div>}
              {(gi === 0 ? [undefined] : group.topics).map((t) => {
                index += 1;
                const i = index;
                const o = options[i];
                return (
                  <div
                    key={String(t ?? 'mixed')}
                    id={`${id}-opt-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === selected}
                    className="topic-option"
                    data-active={i === active}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                    onClick={() => choose(i)}
                  >
                    <i className="topic-dot" style={{ background: o.color ?? 'var(--accent)' }} aria-hidden />
                    <span>{o.label}</span>
                    {i === selected && <span className="topic-check" aria-hidden>✓</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
