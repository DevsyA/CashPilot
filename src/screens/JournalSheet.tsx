import { useState } from 'react';
import { useGame } from '../useGame';
import type { GameLogEntry, GameLogType } from '../types';
import { Empty, Segmented, Sheet } from '../ui';

const TYPE_LABELS: Record<GameLogType, string> = {
  dice: 'Бросок',
  asset_add: 'Покупка',
  asset_remove: 'Продажа',
  asset_edit: 'Изменение',
  expense: 'Расход',
  income: 'Доход',
  option: 'Опцион',
  short: 'Шорт',
  payday: 'Payday',
  rat_race_exit: 'Этап',
  child: 'Ребёнок',
  other: 'Заметка',
};

const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

type Filter = 'all' | 'deals' | 'dice';

const isDeal = (entry: GameLogEntry) => entry.type !== 'dice';

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function JournalEntry({ entry, onToggleError }: { entry: GameLogEntry; onToggleError?: () => void }) {
  return (
    <li className={`journal-entry type-${entry.type} ${entry.isError ? 'is-error' : ''}`}>
      <span className="je-dot" aria-hidden="true" />
      <div className="je-body">
        <div className="je-top">
          <span className="je-type">{TYPE_LABELS[entry.type]}</span>
          <time>{formatTime(entry.timestamp)}</time>
        </div>
        <p className="je-message">
          {entry.message}
          {entry.diceValues && entry.diceValues.length > 0 && (
            <span className="je-dice" aria-hidden="true"> {entry.diceValues.map(value => DICE_FACES[value - 1]).join(' ')}</span>
          )}
        </p>
        {entry.details && <p className="je-details">{entry.details}</p>}
      </div>
      {onToggleError && (
        <button
          type="button"
          className={`je-flag ${entry.isError ? 'is-on' : ''}`}
          onClick={onToggleError}
          aria-pressed={entry.isError}
          title={entry.isError ? 'Снять пометку ошибки' : 'Пометить как ошибку'}
        >
          {entry.isError ? 'Ошибка' : 'Отметить'}
        </button>
      )}
    </li>
  );
}

export function JournalSheet({ onClose }: { onClose: () => void }) {
  const { session, toggleLogError } = useGame();
  const [filter, setFilter] = useState<Filter>('all');
  const log = session.gameLog;
  const visible = log.filter(entry => filter === 'all' || (filter === 'dice' ? !isDeal(entry) : isDeal(entry)));

  return (
    <Sheet
      title="Журнал партии"
      subtitle={`${log.length} ${plural(log.length, 'запись', 'записи', 'записей')}. Ошибочные записи можно пометить — они останутся в истории зачёркнутыми.`}
      onClose={onClose}
      wide
    >
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Все', count: log.length },
          { value: 'deals', label: 'Сделки', count: log.filter(isDeal).length },
          { value: 'dice', label: 'Броски', count: log.filter(entry => !isDeal(entry)).length },
        ]}
      />
      {visible.length === 0 ? (
        <Empty title="Пока пусто" text="Покупки, продажи и броски кубика появятся здесь автоматически." />
      ) : (
        <ol className="journal">
          {visible.map(entry => (
            <JournalEntry key={entry.id} entry={entry} onToggleError={() => toggleLogError(entry.id)} />
          ))}
        </ol>
      )}
    </Sheet>
  );
}

export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
