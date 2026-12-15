import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import type { Prefs } from "../../types";
import { useI18n } from "../../i18n/useI18n";
import styles from "./themeSelect.module.css";

type Theme = Prefs["theme"];

export function ThemeSelect({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  const { t } = useI18n();
  const themes = [
    { value: "system", label: t.themeSystem, Icon: Monitor },
    { value: "light", label: t.themeLight, Icon: Sun },
    { value: "dark", label: t.themeDark, Icon: Moon },
  ] as const;
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const selected = themes.findIndex((theme) => theme.value === value);
  const { Icon, label } = themes[selected];
  const open = active !== null;

  function choose(index: number) {
    setActive(null);
    trigger.current?.focus();
    if (index !== selected) onChange(themes[index].value);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === "Tab") {
      setActive(null);
      return;
    }
    if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setActive(null);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (key) {
      case "ArrowDown":
      case "ArrowUp": {
        const step = key === "ArrowDown" ? 1 : -1;
        setActive(
          active === null
            ? selected
            : (active + step + themes.length) % themes.length,
        );
        break;
      }
      case "Home":
        setActive(0);
        break;
      case "End":
        setActive(themes.length - 1);
        break;
      case "Enter":
      case " ":
        if (active === null) setActive(selected);
        else choose(active);
        break;
      default: {
        const index = themes.findIndex((theme) =>
          theme.label.toLowerCase().startsWith(key.toLowerCase()),
        );
        if (key.length !== 1 || index < 0) return;
        setActive(index);
      }
    }
    event.preventDefault();
  }

  return (
    <div className={styles.field}>
      <label id={id + "-label"} htmlFor={id}>
        {t.theme}
      </label>
      <button
        ref={trigger}
        type="button"
        id={id}
        className={styles.trigger}
        role="combobox"
        aria-labelledby={id + "-label"}
        aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        onClick={(event) => {
          event.currentTarget.focus();
          setActive(open ? null : selected);
        }}
        onBlur={() => setActive(null)}
        onKeyDown={navigate}
      >
        <Icon aria-hidden="true" />
        {label}
        <ChevronDown aria-hidden="true" className={styles.chevron} />
      </button>
      {open && (
        <ul
          className={styles.list}
          role="listbox"
          id={id + "-list"}
          aria-labelledby={id + "-label"}
          onMouseDown={(event) => event.preventDefault()}
        >
          {themes.map(({ value, label, Icon }, index) => (
            <li
              key={value}
              id={id + "-" + index}
              role="option"
              aria-selected={index === selected}
              data-active={index === active}
              onPointerMove={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <Icon aria-hidden="true" />
              {label}
              {index === selected && (
                <Check aria-hidden="true" className={styles.check} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
