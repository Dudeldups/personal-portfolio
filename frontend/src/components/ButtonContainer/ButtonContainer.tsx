import { useTranslation } from "react-i18next";
import { MdOutlineEmail } from "react-icons/md";
import { FaGithub, FaLinkedin } from "react-icons/fa6";

type ButtonContainerProps = {
  compact?: boolean;
  inactive?: boolean;
  className: string;
};

const ButtonContainer = ({
  compact,
  inactive,
  className,
}: ButtonContainerProps) => {
  const { t } = useTranslation();
  const links = [
    {
      href: "mailto:hi@dudeldups.dev",
      label: t("contact.button"),
      Icon: MdOutlineEmail,
    },
    {
      href: "https://linkedin.com/in/arne-jacob/",
      label: "LinkedIn",
      Icon: FaLinkedin,
    },
    { href: "https://github.com/Dudeldups", label: "GitHub", Icon: FaGithub },
  ];

  return (
    <ul className={className} inert={inactive}>
      {links.map(({ href, label, Icon }) => (
        <li key={href}>
          <a
            href={href}
            target={href.startsWith("https:") ? "_blank" : undefined}
            rel="noopener noreferrer"
            title={compact ? label : undefined}
            className={
              compact
                ? "flex size-12 items-center justify-center rounded-full bg-light text-darkest transition-colors duration-300 hocus-visible:bg-primary"
                : "btn flex items-center gap-2 text-darkest"
            }
          >
            <Icon className="text-2xl" aria-hidden="true" />
            <span className={compact ? "sr-only" : undefined}>{label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
};

export default ButtonContainer;
