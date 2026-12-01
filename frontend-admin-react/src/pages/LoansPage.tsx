import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ApiError, api, formatMoney } from '../api/client';
import type { DamageInput, DamagePreset, Loan, LoanStatus, Settlement } from '../api/types';
import { Modal } from '../components/Modal';
import { LoanStatusBadge } from '../components/StatusBadge';

type StatusTab = 'ALL' | LoanStatus;

export function LoansPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const [tab, setTab] = useState<StatusTab>('ALL');
  const [loans, setLoans] = useState<Loan[]>([]);
  const [presets, setPresets] = useState<DamagePreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingOverdue, setCheckingOverdue] = useState(false);

  const [returningLoan, setReturningLoan] = useState<Loan | null>(null);
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [damages, setDamages] = useState<DamageInput[]>([]);
  const [customDamageText, setCustomDamageText] = useState('');
  const [customDamageCoef, setCustomDamageCoef] = useState('0.15');
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);

  async function loadLoans(activeTab: StatusTab = tab) {
    setLoading(true);
    try {
      const [loansRes, presetsRes] = await Promise.all([
        api.getLoans(activeTab === 'ALL' ? undefined : { status: activeTab }),
        api.getDamageTypes(),
      ]);
      setLoans(loansRes);
      setPresets(presetsRes);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити угоди');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLoans(tab);
  }, [tab]);

  async function handleCheckOverdue() {
    setCheckingOverdue(true);
    try {
      const res = await api.checkOverdue();
      notify(
        'success',
        res.updated > 0
          ? `Оновлено статус прострочених угод: ${res.updated}`
          : 'Нових прострочень не виявлено'
      );
      await loadLoans(tab);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка перевірки прострочень');
    } finally {
      setCheckingOverdue(false);
    }
  }

  async function refreshQuote(loanId: number, nextDamages: DamageInput[], nextDate: string) {
    setQuoting(true);
    try {
      const q = await api.quoteReturn(loanId, {
        damages: nextDamages,
        returnDate: nextDate || undefined,
      });
      setSettlement(q);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка калькуляції');
    } finally {
      setQuoting(false);
    }
  }

  function openReturnDialog(loan: Loan) {
    const today = new Date().toISOString().slice(0, 10);
    setReturningLoan(loan);
    setReturnDate(today);
    setDamages([]);
    setSettlement(null);
    void refreshQuote(loan.id, [], today);
  }

  function togglePreset(preset: DamagePreset) {
    if (!returningLoan) return;
    const exists = damages.some((d) => d.damageType === preset.name);
    const next = exists
      ? damages.filter((d) => d.damageType !== preset.name)
      : [...damages, { damageType: preset.name, severityCoef: preset.severityCoef }];
    setDamages(next);
    void refreshQuote(returningLoan.id, next, returnDate);
  }

  function addCustomDamage() {
    if (!returningLoan || !customDamageText.trim()) return;
    const coef = Math.min(1, Math.max(0.01, Number(customDamageCoef) || 0.1));
    const next = [...damages, { damageType: customDamageText.trim(), severityCoef: coef }];
    setDamages(next);
    setCustomDamageText('');
    void refreshQuote(returningLoan.id, next, returnDate);
  }

  function removeDamage(idx: number) {
    if (!returningLoan) return;
    const next = damages.filter((_, i) => i !== idx);
    setDamages(next);
    void refreshQuote(returningLoan.id, next, returnDate);
  }

  async function handleConfirmReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returningLoan) return;
    setSubmittingReturn(true);
    try {
      const res = await api.confirmReturn(returningLoan.id, {
        damages,
        returnDate: returnDate || undefined,
      });
      notify(
        'success',
        `Книгу повернено! Підсумок до сплати: ${formatMoney(res.settlement.totalPayable)}, повернено застави: ${formatMoney(res.settlement.depositRefundToReader)}.`
      );
      setReturningLoan(null);
      await loadLoans(tab);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка оформлення повернення');
    } finally {
      setSubmittingReturn(false);
    }
  }

  const tabs: { key: StatusTab; label: string }[] = [
    { key: 'ALL', label: 'Усі угоди' },
    { key: 'ACTIVE', label: 'Активні' },
    { key: 'OVERDUE', label: 'Прострочені' },
    { key: 'RETURNED', label: 'Повернуті' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Угоди прокату</h2>
          <p className="mt-1 text-sm text-slate-500">
            Контроль виданих примірників, прострочень, актів пошкоджень та фінансових розрахунків
          </p>
        </div>
        <button
          type="button"
          disabled={checkingOverdue}
          onClick={() => void handleCheckOverdue()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${checkingOverdue ? 'animate-spin' : ''}`} />
          Перевірити прострочення
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === t.key
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Завантаження угод...</div>
        ) : loans.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Угод у цій категорії немає</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">№ / Книга</th>
                  <th className="px-4 py-3">Читач</th>
                  <th className="px-4 py-3">Термін</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3 text-right">Застава</th>
                  <th className="px-4 py-3 text-right">Підсумок</th>
                  <th className="px-4 py-3 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        #{loan.id} · {loan.book.title}
                      </p>
                      <p className="font-mono text-xs text-slate-500">{loan.copy.inventoryCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{loan.reader.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {loan.reader.categoryName} · {loan.reader.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>Видано: {loan.issueDate}</p>
                      <p>Очікувано: {loan.expectedReturnDate}</p>
                      {loan.actualReturnDate && <p>Повернено: {loan.actualReturnDate}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <LoanStatusBadge status={loan.status} />
                        {loan.overdueDays > 0 && loan.status !== 'RETURNED' && (
                          <span className="text-[11px] font-medium text-rose-600">
                            +{loan.overdueDays} дн. прострочення
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatMoney(loan.depositPaid)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {loan.status === 'RETURNED' ? (
                        <div>
                          <p className="font-semibold text-slate-900">
                            {formatMoney(loan.finalTotalPaid)}
                          </p>
                          <p className="text-[11px] text-emerald-700">
                            Поверн. застави: {formatMoney(loan.depositRefunded)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">У процесі</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {loan.status !== 'RETURNED' ? (
                        <button
                          type="button"
                          onClick={() => openReturnDialog(loan)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          Повернути
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <CheckCircle className="h-3.5 w-3.5" /> Закрито
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(returningLoan)}
        title={
          returningLoan
            ? `Повернення книги #${returningLoan.id}: ${returningLoan.book.title}`
            : ''
        }
        onClose={() => setReturningLoan(null)}
        maxWidthClass="max-w-3xl"
      >
        {returningLoan && (
          <form onSubmit={handleConfirmReturn} className="space-y-5">
            <div className="grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 sm:grid-cols-3">
              <div>
                Читач: <strong>{returningLoan.reader.fullName}</strong>
              </div>
              <div>
                Категорія: <strong>{returningLoan.reader.categoryName}</strong>
              </div>
              <div>
                Внесена застава: <strong>{formatMoney(returningLoan.depositPaid)}</strong>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Фактична дата повернення
                </label>
                <input
                  type="date"
                  value={returnDate}
                  min={returningLoan.issueDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setReturnDate(nextDate);
                    void refreshQuote(returningLoan.id, damages, nextDate);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Акти пошкоджень (GoF Decorator)
              </p>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => {
                  const active = damages.some((d) => d.damageType === p.name);
                  return (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => togglePreset(p)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-rose-400 bg-rose-50 text-rose-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {p.name} ({Math.round(p.severityCoef * 100)}%)
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={customDamageText}
                  onChange={(e) => setCustomDamageText(e.target.value)}
                  placeholder="Власний опис пошкодження..."
                  className="min-w-48 flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  max="1"
                  value={customDamageCoef}
                  onChange={(e) => setCustomDamageCoef(e.target.value)}
                  title="Коефіцієнт від застави (0.01 - 1.0)"
                  className="w-24 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomDamage}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Додати
                </button>
              </div>

              {damages.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {damages.map((d, idx) => (
                    <li
                      key={`${d.damageType}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-900"
                    >
                      <span>
                        {d.damageType} (коеф. {d.severityCoef})
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDamage(idx)}
                        className="text-rose-600 hover:text-rose-800"
                        aria-label="Видалити пошкодження"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
              <h4 className="mb-3 text-sm font-semibold text-slate-900">
                Фінансовий взаєморозрахунок {quoting ? '(оновлення...)' : ''}
              </h4>
              {settlement ? (
                <div className="space-y-3 text-sm">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex justify-between rounded-lg bg-white px-3 py-2">
                      <span className="text-slate-600">Термін ({settlement.rentalDays} дн.):</span>
                      <span className="font-medium">{formatMoney(settlement.baseRentalCost)}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-white px-3 py-2">
                      <span className="text-slate-600">Знижка ({settlement.discountPercent}%):</span>
                      <span className="font-medium text-emerald-700">
                        −{formatMoney(settlement.discountAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-white px-3 py-2">
                      <span className="text-slate-600">
                        Пеня ({settlement.overdueDays} дн. простр.):
                      </span>
                      <span className="font-medium text-rose-700">
                        +{formatMoney(settlement.overdueFine)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-white px-3 py-2">
                      <span className="text-slate-600">Штраф за пошкодження:</span>
                      <span className="font-medium text-rose-700">
                        +{formatMoney(settlement.damageFine)}
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-1 rounded-xl bg-white p-3 text-xs text-slate-600">
                    {settlement.breakdown.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200 pt-3">
                    <div>
                      <p className="text-xs text-slate-600">Разом до сплати:</p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatMoney(settlement.totalPayable)}
                      </p>
                    </div>
                    {settlement.additionalPaymentRequired > 0 ? (
                      <div className="flex items-center gap-2 rounded-xl bg-rose-100 px-3.5 py-2 text-rose-900">
                        <AlertCircle className="h-4 w-4" />
                        <div>
                          <p className="text-[11px] font-medium">Застави недостатньо. Доплата клієнта:</p>
                          <p className="text-base font-bold">
                            {formatMoney(settlement.additionalPaymentRequired)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-emerald-100 px-3.5 py-2 text-emerald-900">
                        <p className="text-[11px] font-medium">Решта застави до повернення читачу:</p>
                        <p className="text-base font-bold">
                          {formatMoney(settlement.depositRefundToReader)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Завантаження калькуляції...</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturningLoan(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={submittingReturn || quoting}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submittingReturn ? 'Проведення розрахунку...' : 'Закрити угоду та прийняти книгу'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
