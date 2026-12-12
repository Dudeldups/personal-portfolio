// The crossbars follow the baseline and scale with the Oswald glyphs.
function Crossbar() {
  return (
    <span className="crossbar" aria-hidden="true">
      <svg viewBox="0 0 1000 1000">
        <path d="M212.5 718.5H318L334 816.5H197Z" />
      </svg>
    </span>
  );
}

export default function Wordmark() {
  return (
    <span className="wordmark">
      <span>
        <Crossbar />
        <b>A</b>
        <b>r</b>
        <b>n</b>e
      </span>{" "}
      <span>
        <b>J</b>
        <Crossbar />
        <b>a</b>
        <b>c</b>
        <b>o</b>b
      </span>
    </span>
  );
}
