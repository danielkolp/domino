import { useId } from 'react';

export const GRAVITY_MIN = 0.2;
export const GRAVITY_MAX = 2.5;

/** A small slider for how hard the home-screen dominoes fall (1 is normal). */
export function GravitySlider({ value, onChange }: { value: number; onChange(g: number): void }) {
  const id = useId();
  return (
    <div className="gravity-slider micro" data-own-keys>
      <label htmlFor={id}>Gravity</label>
      <input
        id={id}
        type="range"
        min={GRAVITY_MIN}
        max={GRAVITY_MAX}
        step={0.05}
        value={value}
        aria-valuetext={`${value.toFixed(2)} times normal`}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(1)}
        title="Double-click for normal"
      />
      <span className="gravity-value">{value.toFixed(1)}×</span>
    </div>
  );
}
