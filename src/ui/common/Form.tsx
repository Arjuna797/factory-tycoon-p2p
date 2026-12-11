import { useId, useState, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  tech?: string;
  help?: string;
  required?: boolean;
  error?: string;
  note?: ReactNode;
  children: (id: string) => ReactNode;
}

/** A labelled field with the SAP technical name on hover and an F1-style help popover. */
export function Field({ label, tech, help, required, error, note, children }: FieldProps) {
  const id = useId();
  const [showHelp, setShowHelp] = useState(false);
  return (
    <div className="field" style={{ position: 'relative' }}>
      <label htmlFor={id} title={tech ? `Technical name: ${tech}` : undefined}>
        {label}
        {required && <span className="req" aria-label="required">*</span>}
        {tech && <span className="tech">{tech}</span>}
        {help && (
          <button type="button" className="help-btn" aria-label={`Help for ${label}`} aria-expanded={showHelp} onClick={() => setShowHelp((s) => !s)} onBlur={() => setShowHelp(false)}>
            ?
          </button>
        )}
      </label>
      {children(id)}
      {showHelp && help && (
        <div className="help-pop glass" role="tooltip" style={{ top: 22, left: 0 }}>
          <b>F1 · {label}</b>
          <div style={{ marginTop: 4 }}>{help}</div>
        </div>
      )}
      {error ? <span className="err" role="alert">{error}</span> : note ? <span className="note">{note}</span> : null}
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
  hint?: string;
}

/** F4-style value help: a select that shows key + description. */
export function SelectF4({ id, value, onChange, options, placeholder, disabled }: { id: string; value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; disabled?: boolean }) {
  return (
    <select id={id} className="input mono" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.value}
          {o.label ? ` — ${o.label}` : ''}
          {o.hint ? ` (${o.hint})` : ''}
        </option>
      ))}
    </select>
  );
}

export function NumInput({ id, value, onChange, step = 1, min = 0, invalid, readOnly }: { id: string; value: number | ''; onChange: (v: number | '') => void; step?: number; min?: number; invalid?: boolean; readOnly?: boolean }) {
  return (
    <input
      id={id}
      className="input mono"
      type="number"
      inputMode="decimal"
      value={value}
      step={step}
      min={min}
      readOnly={readOnly}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
    />
  );
}

export function TextInput({ id, value, onChange, mono, placeholder, readOnly, upper }: { id: string; value: string; onChange?: (v: string) => void; mono?: boolean; placeholder?: string; readOnly?: boolean; upper?: boolean }) {
  return <input id={id} className={`input ${mono ? 'mono' : ''}`} value={value} placeholder={placeholder} readOnly={readOnly || !onChange} onChange={(e) => onChange?.(upper ? e.target.value.toUpperCase() : e.target.value)} />;
}

export function DateInput({ id, value, onChange, min }: { id: string; value: string; onChange: (v: string) => void; min?: string }) {
  return <input id={id} className="input mono" type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} />;
}

export function Section({ title, children, extra }: { title: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="section">
      <h3>
        {title}
        {extra}
      </h3>
      {children}
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
