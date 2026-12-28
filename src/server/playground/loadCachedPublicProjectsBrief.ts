import { loadPublicCatalog, toBrief } from "./publicCatalog";

/** Only public fields, with the same ISO date contract as personalized responses. */
export async function loadCachedPublicProjectsBrief() {
  return (await loadPublicCatalog()).projects.map(toBrief);
}
