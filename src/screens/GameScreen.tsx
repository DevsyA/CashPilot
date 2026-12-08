import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { useNav } from '../nav';
import type { DiceAnimationStyle, GameVersion, Gender404 } from '../types';
import { Chips, Field, Notice, ScreenHeader, Section, Sheet, TextInput, Toggle, money } from '../ui';
import { canVibrate, usePref, VIBRATION_KEY } from '../prefs';
import {
  applyCard, cardFromSession, cardGroup, LAST_NEW_GAME_KEY, PROFESSIONS_KEY, type LastNewGame, type ProfessionCard,
} from '../professions';
import { HotkeysList } from '../HotkeysSheet';
import { ResultsSheet } from './ResultsSheet';
import { InstallReminder } from '../InstallPrompt';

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

const GENDER_LABEL: Record<Gender404, string> = { male: 'мужчина', female: 'женщина' };

function cardMeta(card: ProfessionCard) {
  const parts = [`Cashflow ${card.version}`, `зарплата ${money(card.salary)}`, `Payday ${money(card.payday)}`];
  if (card.gender) parts.push(GENDER_LABEL[card.gender]);
  return parts.join(', ');
}

function NewGameSheet({ onClose }: { onClose: () => void }) {
  const { createNewSession } = useGame();
  const { navigate } = useNav();
  const [cards] = usePref<ProfessionCard[]>(PROFESSIONS_KEY, []);
  const [last, setLast] = usePref<LastNewGame>(LAST_NEW_GAME_KEY, { version: '101', color: '', gender: 'male' });
  const [version, setVersion] = useState<GameVersion>(last.version);
  const [profession, setProfession] = useState('');
  const [color, setColor] = useState(last.color);
  const [gender, setGender] = useState<Gender404>(last.gender);
  const [cardId, setCardId] = useState<string | null>(null);
  const card = cards.find(item => item.id === cardId && item.group === cardGroup(version)) ?? null;

  const pickCard = (id: string) => {
    if (id === cardId) { setCardId(null); return; }
    const next = cards.find(item => item.id === id);
    if (!next) return;
    setCardId(id);
    setVersion(next.version);
    setProfession(next.name);
    if (next.playerColor) setColor(next.playerColor);
    if (next.gender) setGender(next.gender);
  };

  const start = () => {
    setLast({ version, color, gender });
    createNewSession({
      gameVersion: version,
      profession: profession.trim(),
      playerColor: color,
      gender,
      apply: card ? base => {
        const patch = applyCard(card, base);
        // Пол, выбранный в окне, важнее сохранённого в карточке.
        if (patch.game404) patch.game404 = { ...patch.game404, gender };
        return patch;
      } : undefined,
    });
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
        <button type="button" className="btn btn-accent" onClick={start}>{card ? 'Начать по карточке' : 'Начать и заполнить отчёт'}</button>
      </>}
    >
      {cards.length > 0 && (
        <Field label="Своя карточка профессии" hint={card ? 'Отчёт, кредиты, кубик и цвет заполнятся из карточки.' : 'Выберите карточку — отчёт заполнится сам.'}>
          <div className="card-picks">
            {cards.map(item => (
              <button
                key={item.id}
                type="button"
                className={`card-pick ${card?.id === item.id ? 'is-on' : ''}`}
                aria-pressed={card?.id === item.id}
                onClick={() => pickCard(item.id)}
              >
                <span className="player-dot" style={{ background: item.playerColor || 'var(--border-strong)' }} aria-hidden="true" />
                <span>
                  <strong>{item.name}</strong>
                  <small>{cardMeta(item)}</small>
                </span>
              </button>
            ))}
          </div>
        </Field>
      )}
      <Field label="Версия игры" hint={version === '303' || version === '404' ? 'Эту версию нельзя будет сменить внутри партии.' : 'Между 101 и 202 можно переключаться в любой момент.'}>
        <VersionPicker value={version} onChange={setVersion} />
      </Field>
      {version === '404' && (
        <Field label="Пол игрока" hint="Мужчина: дети только в браке. Женщина: в браке за детей платит муж.">
          <Chips options={[{ value: 'male', label: 'Мужчина' }, { value: 'female', label: 'Женщина' }]} value={gender} onChange={setGender} />
        </Field>
      )}
      <Field label="Профессия с карточки">
        <TextInput value={profession} onChange={setProfession} placeholder="Например, инженер" />
      </Field>
      <Field label="Цвет фишки">
        <Swatches colors={PLAYER_COLORS} value={color} onChange={setColor} label="Цвет фишки" />
      </Field>
    </Sheet>
  );
}

/** Сохранить текущую партию как карточку: её цифры и вводные игрока. */
function SaveCardSheet({ onClose }: { onClose: () => void }) {
  const { session } = useGame();
  const confirm = useConfirm();
  const [cards, setCards] = usePref<ProfessionCard[]>(PROFESSIONS_KEY, []);
  const [name, setName] = useState(session.profile.profession);
  const group = cardGroup(session.gameVersion);
  const trimmed = name.trim() || 'Без названия';
  const twin = cards.find(card => card.group === group && card.name.toLowerCase() === trimmed.toLowerCase());

  const save = async () => {
    if (twin && !await confirm({
      title: 'Заменить карточку?',
      message: `Карточка «${twin.name}» для Cashflow ${twin.version} уже есть. Её цифры заменятся текущими.`,
      confirmText: 'Заменить',
    })) return;
    const card = cardFromSession(session, trimmed, twin?.id);
    setCards(twin ? cards.map(item => item.id === twin.id ? card : item) : [...cards, card]);
    onClose();
  };

  return (
    <Sheet
      title="Сохранить карточку"
      subtitle="Один раз заполните отчёт — дальше новая партия по этой профессии начнётся с готовыми цифрами."
      onClose={onClose}
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-accent" onClick={save}>{twin ? 'Заменить' : 'Сохранить'}</button>
      </>}
    >
      <Field label="Название карточки">
        <TextInput value={name} onChange={setName} placeholder="Например, инженер" autoFocus />
      </Field>
      <Notice>
        Сохранятся: зарплата, расходы и кредиты{group === '404' ? ', пол, брак, дети и долг' : ''}, цвет фишки, кубик и настройки интерфейса.
        Активы не сохраняются.
      </Notice>
    </Sheet>
  );
}

export function GameScreen({ onShowHotkeys }: { onShowHotkeys?: () => void }) {
  const { session, sessions, updateSession, switchSession, removeSession, loadAllSessions } = useGame();
  const confirm = useConfirm();
  const [newGame, setNewGame] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [cards, setCards] = usePref<ProfessionCard[]>(PROFESSIONS_KEY, []);
  const [vibration, setVibration] = usePref(VIBRATION_KEY, true);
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
      updateSession(prev => ({ ...prev, gameVersion: version, gameVersionLocked: true }), `Версия ${version}`);
      return;
    }
    updateSession(prev => ({ ...prev, gameVersion: version }));
  };

  const setDice = (patch: Partial<typeof dice>) => updateSession(prev => ({ ...prev, dice: { ...prev.dice, ...patch } }));

  const formatTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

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

      <InstallReminder />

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
            <div className="game-actions">
              <button type="button" className="btn btn-sm" onClick={() => setSavingCard(true)}>Сохранить как карточку</button>
              <button type="button" className="btn btn-sm" onClick={() => setShowResults(true)}>Итоги партии</button>
            </div>
          </Section>

          <Section title="Карточки профессий" aside={<span className="section-note">{cards.length}</span>}>
            {cards.length === 0 ? (
              <p className="muted-line">Заполните отчёт и нажмите «Сохранить как карточку» — новая партия по этой профессии начнётся с готовыми цифрами.</p>
            ) : (
              <ul className="sessions">
                {cards.map(card => (
                  <li key={card.id}>
                    <span className="session-open is-static">
                      <span className="player-dot" style={{ background: card.playerColor || 'var(--border-strong)' }} aria-hidden="true" />
                      <span>
                        <strong>{card.name}</strong>
                        <small>{cardMeta(card)}</small>
                      </span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      aria-label={`Удалить карточку ${card.name}`}
                      onClick={async () => {
                        if (await confirm({ title: 'Удалить карточку?', message: `«${card.name}» пропадёт из списка. Партии, начатые по ней, останутся.`, confirmText: 'Удалить', tone: 'danger' })) {
                          setCards(cards.filter(item => item.id !== card.id));
                        }
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Другие партии" aside={others.length > 0 ? <span className="section-note">{others.length}</span> : undefined}>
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
                          message: `${s.profile.profession || 'Партия без профессии'} от ${formatDate(s.updatedAt)} удалится безвозвратно.`,
                          confirmText: 'Удалить',
                          tone: 'danger',
                        })) void removeSession(s.id);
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
                label="Калькулятор"
                hint="На телефоне — вкладка, на ПК — панель у меню"
              />
              <Toggle
                checked={vibration}
                onChange={setVibration}
                label="Вибрация"
                hint={canVibrate() ? 'При броске кубика, сделках и достижении цели' : 'Этот браузер не умеет вибрировать (iPhone, ПК)'}
              />
            </div>
          </Section>
        </div>
      </div>

      {onShowHotkeys && (
        <Section title="Горячие клавиши" aside={<button type="button" className="link-btn" onClick={onShowHotkeys}>H</button>}>
          <HotkeysList />
        </Section>
      )}

      {newGame && <NewGameSheet onClose={() => setNewGame(false)} />}
      {savingCard && <SaveCardSheet onClose={() => setSavingCard(false)} />}
      {showResults && <ResultsSheet onClose={() => setShowResults(false)} />}

      {mineStage && (
        <div className={`mine-overlay mine-overlay-${mineStage}`}>
          {mineStage === 'joke' && <strong>Шутка</strong>}
        </div>
      )}
    </div>
  );
}
