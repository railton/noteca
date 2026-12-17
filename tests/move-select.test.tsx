import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MoveSelect } from "../src/features/notes/MoveSelect";
import type { Project } from "../src/types";

afterEach(cleanup);

const projects: Project[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Atual",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Elegância",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "teste",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
];

it("pula projetos indisponíveis no teclado e fecha no Escape sem limpar a seleção", () => {
  const onSelect = vi.fn();
  render(
    <MoveSelect
      projects={projects}
      canMoveTo={(p) => p.id !== projects[0].id}
      onSelect={onSelect}
    />,
  );
  const trigger = screen.getByRole("combobox", {
    name: "Mover para outro projeto",
  });
  fireEvent.click(trigger);
  expect(
    screen.getByRole("option", { name: "Atual" }).getAttribute("aria-disabled"),
  ).toBe("true");
  expect(trigger.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "Elegância" }).id,
  );
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(trigger.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "teste" }).id,
  );
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(trigger.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "Elegância" }).id,
  );
  const esc = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  fireEvent(trigger, esc);
  expect(esc.defaultPrevented).toBe(true);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onSelect).not.toHaveBeenCalled();
});

it("seleciona por teclado ou clique, diferencia nomes repetidos e desabilita sem destino", () => {
  const onSelect = vi.fn();
  const duplicated: Project[] = [
    projects[0],
    { ...projects[1], name: "Trabalho" },
    { ...projects[2], name: "Trabalho" },
  ];
  const { rerender } = render(
    <MoveSelect
      projects={duplicated}
      canMoveTo={(p) => p.id !== projects[0].id}
      onSelect={onSelect}
    />,
  );
  const trigger = screen.getByRole("combobox", {
    name: "Mover para outro projeto",
  });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Atual" }));
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("option", { name: "Trabalho · 333333" }));
  expect(onSelect).toHaveBeenCalledWith(duplicated[2]);
  expect(screen.queryByRole("listbox")).toBeNull();

  fireEvent.click(trigger);
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(onSelect).toHaveBeenLastCalledWith(duplicated[1]);

  rerender(
    <MoveSelect
      projects={[projects[0]]}
      canMoveTo={() => false}
      onSelect={onSelect}
    />,
  );
  expect((trigger as HTMLButtonElement).disabled).toBe(true);
});
