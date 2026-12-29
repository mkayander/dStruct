export type CellWave = {
  columns: number;
  rows: number;
  cells: number[];
};

// The main diagonal spans three octaves, from G3 at the start to G6 at
// the goal. Pitch depends only on the grid, never on traversal order.
export function cellVoice(
  cell: number,
  columns: number,
  rows = columns,
  azimuth = 0,
) {
  const column = cell % columns;
  const row = Math.floor(cell / columns);
  const diagonal = column + row;
  const stride = 3 / Math.max(1, columns + rows - 2);

  // A BFS layer often lights up a whole diagonal. Spread its voices around
  // one pitch by at most ±24 cents, keeping adjacent diagonals disjoint.
  const first = Math.max(0, diagonal - (rows - 1));
  const last = Math.min(columns - 1, diagonal);
  const position = last === first ? 0 : (column - first) / (last - first) - 0.5;
  const octaves = diagonal * stride + position * Math.min(0.04, stride / 2);
  // Project the centered cell onto the same horizontal axis as the scene.
  // Normalizing by its projected span keeps the edge pan at ±0.7 on rotation.
  const horizontal = Math.cos(azimuth);
  const depth = -Math.sin(azimuth);
  const width = columns - 1;
  const height = rows - 1;
  const span = Math.abs(horizontal) * width + Math.abs(depth) * height;
  const positionX =
    (2 * column - width) * horizontal + (2 * row - height) * depth;
  return {
    frequency: 196 * 2 ** octaves,
    pan: span < 1e-6 ? 0 : 0.7 * (positionX / span),
    harmonic: 0.08 + (0.28 * row) / (row + 8),
    decay: 30 + column * 0.6,
  };
}

// Mix the entire frontier into one short stereo buffer. A wide BFS layer
// consumes one Web Audio source, so no cells are dropped by the voice limit.
export function renderWave(
  rate: number,
  { cells, columns, rows }: CellWave,
  azimuth = 0,
) {
  const length = Math.ceil(rate * 0.13);
  const spread = Math.round(rate * Math.min(0.068, 0.014 * (cells.length - 1)));
  const left = new Float32Array(length + spread);
  const right = new Float32Array(length + spread);
  const volume = 0.19 / Math.sqrt(cells.length);
  for (const [index, cell] of cells.entries()) {
    const { frequency, pan, harmonic, decay } = cellVoice(
      cell,
      columns,
      rows,
      azimuth,
    );
    const offset = Math.round((spread * index) / Math.max(1, cells.length - 1));
    const leftGain = volume * Math.sqrt((1 - pan) / 2);
    const rightGain = volume * Math.sqrt((1 + pan) / 2);
    const angular = (2 * Math.PI * frequency) / rate;
    for (let i = 0; i < length; i++) {
      const time = i / rate;
      const envelope =
        Math.min(1, time * 500) * Math.exp(-time * decay) * (1 - i / length);
      const sample =
        envelope *
        (Math.sin(i * angular) + harmonic * Math.sin(2 * i * angular));
      left[offset + i]! += sample * leftGain;
      right[offset + i]! += sample * rightGain;
    }
  }
  return [left, right] as const;
}
