import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

const messageLoaders = {
  en: async () => (await import("../../messages/en.json")).default,
  bn: async () => (await import("../../messages/bn.json")).default,
  hi: async () => (await import("../../messages/hi.json")).default,
};

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: await messageLoaders[locale](),
    timeZone: "UTC",
  };
});
