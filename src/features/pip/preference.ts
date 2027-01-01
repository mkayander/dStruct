export const preference = "dstruct:studio-language";
export function load(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function preferredLanguage() {
  return load(preference) === "python" ? "python" : "javascript";
}

export function progressKey(viewer: string | null) {
  return "dstruct:pip:solver:v1:" + JSON.stringify(viewer);
}
