import { expect, it, vi } from "vitest";

import { bindCamera } from "./camera";

it("claims the initial dedicated drag so the next tap can activate Reset but keeps inline page scroll", () => {
  const host = document.createElement("div");
  function claimed(fingers: number) {
    const event = new Event("touchstart", { cancelable: true });
    Object.defineProperty(event, "touches", {
      value: Array.from({ length: fingers }),
    });
    host.dispatchEvent(event);
    return event.defaultPrevented;
  }
  const motion = Object.assign(new EventTarget(), {
    matches: true,
  }) as MediaQueryList;
  const dedicated = bindCamera(host, motion, vi.fn(), vi.fn(), true);
  expect(claimed(1)).toBe(true);
  dedicated.dispose();
  expect(claimed(1)).toBe(false);
  const inline = bindCamera(host, motion, vi.fn(), vi.fn());
  expect(claimed(1)).toBe(false);
  expect(claimed(2)).toBe(true);
  inline.dispose();
});
