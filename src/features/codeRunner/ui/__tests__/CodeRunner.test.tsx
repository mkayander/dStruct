import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { CodeRunner } from "../CodeRunner";

const shell = vi.hoisted(() => ({
  validate: (_: { severity: number }[]) => {},
  mount: () => {},
}));
vi.mock("#/features/codeRunner/lib/configureMonacoLoader", () => ({}));
vi.mock("#/shared/hooks/useMobileLayout", () => ({
  useMobileLayout: () => false,
}));
vi.mock("#/shared/hooks/useDeferredClientMount", () => ({
  useDeferredClientMount: () => ({ isReady: true, mountKey: 0 }),
}));
vi.mock("next/dynamic", () => ({
  default:
    () =>
    ({
      onMount,
      onValidate,
    }: {
      onMount: (editor: unknown, monaco: unknown) => void;
      onValidate: typeof shell.validate;
    }) => {
      shell.validate = onValidate;
      shell.mount = () =>
        onMount(
          { getModel: () => ({}) },
          {
            MarkerSeverity: { Error: 8 },
            editor: { defineTheme: vi.fn(), setTheme: vi.fn() },
          },
        );
      return null;
    },
}));

it("outlines only errors and clears the invalid state when Monaco validates cleanly", () => {
  render(<CodeRunner setTextModel={vi.fn()} />);
  act(() => {
    shell.mount();
    shell.validate([{ severity: 4 }]);
  });
  const editor = screen.getByTestId("playground-monaco-editor");
  expect(editor).toHaveAttribute("aria-invalid", "false");
  act(() => {
    shell.validate([{ severity: 4 }, { severity: 8 }]);
  });
  expect(editor).toHaveAttribute("aria-invalid", "true");
  act(() => {
    shell.validate([]);
  });
  expect(editor).toHaveAttribute("aria-invalid", "false");
});
