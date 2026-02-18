import { useState, useCallback } from 'react';
import { useGame } from './GameContext';
import './DiceRoller.css';

// Dot positions for each face value (1-6) on a 3x3 grid
const DOT_PATTERNS: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 2], [2, 0]],
    3: [[0, 2], [1, 1], [2, 0]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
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
    const { session, updateSession } = useGame();
    const [diceCount, setDiceCount] = useState(1);
    const [values, setValues] = useState<number[]>([]);
    const [rolling, setRolling] = useState(false);
    const [open, setOpen] = useState(false);
    const [history, setHistory] = useState<{ dice: number[]; total: number }[]>([]);

    const roll = useCallback(() => {
        if (rolling) return;
        setRolling(true);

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
                setHistory(prev => [{ dice: finals, total }, ...prev.slice(0, 9)]);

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
    }, [diceCount, rolling, session.gameVersion, session.options, updateSession]);

    const total = values.reduce((a, b) => a + b, 0);
    const activeOpts = session.gameVersion === '202' ? session.options.filter(o => o.status === 'active').length : 0;

    return (
        <>
            {/* FAB button */}
            <button className={`dice-fab ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
                🎲
            </button>

            {/* Panel */}
            {open && (
                <div className="dice-panel">
                    <div className="dice-panel-header">
                        <h3>🎲 Кубики</h3>
                        <button className="dice-close" onClick={() => setOpen(false)}>✕</button>
                    </div>

                    {/* Dice count selector */}
                    <div className="dice-count-selector">
                        {[1, 2, 3].map(n => (
                            <button
                                key={n}
                                className={`dice-count-btn ${diceCount === n ? 'active' : ''}`}
                                onClick={() => { setDiceCount(n); setValues([]); }}
                            >
                                {'🎲'.repeat(n)} ×{n}
                            </button>
                        ))}
                    </div>

                    {/* Dice display */}
                    <div className="dice-arena">
                        {values.length > 0 ? (
                            <div className={`dice-container ${rolling ? 'rolling' : 'landed'}`}>
                                {values.map((v, i) => (
                                    <div key={i} className={`die ${rolling ? 'die-spin' : 'die-bounce'}`}>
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

                    {/* Roll button */}
                    <button className={`dice-roll-btn ${rolling ? 'disabled' : ''}`} onClick={roll} disabled={rolling}>
                        {rolling ? '🎲 Крутится...' : '🎲 Бросить!'}
                    </button>

                    {/* Active options hint */}
                    {activeOpts > 0 && !rolling && values.length > 0 && (
                        <div className="dice-options-hint">
                            ⏰ Активных опционов: {activeOpts} (срок уменьшен на 1)
                        </div>
                    )}

                    {/* History */}
                    {history.length > 0 && (
                        <div className="dice-history">
                            <div className="dice-history-title">Последние броски</div>
                            {history.map((h, i) => (
                                <div key={i} className="dice-history-item">
                                    <span className="dice-history-dice">{h.dice.map(d => ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][d - 1]).join(' ')}</span>
                                    <span className="dice-history-total">= {h.total}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
