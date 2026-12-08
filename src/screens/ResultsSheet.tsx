import { useState, type PointerEvent } from 'react';
import { useGame } from '../useGame';
import { getFinanceSummary } from '../finance';
import type { GameSession, HistoryPoint } from '../types';
import { Sheet, money } from '../ui';

/* ---------- звания и ачивки (по рофлу) ---------- */

interface Badge {
  icon: string;
  title: string;
  text: string;
}

function rankOf(session: GameSession, peak: number, cashflow: number): string {
  const { stats } = session;
  if (session.wonAt) return 'Свободный человек';
  if (session.fastTrack?.active) return 'Беглец из крысиных бегов';
  if (stats.deals === 0) return 'Турист: зашёл посмотреть';
  if (cashflow < 0) return 'Спонсор банка';
  if (stats.undos >= 5) return 'Магистр Ctrl+Z';
  if (peak >= 10000) return 'Почти рантье';
  if (peak > 0) return 'Начинающий капиталист';
  return 'Крыса в колесе';
}

function badgesOf(session: GameSession, peak: number, cashflow: number, hours: number): Badge[] {
  const { stats } = session;
  const sixShare = stats.diceRolls > 0 ? stats.sixes / stats.diceRolls : 0;
  const list: Badge[] = [];
  if (stats.diceRolls >= 10 && sixShare >= 0.25) list.push({ icon: '🎲', title: 'Везучий сукин сын', text: `${stats.sixes} шестёрок из ${stats.diceRolls} бросков. Кубик подкручен?` });
  if (stats.diceRolls >= 50) list.push({ icon: '💪', title: 'Рука устала', text: `${stats.diceRolls} бросков. Кубик просит отпуск.` });
  if (stats.undos >= 3) list.push({ icon: '↩️', title: 'Передумал', text: `Отменял ${stats.undos} раз. Семь раз отмерь, восемь раз отмени.` });
  if (stats.deals >= 20) list.push({ icon: '🤝', title: 'Акула сделок', text: `${stats.deals} сделок. Брокер уже купил вторую яхту.` });
  if (stats.deals > 0 && stats.deals < 3) list.push({ icon: '🐢', title: 'Осторожный инвестор', text: 'Пара сделок за партию. Зато ни одной лишней.' });
  if (cashflow < 0) list.push({ icon: '🏦', title: 'Лучший клиент банка', text: `Каждый Payday доплачиваете ${money(-cashflow)}. Банк вас ценит.` });
  if (peak >= 50000) list.push({ icon: '🛥️', title: 'Пятьдесят тысяч в месяц', text: 'Пассивный доход, о котором мечтает каждая крыса.' });
  if (hours >= 3) list.push({ icon: '⏳', title: 'Марафонец', text: `Партия идёт ${Math.floor(hours)} ч. Кто-нибудь, сходите за пиццей.` });
  if (session.game404.whims.length >= 3) list.push({ icon: '🦄', title: 'Причудливый', text: `${session.game404.whims.length} причуды. Деньги есть — ума не надо.` });
  if (list.length === 0) list.push({ icon: '🌱', title: 'Всё впереди', text: 'Ачивок пока нет. Купите что-нибудь, бросьте кубик, отмените пару раз.' });
  return list;
}

function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours >= 48) return `${Math.floor(hours / 24)} дн.`;
  return rest > 0 ? `${hours} ч ${rest} мин` : `${hours} ч`;
}

/* ---------- график пассивного дохода ---------- */

const W = 560;
const H = 200;
const PAD = { top: 18, right: 16, bottom: 26, left: 52 };

function niceMax(value: number): number {
  if (value <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 2, 2.5, 5, 10];
  const step = steps.find(item => item * power >= value) ?? 10;
  return step * power;
}

const compact = (value: number) => Math.abs(value) >= 1000 ? `$${Math.round(value / 100) / 10}K`.replace('.', ',') : `$${value}`;

/** Ступенчатая линия: пассивный доход меняется скачком в момент сделки. */
function PassiveChart({ points }: { points: HistoryPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(...points.map(p => p.passive), 0));
  const bottom = Math.min(0, ...points.map(p => p.passive));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  // По оси X — номер сделки, а не время: между сделками партия могла стоять днями.
  const x = (index: number) => PAD.left + (points.length > 1 ? index / (points.length - 1) * innerW : innerW / 2);
  const y = (value: number) => PAD.top + (top - value) / (top - bottom || 1) * innerH;

  let line = `M${x(0)},${y(points[0].passive)}`;
  for (let index = 1; index < points.length; index += 1) {
    line += ` H${x(index)} V${y(points[index].passive)}`;
  }
  const area = `${line} V${y(bottom)} H${x(0)} Z`;
  const ticks = [bottom, (top + bottom) / 2, top].filter((value, index, all) => all.indexOf(value) === index);
  const last = points.length - 1;
  const active = hover ?? last;

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * W;
    const index = points.length > 1 ? Math.round((px - PAD.left) / innerW * (points.length - 1)) : 0;
    setHover(Math.max(0, Math.min(last, index)));
  };

  return (
    <figure className="results-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Пассивный доход по сделкам: от ${money(points[0].passive)} до ${money(points[last].passive)}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map(value => (
          <g key={value}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(value)} y2={y(value)} className="rc-grid" />
            <text x={PAD.left - 8} y={y(value) + 4} className="rc-tick" textAnchor="end">{compact(value)}</text>
          </g>
        ))}
        <path d={area} className="rc-area" />
        <path d={line} className="rc-line" />
        <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} className={`rc-cross ${hover === null ? 'is-idle' : ''}`} />
        <circle cx={x(active)} cy={y(points[active].passive)} r={5} className="rc-dot" />
        <text x={PAD.left} y={H - 6} className="rc-tick">старт</text>
        <text x={W - PAD.right} y={H - 6} className="rc-tick" textAnchor="end">сделка {last}</text>
      </svg>
      <figcaption className="rc-tip">
        <strong>{money(points[active].passive)}</strong> пассивного в месяц
        <span>{active === 0 ? 'на старте' : `после сделки ${active}`}, Payday {money(points[active].cashflow)}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- итоги ---------- */

export function ResultsSheet({ onClose }: { onClose: () => void }) {
  const { session } = useGame();
  const summary = getFinanceSummary(session);
  const now = Date.now();
  const history = session.history.length > 0
    ? session.history
    : [{ at: session.createdAt, passive: 0, cashflow: 0 }];
  const points = history[history.length - 1].passive === summary.passiveIncome
    ? history
    : [...history, { at: now, passive: summary.passiveIncome, cashflow: summary.cashflow }];
  const peak = Math.max(...points.map(p => p.passive));
  const duration = (session.wonAt ?? now) - session.createdAt;
  const rank = rankOf(session, peak, summary.cashflow);
  const badges = badgesOf(session, peak, summary.cashflow, duration / 3600000);
  const { stats } = session;

  return (
    <Sheet title="Итоги партии" subtitle={`${session.profile.profession || 'Без профессии'}, Cashflow ${session.gameVersion}`} onClose={onClose} wide>
      <div className="results-rank">
        <span>Звание</span>
        <strong>{rank}</strong>
      </div>

      <div className="results-stats">
        <div><span>В игре</span><strong>{formatDuration(duration)}</strong></div>
        <div><span>Сделок</span><strong>{stats.deals}</strong></div>
        <div><span>Бросков</span><strong>{stats.diceRolls}</strong></div>
        <div><span>Шестёрок</span><strong>{stats.sixes}</strong></div>
        <div><span>Отмен</span><strong>{stats.undos}</strong></div>
        <div><span>Пик пассивного</span><strong className="t-pos">{money(peak)}</strong></div>
      </div>

      {points.length > 1
        ? <PassiveChart points={points} />
        : <p className="muted-line">График появится после первой сделки: каждая покупка и продажа добавляет точку.</p>}

      <ul className="badges">
        {badges.map(badge => (
          <li key={badge.title}>
            <span className="badge-icon" aria-hidden="true">{badge.icon}</span>
            <span><strong>{badge.title}</strong><small>{badge.text}</small></span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
