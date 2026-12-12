import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiMaximize, FiX } from "react-icons/fi";
import projects from "../../data/projects.json";
import { useStoreRef } from "../../hooks/useStoreRef";

const number = (n: number) => String(n).padStart(2, "0");
const preview = (image: string) => "/assets/images/project-previews/" + image;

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
        onClick={() => dialog.current?.showModal()}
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
        {projects.map(({ id, title, image }, i) => (
          <li key={id}>
            <a href={"#" + id}>
              <small aria-hidden="true">{number(i + 1)}</small>
              <img alt="" src={preview(image)} />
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
          <p className="techs">{techs.join("  ·  ")}</p>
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
