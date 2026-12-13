import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiMaximize, FiX } from "react-icons/fi";
import projects from "../../data/projects.json";
import { useStoreRef } from "../../hooks/useStoreRef";

const number = (n: number) => String(n).padStart(2, "0");
const preview = (image: string) => "/assets/images/project-previews/" + image;

function openPreview(button: HTMLButtonElement, dialog: HTMLDialogElement) {
  const thumb = button.querySelector("img")!;
  const source = button.getBoundingClientRect();
  const image = thumb.getBoundingClientRect();
  const full = dialog.querySelector("img")!;
  if (thumb.naturalWidth) {
    full.width = thumb.naturalWidth;
    full.height = thumb.naturalHeight;
  }
  dialog.showModal();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Align the full image with its thumbnail, then reveal the header and
  // the rest of the scrollable image as the dialog expands.
  const target = dialog.getBoundingClientRect();
  const top = full.getBoundingClientRect().top - target.top;
  const scale = image.width / target.width;
  const x = image.left - target.left;
  const y = image.top - target.top - top * scale;
  const bottom = Math.max(0, target.height - top - source.height / scale);
  const side = Math.max(0, (image.width - source.width) / (2 * scale));
  dialog.animate(
    [
      {
        transform: `translate(${x}px, ${y}px) scale(${scale})`,
        clipPath: `inset(${top}px ${side}px ${bottom}px)`,
      },
      { transform: "none", clipPath: "inset(0)" },
    ],
    { duration: 400, easing: "cubic-bezier(0.2, 0.75, 0.22, 1)" },
  );
}

function Preview({ title, image }: { title: string; image: string }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const alt = t("projects.previewAlt", { title });
  return (
    <>
      <button
        className="preview"
        aria-label={t("projects.open", { title })}
        aria-haspopup="dialog"
        onClick={(event) => openPreview(event.currentTarget, dialog.current!)}
      >
        <img src={preview(image)} alt={alt} loading="lazy" decoding="async" />
        <span>
          <FiMaximize aria-hidden="true" />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        onClose={() => {
          setZoom(false);
          dialog.current?.querySelector(".viewport")?.scrollTo(0, 0);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="viewer">
          <header>
            <strong>{title}</strong>
            <button onClick={() => dialog.current?.close()}>
              {t("projects.close")} <FiX aria-hidden="true" />
            </button>
          </header>
          <div className="viewport">
            <button
              className="zoom"
              aria-pressed={zoom}
              aria-label={t("projects.zoom")}
              onClick={() => setZoom(!zoom)}
            >
              <img src={preview(image)} alt={alt} loading="lazy" />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export default function Projects() {
  const { t } = useTranslation();
  const ref = useStoreRef("projects");
  return (
    <section id="projects" ref={ref}>
      <h2 className="index-title">
        {t("projects.title")}
        <span aria-hidden="true">/ &nbsp; {number(projects.length)}</span>
      </h2>
      <ol className="index">
        {projects.map(({ id, title }, i) => (
          <li key={id}>
            <a href={"#" + id}>
              <small aria-hidden="true">{number(i + 1)}</small>
              {title}
              <span aria-hidden="true">↓</span>
            </a>
          </li>
        ))}
      </ol>
      {projects.map(({ id, title, image, techs, demoLink, githubLink }, i) => (
        <article className="project" key={id} id={id} tabIndex={-1}>
          <header>
            <h3>{title}</h3>
            <small aria-hidden="true">
              <span>{number(i + 1)}</span> / {number(projects.length)}
            </small>
          </header>
          <p className="techs">{techs.join("\u00a0· ")}</p>
          <Preview title={title} image={image} />
          <p className="description">{t(`projects.${id}.desc`)}</p>
          <div className="actions">
            <a
              href={demoLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("projects.liveButton") + " – " + title}
            >
              {t("projects.liveButton")} <span aria-hidden="true">↗</span>
            </a>
            <a
              href={githubLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("projects.githubButton") + " – " + title}
            >
              {t("projects.githubButton")} <span aria-hidden="true">↗</span>
            </a>
          </div>
        </article>
      ))}
    </section>
  );
}
