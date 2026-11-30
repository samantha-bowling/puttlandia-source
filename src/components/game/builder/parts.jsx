import { cn } from "@/lib/utils";

// The Province Builder's small parts: a panel, and the fields every inspector is made of.

export function Panel({ title, subtitle, action, className, children }) {
  return (
    <section className={cn("surface flex flex-col gap-3 p-4", className)}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="font-display text-lg font-bold leading-tight">{title}</h2>
            {subtitle && <p className="text-note font-bold text-dim">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const LABEL = "flex min-w-0 flex-col gap-1 text-fine font-extrabold text-dim";

export function NumberField({ label, value, onChange, step = 0.5 }) {
  return (
    <label className={LABEL}>
      {label}
      <input type="number" step={step} value={value} onChange={(e) => e.target.value !== "" && onChange(Number(e.target.value))} className="field h-11 px-3 text-sm" />
    </label>
  );
}

export function TextField({ label, value, onChange, maxLength = 40 }) {
  return (
    <label className={LABEL}>
      {label}
      <input type="text" maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} className="field h-11 px-3 text-sm" />
    </label>
  );
}

export function ColourField({ label, value, onChange }) {
  return (
    <label className={LABEL}>
      {label}
      <span className="field flex h-11 items-center gap-2 px-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-9 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0" />
        <span className="font-mono text-fine text-ink">{value}</span>
      </span>
    </label>
  );
}

export function SelectField({ label, value, options, onChange }) {
  return (
    <label className={LABEL}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="field h-11 px-3 text-sm">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ToggleField({ label, checked, onChange }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-note font-extrabold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-ink" />
      {label}
    </label>
  );
}