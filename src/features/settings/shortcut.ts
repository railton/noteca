export type ShortcutCapture =
  | { kind: "cancel" }
  | { kind: "clear" }
  | { kind: "ignore" }
  | { kind: "invalid" }
  | { kind: "ok"; shortcut: string };

type KeyLike = {
  key: string;
  code?: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
};

const MODIFIERS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "NumLock",
  "ScrollLock",
]);

const SPECIAL_CODES: Record<string, string> = {
  Space: "Space",
  Tab: "Tab",
  Enter: "Enter",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

const SPECIAL_KEYS: Record<string, string> = {
  " ": "Space",
  Spacebar: "Space",
  Space: "Space",
  Tab: "Tab",
  Enter: "Enter",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

function resolveKey(
  event: KeyLike,
): { token: string; isFunction: boolean } | null {
  const code = event.code ?? "";
  if (/^Key[A-Z]$/.test(code)) {
    return { token: code.slice(3), isFunction: false };
  }
  if (/^Digit[0-9]$/.test(code)) {
    return { token: code.slice(5), isFunction: false };
  }
  if (/^F([1-9]|1[0-2])$/.test(code)) {
    return { token: code, isFunction: true };
  }
  if (code in SPECIAL_CODES) {
    return { token: SPECIAL_CODES[code], isFunction: false };
  }
  if (/^F([1-9]|1[0-2])$/i.test(event.key)) {
    return { token: event.key.toUpperCase(), isFunction: true };
  }
  if (event.key in SPECIAL_KEYS) {
    return { token: SPECIAL_KEYS[event.key], isFunction: false };
  }
  if (/^[a-z0-9]$/i.test(event.key)) {
    return { token: event.key.toUpperCase(), isFunction: false };
  }
  return null;
}

export function captureShortcut(event: KeyLike): ShortcutCapture {
  if (MODIFIERS.has(event.key)) return { kind: "ignore" };
  const hasMod =
    event.ctrlKey || event.altKey || event.shiftKey || event.metaKey;
  if (event.key === "Escape" && !hasMod) return { kind: "cancel" };
  if ((event.key === "Backspace" || event.key === "Delete") && !hasMod) {
    return { kind: "clear" };
  }

  const resolved = resolveKey(event);
  if (!resolved) return { kind: "invalid" };

  const primaryMod = event.ctrlKey || event.altKey || event.metaKey;
  if (!resolved.isFunction && !primaryMod) return { kind: "invalid" };

  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  if (event.metaKey) parts.push("Super");
  parts.push(resolved.token);

  const shortcut = parts.join("+");
  if (shortcut.length > 40) return { kind: "invalid" };
  return { kind: "ok", shortcut };
}
