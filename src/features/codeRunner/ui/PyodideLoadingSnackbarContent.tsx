import { useAppSelector } from "#/store/hooks";

/**
 * Snackbar body that shows live Pyodide load progress from Redux state
 * (updated by the worker PROGRESS messages via pyodideSlice).
 */
export const PyodideLoadingSnackbarContent: React.FC = () => {
  const progress = useAppSelector((state) => state.pyodide.progress) ?? {
    value: 0,
    stage: "",
  };

  return (
    <label>
      Loading Pyodide: {progress.stage}
      <progress max={100} value={Math.min(100, Math.max(0, progress.value))} />
    </label>
  );
};
