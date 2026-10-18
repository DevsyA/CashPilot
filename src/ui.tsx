import { useEffect, useId, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/* ---------- formatting ---------- */

export function money(value: number): string {
  const abs = Math.abs(value).toLocaleString('ru-RU');
  return value < 0 ? `−$${abs}` : `$${abs}`;
}

export function signedMoney(value: number): string {
  return value > 0 ? `+${money(value)}` : money(value);
}

export function toneOf(value: number): 'pos' | 'neg' | undefined {
  if (value > 0) return 'pos';
  if (value < 0) return 'neg';
  return undefined;
}

/* ---------- screen chrome ---------- */

export function ScreenHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="screen-header">
      <div className="screen-heading">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Section({ title, aside, children, className = '' }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`section ${className}`}>
      {(title || aside) && (
        <div className="section-head">
          {title && <h2>{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------- sheet (bottom sheet on phones, dialog on desktop) ---------- */

export function Sheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div
        className={`sheet ${wide ? 'sheet-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={event => event.stopPropagation()}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <CloseGlyph />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

function CloseGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/* ---------- form controls ---------- */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="field-row">{children}</div>;
}

export function MoneyInput({
  value,
  onChange,
  allowNegative,
  disabled,
  placeholder = '0',
  prefix = '$',
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  allowNegative?: boolean;
  disabled?: boolean;
  placeholder?: string;
  prefix?: string;
  ariaLabel?: string;
}) {
  return (
    <span className={`money-input ${disabled ? 'is-disabled' : ''}`}>
      {prefix && <span className="money-prefix" aria-hidden="true">{prefix}</span>}
      <input
        type="number"
        inputMode="numeric"
        value={value === 0 ? '' : value}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={event => {
          const next = Number(event.target.value) || 0;
          onChange(allowNegative ? next : Math.max(0, next));
        }}
      />
      {allowNegative && !disabled && (
        <button
          type="button"
          className={`sign-toggle ${value < 0 ? 'is-neg' : ''}`}
          onClick={event => {
            event.preventDefault();
            onChange(-value);
          }}
          aria-label="Сменить знак"
          title="Сменить знак"
        >
          ±
        </button>
      )}
    </span>
  );
}

export function CountInput({ value, onChange, placeholder = '0', ariaLabel }: { value: number; onChange: (value: number) => void; placeholder?: string; ariaLabel?: string }) {
  return (
    <span className="money-input">
      <input
        type="number"
        inputMode="numeric"
        value={value === 0 ? '' : value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={event => onChange(Math.max(0, Number(event.target.value) || 0))}
      />
    </span>
  );
}

export function TextInput({ value, onChange, placeholder, list, autoFocus }: { value: string; onChange: (value: string) => void; placeholder?: string; list?: string; autoFocus?: boolean }) {
  return (
    <span className="money-input">
      <input type="text" value={value} placeholder={placeholder} list={list} autoFocus={autoFocus} onChange={event => onChange(event.target.value)} />
    </span>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, ariaLabel }: { value: number; onChange: (value: number) => void; min?: number; max?: number; ariaLabel?: string }) {
  return (
    <span className="stepper" role="group" aria-label={ariaLabel}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Меньше">−</button>
      <output>{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Больше">+</button>
    </span>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  value?: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="chips">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          className={`chip ${value === option.value ? 'is-on' : ''}`}
          onClick={() => onChange(option.value)}
          disabled={disabled || option.disabled}
          aria-pressed={value === option.value}
          title={option.hint}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="tablist">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={value === option.value ? 'is-on' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span className="seg-count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" className="toggle-row" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span className="toggle-copy">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <span className={`switch ${checked ? 'is-on' : ''}`} aria-hidden="true" />
    </button>
  );
}

/* ---------- statement ledger ---------- */

export function Ledger({ children }: { children: ReactNode }) {
  return <div className="ledger">{children}</div>;
}

export function LedgerRow({ label, hint, children, onClick }: { label: string; hint?: ReactNode; children: ReactNode; onClick?: () => void }) {
  const content = (
    <>
      <span className="ledger-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className="ledger-value">{children}</span>
    </>
  );
  if (onClick) {
    return <button type="button" className="ledger-row is-link" onClick={onClick}>{content}</button>;
  }
  return <div className="ledger-row">{content}</div>;
}

export function LedgerTotal({ label, value, tone }: { label: string; value: number; tone?: 'pos' | 'neg' }) {
  return (
    <div className="ledger-total">
      <span>{label}</span>
      <strong className={tone ? `t-${tone}` : ''}>{money(value)}</strong>
    </div>
  );
}

/* ---------- lists ---------- */

export function ListItem({
  title,
  meta,
  value,
  valueTone,
  sub,
  onClick,
  muted,
  badge,
}: {
  title: ReactNode;
  meta?: ReactNode;
  value?: ReactNode;
  valueTone?: 'pos' | 'neg';
  sub?: ReactNode;
  onClick?: () => void;
  muted?: boolean;
  badge?: ReactNode;
}) {
  return (
    <button type="button" className={`list-item ${muted ? 'is-muted' : ''}`} onClick={onClick}>
      <span className="li-main">
        <span className="li-title">{title}{badge}</span>
        {meta && <span className="li-meta">{meta}</span>}
      </span>
      {(value !== undefined || sub) && (
        <span className="li-side">
          {value !== undefined && <strong className={valueTone ? `t-${valueTone}` : ''}>{value}</strong>}
          {sub && <small>{sub}</small>}
        </span>
      )}
    </button>
  );
}

export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="add-btn" onClick={onClick}>
      <span aria-hidden="true">+</span>
      {children}
    </button>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function KeyValues({ rows }: { rows: { label: string; value: ReactNode; tone?: 'pos' | 'neg'; strong?: boolean }[] }) {
  return (
    <dl className="kv">
      {rows.map(row => (
        <div key={row.label} className={row.strong ? 'is-strong' : ''}>
          <dt>{row.label}</dt>
          <dd className={row.tone ? `t-${row.tone}` : ''}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ children, tone }: { children: ReactNode; tone?: 'warn' | 'good' }) {
  return <div className={`notice ${tone ? `notice-${tone}` : ''}`}>{children}</div>;
}

/* ---------- progress ---------- */

export function Ring({ progress, size = 96, children }: { progress: number; size?: number; children?: ReactNode }) {
  return (
    <span className="ring" style={{ '--p': `${Math.max(0, Math.min(100, progress))}%`, '--size': `${size}px` } as CSSProperties}>
      <span className="ring-label">{children ?? `${Math.round(progress)}%`}</span>
    </span>
  );
}

export function Bars({ items, empty }: { items: { label: string; value: number; tone: string }[]; empty: string }) {
  const visible = items.filter(item => item.value !== 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const total = visible.reduce((sum, item) => sum + Math.abs(item.value), 0);
  if (visible.length === 0) return <p className="muted-line">{empty}</p>;
  return (
    <div className="bars">
      {visible.map(item => {
        const share = total > 0 ? Math.abs(item.value) / total * 100 : 0;
        return (
          <div key={item.label} className={`bar bar-${item.tone}`}>
            <div className="bar-text">
              <span>{item.label}</span>
              <strong>{money(item.value)}</strong>
              <em>{Math.round(share)}%</em>
            </div>
            <div className="bar-track"><span style={{ width: `${Math.max(3, share)}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}
