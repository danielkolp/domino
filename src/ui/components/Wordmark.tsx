/**
 * DO / MI / NO — the wordmark as three tiles, each set lower and further
 * right than the last, so the name itself reads as a falling sequence.
 */
export function Wordmark({ className }: { className?: string }) {
  const block = 'block font-[900] leading-[0.78] tracking-[-0.065em]';
  return (
    <h1 className={className} aria-label="Domino" style={{ color: 'var(--accent)', fontFamily: 'var(--font-display)' }}>
      <span aria-hidden className={block}>
        DO
      </span>
      <span aria-hidden className={block} style={{ marginLeft: '0.62em' }}>
        MI
      </span>
      <span aria-hidden className={block} style={{ marginLeft: '1.3em' }}>
        NO
      </span>
    </h1>
  );
}
