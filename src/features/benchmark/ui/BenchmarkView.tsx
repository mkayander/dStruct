import { selectBenchmarkResults } from "#/features/callstack/model/callstackSlice";
import { useAppSelector } from "#/store/hooks";

import styles from "./benchmark.module.css";
import { BenchmarkChart } from "./BenchmarkChart";

const StatChip: React.FC<{
  label: string;
  value: number | undefined;
}> = ({ label, value }) => {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value != null ? `${value.toFixed(2)} ms` : "—"}</dd>
    </div>
  );
};
export const BenchmarkView = () => {
  const benchmarkResults = useAppSelector(selectBenchmarkResults);
  return (
    <div className={styles.root}>
      <dl className={styles.stats}>
        {" "}
        <StatChip label="Avg" value={benchmarkResults?.averageTime} />
        <StatChip label="Med" value={benchmarkResults?.medianTime} />
        <StatChip label="P75" value={benchmarkResults?.p75Time} />
        <StatChip label="P90" value={benchmarkResults?.p90Time} />
        <StatChip label="P95" value={benchmarkResults?.p95Time} />
        <StatChip label="P99" value={benchmarkResults?.p99Time} />
      </dl>
      <BenchmarkChart />
    </div>
  );
};
