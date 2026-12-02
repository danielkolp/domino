/** Renders engine text where *Title* marks a work title (set in serif italic). */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('*') && p.endsWith('*') ? (
          <em key={i} className="serif" style={{ fontWeight: 400, letterSpacing: '-0.01em' }}>
            {p.slice(1, -1)}
          </em>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export const plain = (text: string) => text.replace(/\*/g, '');
