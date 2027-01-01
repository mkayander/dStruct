// Timing thresholds are evaluated separately. A correct value alone cannot
// establish successful teardown or a visible first stack mutation.
export function verifiedRun(row, fixture, mode) {
  if (
    row.match !== true ||
    !Number.isFinite(row.done) ||
    row.liveWorkers !== 0 ||
    row.frames !== 0
  )
    return false;
  if (fixture.cancel)
    return (
      Number.isFinite(row.stopMs) &&
      Number.isFinite(row.frameGoneMs) &&
      row.recovered === true
    );
  if (fixture.write && mode !== "off")
    return Number.isFinite(row.inspector) && Number.isFinite(row.scene);
  return true;
}
