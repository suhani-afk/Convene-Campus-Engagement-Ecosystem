"use client";
import { useState } from "react";
export function Choices({
  name,
  label,
  initial,
  options,
}: {
  name: string;
  label: string;
  initial: string[];
  options: readonly (readonly [string, string])[];
}) {
  const [selected, setSelected] = useState(initial);
  return (
    <fieldset className="growth-choices">
      <legend>{label}</legend>
      <input type="hidden" name={name} value={selected.join(",")} />
      <div className="growth-tags">
        {options.map(([id, title]) => (
          <button
            type="button"
            className={`chip ${selected.includes(id) ? "selected" : ""}`}
            key={id}
            aria-pressed={selected.includes(id)}
            onClick={() =>
              setSelected((s) =>
                s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
              )
            }
          >
            {title}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
