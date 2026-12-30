import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { useMediaMatch } from "./useMediaMatch";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("uses the supplied device hint on the server even when matchMedia disagrees", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  function Probe() {
    return <span>{String(useMediaMatch("(max-width: 599.95px)", true))}</span>;
  }
  expect(renderToString(<Probe />)).toBe("<span>true</span>");
});

it("updates when the viewport changes and releases its subscription", () => {
  const events = new EventTarget();
  const remove = vi.spyOn(events, "removeEventListener");
  const media = Object.assign(events, { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  const { result, unmount } = renderHook(() =>
    useMediaMatch("(pointer: coarse)"),
  );
  expect(result.current).toBe(false);
  act(() => {
    media.matches = true;
    media.dispatchEvent(new Event("change"));
  });
  expect(result.current).toBe(true);
  unmount();
  expect(remove).toHaveBeenCalledWith("change", expect.any(Function));
});
