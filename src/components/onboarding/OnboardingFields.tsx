import type { ChangeEvent } from "react";

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  inputMode?: "text" | "tel" | "email" | "numeric" | "url";
  autoComplete?: string;
  min?: string;
}

export const inputClass =
  "h-11 w-full rounded-xl border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:bg-muted";

export const TextField = ({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  placeholder,
  required = false,
  readOnly = false,
  disabled = false,
  inputMode,
  autoComplete,
  min,
}: TextFieldProps) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-sm font-semibold">
      {label} {required && <span aria-hidden="true" className="text-destructive">*</span>}
    </label>
    <input
      id={id}
      name={id}
      type={type}
      value={value}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      placeholder={placeholder}
      required={required}
      readOnly={readOnly}
      disabled={disabled}
      inputMode={inputMode}
      autoComplete={autoComplete}
      min={min}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`${inputClass} ${readOnly ? "text-muted-foreground" : ""}`}
    />
    {error && (
      <p id={`${id}-error`} className="text-xs font-medium text-destructive">
        {error}
      </p>
    )}
  </div>
);

interface ChoiceGroupProps {
  name: string;
  label: string;
  options: readonly string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  error?: string;
}

export const ChoiceGroup = ({
  name,
  label,
  options,
  selected,
  onChange,
  error,
}: ChoiceGroupProps) => (
  <fieldset className="space-y-2" aria-describedby={error ? `${name}-error` : undefined}>
    <legend className="text-sm font-semibold">{label} *</legend>
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const checked = selected.includes(option);
        const id = `${name}-${option.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

        return (
          <label
            key={option}
            htmlFor={id}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
              checked ? "border-primary bg-primary/5" : "bg-background hover:bg-muted/60"
            }`}
          >
            <input
              id={id}
              type="checkbox"
              name={name}
              value={option}
              checked={checked}
              onChange={() =>
                onChange(
                  checked ? selected.filter((item) => item !== option) : [...selected, option],
                )
              }
              className="h-4 w-4 accent-primary"
            />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
    {error && (
      <p id={`${name}-error`} className="text-xs font-medium text-destructive" role="alert">
        {error}
      </p>
    )}
  </fieldset>
);

