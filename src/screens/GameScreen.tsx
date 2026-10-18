import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { useNav } from '../nav';
import type { DiceAnimationStyle, GameVersion } from '../types';
import { Chips, Field, ScreenHeader, Section, Sheet, TextInput, Toggle } from '../ui';
import { formatTime, plural } from './JournalSheet';

export const PLAYER_COLORS = [
  { label: 'Синий', value: '#2563eb' },
  { label: 'Фиолетовый', value: '#7c3aed' },
  { label: 'Чёрный', value: '#111827' },
  { label: 'Зелёный', value: '#16a34a' },
  { label: 'Жёлтый', value: '#eab308' },
  { label: 'Красный', value: '#dc2626' },
  { label: 'Бежевый', value: '#d6b98c' },
  { label: 'Бронзовый', value: '#b7791f' },
  { label: 'Оранжевый', value: '#f97316' },
  { label: 'Белый', value: '#f8fafc' },
  { label: 'Салатовый', value: '#84cc16' },
  { label: 'Голубой', value: '#38bdf8' },
];

const DICE_COLORS = [
  { label: 'Графит', value: '#1d293b' },
  { label: 'Бирюза', value: '#14b8a6' },
  { label: 'Золото', value: '#eab308' },
  { label: 'Красный', value: '#dc2626' },
  { label: 'Фиолетовый', value: '#7c3aed' },
  { label: 'Белый', value: '#f8fafc' },
];

const DICE_ANIMATIONS: { label: string; value: DiceAnimationStyle }[] = [
  { label: 'Классика', value: 'classic' },
  { label: 'Кувырок', value: 'flip' },
  { label: 'Тряска', value: 'shake' },
  { label: 'Барабан', value: 'tumble' },
  { label: 'Пульс', value: 'pulse' },
  { label: 'Хаос', value: 'chaos' },
];

export const VERSIONS: { value: GameVersion; title: string; text: string }[] = [
  { value: '101', title: 'Cashflow 101', text: 'Классика: активы, расходы, выход из крысиных бегов' },
  { value: '202', title: 'Cashflow 202', text: 'Плюс опционы и короткие продажи' },
  { value: '303', title: 'Cashflow 303', text: 'Динамичная версия 101 с машинами и землёй' },
  { value: '404', title: 'Cashflow 404', text: 'Имущество, причуды, долги и новые правила бизнеса' },
];

function Swatches({ colors, value, onChange, label }: { colors: { label: string; value: string }[]; value: string; onChange: (value: string) => void; label: string }) {
  const current = colors.find(color => color.value === value);
  return (
    <div className="swatches-wrap">
      <div className="swatches" role="radiogroup" aria-label={label}>
        {colors.map(color => (
          <button
            key={color.value}
            type="button"
            role="radio"
            aria-checked={value === color.value}
            aria-label={color.label}
            title={color.label}
            className={`swatch ${value === color.value ? 'is-on' : ''}`}
            style={{ '--swatch': color.value } as CSSProperties}
            onClick={() => onChange(color.value)}
          />
        ))}
      </div>
      <span className="swatch-name">{current ? current.label : 'Не выбран'}</span>
    </div>
  );
}

function VersionPicker({ value, onChange, only }: { value: GameVersion; onChange: (v: GameVersion) => void; only?: GameVersion }) {
  return (
    <div className="versions" role="radiogroup" aria-label="Версия игры">
      {VERSIONS.filter(version => !only || version.value === only).map(version => (
        <button
          key={version.value}
          type="button"
          role="radio"
          aria-checked={value === version.value}
          className={`version ${value === version.value ? 'is-on' : ''}`}
          onClick={() => onChange(version.value)}
        >
          <span className="version-chip">{version.value}</span>
          <span className="version-text">
            <strong>{version.title}</strong>
            <small>{version.text}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

function NewGameSheet({ onClose }: { onClose: () => void }) {
  const { createNewSession } = useGame();
  const { navigate } = useNav();
  const [version, setVersion] = useState<GameVersion>('101');
  const [profession, setProfession] = useState('');
  const [color, setColor] = useState('');

  const start = () => {
    createNewSession({ gameVersion: version, profession: profession.trim(), playerColor: color });
    onClose();
    navigate('statement');
  };

  return (
    <Sheet
      title="Новая партия"
      subtitle="Текущая партия сохранится — к ней можно вернуться из списка."
      onClose={onClose}
      wide
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-accent" onClick={start}>Начать и заполнить отчёт</button>
      </>}
    >
      <Field label="Версия игры" hint={version === '303' || version === '404' ? 'Эту версию нельзя будет сменить внутри партии.' : 'Между 101 и 202 можно переключаться в любой момент.'}>
        <VersionPicker value={version} onChange={setVersion} />
      </Field>
      <Field label="Профессия с карточки">
        <TextInput value={profession} onChange={setProfession} placeholder="Например, инженер" />
      </Field>
      <Field label="Цвет фишки">
        <Swatches colors={PLAYER_COLORS} value={color} onChange={setColor} label="Цвет фишки" />
      </Field>
    </Sheet>
  );
}

export function GameScreen() {
  const { session, sessions, updateSession, switchSession, removeSession, loadAllSessions } = useGame();
  const { openJournal, navigate } = useNav();
  const confirm = useConfirm();
  const [newGame, setNewGame] = useState(false);
  const [mineStage, setMineStage] = useState<'dark' | 'joke' | null>(null);
  const mineTimers = useRef<number[]>([]);
  const p = session.profile;
  const dice = session.dice;

  useEffect(() => { loadAllSessions(); }, [loadAllSessions]);
  useEffect(() => () => mineTimers.current.forEach(timer => window.clearTimeout(timer)), []);

  const setPlayerColor = (color: string) => {
    updateSession(prev => ({ ...prev, profile: { ...prev.profile, playerColor: color } }));
    if (color !== '#111827') return;
    mineTimers.current.forEach(timer => window.clearTimeout(timer));
    setMineStage('dark');
    mineTimers.current = [
      window.setTimeout(() => setMineStage('joke'), 2000),
      window.setTimeout(() => setMineStage(null), 3000),
    ];
  };

  const setVersion = async (version: GameVersion) => {
    if (session.gameVersion === version) return;
    if (session.gameVersionLocked) return;
    if (version === '303' || version === '404') {
      const ok = await confirm({
        title: `Перейти на Cashflow ${version}?`,
        message: `Версия ${version} сильно отличается от 101/202 и ведётся отдельно. После перехода сменить версию в этой партии будет нельзя.`,
        confirmText: `Перейти на ${version}`,
        tone: 'danger',
      });
      if (!ok) return;
      updateSession(prev => ({ ...prev, gameVersion: version, gameVersionLocked: true }));
      return;
    }
    updateSession(prev => ({ ...prev, gameVersion: version }));
  };

  const setDice = (patch: Partial<typeof dice>) => updateSession(prev => ({ ...prev, dice: { ...prev.dice, ...patch } }));

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const today = new Date();
    return date.toDateString() === today.toDateString()
      ? `сегодня в ${formatTime(timestamp)}`
      : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  };

  const others = sessions.filter(s => s.id !== session.id);

  return (
    <div className="screen screen-game">
      <ScreenHeader
        title="Игра"
        subtitle="Партии, игрок и настройки"
        action={<button type="button" className="btn btn-accent btn-sm" onClick={() => setNewGame(true)}>Новая партия</button>}
      />

      <div className="game-cols">
        <div>
          <Section title="Эта партия">
            <Field label="Профессия">
              <TextInput value={p.profession} onChange={profession => updateSession(prev => ({ ...prev, profile: { ...prev.profile, profession } }))} placeholder="Например, инженер" />
            </Field>
            <Field
              label="Версия игры"
              hint={session.gameVersionLocked ? `Версия ${session.gameVersion} зафиксирована для этой партии.` : 'Для 303 и 404 лучше начать новую партию.'}
            >
              <VersionPicker
                value={session.gameVersion}
                onChange={setVersion}
                only={session.gameVersionLocked ? session.gameVersion : undefined}
              />
            </Field>
            <Field label="Цвет фишки">
              <Swatches colors={PLAYER_COLORS} value={p.playerColor} onChange={setPlayerColor} label="Цвет фишки" />
            </Field>
            <div className="row-actions">
              <button type="button" className="btn btn-sm" onClick={openJournal}>
                Журнал: {session.gameLog.length} {plural(session.gameLog.length, 'запись', 'записи', 'записей')}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigate('statement')}>Открыть отчёт</button>
            </div>
          </Section>

          <Section title="Сохранённые партии" aside={<span className="section-note">{sessions.length}</span>}>
            {others.length === 0 ? (
              <p className="muted-line">Других партий нет. Новая партия не удаляет текущую.</p>
            ) : (
              <ul className="sessions">
                {others.map(s => (
                  <li key={s.id}>
                    <button type="button" className="session-open" onClick={() => switchSession(s.id)}>
                      <span className="player-dot" style={{ background: s.profile.playerColor || 'var(--border-strong)' }} aria-hidden="true" />
                      <span>
                        <strong>{s.profile.profession || 'Без профессии'}</strong>
                        <small>Cashflow {s.gameVersion}, {formatDate(s.updatedAt)}</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      aria-label="Удалить партию"
                      onClick={async () => {
                        if (await confirm({
                          title: 'Удалить партию?',
                          message: `${s.profile.profession || 'Партия без профессии'} от ${formatDate(s.updatedAt)} удалится вместе с журналом.`,
                          confirmText: 'Удалить',
                          tone: 'danger',
                        })) removeSession(s.id);
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div>
          <Section title="Кубик">
            <Field label="Цвет">
              <Swatches colors={DICE_COLORS} value={dice.color} onChange={color => setDice({ color })} label="Цвет кубика" />
            </Field>
            <Field label="Анимация броска">
              <Chips options={DICE_ANIMATIONS} value={dice.animation} onChange={animation => setDice({ animation })} />
            </Field>
            <div className="toggles">
              <Toggle checked={dice.showRatAnimation} onChange={showRatAnimation => setDice({ showRatAnimation })} label="Показывать ход фишки" hint="Полоска с бегущей крысой после броска" />
              <Toggle checked={dice.soundEnabled} onChange={soundEnabled => setDice({ soundEnabled })} label="Звук броска" />
              <Toggle checked={dice.voiceEnabled} onChange={voiceEnabled => setDice({ voiceEnabled })} label="Озвучка хода" hint="Голос называет цвет игрока и число клеток" />
            </div>
          </Section>

          <Section title="Интерфейс">
            <div className="toggles">
              <Toggle
                checked={session.usePlayerColorAccent}
                onChange={usePlayerColorAccent => updateSession(prev => ({ ...prev, usePlayerColorAccent }))}
                label="Акцент в цвет фишки"
                hint="Кнопки и выделения окрашиваются в цвет игрока"
              />
              <Toggle
                checked={session.showCalculatorTab}
                onChange={showCalculatorTab => updateSession(prev => ({ ...prev, showCalculatorTab }))}
                label="Вкладка калькулятора"
              />
            </div>
          </Section>
        </div>
      </div>

      {newGame && <NewGameSheet onClose={() => setNewGame(false)} />}

      {mineStage && (
        <div className={`mine-overlay mine-overlay-${mineStage}`}>
          {mineStage === 'joke' && <strong>Шутка</strong>}
        </div>
      )}
    </div>
  );
}
