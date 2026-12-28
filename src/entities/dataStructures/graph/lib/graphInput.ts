export type GraphInput = Array<[number, number, number?]>;

export const parseEdges = (input: string): GraphInput | undefined => {
  if (!input.trim()) return [];
  try {
    const edges: unknown = JSON.parse(input);
    if (
      Array.isArray(edges) &&
      edges.every(
        (edge) =>
          Array.isArray(edge) &&
          (edge.length === 2 || edge.length === 3) &&
          edge.every(Number.isFinite),
      )
    )
      return edges;
  } catch {
    return;
  }
};
