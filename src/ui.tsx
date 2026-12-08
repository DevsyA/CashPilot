import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeLayer } from './layers';
import { useConfirm } from './useConfirm';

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
  const confirm = useConfirm();
  // Форма «грязная», как только в ней что-то ввели: тогда случайный тап мимо или Esc не теряют введённое.
  const dirty = useRef(false);
  const pressedOnBackdrop = useRef(false);

  const requestClose = async () => {
    if (!dirty.current) return onClose();
    const ok = await confirm({
      title: 'Закрыть без сохранения?',
      message: 'Введённые данные пропадут.',
      confirmText: 'Закрыть',
      cancelText: 'Вернуться',
      tone: 'danger',
    });
    if (ok) onClose();
  };

  useEscapeLayer(requestClose);

  return createPortal(
    <div
      className="sheet-backdrop"
      role="presentation"
      onPointerDown={event => { pressedOnBackdrop.current = event.target === event.currentTarget; }}
      onClick={event => {
        // Закрываем, только если и нажали, и отпустили на фоне: выделение текста, ушедшее за край окна, не считается.
        if (event.target === event.currentTarget && pressedOnBackdrop.current) void requestClose();
      }}
    >
      <div
        className={`sheet ${wide ? 'sheet-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onInput={() => { dirty.current = true; }}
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

const NBSP = '\u00a0';

/** Оставляет цифры, одну запятую (если можно дроби) и минус в начале (если можно минус). */
function sanitizeNumber(raw: string, allowNegative: boolean, allowDecimal: boolean): string {
  const trimmed = raw.trim();
  const negative = allowNegative && /^[-−]/.test(trimmed);
  let body = trimmed.replace(/,/g, '.').replace(/[^\d.]/g, '');
  if (!allowDecimal) {
    body = body.replace(/\./g, '');
  } else {
    const dot = body.indexOf('.');
    if (dot >= 0) body = body.slice(0, dot + 1) + body.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  }
  body = body.replace(/^0+(?=\d)/, '');
  return (negative ? '-' : '') + body;
}

/** 3000000 → «3 000 000», дробная часть через запятую. */
function formatClean(clean: string): string {
  const negative = clean.startsWith('-');
  const body = negative ? clean.slice(1) : clean;
  const [int, frac] = body.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return (negative ? '-' : '') + grouped + (frac !== undefined ? `,${frac}` : '');
}

const parseClean = (clean: string) => {
  const value = Number(clean);
  return Number.isFinite(value) ? value : 0;
};

const isSignificant = (char: string) => /[\d,.\-−]/.test(char);

/** Позиция курсора после n-го значимого символа (цифры, запятой, минуса): пробелы-разделители не считаются. */
function caretAfter(text: string, significant: number): number {
  if (significant <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (isSignificant(text[index])) seen += 1;
    if (seen === significant) return index + 1;
  }
  return text.length;
}

/**
 * Числовое поле с разделителями разрядов. Это text, а не number: колесо мыши на ПК не меняет сумму,
 * а «3 000 000» читается с одного взгляда.
 */
function NumberField({
  value,
  onChange,
  allowNegative = false,
  allowDecimal = false,
  disabled,
  placeholder = '0',
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const external = value === 0 ? '' : formatClean(sanitizeNumber(String(Math.round(value * 100) / 100), true, true));
  // Пока поле в фокусе, показываем то, что набрано (например «2,» на полпути к «2,5»), если оно совпадает с числом.
  const shown = draft !== null && parseClean(sanitizeNumber(draft, allowNegative, allowDecimal)) === value ? draft : external;

  useLayoutEffect(() => {
    const el = input.current;
    if (pendingCaret.current === null || !el || document.activeElement !== el) return;
    el.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  });

  return (
    <input
      ref={input}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={shown}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      onFocus={event => event.target.select()}
      onBlur={() => setDraft(null)}
      onChange={event => {
        const raw = event.target.value;
        const caret = event.target.selectionStart ?? raw.length;
        const significant = Array.from(raw.slice(0, caret)).filter(isSignificant).length;
        const clean = sanitizeNumber(raw, allowNegative, allowDecimal);
        const text = formatClean(clean);
        pendingCaret.current = caretAfter(text, significant);
        setDraft(text);
        const next = parseClean(clean);
        onChange(allowNegative ? next : Math.max(0, next));
      }}
    />
  );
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
      <NumberField value={value} onChange={onChange} allowNegative={allowNegative} allowDecimal disabled={disabled} placeholder={placeholder} ariaLabel={ariaLabel} />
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
      <NumberField value={value} onChange={onChange} placeholder={placeholder} ariaLabel={ariaLabel} />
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
