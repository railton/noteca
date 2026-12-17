import { Monitor, Moon, Sun } from "lucide-react";
import type { Prefs } from "../../types";
import { useI18n } from "../../i18n/useI18n";
import { Select } from "../../components/Select";

type Theme = Prefs["theme"];

export function ThemeSelect({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  const { t } = useI18n();
  return (
    <Select
      label={t.theme}
      value={value}
      options={[
        {
          value: "system",
          label: t.themeSystem,
          icon: <Monitor size={16} aria-hidden="true" />,
        },
        {
          value: "light",
          label: t.themeLight,
          icon: <Sun size={16} aria-hidden="true" />,
        },
        {
          value: "dark",
          label: t.themeDark,
          icon: <Moon size={16} aria-hidden="true" />,
        },
      ]}
      onChange={onChange}
    />
  );
}
