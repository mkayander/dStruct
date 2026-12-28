export const getEdgeId = (sourceId: string, targetId: string) => {
  if (sourceId > targetId) {
    [sourceId, targetId] = [targetId, sourceId];
  }

  return `${sourceId}-${targetId}`;
};
