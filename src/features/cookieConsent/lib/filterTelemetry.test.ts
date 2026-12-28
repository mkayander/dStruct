import { clearStoredCookieConsent, storeCookieConsent } from "./consentStorage";
import { filterTelemetry } from "./filterTelemetry";

afterEach(() => clearStoredCookieConsent());
it("checks consent on every event and hides identifiers", () => {
  const event = {
    url: "/es/playground/private-task?input=secret#code",
    route: "/private-task",
  };
  expect(filterTelemetry(event)).toBeNull();
  storeCookieConsent({ analytics: true });
  expect(filterTelemetry(event)).toEqual({
    url: location.origin + "/playground",
    route: "/playground",
  });
  expect(filterTelemetry({ url: "/profile/private" })).toBeNull();
  storeCookieConsent({ analytics: false });
  expect(filterTelemetry(event)).toBeNull();
});
