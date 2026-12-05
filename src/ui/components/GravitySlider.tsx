import { useId } from 'react';

/** Near-weightless at the bottom, heavy at the top, 1 (normal) about three quarters along. */
export const GRAVITY_MIN = 0.03;
export const GRAVITY_MAX = 2.5;

// The slider moves along a log scale, so the floaty end gets as much room as the heavy one.
const STEPS = 100;
const SPAN = Math.log(GRAVITY_MAX / GRAVITY_MIN);
const toPos = (g: number) => Math.round((Math.log(g / GRAVITY_MIN) / SPAN) * STEPS);
const toGravity = (pos: number) => {
  const g = GRAVITY_MIN * Math.exp((pos / STEPS) * SPAN);
  // Snap to normal when close, so it's easy to land on.
  return Math.abs(g - 1) < 0.04 ? 1 : Number(g.toFixed(g < 0.1 ? 3 : 2));
};
const label = (g: number) => (g < 0.1 ? g.toFixed(2) : g.toFixed(1));

/** A small slider for how hard the home-screen dominoes fall (1 is normal). */
export function GravitySlider({ value, onChange }: { value: number; onChange(g: number): void }) {
  const id = useId();
  return (
    <div className="gravity-slider micro" data-own-keys>
      <label htmlFor={id}>Gravity</label>
      <input
        id={id}
        type="range"
        min={0}
        max={STEPS}
        step={1}
        value={toPos(value)}
        aria-valuetext={`${label(value)} times normal`}
        onChange={(e) => onChange(toGravity(Number(e.target.value)))}
        onDoubleClick={() => onChange(1)}
        title="Double-click for normal"
      />
      <span className="gravity-value">{label(value)}×</span>
    </div>
  );
}
