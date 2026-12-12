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

export default function TechIcon({ tech }: { tech: string }) {
  const Icon = techIcons[tech];
  return Icon ? <Icon aria-hidden="true" /> : null;
}
