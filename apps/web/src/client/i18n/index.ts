import type { I18nKey, Locale } from "@overbid/game-core";
import { EN_DICT } from "./en.js";
import { TR_DICT } from "./tr.js";

const DICTS: Record<Locale, Record<I18nKey, string>> = {
  en: EN_DICT,
  tr: TR_DICT,
};

export function translate(locale: Locale, key: I18nKey): string {
  return DICTS[locale][key] ?? EN_DICT[key] ?? key;
}
