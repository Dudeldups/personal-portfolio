import { FaCss3Alt, FaHtml5, FaLess, FaReact, FaSass } from "react-icons/fa6";
import type { IconType } from "react-icons";
import {
  SiDocker,
  SiMongodb,
  SiNodedotjs,
  SiPostgresql,
  SiStyledcomponents,
  SiTailwindcss,
  SiTypescript,
} from "react-icons/si";

type TechIconProps = {
  tech: string;
  className?: string;
  isColored?: boolean;
  delayMs?: number;
};

const techIcons: Record<string, IconType> = {
  HTML: FaHtml5,
  CSS: FaCss3Alt,
  TypeScript: SiTypescript,
  React: FaReact,
  "Node.js": SiNodedotjs,
  MongoDB: SiMongodb,
  PostgreSQL: SiPostgresql,
  Docker: SiDocker,
  Sass: FaSass,
  "Tailwind CSS": SiTailwindcss,
  "Styled Components": SiStyledcomponents,
  Less: FaLess,
};

const techColors: Record<string, string> = {
  HTML: "#E34F26",
  CSS: "#1572B6",
  TypeScript: "#3178C6",
  React: "#61DAFB",
  "Node.js": "#5FA04E",
  MongoDB: "#47A248",
  PostgreSQL: "#4169E1",
  Docker: "#2496ED",
  Sass: "#CC6699",
  "Tailwind CSS": "#06B6D4",
  "Styled Components": "#DB7093",
  Less: "#1D365D",
};

const TechIcon = ({
  tech,
  className,
  isColored = false,
  delayMs = 0,
}: TechIconProps) => {
  const Icon = techIcons[tech];

  if (!Icon) {
    return null;
  }

  return (
    <Icon
      aria-hidden="true"
      className={className}
      style={{
        color: isColored ? techColors[tech] : "var(--color-light)",
        transition: `color 2000ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
      }}
    />
  );
};

export default TechIcon;
