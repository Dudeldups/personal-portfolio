import type { TFunction } from "i18next";

export type AsyncState<T> = {
  data: T | null;
  isLoading: boolean;
  error: string | null;
};

export const initialState = <T,>(): AsyncState<T> => ({
  data: null,
  isLoading: true,
  error: null,
});

export const formatDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

export const formatRelativeDate = (
  value: string,
  locale: string,
  t: TFunction,
) => {
  const targetDate = new Date(value);
  const now = new Date();

  const targetDay = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
  );
  const currentDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const millisecondsPerDay = 86_400_000;
  const dayDifference = Math.round(
    (currentDay.getTime() - targetDay.getTime()) / millisecondsPerDay,
  );

  const timeString = new Intl.DateTimeFormat(locale, {
    timeStyle: "short",
  }).format(targetDate);

  if (dayDifference === 0) {
    return `${t("updates.date.today")} · ${timeString}`;
  }

  if (dayDifference === 1) {
    return `${t("updates.date.yesterday")} · ${timeString}`;
  }

  return formatDate(value, locale);
};
