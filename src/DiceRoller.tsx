import { useState, useCallback, useEffect, useRef, type CSSProperties } from 'react';
import { useGame } from './useGame';
import './DiceRoller.css';
import { DieIcon } from './icons';

// Dot positions for each face value (1-6) on a 3x3 grid
const DOT_PATTERNS: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 2], [2, 0]],
    3: [[0, 2], [1, 1], [2, 0]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
};

const PLAYER_COLOR_VOICE_NAMES: Record<string, string> = {
    '#2563eb': 'Синий игрок',
    '#7c3aed': 'Фиолетовый игрок',
    '#111827': 'Черные люди',
    '#16a34a': 'Зеленый игрок',
    '#eab308': 'Желтый игрок',
    '#dc2626': 'Красный игрок',
    '#d6b98c': 'Бежевый игрок',
    '#b7791f': 'Бронзовый игрок',
    '#f97316': 'Оранжевый игрок',
    '#f8fafc': 'Белые люди',
    '#84cc16': 'Салатовый игрок',
    '#38bdf8': 'Голубой игрок',
};

function DieFace({ value }: { value: number }) {
    const dots = DOT_PATTERNS[value] || [];
    return (
        <div className="die-face">
            {[0, 1, 2].map(row => (
                <div key={row} className="die-row">
                    {[0, 1, 2].map(col => {
                        const hasDot = dots.some(([r, c]) => r === row && c === col);
                        return <div key={col} className={`die-cell ${hasDot ? 'dot' : ''}`} />;
                    })}
                </div>
            ))}
        </div>
    );
}

export function DiceRoller() {
    const { session, updateSession, addLogEntry } = useGame();
    const diceSettings = session.dice ?? {
        color: '#1d293b',
        animation: 'classic',
        showRatAnimation: true,
        soundEnabled: false,
        voiceEnabled: false,
    };
    const [diceCount, setDiceCount] = useState(1);
    const [values, setValues] = useState<number[]>([]);
    const [rolling, setRolling] = useState(false);
    const [open, setOpen] = useState(false);
    const [moveTotal, setMoveTotal] = useState(0);
    const [moveTrackCells, setMoveTrackCells] = useState(6);
    const [moveRunId, setMoveRunId] = useState(0);
    const [sixStreak, setSixStreak] = useState(0);
    const [luckyMessage, setLuckyMessage] = useState('');
    const [rollLocked, setRollLocked] = useState(false);
    const cooldownTimerRef = useRef<number | null>(null);
    const moveTimerRef = useRef<number | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);

    useEffect(() => () => {
        if (cooldownTimerRef.current) window.clearTimeout(cooldownTimerRef.current);
        if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
    }, []);

    const playRollSound = useCallback(() => {
        if (!diceSettings.soundEnabled) return;
        const AudioContextCtor = window.AudioContext || (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextCtor) return;
        const ctx = audioContextRef.current ?? new AudioContextCtor();
        audioContextRef.current = ctx;
        if (ctx.state === 'suspended') void ctx.resume();

        const now = ctx.currentTime;
        for (let i = 0; i < 10; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + i * 0.045;
            osc.type = i % 2 === 0 ? 'triangle' : 'square';
            osc.frequency.setValueAtTime(150 + Math.random() * 360, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.08 + Math.random() * 0.05, start + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.05 + Math.random() * 0.04);
            osc.connect(gain).connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.11);
        }
    }, [diceSettings.soundEnabled]);

    const speakMove = useCallback((steps: number) => {
        if (!diceSettings.voiceEnabled || !('speechSynthesis' in window)) return;
        const playerName = PLAYER_COLOR_VOICE_NAMES[session.profile.playerColor] ?? 'Игрок';
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(`${playerName} ходит на ${steps} клеток`);
        utterance.lang = 'ru-RU';
        utterance.rate = 1;
        utterance.pitch = 1;
        window.speechSynthesis.speak(utterance);
    }, [diceSettings.voiceEnabled, session.profile.playerColor]);

    const roll = useCallback(() => {
        if (rolling || rollLocked) return;
        playRollSound();
        setRolling(true);
        setRollLocked(true);
        if (cooldownTimerRef.current) window.clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = window.setTimeout(() => {
            setRollLocked(false);
            cooldownTimerRef.current = null;
        }, 3000);

        // Animate through random values
        let count = 0;
        const interval = setInterval(() => {
            const rands = Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);
            setValues(rands);
            count++;
            if (count >= 12) {
                clearInterval(interval);
                // Final values
                const finals = Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);
                setValues(finals);
                setRolling(false);

                const total = finals.reduce((a, b) => a + b, 0);
                speakMove(total);
                const trackCells = diceCount * 6;
                if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
                setMoveTotal(0);
                setMoveTotal(total);
                setMoveTrackCells(trackCells);
                setMoveRunId(prev => prev + 1);
                moveTimerRef.current = window.setTimeout(() => {
                    setMoveTotal(0);
                    moveTimerRef.current = null;
                }, Math.min(4200, 1200 + total * 190));

                if (diceCount === 1 && finals[0] === 6) {
                    const nextStreak = sixStreak + 1;
                    setSixStreak(nextStreak);
                    if (nextStreak === 1) setLuckyMessage('Везучий');
                    else if (nextStreak === 2) setLuckyMessage('Везучий сукин...');
                    else setLuckyMessage('Везучий сукин сын');
                } else {
                    setSixStreak(0);
                    setLuckyMessage('');
                }

                // Log the dice roll
                addLogEntry({
                    type: 'dice',
                    message: `Бросок: ${finals.join(' + ')} = ${total}`,
                    diceValues: finals,
                });

                // Decrement option expiry for 202
                if (session.gameVersion === '202' && session.options.some(o => o.status === 'active')) {
                    updateSession(prev => ({
                        ...prev,
                        options: prev.options.map(o => {
                            if (o.status !== 'active') return o;
                            const newExpiry = o.expiresInTurns - 1;
                            if (newExpiry <= 0) {
                                return { ...o, expiresInTurns: 0, status: 'expired' as const };
                            }
                            return { ...o, expiresInTurns: newExpiry };
                        }),
                    }));
                }
            }
        }, 60);
    }, [diceCount, rolling, rollLocked, sixStreak, session.gameVersion, session.options, updateSession, addLogEntry, playRollSound, speakMove]);

    const total = values.reduce((a, b) => a + b, 0);
    const activeOpts = session.gameVersion === '202' ? session.options.filter(o => o.status === 'active').length : 0;
    const diceStyle = { '--dice-color': diceSettings.color || '#1d293b' } as CSSProperties;
    const rollingClass = `die-${diceSettings.animation}`;

    return (
        <>
            {/* FAB button */}
            <button className={`dice-fab ${open ? 'open' : ''}`} onClick={() => setOpen(!open)} aria-label="Кубики" aria-expanded={open}>
                <DieIcon />
            </button>

            {/* Panel */}
            {open && (
                <div className="dice-panel" style={diceStyle}>
                    <div className="dice-panel-header">
                        <h3>Кубики</h3>
                        <button className="dice-close" onClick={() => setOpen(false)}>✕</button>
                    </div>

                    {/* Dice count selector */}
                    <div className="dice-count-selector">
                        {[1, 2, 3].map(n => (
                            <button
                                key={n}
                                className={`dice-count-btn ${diceCount === n ? 'active' : ''}`}
                                onClick={() => { setDiceCount(n); setValues([]); setLuckyMessage(''); setSixStreak(0); }}
                            >
                                {n} {n === 1 ? 'кубик' : 'кубика'}
                            </button>
                        ))}
                    </div>

                    {/* Dice display */}
                    <div className="dice-arena">
                        {values.length > 0 ? (
                            <div className={`dice-container ${rolling ? 'rolling' : 'landed'}`}>
                                {values.map((v, i) => (
                                    <div key={i} className={`die ${rolling ? rollingClass : 'die-bounce'}`}>
                                        <DieFace value={v} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="dice-placeholder">
                                Нажмите «Бросить»
                            </div>
                        )}
                    </div>

                    {/* Total */}
                    {values.length > 0 && !rolling && (
                        <div className="dice-total">
                            <span className="dice-total-label">Выпало:</span>
                            <span className="dice-total-value">{total}</span>
                        </div>
                    )}

                    {luckyMessage && !rolling && (
                        <div className="dice-lucky-message">
                            {luckyMessage}
                        </div>
                    )}

                    {/* Roll button */}
                    <button className={`dice-roll-btn ${rolling || rollLocked ? 'disabled' : ''}`} onClick={roll} disabled={rolling || rollLocked}>
                        {rolling ? 'Крутится…' : rollLocked ? 'Подождите…' : 'Бросить'}
                    </button>

                    {/* Active options hint */}
                    {activeOpts > 0 && !rolling && values.length > 0 && (
                        <div className="dice-options-hint">
                            ⏰ Активных опционов: {activeOpts} (срок уменьшен на 1)
                        </div>
                    )}
                </div>
            )}

            {moveTotal > 0 && diceSettings.showRatAnimation && (
                <div
                    key={moveRunId}
                    className="rat-move-overlay"
                    style={{
                        '--steps': moveTrackCells,
                        '--progress': moveTotal / moveTrackCells,
                        '--duration': `${Math.min(3000, 900 + moveTotal * 130)}ms`,
                    } as CSSProperties}
                >
                    <div className="rat-move-card">
                        <div className="rat-track" aria-hidden="true">
                            {Array.from({ length: moveTrackCells }).map((_, index) => (
                                <span key={index} className="rat-cell" />
                            ))}
                            <span className="rat-runner">
                                <span className="rat-tail" />
                                <span className="rat-body" />
                                <span className="rat-head" />
                                <span className="rat-ear" />
                            </span>
                        </div>
                        <div className="rat-move-text">
                            <strong>+{moveTotal} клеток</strong>
                            <span>игрок двигается по полю</span>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
