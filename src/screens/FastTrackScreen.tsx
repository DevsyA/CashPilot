import { useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { generateId } from '../utils';
import { AddButton, Empty, Field, FieldRow, KeyValues, ListItem, MoneyInput, ScreenHeader, Section, Sheet, TextInput, money } from '../ui';

type Editor = { kind: 'form'; id: string | null } | { kind: 'view'; id: string } | null;

const RULES: Record<string, string> = {
  '202': 'Купите свою мечту или две чужие и наберите ещё $50 000 пассивного дохода.',
  '303': 'Стартовый доход — пассивный ×100. Победа: +$50 000 или своя мечта.',
  default: 'Наберите ещё $50 000 пассивного дохода или купите свою мечту (либо две чужие).',
};

export function FastTrackScreen() {
  const { session, updateSession, addLogEntry, triggerAnimation } = useGame();
  const confirm = useConfirm();
  const [editor, setEditor] = useState<Editor>(null);
  const [form, setForm] = useState({ description: '', cost: 0, cashFlow: 0 });
  const ft = session.fastTrack;
  if (!ft) return null;

  const ftCashFlow = ft.assets.reduce((sum, a) => sum + a.cashFlow, 0);
  const current = ft.cashFlowDayIncome + ftCashFlow;
  const progress = Math.min(100, ft.targetIncome > 0 ? current / ft.targetIncome * 100 : 0);
  const won = current >= ft.targetIncome;
  const close = () => setEditor(null);

  const openForm = (id: string | null) => {
    const a = id ? ft.assets.find(x => x.id === id) : null;
    setForm(a ? { description: a.description, cost: a.cost, cashFlow: a.cashFlow } : { description: '', cost: 0, cashFlow: 0 });
    setEditor({ kind: 'form', id });
  };

  const save = (id: string | null) => {
    const assets = id ? ft.assets.map(a => a.id === id ? { ...form, id } : a) : [...ft.assets, { ...form, id: generateId() }];
    updateSession(prev => prev.fastTrack ? { ...prev, fastTrack: { ...prev.fastTrack, assets } } : prev);
    const next = ft.cashFlowDayIncome + assets.reduce((sum, a) => sum + a.cashFlow, 0);
    if (!won && next >= ft.targetIncome) triggerAnimation('confetti');
    addLogEntry({
      type: id ? 'asset_edit' : 'asset_add',
      message: `Скоростная дорожка: ${id ? 'изменён' : 'куплен'} бизнес${form.description ? ` «${form.description}»` : ''}`,
      details: `Стоимость ${money(form.cost)}, поток ${money(form.cashFlow)}/мес`,
    });
    close();
  };

  const remove = async (id: string) => {
    if (!await confirm({ title: 'Удалить бизнес?', message: 'Его поток пропадёт из прогресса.', confirmText: 'Удалить', tone: 'danger' })) return;
    const asset = ft.assets.find(a => a.id === id);
    updateSession(prev => prev.fastTrack ? { ...prev, fastTrack: { ...prev.fastTrack, assets: prev.fastTrack.assets.filter(a => a.id !== id) } } : prev);
    if (asset) addLogEntry({ type: 'asset_remove', message: `Скоростная дорожка: удалён бизнес${asset.description ? ` «${asset.description}»` : ''}` });
    close();
  };

  const backToRatRace = async () => {
    if (!await confirm({
      title: 'Вернуться в крысиные бега?',
      message: 'Бизнесы скоростной дорожки будут стёрты. Выйти снова можно, когда условия выполнены.',
      confirmText: 'Вернуться',
      tone: 'danger',
    })) return;
    triggerAnimation('shimmer');
    updateSession(prev => ({ ...prev, fastTrack: null }));
    addLogEntry({ type: 'rat_race_exit', message: 'Возврат в крысиные бега', details: 'Выход на внешний круг отменён вручную' });
  };

  return (
    <div className="screen screen-fasttrack">
      <ScreenHeader title="Скоростная дорожка" subtitle={RULES[session.gameVersion] ?? RULES.default} />

      <section className={`ft-hero ${won ? 'is-won' : ''}`}>
        <span className="payday-label">{won ? 'Цель достигнута' : 'Доход в месяц'}</span>
        <strong className="payday-value">{money(current)}</strong>
        <div className="ft-track" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="ft-scale">
          <span>Старт {money(ft.cashFlowDayIncome)}</span>
          <span>Цель {money(ft.targetIncome)}</span>
        </div>
        {!won && <p className="ft-left">Осталось {money(ft.targetIncome - current)}</p>}
      </section>

      <Section title="Бизнесы дорожки" aside={<span className="section-note">+{money(ftCashFlow)}/мес</span>}>
        <AddButton onClick={() => openForm(null)}>Купить бизнес</AddButton>
        <div className="list">
          {ft.assets.length === 0
            ? <Empty title="Пока ничего" text="Каждая покупка добавит свой поток к прогрессу." />
            : ft.assets.map(a => (
              <ListItem key={a.id} title={a.description || 'Без названия'} meta={`Стоимость ${money(a.cost)}`} value={`+${money(a.cashFlow)}`} valueTone="pos"
                onClick={() => setEditor({ kind: 'view', id: a.id })} />
            ))}
        </div>
      </Section>

      <button type="button" className="link-btn link-danger" onClick={backToRatRace}>Вернуться в крысиные бега</button>

      {editor?.kind === 'view' && (() => {
        const a = ft.assets.find(x => x.id === editor.id); if (!a) return null;
        return (
          <Sheet title={a.description || 'Бизнес'} onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => remove(a.id)}>Удалить</button>
              <button type="button" className="btn btn-accent" onClick={() => openForm(a.id)}>Изменить</button>
            </>}
          >
            <KeyValues rows={[{ label: 'Стоимость', value: money(a.cost) }, { label: 'Поток в месяц', value: money(a.cashFlow), tone: 'pos', strong: true }]} />
          </Sheet>
        );
      })()}

      {editor?.kind === 'form' && (
        <Sheet title={editor.id ? 'Изменить бизнес' : 'Купить бизнес'} onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={() => save(editor.id)}>{editor.id ? 'Сохранить' : 'Добавить'}</button>
          </>}
        >
          <Field label="Название, если хотите"><TextInput value={form.description} onChange={description => setForm({ ...form, description })} placeholder="Авиакомпания, сеть ресторанов" /></Field>
          <FieldRow>
            <Field label="Стоимость"><MoneyInput value={form.cost} onChange={cost => setForm({ ...form, cost })} /></Field>
            <Field label="Поток в месяц"><MoneyInput value={form.cashFlow} onChange={cashFlow => setForm({ ...form, cashFlow })} /></Field>
          </FieldRow>
        </Sheet>
      )}
    </div>
  );
}
