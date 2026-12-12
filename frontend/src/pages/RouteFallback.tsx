import { useTranslation } from "react-i18next";

export default function RouteFallback({ missing = false }: { missing?: boolean }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-page px-page py-14">
      <meta name="robots" content="noindex" />
      <h1>{missing ? "404" : t("general.pageError")}</h1>
      <a href="/" className="mt-8 inline-block text-primary underline">
        {t("legal.backHome")}
      </a>
      {!missing && (
        <button
          className="ml-6 cursor-pointer underline"
          onClick={() => window.location.reload()}
        >
          {t("general.reload")}
        </button>
      )}
    </main>
  );
}
