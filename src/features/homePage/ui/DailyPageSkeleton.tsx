export function DailyPageSkeleton() {
  return (
    <div
      aria-hidden="true"
      style={{
        minHeight: "85vh",
        maxWidth: 1080,
        padding: "84px 20px",
        margin: "auto",
      }}
    >
      {["45%", "70%", "100%"].map((width, index) => (
        <div
          key={width}
          style={{
            background: "var(--ds-panel)",
            width,
            height: index === 2 ? 280 : 30,
            margin: "0 auto 22px",
            borderRadius: 12,
          }}
        />
      ))}
    </div>
  );
}
