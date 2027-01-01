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

export const progressPrefix = "dstruct:pip:solver:v1:";
export function progressKey(viewer: string | null) {
  return progressPrefix + JSON.stringify(viewer);
}
