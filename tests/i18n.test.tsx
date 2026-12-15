import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { detectSystemLanguage, resolveLanguage } from "../src/i18n";
import { LanguageSelect } from "../src/features/settings/LanguageSelect";
import { Settings } from "../src/features/settings/Settings";
import { useWorkspace } from "../src/stores/workspace";

vi.mock("../src/repositories/local", () => ({
  db: vi.fn().mockResolvedValue(null),
  file: vi.fn().mockResolvedValue(false),
}));

function setNavigatorLanguages(languages: string[]) {
  Object.defineProperty(navigator, "languages", {
    configurable: true,
    value: languages,
  });
  Object.defineProperty(navigator, "language", {
    configurable: true,
    value: languages[0] ?? "",
  });
}

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
  setNavigatorLanguages(["pt-BR", "pt"]);
  useWorkspace.setState((s) => ({
    prefs: { ...s.prefs, language: "system" },
  }));
});

afterEach(() => {
  cleanup();
  setNavigatorLanguages(["pt-BR", "pt"]);
  useWorkspace.setState((s) => ({
    prefs: { ...s.prefs, language: "system" },
  }));
});

it("detecta o idioma pelo sistema operacional e respeita a preferência explícita", () => {
  setNavigatorLanguages(["pt-BR"]);
  expect(detectSystemLanguage()).toBe("pt-BR");
  expect(resolveLanguage("system")).toBe("pt-BR");

  setNavigatorLanguages(["pt-PT"]);
  expect(detectSystemLanguage()).toBe("pt-BR");

  setNavigatorLanguages(["en-US", "en"]);
  expect(detectSystemLanguage()).toBe("en");
  expect(resolveLanguage("system")).toBe("en");
  expect(resolveLanguage("pt-BR")).toBe("pt-BR");

  setNavigatorLanguages(["es-ES"]);
  expect(detectSystemLanguage()).toBe("en");
  expect(resolveLanguage("en")).toBe("en");
});

it("permite escolher idioma por teclado no seletor", () => {
  const onChange = vi.fn();
  render(<LanguageSelect value="system" onChange={onChange} />);
  const trigger = screen.getByRole("combobox", { name: "Idioma" });
  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "End" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("en");
});

it("alterna o idioma da tela de configurações imediatamente", () => {
  render(<Settings close={vi.fn()} />);
  expect(screen.getByText("Configurações")).toBeTruthy();
  expect(screen.getByText("Exportar backup JSON")).toBeTruthy();

  const langTrigger = screen.getByRole("combobox", { name: "Idioma" });
  fireEvent.click(langTrigger);
  fireEvent.click(screen.getByRole("option", { name: "English" }));

  expect(screen.getByText("Settings")).toBeTruthy();
  expect(screen.getByText("Export JSON backup")).toBeTruthy();
  expect(useWorkspace.getState().prefs.language).toBe("en");

  fireEvent.click(screen.getByRole("combobox", { name: "Language" }));
  fireEvent.click(screen.getByRole("option", { name: "Português (Brasil)" }));

  expect(screen.getByText("Configurações")).toBeTruthy();
  expect(useWorkspace.getState().prefs.language).toBe("pt-BR");
});
