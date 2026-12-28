import { clearStoredCookieConsent, storeCookieConsent } from "./consentStorage";
import { createJourney } from "./journey";

afterEach(() => {
  clearStoredCookieConsent();
  history.replaceState(null, "", "/");
});
it("counts a deliberate inspection after a result once and ignores denial, autoplay and withdrawal", () => {
  const events: string[] = [];
  let clock = 0;
  const { collect } = createJourney(
    (action, props) => events.push(JSON.stringify({ action, ...props })),
    () => clock,
  );
  collect("entry");
  expect(events).toHaveLength(0);
  storeCookieConsent({ analytics: true });
  collect("entry");
  history.replaceState(null, "", "/es/playground/private-slug?input=secret");
  collect("run", "offline:private", "python");
  collect("result", undefined, undefined, "match");
  expect(events.join("")).not.toContain("activated");
  clock = 120000;
  collect("inspect");
  collect("inspect");
  collect("edit");
  collect("run", "offline:private", "python");
  expect(events.filter((text) => text.includes("activated"))).toHaveLength(1);
  expect(events.join("")).toContain("rerun");
  expect(events.join("")).toContain("fallback");
  expect(events.join("")).not.toMatch(/secret|private|input/);
  const size = events.length;
  storeCookieConsent({ analytics: false });
  collect("demo");
  expect(events).toHaveLength(size);
});
it("requires a real successful run and an inspection in the first two minutes", () => {
  const events: string[] = [];
  let time = 0;
  const { collect } = createJourney(
    (action) => events.push(action),
    () => time,
  );
  storeCookieConsent({ analytics: true });
  collect("demo");
  collect("inspect");
  collect("run");
  collect("result", undefined, undefined, "error");
  collect("inspect");
  expect(events).not.toContain("activated");
  collect("run");
  collect("result", undefined, undefined, "match");
  time = 120001;
  collect("inspect");
  expect(events).not.toContain("activated");
});
