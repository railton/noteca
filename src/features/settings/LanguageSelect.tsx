import { Globe, Languages } from "lucide-react";
import type { Prefs } from "../../types";
import { detectSystemLanguage } from "../../i18n";
import { useI18n } from "../../i18n/useI18n";
import { Select } from "../../components/Select";

type LanguagePref = Prefs["language"];

export function LanguageSelect({
  value,
  onChange,
}: {
  value: LanguagePref;
  onChange: (language: LanguagePref) => void;
}) {
  const { t } = useI18n();
  return (
    <Select
      label={t.language}
      value={value}
      options={[
        {
          value: "system",
          label: t.languageSystem(detectSystemLanguage()),
          icon: <Globe size={16} aria-hidden="true" />,
        },
        {
          value: "pt-BR",
          label: t.languagePtBR,
          icon: <Languages size={16} aria-hidden="true" />,
        },
        {
          value: "en",
          label: t.languageEn,
          icon: <Languages size={16} aria-hidden="true" />,
        },
      ]}
      onChange={onChange}
    />
  );
}
