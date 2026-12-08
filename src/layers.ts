import { useEffect, useRef } from 'react';

/**
 * Стек открытых окон: Esc закрывает только верхнее (подтверждение поверх формы не закрывает форму).
 * Горячие клавиши проверяют hasOpenLayer(), чтобы не срабатывать под открытым окном.
 */
const stack: number[] = [];
let seq = 0;

export function hasOpenLayer(): boolean {
  return stack.length > 0;
}

export function useEscapeLayer(onEscape: () => void, active = true) {
  const handler = useRef(onEscape);
  useEffect(() => {
    handler.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    seq += 1;
    const id = seq;
    stack.push(id);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || stack[stack.length - 1] !== id) return;
      event.preventDefault();
      handler.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const index = stack.indexOf(id);
      if (index >= 0) stack.splice(index, 1);
    };
  }, [active]);
}

/** Набирает ли пользователь текст: тогда горячие клавиши молчат. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
