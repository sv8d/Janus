/** Two opposing arcs around a central threshold — a doorway, not a face illustration. */
export function JanusMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M12.5 4.5C7.3 4.5 4 9.2 4 16s3.3 11.5 8.5 11.5" strokeLinecap="round" />
      <path d="M19.5 4.5C24.7 4.5 28 9.2 28 16s-3.3 11.5-8.5 11.5" strokeLinecap="round" />
      <path d="M16 6V26" strokeOpacity="0.32" strokeLinecap="round" />
      <path d="M9 16h-2M25 16h-2" strokeOpacity="0.5" strokeLinecap="round" />
    </svg>
  );
}
