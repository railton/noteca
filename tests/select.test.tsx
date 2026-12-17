import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Select } from "../src/components/Select";

afterEach(cleanup);

const options = [
  { value: "system", label: "Sistema" },
  { value: "serif", label: "Serifada" },
  { value: "mono", label: "Monoespaçada" },
] as const;

it("navega por teclado, cancela no Escape e evita fechar diálogo pai", () => {
  const onChange = vi.fn();
  render(
    <Select
      label="Fonte do editor visual"
      value="system"
      options={options}
      onChange={onChange}
    />,
  );
  const trigger = screen.getByRole("combobox", {
    name: "Fonte do editor visual",
  });
  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "End" });
  expect(trigger.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "Monoespaçada" }).id,
  );
  const esc = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  fireEvent(trigger, esc);
  expect(esc.defaultPrevented).toBe(true);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

it("seleciona por clique ou Enter e respeita estado desabilitado", () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <Select
      variant="compact"
      ariaLabel="Estilo de texto"
      value="system"
      options={options}
      onChange={onChange}
    />,
  );
  const trigger = screen.getByRole("combobox", { name: "Estilo de texto" });
  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("serif");

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Monoespaçada" }));
  expect(onChange).toHaveBeenLastCalledWith("mono");

  rerender(
    <Select
      variant="compact"
      ariaLabel="Estilo de texto"
      value="mono"
      disabled
      options={options}
      onChange={onChange}
    />,
  );
  fireEvent.click(trigger);
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("mantém a opção ativa visível com scrollIntoView ao navegar", () => {
  const scrollIntoView = vi.fn();
  const original = HTMLElement.prototype.scrollIntoView;
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: scrollIntoView,
  });
  try {
    render(
      <Select
        label="Fonte do editor visual"
        value="system"
        options={options}
        onChange={vi.fn()}
      />,
    );
    const trigger = screen.getByRole("combobox", {
      name: "Fonte do editor visual",
    });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "End" });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  } finally {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: original,
    });
  }
});
