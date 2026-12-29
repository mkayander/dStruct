const key = "dstruct:sound";
const listeners = new Set<(enabled: boolean) => void>();
let enabled: boolean | undefined;

export function soundEnabled() {
  if (
    process.env.NEXT_PUBLIC_DSTRUCT_SOUND === "off" ||
    typeof AudioContext === "undefined"
  )
    return false;
  if (enabled === undefined) {
    try {
      enabled = sessionStorage.getItem(key) === "on";
    } catch {
      enabled = false;
    }
  }
  return enabled;
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
  try {
    if (value) sessionStorage.setItem(key, "on");
    else sessionStorage.removeItem(key);
  } catch {
    // The preference still applies across mounted players and client navigation.
  }
  for (const listener of listeners) listener(value);
}

export function subscribeToSound(listener: (enabled: boolean) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
