// Keep the outline and crossbar together. Variable font weights differ
// between renderers, so a separate overlay can miss the stem of the A.
function Initial({ children }: { children: string }) {
  return (
    <b className="initial">
      <span aria-hidden="true">
        <svg viewBox="0 0 1000 1000" fill="currentColor">
          <path d="M20 1000L180 190H349L508 1000H365L265 380L166 1000Z" />
          <path fill="var(--color-primary)" d="M211 718.5H320L336 816.5H195Z" />
        </svg>
      </span>
      {children}
    </b>
  );
}

export default function Wordmark() {
  return (
    <span className="wordmark">
      <span>
        <Initial>A</Initial>
        <b>r</b>
        <b>n</b>e
      </span>{" "}
      <span>
        <b>J</b>
        <Initial>a</Initial>
        <b>c</b>
        <b>o</b>b
      </span>
    </span>
  );
}
