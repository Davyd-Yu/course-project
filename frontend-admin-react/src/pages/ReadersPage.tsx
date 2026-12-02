import React, { useEffect, useState } from 'react';
import { Eye, Pencil, Search, UserPlus } from 'lucide-react';
import { ApiError, api, formatMoney } from '../api/client';
import type { Reader, ReaderCategory, ReaderDetail } from '../api/types';
import { Modal } from '../components/Modal';
import { LoanStatusBadge } from '../components/StatusBadge';

export function ReadersPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const [readers, setReaders] = useState<Reader[]>([]);
  const [categories, setCategories] = useState<ReaderCategory[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reader | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    address: '',
    phone: '',
    email: '',
    categoryId: 0,
    pin: '',
  });
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState<ReaderDetail | null>(null);

  async function loadData(query = search) {
    setLoading(true);
    try {
      const [readersRes, catsRes] = await Promise.all([
        api.getReaders(query || undefined),
        api.getCategories(),
      ]);
      setReaders(readersRes);
      setCategories(catsRes);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити картотеку');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData('');
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      fullName: '',
      address: '',
      phone: '',
      email: '',
      categoryId: categories[0]?.id ?? 1,
      pin: '',
    });
    setFormOpen(true);
  }

  function openEdit(reader: Reader) {
    setEditing(reader);
    setForm({
      fullName: reader.fullName,
      address: reader.address,
      phone: reader.phone,
      email: reader.email ?? '',
      categoryId: reader.category.id,
      pin: '',
    });
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName,
        address: form.address,
        phone: form.phone,
        email: form.email.trim() || null,
        categoryId: Number(form.categoryId),
        ...(form.pin.trim() ? { pin: form.pin.trim() } : {}),
      };
      if (editing) {
        await api.updateReader(editing.id, payload);
        notify('success', 'Анкету читача оновлено');
      } else {
        await api.createReader(payload);
        notify('success', 'Читача зареєстровано в картотеці');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка збереження читача');
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(readerId: number) {
    try {
      const res = await api.getReader(readerId);
      setDetail(res);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити історію');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Картотека читачів</h2>
          <p className="mt-1 text-sm text-slate-500">
            Реєстрація абонентів, пільгові категорії знижок та історія звернень до бібліотеки
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          Зареєструвати читача
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadData(search);
            }}
            placeholder="Пошук за ПІБ, телефоном або адресою..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadData(search)}
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Знайти
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Завантаження картотеки...</div>
        ) : readers.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Читачів не знайдено</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">ПІБ читача</th>
                  <th className="px-4 py-3">Телефон</th>
                  <th className="px-4 py-3">Адреса</th>
                  <th className="px-4 py-3">Категорія / Знижка</th>
                  <th className="px-4 py-3 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {readers.map((reader) => (
                  <tr key={reader.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{reader.fullName}</p>
                      <p className="text-xs text-slate-500">{reader.email ?? 'без e-mail'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{reader.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{reader.address}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {reader.category.name} ({reader.category.discountPercent}%)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openHistory(reader.id)}
                          title="Історія звернень"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(reader)}
                          title="Редагувати"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={formOpen}
        title={editing ? 'Редагувати анкету читача' : 'Реєстрація нового читача'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ПІБ</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Телефон</label>
              <input
                type="text"
                required
                placeholder="+380501234567"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">E-mail (необов’язково)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Адреса проживання</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Категорія читача</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} — знижка {cat.discountPercent}%
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {editing ? 'Новий PIN-код (необов’язково)' : 'PIN-код (типово — останні 4 цифри)'}
              </label>
              <input
                type="text"
                minLength={4}
                maxLength={32}
                placeholder={editing ? 'Залиште порожнім без змін' : 'За замовчуванням: 4 останні цифри'}
                value={form.pin}
                onChange={(e) => setForm({ ...form, pin: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Збереження...' : 'Зберегти'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        title={detail ? `Картка читача: ${detail.fullName}` : ''}
        onClose={() => setDetail(null)}
        maxWidthClass="max-w-3xl"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700 sm:grid-cols-2">
              <p>
                Телефон: <strong>{detail.phone}</strong>
              </p>
              <p>
                Категорія: <strong>{detail.category.name}</strong> ({detail.category.discountPercent}% знижки)
              </p>
              <p className="sm:col-span-2">
                Адреса: <strong>{detail.address}</strong>
              </p>
            </div>

            <h4 className="text-sm font-semibold text-slate-900">
              Історія звернень та видач ({detail.loans.length})
            </h4>

            {detail.loans.length === 0 ? (
              <p className="text-sm text-slate-500">Читач ще не оформлював жодного прокату.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Книга</th>
                      <th className="px-3 py-2">Період</th>
                      <th className="px-3 py-2">Статус</th>
                      <th className="px-3 py-2 text-right">Застава</th>
                      <th className="px-3 py-2 text-right">Сплачено</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.loans.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-slate-900">{l.book.title}</p>
                          <p className="text-slate-500">{l.copy.inventoryCode}</p>
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {l.issueDate} → {l.expectedReturnDate}
                        </td>
                        <td className="px-3 py-2">
                          <LoanStatusBadge status={l.status} />
                        </td>
                        <td className="px-3 py-2 text-right">{formatMoney(l.depositPaid)}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {l.status === 'RETURNED' ? formatMoney(l.finalTotalPaid) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
