import type React from 'react';
import { useMemo, useState } from 'react';
import { ScreenHeader } from '../ui';

function normalizeExpression(value: string): string {
  return value.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
}

function parseExpression(value: string): number {
  const input = normalizeExpression(value);
  let position = 0;
  const peek = () => input[position];
  const next = () => input[position++];
  const consume = (char: string) => {
    if (peek() !== char) return false;
    position += 1;
    return true;
  };
  const number = () => {
    let raw = '';
    while (/[0-9.]/.test(peek() ?? '')) raw += next();
    if (!raw || raw === '.') throw new Error('Неверное число');
    return Number(raw);
  };
  const group = (): number => {
    if (consume('(')) {
      const result = sum();
      if (!consume(')')) throw new Error('Нет закрывающей скобки');
      return result;
    }
    return number();
  };
  const unary = (): number => consume('+') ? unary() : consume('-') ? -unary() : group();
  const percent = (): number => {
    let result = unary();
    while (consume('%')) result /= 100;
    return result;
  };
  const product = (): number => {
    let result = percent();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const rhs = percent();
      result = op === '*' ? result * rhs : result / rhs;
    }
    return result;
  };
  const sum = (): number => {
    let result = product();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = product();
      result = op === '+' ? result + rhs : result - rhs;
    }
    return result;
  };

  const result = sum();
  if (position < input.length || !Number.isFinite(result)) throw new Error('Не могу посчитать');
  return result;
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString('ru-RU')
    : value.toLocaleString('ru-RU', { maximumFractionDigits: 8 });
}

function toInputValue(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(8)));
}

/** Калькулятор: на телефоне — вкладка, на ПК — всплывающая панель. */
export function Calculator({ inputRef }: { inputRef?: React.Ref<HTMLInputElement> }) {
  const [expression, setExpression] = useState('');
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState<{ expression: string; result: string }[]>([]);
  const result = useMemo(() => {
    if (!expression.trim()) return null;
    try {
      return parseExpression(expression);
    } catch {
      return null;
    }
  }, [expression]);

  const resultLabel = result === null ? '0' : formatNumber(result);
  const displayValue = expression || '0';

  const applyResult = () => {
    if (result === null) return;
    const value = toInputValue(result);
    setHistory(prev => [{ expression, result: formatNumber(result) }, ...prev].slice(0, 8));
    setExpression(value);
  };

  const append = (value: string) => setExpression(prev => `${prev}${value}`);
  const handleButton = (value: string) => {
    if (value === 'AC') return setExpression('');
    if (value === '⌫') return setExpression(prev => prev.slice(0, -1));
    if (value === '=') return applyResult();
    if (value === '±') return setExpression(prev => prev.startsWith('-') ? prev.slice(1) : `-${prev || '0'}`);
    append(value);
  };
  const current = () => result ?? 0;
  const memoryAction = (action: 'clear' | 'recall' | 'add' | 'subtract') => {
    if (action === 'clear') setMemory(0);
    if (action === 'recall') setExpression(toInputValue(memory));
    if (action === 'add') setMemory(prev => prev + current());
    if (action === 'subtract') setMemory(prev => prev - current());
  };

  const buttons = [
    ['MC', 'MR', 'M+', 'M-'],
    ['AC', '⌫', '±', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '%', '='],
    ['(', ')', '00', '/'],
  ];

  return (
    <>
      <div className="calculator-panel">
        <div className="calculator-display">
          <input
            ref={inputRef}
            value={displayValue}
            onChange={event => setExpression(event.target.value)}
            onFocus={event => event.currentTarget.select()}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === '=') {
                event.preventDefault();
                applyResult();
              }
            }}
            inputMode="decimal"
            aria-label="Выражение"
          />
          <div className="calculator-result">{resultLabel}</div>
        </div>
        <div className="calculator-memory">
          <span>Память: {formatNumber(memory)}</span>
          <button className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(resultLabel)}>Копировать</button>
        </div>
        <div className="calculator-grid">
          {buttons.flat().map(button => {
            const isMemory = button.startsWith('M');
            const isAction = ['AC', '⌫', '±'].includes(button);
            const isOperator = ['÷', '×', '-', '+', '/', '%', '(', ')'].includes(button);
            const isEquals = button === '=';
            return (
              <button
                key={button}
                className={`calc-btn ${isMemory ? 'memory' : ''} ${isAction ? 'action' : ''} ${isOperator ? 'operator' : ''} ${isEquals ? 'equals' : ''}`}
                onClick={() => {
                  if (button === 'MC') return memoryAction('clear');
                  if (button === 'MR') return memoryAction('recall');
                  if (button === 'M+') return memoryAction('add');
                  if (button === 'M-') return memoryAction('subtract');
                  handleButton(button);
                }}
              >
                {button}
              </button>
            );
          })}
        </div>
      </div>
      <div className="card calculator-history">
        <div className="sessions-header">
          <h3>История</h3>
          <button className="btn btn-sm" onClick={() => setHistory([])}>Очистить</button>
        </div>
        {history.length === 0 ? (
          <div className="empty-state compact"><p>История вычислений пуста</p></div>
        ) : (
          <div className="items-list">
            {history.map((item, index) => (
              <button key={`${item.expression}-${index}`} className="calc-history-item" onClick={() => setExpression(item.expression)}>
                <span>{item.expression}</span>
                <strong>{item.result}</strong>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function CalculatorScreen() {
  return (
    <div className="screen calculator-screen">
      <ScreenHeader title="Калькулятор" subtitle="Для сделок, процентов и сдачи" />
      <Calculator />
    </div>
  );
}
