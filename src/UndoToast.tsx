import { useEffect } from 'react';
import { useGame } from './useGame';

const UNDO_MS = 5000;

/** Плашка «Отменить» на 5 секунд после сделки, продажи или удаления. Это не журнал: откатывается только последний шаг. */
export function UndoToast() {
  const { undo, undoLast, dismissUndo } = useGame();

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(dismissUndo, UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo, dismissUndo]);

  if (!undo) return null;
  return (
    <div className="undo-toast" role="status" key={undo.id}>
      <span className="undo-label">{undo.label}</span>
      <button type="button" className="undo-btn" onClick={undoLast}>Отменить</button>
      <span className="undo-timer" style={{ animationDuration: `${UNDO_MS}ms` }} aria-hidden="true" />
    </div>
  );
}
