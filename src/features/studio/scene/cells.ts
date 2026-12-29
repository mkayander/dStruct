export type CellWave = {
  columns: number;
  cells: number[];
};

// A shared major-sixth voicing keeps adjacent cells consonant. Position also
// changes stereo placement and overtone strength, including on mono speakers.
const intervals = [0, 4, 7, 9, 12, 16, 19, 21, 24];

export function cellVoice(cell: number, columns: number) {
  const column = cell % columns;
  const row = Math.floor(cell / columns);
  const interval = intervals[(column + 2 * row) % intervals.length]!;
  return {
    frequency: 220 * 2 ** (interval / 12),
    pan: columns === 1 ? 0 : (column / (columns - 1) - 0.5) * 1.4,
    harmonic: 0.08 + (0.28 * row) / (row + 8),
    decay: 30 + column * 0.6,
  };
}

// Mix the entire frontier into one short stereo buffer. A wide BFS layer
// consumes one Web Audio source, so no cells are dropped by the voice limit.
export function renderWave(rate: number, { cells, columns }: CellWave) {
  const length = Math.ceil(rate * 0.13);
  const spread = Math.round(rate * Math.min(0.068, 0.014 * (cells.length - 1)));
  const left = new Float32Array(length + spread);
  const right = new Float32Array(length + spread);
  const volume = 0.19 / Math.sqrt(cells.length);
  for (const [index, cell] of cells.entries()) {
    const { frequency, pan, harmonic, decay } = cellVoice(cell, columns);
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
