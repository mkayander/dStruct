import { useId, useMemo, useState } from "react";

import { selectBenchmarkResults } from "#/features/callstack/model/callstackSlice";
import { useAppSelector } from "#/store/hooks";

import styles from "./benchmark.module.css";

type SeriesProps = { values: readonly number[]; title: string; axis: string };
export function RuntimePlot({ values, title, axis }: SeriesProps) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const { peak, points } = useMemo(() => {
    const max =
      values.reduce((highest, value) => Math.max(highest, value), 0) || 1;
    return {
      peak: max,
      points: values.map((value, index) => ({
        x: values.length === 1 ? 150 : 10 + (index * 280) / (values.length - 1),
        y: 120 - (value / max) * 110,
      })),
    };
  }, [values]);
  if (!points.length) return null;
  const index = Math.min(selected, points.length - 1);
  const point = points[index]!;
  const sample = Number(values[index]!.toPrecision(4));
  return (
    <figure className={styles.plot} aria-labelledby={id}>
      <figcaption id={id}>{title}</figcaption>
      <div className={styles.unit}>Runtime (ms)</div>
      <div className={styles.graph}>
        <div className={styles.axis}>
          {[peak, peak / 2, 0].map((value, tick) => (
            <span key={tick}>{Number(value.toPrecision(3))}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 300 130"
          preserveAspectRatio="none"
          role="img"
          aria-labelledby={id}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const ratio =
              (((event.clientX - box.left) * 300) / box.width - 10) / 280;
            setSelected(
              Math.round(Math.min(1, Math.max(0, ratio)) * (values.length - 1)),
            );
          }}
        >
          <path
            d="M10 10H290M10 65H290M10 120H290"
            stroke="var(--ds-outline)"
            fill="none"
          />
          <polyline
            data-testid="runtime-line"
            points={points.map((coord) => coord.x + "," + coord.y).join(" ")}
            fill="none"
            vectorEffect="non-scaling-stroke"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            data-testid="runtime-sample"
            cx={point.x}
            cy={point.y}
            r="3.5"
            fill="currentColor"
          />
        </svg>
      </div>
      <div className={styles.index}>
        <span>0</span>
        <span>{axis}</span>
        <span>{values.length - 1}</span>
      </div>
      {values.length > 1 && (
        <input
          type="range"
          min={0}
          max={values.length - 1}
          value={index}
          aria-label={title + " · " + axis}
          aria-valuetext={index + " · " + sample + " ms"}
          onChange={(event) => setSelected(event.currentTarget.valueAsNumber)}
        />
      )}
      <output>
        {axis} {index} · {sample} ms
      </output>
      <details>
        <summary>Runtime (ms)</summary>
        <div className={styles.table}>
          <table aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{axis}</th>
                <th scope="col">Runtime (ms)</th>
              </tr>
            </thead>
            <tbody>
              {values.map((value, position) => (
                <tr key={position}>
                  <th scope="row">{position}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
export function BenchmarkChart() {
  const data = useAppSelector(selectBenchmarkResults);
  const sorted = useMemo(
    () => data?.results?.toSorted((left, right) => left - right),
    [data?.results],
  );
  if (!data?.results?.length || !sorted) return <p>No data</p>;
  return (
    <>
      <RuntimePlot
        values={data.results}
        axis="Iteration"
        title="Runtime by execution order"
      />
      <RuntimePlot
        values={sorted}
        axis="Sample index"
        title="Runtime distribution (sorted)"
      />
    </>
  );
}
