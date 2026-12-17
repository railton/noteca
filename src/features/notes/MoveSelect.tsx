import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Folder, FolderInput } from "lucide-react";
import type { Project } from "../../types";
import { useI18n } from "../../i18n/useI18n";
import styles from "./moveSelect.module.css";

type MoveOption = {
  project: Project;
  label: string;
  disabled: boolean;
};

export function MoveSelect({
  projects,
  canMoveTo,
  onSelect,
}: {
  projects: Project[];
  canMoveTo: (project: Project) => boolean;
  onSelect: (project: Project) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<number | null>(null);

  const options: MoveOption[] = projects.map((project) => ({
    project,
    label:
      project.name +
      (projects.filter((x) => x.name === project.name).length > 1
        ? " · " + project.id.slice(0, 6)
        : ""),
    disabled: !canMoveTo(project),
  }));

  const enabled = options
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);
  const hasDestinations = enabled.length > 0;
  const open = active !== null && hasDestinations;

  function stepEnabled(current: number | null, delta: 1 | -1) {
    if (!enabled.length) return null;
    if (current === null) return delta > 0 ? enabled[0] : enabled.at(-1)!;
    const pos = enabled.indexOf(current);
    if (pos < 0) return enabled[0];
    return enabled[(pos + delta + enabled.length) % enabled.length];
  }

  function choose(index: number) {
    const item = options[index];
    if (!item || item.disabled) return;
    setActive(null);
    trigger.current?.focus();
    onSelect(item.project);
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
    if (!hasDestinations || event.ctrlKey || event.metaKey || event.altKey)
      return;
    switch (key) {
      case "ArrowDown":
        setActive(stepEnabled(active, 1));
        break;
      case "ArrowUp":
        setActive(stepEnabled(active, -1));
        break;
      case "Home":
        setActive(enabled[0]);
        break;
      case "End":
        setActive(enabled.at(-1)!);
        break;
      case "Enter":
      case " ":
        if (!open) setActive(enabled[0]);
        else choose(active);
        break;
      default: {
        const index = options.findIndex(
          (item) =>
            !item.disabled &&
            item.label.toLowerCase().startsWith(key.toLowerCase()),
        );
        if (key.length !== 1 || index < 0) return;
        setActive(index);
      }
    }
    event.preventDefault();
  }

  return (
    <div className={styles.wrap}>
      <button
        ref={trigger}
        type="button"
        id={id}
        className={styles.trigger}
        role="combobox"
        aria-label={t.moveToAnotherProject}
        title={t.moveToAnotherProject}
        disabled={!hasDestinations}
        aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        onClick={(event) => {
          event.currentTarget.focus();
          setActive(open ? null : (enabled[0] ?? null));
        }}
        onBlur={() => setActive(null)}
        onKeyDown={navigate}
      >
        <FolderInput aria-hidden="true" />
        <span>{t.move}</span>
        <ChevronDown aria-hidden="true" className={styles.chevron} />
      </button>
      {open && (
        <ul
          className={styles.list}
          role="listbox"
          id={id + "-list"}
          aria-label={t.destinationProject}
          onMouseDown={(event) => event.preventDefault()}
        >
          <li className={styles.heading} role="presentation">
            {t.destinationProject}
          </li>
          {options.map(({ project, label, disabled }, index) => (
            <li
              key={project.id}
              id={id + "-" + index}
              role="option"
              aria-selected={false}
              aria-disabled={disabled || undefined}
              data-active={!disabled && index === active}
              onPointerMove={() => {
                if (!disabled) setActive(index);
              }}
              onClick={() => choose(index)}
            >
              <Folder aria-hidden="true" />
              <span className={styles.label}>{label}</span>
              {disabled && (
                <Check aria-hidden="true" className={styles.check} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
