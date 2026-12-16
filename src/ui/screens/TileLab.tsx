import { useState, useRef, useEffect } from 'react';
import { webglAvailable } from '../three/core';
import { FallingDominoes } from '../components/FallingDominoes';
import { GRAVITY_MAX, GRAVITY_MIN, GravitySlider } from '../components/GravitySlider';
import { LookPicker } from '../components/LookPicker';
import { isLook, type Look } from '../three/menu-looks';
const LOOK_KEY = 'domino.tiles';
function savedLook(): Look {
  try {
    const v = localStorage.getItem(LOOK_KEY);
    return isLook(v) ? v : 'classic';
  } catch {
    return 'classic';
  }
}

const GRAVITY_KEY = 'domino.gravity';
function savedGravity(): number {
  try {
    const v = Number(localStorage.getItem(GRAVITY_KEY));
    return v >= GRAVITY_MIN && v <= GRAVITY_MAX ? v : 1;
  } catch {
    return 1;
  }
}

export default function TileLab({ close }: { close(): void }) {
  const [look, setLook] = useState<Look>(savedLook);
  const pickLook = (l: Look) => {
    setLook(l);
    try {
      localStorage.setItem(LOOK_KEY, l);
    } catch {
      /* private mode: it just won't be remembered */
    }
  };
  const [gravity, setGravity] = useState(savedGravity);
  const pickGravity = (g: number) => {
    setGravity(g);
    try {
      localStorage.setItem(GRAVITY_KEY, String(g));
    } catch {
      /* private mode: it just won't be remembered */
    }
  };

  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="tile-lab" aria-label="Tile lab" ref={ref} onCancel={close}>
    <header>
      <button type="button" onClick={close}>← Back</button>
      <LookPicker value={look} onChange={pickLook}/>
      <GravitySlider value={gravity} onChange={pickGravity}/>
    </header>
    {webglAvailable()
      ? <FallingDominoes className="menu-dominoes" look={look} gravity={gravity}/>
      : <p>This playground needs WebGL. The trivia game works without it.</p>}
  </dialog>;
}
