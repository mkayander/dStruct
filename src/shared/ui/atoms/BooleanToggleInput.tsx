export function BooleanToggleInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <input
        type="checkbox"
        checked={value === "true"}
        onChange={(event) => onChange(String(event.currentTarget.checked))}
        style={{ accentColor: "var(--ds-action)" }}
      />{" "}
      {label}
    </label>
  );
}
