import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { argumentTypeLabels } from "#/entities/argument/model/argumentTypeLabels";
import { useI18nContext } from "#/shared/hooks";
import { Select } from "#/shared/ui/studio/Controls";

export function ArgumentTypeSelect({
  value,
  onChange,
}: {
  value: ArgumentType;
  onChange: (type: ArgumentType) => void;
}) {
  const { LL } = useI18nContext();
  return (
    <Select
      aria-label={LL.TYPE()}
      value={value}
      onChange={(event) => onChange(event.target.value as ArgumentType)}
    >
      {Object.values(ArgumentType).map((type) => (
        <option key={type} value={type}>
          {argumentTypeLabels[type]}
        </option>
      ))}
    </Select>
  );
}
