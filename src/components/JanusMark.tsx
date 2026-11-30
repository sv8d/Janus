/** Two opposing arcs around a central threshold — a doorway, not a face illustration. */
export function JanusMark({ size = 28 }: { size?: number }) {
  return (
    <img
      className="janus-mark"
      src="/janus-logo.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      style={{ width: size, height: size }}
    />
  );
}
