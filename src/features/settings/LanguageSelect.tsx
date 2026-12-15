import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Globe, Languages } from "lucide-react";
import type { Prefs } from "../../types";
import { detectSystemLanguage } from "../../i18n";
import { useI18n } from "../../i18n/useI18n";
import styles from "./themeSelect.module.css";

type LanguagePref = Prefs["language"];

export function LanguageSelect({
  value,
  onChange,
}: {
  value: LanguagePref;
  onChange: (language: LanguagePref) => void;
}) {
  const { t } = useI18n();
  const options = [
    {
      value: "system",
      label: t.languageSystem(detectSystemLanguage()),
      Icon: Globe,
    },
    { value: "pt-BR", label: t.languagePtBR, Icon: Languages },
    { value: "en", label: t.languageEn, Icon: Languages },
  ] as const;
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const selected = Math.max(
    0,
    options.findIndex((item) => item.value === value),
  );
  const { Icon, label } = options[selected];
  const open = active !== null;

  function choose(index: number) {
    setActive(null);
    trigger.current?.focus();
    if (index !== selected) onChange(options[index].value);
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
            : (active + step + options.length) % options.length,
        );
        break;
      }
      case "Home":
        setActive(0);
        break;
      case "End":
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        if (active === null) setActive(selected);
        else choose(active);
        break;
      default: {
        const index = options.findIndex((item) =>
          item.label.toLowerCase().startsWith(key.toLowerCase()),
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
        {t.language}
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
          {options.map(({ value, label, Icon }, index) => (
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
