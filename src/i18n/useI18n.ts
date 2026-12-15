import { useWorkspace } from "../stores/workspace";
import { dictionaries, resolveLanguage, type Messages } from "./index";
import type { Language } from "../types";

export function useI18n(): { lang: Language; t: Messages } {
  const pref = useWorkspace((s) => s.prefs.language);
  const lang = resolveLanguage(pref);
  return { lang, t: dictionaries[lang] };
}
