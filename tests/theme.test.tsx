import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeSelect } from "../src/features/settings/ThemeSelect";

afterEach(cleanup);

it("navega sem gravar e permite cancelar a escolha", () => {
  const onChange = vi.fn();
  render(<ThemeSelect value="system" onChange={onChange} />);
  const trigger = screen.getByRole("combobox", { name: "Tema" });
  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "End" });
  expect(trigger.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "Escuro" }).id,
  );
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "Sistema",
  );
  fireEvent.keyDown(trigger, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(onChange).not.toHaveBeenCalled();
});

it("confirma por teclado ou clique e fecha ao sair do controle", () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <ThemeSelect value="light" onChange={onChange} />,
  );
  const trigger = screen.getByRole("combobox", { name: "Tema" });
  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("dark");
  rerender(<ThemeSelect value="dark" onChange={onChange} />);
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Claro" }));
  expect(onChange).toHaveBeenLastCalledWith("light");
  fireEvent.click(trigger);
  fireEvent.blur(trigger);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onChange).toHaveBeenCalledTimes(2);
});
