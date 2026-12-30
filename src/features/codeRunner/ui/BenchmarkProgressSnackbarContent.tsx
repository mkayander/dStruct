import { useAppSelector } from "#/store/hooks";

/**
 * Snackbar body that shows live benchmark progress from Redux state
 * (updated by the worker benchmark-progress messages via benchmarkSlice).
 */
export const BenchmarkProgressSnackbarContent: React.FC = () => {
  const progress = useAppSelector((state) => state.benchmark.progress) ?? {
    current: 0,
    total: 1,
  };
  const value =
    progress.total > 0
      ? Math.min(100, Math.max(0, (progress.current / progress.total) * 100))
      : 0;

  return (
    <label>
      Benchmark: {progress.current} / {progress.total} iterations
      <progress max={100} value={value} />
    </label>
  );
};
