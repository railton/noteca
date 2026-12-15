import { useEffect, useRef, useState } from "react";
import { ChevronUp, ChevronDown, X } from "lucide-react";
import { useI18n } from "../../i18n/useI18n";
import { findMatches, replaceMatches, selectMatch, type Target } from "./find";
import styles from "./editor.module.css";

export function FindBar({ target }: { target: Target }) {
  const { t } = useI18n();
  const field = useRef<HTMLInputElement>(null);
  const [mode, open] = useState<"find" | "replace">();
  const [query, setQuery] = useState("");
  const [value, setValue] = useState("");
  const [index, setIndex] = useState(0);
  function close() {
    open(undefined);
    if ("commands" in target) target.commands.focus();
    else target.focus();
  }
  useEffect(() => {
    function show(replace: boolean) {
      open(replace ? "replace" : "find");
      requestAnimationFrame(() => field.current?.select());
    }
    function key(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        e.shiftKey ||
        e.altKey ||
        !(e.ctrlKey || e.metaKey)
      )
        return;
      const key = e.key.toLowerCase();
      if (key !== "f" && key !== "h") return;
      e.preventDefault();
      e.stopPropagation();
      show(key === "h");
    }
    const fromMenu = () => show(true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("noteca-find", fromMenu);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("noteca-find", fromMenu);
    };
  }, []);
  if (!mode) return null;
  const matches = findMatches(target, query);
  const current = Math.min(index, Math.max(0, matches.length - 1));
  function jump(next: number) {
    if (!matches.length) return;
    const i = (next + matches.length) % matches.length;
    setIndex(i);
    selectMatch(target, matches[i]);
  }
  function replace(all: boolean) {
    replaceMatches(target, all ? matches : [matches[current]], value);
    const remaining = findMatches(target, query);
    const i = remaining.findIndex(
      (m) => m.from >= matches[current].from + value.length,
    );
    setIndex(Math.max(0, i));
    if (remaining.length) selectMatch(target, remaining[Math.max(0, i)]);
  }
  return (
    <div
      className={styles.find}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div>
        <input
          aria-label={t.findNote}
          placeholder={t.findNote}
          ref={field}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
            const first = findMatches(target, e.target.value)[0];
            if (first) selectMatch(target, first);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              jump(current + (e.shiftKey ? -1 : 1));
            }
          }}
        />
        <small role="status">
          {matches.length ? current + 1 : 0}/{matches.length}
        </small>
        <button
          aria-label={t.previousMatch}
          disabled={!matches.length}
          onClick={() => jump(current - 1)}
        >
          <ChevronUp />
        </button>
        <button
          aria-label={t.nextMatch}
          disabled={!matches.length}
          onClick={() => jump(current + 1)}
        >
          <ChevronDown />
        </button>
        <button aria-label={t.close} onClick={close}>
          <X />
        </button>
      </div>
      {mode === "replace" && (
        <div>
          <input
            aria-label={t.replaceWith}
            placeholder={t.replaceWith}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length) replace(false);
            }}
          />
          <button disabled={!matches.length} onClick={() => replace(false)}>
            {t.replaceOne}
          </button>
          <button disabled={!matches.length} onClick={() => replace(true)}>
            {t.replaceAll}
          </button>
        </div>
      )}
    </div>
  );
}
