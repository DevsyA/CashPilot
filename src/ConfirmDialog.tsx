import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export type ConfirmDialogOptions = {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'default' | 'danger';
};

type ConfirmDialogState = Required<ConfirmDialogOptions> & {
  open: boolean;
};

type ConfirmDialogContextValue = {
  confirm: (options: string | ConfirmDialogOptions) => Promise<boolean>;
};

const DEFAULT_STATE: ConfirmDialogState = {
  open: false,
  title: 'Подтвердите действие',
  message: '',
  confirmText: 'Подтвердить',
  cancelText: 'Отмена',
  tone: 'default',
};

export const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

function normalizeOptions(options: string | ConfirmDialogOptions): ConfirmDialogOptions {
  return typeof options === 'string' ? { message: options } : options;
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmDialogState>(DEFAULT_STATE);
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  const close = useCallback((confirmed: boolean) => {
    resolverRef.current?.(confirmed);
    resolverRef.current = null;
    setState(DEFAULT_STATE);
  }, []);

  const confirm = useCallback((options: string | ConfirmDialogOptions) => {
    resolverRef.current?.(false);
    const next = normalizeOptions(options);
    setState({
      open: true,
      title: next.title ?? DEFAULT_STATE.title,
      message: next.message,
      confirmText: next.confirmText ?? DEFAULT_STATE.confirmText,
      cancelText: next.cancelText ?? DEFAULT_STATE.cancelText,
      tone: next.tone ?? DEFAULT_STATE.tone,
    });
    return new Promise<boolean>(resolve => {
      resolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!state.open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close, state.open]);

  return (
    <ConfirmDialogContext.Provider value={{ confirm }}>
      {children}
      {state.open && (
        <div className="confirm-dialog-backdrop" onClick={() => close(false)} role="presentation">
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-message"
            onClick={event => event.stopPropagation()}
          >
            <h2 id="confirm-dialog-title" className="confirm-dialog-title">{state.title}</h2>
            <p id="confirm-dialog-message" className="confirm-dialog-message">{state.message}</p>
            <div className="confirm-dialog-actions">
              <button className="btn" onClick={() => close(false)}>{state.cancelText}</button>
              <button className={`btn ${state.tone === 'danger' ? 'btn-danger' : 'btn-accent'}`} onClick={() => close(true)}>
                {state.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmDialogContext.Provider>
  );
}
