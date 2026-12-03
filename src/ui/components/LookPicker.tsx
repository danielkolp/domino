import { useEffect, useId, useRef, useState } from 'react';
import { LOOKS, type Look } from '../three/menu-looks';

/** A small menu for dressing up the home-screen dominoes. */
export function LookPicker({ value, onChange }: { value: Look; onChange(look: Look): void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = LOOKS.find((l) => l.id === value) ?? LOOKS[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [...(root.current?.querySelectorAll<HTMLButtonElement>('.look-item') ?? [])];
        const at = items.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>('.look-toggle')?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div className="look-picker" ref={root} data-own-keys>
      <button
        type="button"
        className="look-toggle micro"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        Tiles <span className="look-current">{current.label}</span>
        <span aria-hidden className="look-caret">▾</span>
      </button>
      {open && (
        <div className="look-menu" role="menu" id={listId} aria-label="Tile style">
          {LOOKS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitemradio"
              aria-checked={l.id === value}
              className="look-item micro"
              onClick={() => {
                onChange(l.id);
                setOpen(false);
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
