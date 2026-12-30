/** A few answers side by side, one of which is chosen: radio buttons, drawn as one control. */
export function Choice<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  isLegendHidden = false,
}: {
  name: string;
  legend: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  isLegendHidden?: boolean;
}) {
  return (
    <fieldset className="choice" data-count={options.length}>
      <legend className={isLegendHidden ? 'only-heard' : undefined}>{legend}</legend>
      <div>
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
