export default function PortfolioBackground() {
  const previewBothDirections =
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("veil") === "both";

  return (
    <>
      <div className="hero-veil" aria-hidden="true">
        <span />
        <span />
        <span />
        {previewBothDirections && (
          <>
            <span />
            <span />
            <span />
          </>
        )}
      </div>
      <div className="hero-rings" aria-hidden="true">
        <span />
        <span />
      </div>
    </>
  );
}
