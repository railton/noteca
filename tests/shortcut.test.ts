import { expect, it } from "vitest";
import { captureShortcut } from "../src/features/settings/shortcut";

const base = {
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
};

it("captura combinações válidas com modificadores e teclas de função", () => {
  expect(
    captureShortcut({
      ...base,
      ctrlKey: true,
      altKey: true,
      key: "n",
      code: "KeyN",
    }),
  ).toEqual({ kind: "ok", shortcut: "Ctrl+Alt+N" });

  expect(
    captureShortcut({
      ...base,
      ctrlKey: true,
      shiftKey: true,
      key: " ",
      code: "Space",
    }),
  ).toEqual({ kind: "ok", shortcut: "Ctrl+Shift+Space" });

  expect(
    captureShortcut({
      ...base,
      altKey: true,
      metaKey: true,
      key: "ArrowUp",
      code: "ArrowUp",
    }),
  ).toEqual({ kind: "ok", shortcut: "Alt+Super+Up" });

  expect(captureShortcut({ ...base, key: "F12", code: "F12" })).toEqual({
    kind: "ok",
    shortcut: "F12",
  });
});

it("ignora modificador isolado, cancela no Esc, limpa no Backspace/Delete e rejeita teclas sem modificador", () => {
  expect(captureShortcut({ ...base, ctrlKey: true, key: "Control" })).toEqual({
    kind: "ignore",
  });
  expect(captureShortcut({ ...base, key: "Escape" })).toEqual({
    kind: "cancel",
  });
  expect(captureShortcut({ ...base, key: "Backspace" })).toEqual({
    kind: "clear",
  });
  expect(captureShortcut({ ...base, key: "Delete" })).toEqual({
    kind: "clear",
  });
  expect(captureShortcut({ ...base, key: "a", code: "KeyA" })).toEqual({
    kind: "invalid",
  });
  expect(
    captureShortcut({ ...base, shiftKey: true, key: "A", code: "KeyA" }),
  ).toEqual({ kind: "invalid" });
});
