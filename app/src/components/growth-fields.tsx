export function Field({
  name,
  label,
  value = "",
  type = "text",
  required = false,
  options,
  area = false,
  max = 2000,
}: {
  name: string;
  label: string;
  value?: any;
  type?: string;
  required?: boolean;
  options?: readonly (readonly [string, string])[];
  area?: boolean;
  max?: number;
}) {
  return (
    <label className="field">
      {label}
      {options ? (
        <select name={name} defaultValue={String(value)} required={required}>
          {options.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea
          name={name}
          defaultValue={String(value)}
          required={required}
          maxLength={max}
          rows={3}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={String(value)}
          required={required}
          maxLength={max}
        />
      )}
    </label>
  );
}
