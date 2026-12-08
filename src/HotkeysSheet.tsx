import { Sheet } from './ui';

export const HOTKEYS: [string, string][] = [
  ['1 … 6', 'Переключить вкладку'],
  ['R', 'Бросить кубик'],
  ['N', 'Купить актив'],
  ['C', 'Калькулятор'],
  ['Ctrl + Z', 'Отменить последнее действие'],
  ['Enter', 'Следующее поле в отчёте'],
  ['Esc', 'Закрыть окно'],
  ['H или ?', 'Эта подсказка'],
];

export function HotkeysList() {
  return (
    <dl className="hotkeys">
      {HOTKEYS.map(([keys, action]) => (
        <div key={keys}>
          <dt>{keys.split(' ').map((part, index) => part === '+' || part === '…' || part === 'или'
            ? <span key={index}> {part} </span>
            : <kbd key={index}>{part}</kbd>)}</dt>
          <dd>{action}</dd>
        </div>
      ))}
    </dl>
  );
}

export function HotkeysSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Горячие клавиши" subtitle="Работают, когда курсор не в поле ввода. Раскладка не важна." onClose={onClose}>
      <HotkeysList />
    </Sheet>
  );
}
