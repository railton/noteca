import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TableDialog } from "../src/features/editor/TableDialog";

beforeEach(() => {
  // jsdom does not implement the native dialog lifecycle.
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
});
afterEach(cleanup);

it("só insere depois de confirmar dimensões válidas", () => {
  const insert = vi.fn(() => true),
    close = vi.fn();
  render(<TableDialog close={close} insert={insert} />);
  const rows = screen.getByLabelText("Linhas");
  const cols = screen.getByLabelText("Colunas");
  const submit = screen.getByRole("button", { name: "Inserir tabela" });
  for (const [r, c] of [
    ["0", "5"],
    ["101", "2"],
    ["", "3"],
    ["2", "0"],
    ["1", "21"],
    ["2.5", "1"],
  ]) {
    fireEvent.change(rows, { target: { value: r } });
    fireEvent.change(cols, { target: { value: c } });
    expect(submit.hasAttribute("disabled")).toBe(true);
  }
  expect(insert).not.toHaveBeenCalled();
  fireEvent.change(rows, { target: { value: "5" } });
  fireEvent.change(cols, { target: { value: "3" } });
  fireEvent.click(submit);
  expect(insert).toHaveBeenCalledWith({ rows: 5, cols: 3 });
  expect(close).toHaveBeenCalledOnce();
});

it("cancelar não altera a nota", () => {
  const insert = vi.fn(),
    close = vi.fn();
  render(<TableDialog close={close} insert={insert} />);
  fireEvent.click(screen.getByText("Cancelar"));
  expect(close).toHaveBeenCalledOnce();
  expect(insert).not.toHaveBeenCalled();
});
