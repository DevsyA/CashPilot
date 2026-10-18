import { useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import type { FastTrackAsset } from '../types';
import { generateId } from '../utils';

export function FastTrackScreen() {
    const { session, updateSession, addLogEntry, triggerAnimation } = useGame();
    const confirm = useConfirm();
    const ft = session.fastTrack;

    const [form, setForm] = useState({ description: '', cost: 0, cashFlow: 0 });
    const [editId, setEditId] = useState<string | null>(null);

    if (!ft) return null;

    const ftCashFlow = ft.assets.reduce((s, a) => s + a.cashFlow, 0);
    const currentIncome = ft.cashFlowDayIncome + ftCashFlow;
    const progress = Math.min((currentIncome / ft.targetIncome) * 100, 100);
    const won = currentIncome >= ft.targetIncome;
    const targetNote = session.gameVersion === '202'
        ? 'Для версии 202: нужно купить свою мечту либо две другие, а также набрать $50 000 пассивного дохода сверху.'
        : session.gameVersion === '303'
            ? 'Для версии 303: старый пассивный доход умножается на 100. Для победы нужно прибавить $50 000 либо купить свою мечту.'
            : 'Для версии 101: Наберите 50.000$ пассивного дохода на скоростной дорожке, либо купите свою мечту (альтернатива - две чужие мечты).';

    const saveAsset = () => {
        const nextAssets = [...ft.assets];
        if (editId) {
            const idx = nextAssets.findIndex(a => a.id === editId);
            if (idx >= 0) nextAssets[idx] = { ...form, id: editId };
        } else {
            nextAssets.push({ ...form, id: generateId() });
        }
        updateSession(prev => {
            if (!prev.fastTrack) return prev;
            return { ...prev, fastTrack: { ...prev.fastTrack, assets: nextAssets } };
        });
        const nextCashFlow = nextAssets.reduce((s, a) => s + a.cashFlow, 0);
        const nextIncome = ft.cashFlowDayIncome + nextCashFlow;
        if (!won && nextIncome >= ft.targetIncome) {
            triggerAnimation('confetti');
        }
        addLogEntry({
            type: editId ? 'asset_edit' : 'asset_add',
            message: `Скоростная дорожка: ${editId ? 'изменена' : 'добавлена'} отрасль${form.description ? ` «${form.description}»` : ''}`,
            details: `Стоимость: $${form.cost}, CF: $${form.cashFlow}/мес`,
        });
        setForm({ description: '', cost: 0, cashFlow: 0 });
        setEditId(null);
    };

    const editAsset = (a: FastTrackAsset) => {
        setForm({ description: a.description, cost: a.cost, cashFlow: a.cashFlow });
        setEditId(a.id);
    };

    const deleteAsset = async (id: string) => {
        if (!await confirm({ message: 'Удалить эту отрасль?', confirmText: 'Удалить', tone: 'danger' })) return;
        const asset = ft.assets.find(a => a.id === id);
        updateSession(prev => {
            if (!prev.fastTrack) return prev;
            return { ...prev, fastTrack: { ...prev.fastTrack, assets: prev.fastTrack.assets.filter(a => a.id !== id) } };
        });
        if (asset) {
            addLogEntry({
                type: 'asset_remove',
                message: `Скоростная дорожка: удалена отрасль${asset.description ? ` «${asset.description}»` : ''}`,
            });
        }
    };

    const returnToRatRace = async () => {
        if (!await confirm({
            message: 'Вернуться обратно в крысиные бега? Все активы скоростной дорожки будут стерты. Скоростную дорожку можно будет включить снова, когда условие выхода выполнено.',
            confirmText: 'Вернуться',
            tone: 'danger',
        })) return;
        triggerAnimation('shimmer');
        updateSession(prev => ({ ...prev, fastTrack: null }));
        addLogEntry({
            type: 'rat_race_exit',
            message: 'Возврат в крысиные бега',
            details: 'Переход на внешний круг отменён вручную',
        });
    };

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>🏆 Скоростная дорожка</h1>
                <button className="btn btn-sm" onClick={returnToRatRace}>Вернуться назад</button>
            </div>

            {won && (
                <div className="rat-race-banner success" style={{ background: 'linear-gradient(135deg, rgba(255,215,0,0.2), rgba(255,165,0,0.15))', borderColor: 'rgba(255,215,0,0.4)', color: '#ffd700' }}>
                    🎊 Вы ВЫИГРАЛИ! Доход достиг цели!
                </div>
            )}

            {/* Progress */}
            <div className="card">
                <h2 className="card-title">🎯 Прогресс к победе</h2>
                <div className="ft-progress-bar">
                    <div className="ft-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <div className="ft-progress-labels">
                    <span>${currentIncome.toLocaleString('ru-RU')}/мес</span>
                    <span>Цель: ${ft.targetIncome.toLocaleString('ru-RU')}/мес</span>
                </div>
                <p className="ft-target-note">
                    {targetNote}
                </p>
            </div>

            {/* Summary */}
            <div className="summary-grid two-col">
                <div className="summary-card positive">
                    <div className="summary-label">Доход на старте дорожки</div>
                    <div className="summary-value">${ft.cashFlowDayIncome.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Доход от отраслей</div>
                    <div className="summary-value">${ftCashFlow.toLocaleString('ru-RU')}</div>
                </div>
            </div>

            {/* Add asset */}
            <div className="card form-card">
                <h3>{editId ? 'Редактировать' : '+ Добавить'} отрасль</h3>
                <div className="form-group"><label>Название (необязательно)</label><input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Авиакомпания, Сеть ресторанов..." /></div>
                <div className="form-row">
                    <div className="form-group"><label>Стоимость</label><input type="number" value={form.cost || ''} onChange={e => setForm({ ...form, cost: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                    <div className="form-group"><label>Денежный поток (мес.)</label><input type="number" value={form.cashFlow || ''} onChange={e => setForm({ ...form, cashFlow: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                </div>
                <div className="form-actions">
                    <button className="btn btn-accent" onClick={saveAsset}>{editId ? 'Сохранить' : 'Добавить'}</button>
                    {editId && <button className="btn" onClick={() => { setEditId(null); setForm({ description: '', cost: 0, cashFlow: 0 }); }}>Отмена</button>}
                </div>
            </div>

            {/* Assets list */}
            <div className="items-list">
                {ft.assets.length === 0 && (
                    <div className="empty-state"><div className="empty-icon">🏢</div><p>Добавьте первую отрасль</p></div>
                )}
                {ft.assets.map(a => (
                    <div key={a.id} className="item-card" onClick={() => editAsset(a)}>
                        <div className="item-header">
                            <span className="item-name">🏢 {a.description || 'Без названия'}</span>
                            <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteAsset(a.id); }}>🗑️</button>
                        </div>
                        <div className="item-details">
                            <span>Стоимость</span>
                            <strong>${a.cost.toLocaleString('ru-RU')}</strong>
                        </div>
                        <div className="item-details">
                            <span>Денежный поток</span>
                            <strong className={a.cashFlow >= 0 ? 'positive-text' : 'negative-text'}>${a.cashFlow.toLocaleString('ru-RU')}/мес</strong>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
