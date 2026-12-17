import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./select.module.css";

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  icon?: ReactNode;
};

export function Select<T extends string | number>({
  label,
  ariaLabel,
  title,
  value,
  options,
  onChange,
  disabled,
  variant = "field",
  align = "left",
  icon,
  minListWidth = 168,
}: {
  label?: string;
  ariaLabel?: string;
  title?: string;
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  variant?: "field" | "compact" | "icon";
  align?: "left" | "right";
  icon?: ReactNode;
  minListWidth?: number;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [pos, setPos] = useState<CSSProperties>();

  const selected = Math.max(
    0,
    options.findIndex((item) => item.value === value),
  );
  const current = options[selected];
  const open = !disabled && active !== null && options.length > 0;

  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const place = () => {
      if (!trigger.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const width =
        variant === "field" ? rect.width : Math.max(rect.width, minListWidth);
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(
        120,
        Math.min(260, (openUp ? spaceAbove : spaceBelow) - 4),
      );
      const rawLeft = align === "right" ? rect.right - width : rect.left;
      const left = Math.max(
        8,
        Math.min(rawLeft, window.innerWidth - width - 8),
      );
      setPos(
        openUp
          ? {
              bottom: window.innerHeight - rect.top + 4,
              left,
              width,
              maxHeight,
            }
          : {
              top: rect.bottom + 4,
              left,
              width,
              maxHeight,
            },
      );
    };
    place();
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && list.current?.contains(e.target)) return;
      place();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, variant, align, minListWidth, options.length]);

  useEffect(() => {
    if (!open || active === null) return;
    const item = list.current?.children[active];
    if (item instanceof HTMLElement) {
      item.scrollIntoView?.({ block: "nearest" });
    }
  }, [open, active]);

  function choose(index: number) {
    const item = options[index];
    setActive(null);
    trigger.current?.focus();
    if (item && item.value !== value) onChange(item.value);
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
    if (disabled || !options.length) return;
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

  const triggerClass =
    variant === "icon"
      ? styles.iconTrigger
      : variant === "compact"
        ? styles.compactTrigger
        : styles.fieldTrigger;

  return (
    <div
      className={
        variant === "field"
          ? styles.field
          : variant === "compact"
            ? styles.inline
            : styles.iconWrap
      }
    >
      {label && (
        <label
          id={id + "-label"}
          htmlFor={id}
          className={
            variant === "field" ? styles.fieldLabel : styles.inlineLabel
          }
        >
          {label}
        </label>
      )}
      <button
        ref={trigger}
        type="button"
        id={id}
        className={triggerClass}
        role="combobox"
        title={title}
        disabled={disabled}
        aria-label={label ? undefined : ariaLabel}
        aria-labelledby={label ? id + "-label" : undefined}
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
        {variant === "icon" ? (
          icon
        ) : (
          <>
            {icon ?? current?.icon}
            <span className={styles.value}>{current?.label ?? ""}</span>
            <ChevronDown aria-hidden="true" className={styles.chevron} />
          </>
        )}
      </button>
      {open && (
        <ul
          ref={list}
          className={styles.list}
          style={pos}
          role="listbox"
          id={id + "-list"}
          aria-label={label ? undefined : ariaLabel}
          aria-labelledby={label ? id + "-label" : undefined}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((item, index) => (
            <li
              key={String(item.value)}
              id={id + "-" + index}
              role="option"
              aria-selected={index === selected}
              data-active={index === active}
              onPointerMove={() => setActive(index)}
              onClick={() => choose(index)}
            >
              {item.icon}
              <span className={styles.optionLabel}>{item.label}</span>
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
