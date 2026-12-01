import React, { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { ApiError, api, formatDateTime, formatMoney } from '../api/client';
import type { FinancialTransactionItem, ReaderCategory, Settings } from '../api/types';

export function SettingsPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const [settings, setSettings] = useState<Settings>({
    overduePenaltyMultiplier: 1.5,
    maxLoanDays: 30,
    defaultLoanDays: 14,
  });
  const [categories, setCategories] = useState<ReaderCategory[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [newCat, setNewCat] = useState({
    code: '',
    name: '',
    discountPercent: '10',
    description: '',
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [s, c, t] = await Promise.all([
        api.getSettings(),
        api.getCategories(),
        api.getTransactions(30),
      ]);
      setSettings(s);
      setCategories(c);
      setTransactions(t);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити налаштування');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      notify('success', 'Тарифи та ліміти прокату збережено');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка збереження налаштувань');
    }
  }

  async function handleUpdateCategory(cat: ReaderCategory) {
    try {
      await api.updateCategory(cat.id, {
        name: cat.name,
        discountPercent: cat.discountPercent,
        description: cat.description,
      });
      notify('success', `Категорію «${cat.name}» оновлено`);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка оновлення категорії');
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createCategory({
        code: newCat.code,
        name: newCat.name,
        discountPercent: Number(newCat.discountPercent),
        description: newCat.description || null,
      });
      setNewCat({ code: '', name: '', discountPercent: '10', description: '' });
      notify('success', 'Додано нову категорію знижок');
      await loadAll();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка створення категорії');
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Завантаження налаштувань...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Налаштування системи та аудит</h2>
        <p className="mt-1 text-sm text-slate-500">
          Тарифи пені за прострочення, категорії знижок читачів та журнал фінансових транзакцій
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <h3 className="text-base font-semibold text-slate-900">Тарифи та обмеження прокату</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Коефіцієнт пені за прострочення (множник до добової ставки книги)
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="10"
              value={settings.overduePenaltyMultiplier}
              onChange={(e) =>
                setSettings({ ...settings, overduePenaltyMultiplier: Number(e.target.value) })
              }
              className="w-40 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Типовий термін прокату (дн.)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={settings.defaultLoanDays}
                onChange={(e) =>
                  setSettings({ ...settings, defaultLoanDays: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Макс. термін прокату (дн.)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={settings.maxLoanDays}
                onChange={(e) => setSettings({ ...settings, maxLoanDays: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" />
            Зберегти тарифи
          </button>
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Категорії знижок читачів</h3>
          <div className="space-y-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3"
              >
                <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                  {cat.code}
                </span>
                <input
                  type="text"
                  value={cat.name}
                  onChange={(e) =>
                    setCategories((prev) =>
                      prev.map((c) => (c.id === cat.id ? { ...c, name: e.target.value } : c))
                    )
                  }
                  className="min-w-36 flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={cat.discountPercent}
                    onChange={(e) =>
                      setCategories((prev) =>
                        prev.map((c) =>
                          c.id === cat.id ? { ...c, discountPercent: Number(e.target.value) } : c
                        )
                      )
                    }
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUpdateCategory(cat)}
                  className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Оновити
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateCategory} className="border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-600">Додати нову категорію</p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                placeholder="Код (VIP)"
                value={newCat.code}
                onChange={(e) => setNewCat({ ...newCat, code: e.target.value })}
                className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Назва категорії"
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                className="min-w-36 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min="0"
                max="100"
                required
                value={newCat.discountPercent}
                onChange={(e) => setNewCat({ ...newCat, discountPercent: e.target.value })}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" /> Додати
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Останні фінансові транзакції (FinancialLedger)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Угода</th>
                <th className="px-4 py-3">Тип операції</th>
                <th className="px-4 py-3 text-right">Сума</th>
                <th className="px-4 py-3">Дата та час</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-2.5 text-slate-500">#{tx.id}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">Угода #{tx.loanId}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{tx.txType}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                    {formatMoney(tx.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    {formatDateTime(tx.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
