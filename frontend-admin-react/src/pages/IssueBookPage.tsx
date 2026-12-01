import React, { useEffect, useMemo, useState } from 'react';
import { BookCheck, Calendar, Search, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError, api, formatMoney } from '../api/client';
import type { Book, Reader, Settings } from '../api/types';

export function IssueBookPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const navigate = useNavigate();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [settings, setSettings] = useState<Settings>({
    overduePenaltyMultiplier: 1.5,
    maxLoanDays: 30,
    defaultLoanDays: 14,
  });
  const [loading, setLoading] = useState(true);

  const [readerFilter, setReaderFilter] = useState('');
  const [readerId, setReaderId] = useState<number>(0);
  const [bookId, setBookId] = useState<number>(0);
  const [days, setDays] = useState<number>(14);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([api.getReaders(), api.getBooks({ onlyAvailable: true }), api.getSettings()])
      .then(([readersRes, booksRes, settingsRes]) => {
        setReaders(readersRes);
        setBooks(booksRes);
        setSettings(settingsRes);
        setDays(settingsRes.defaultLoanDays);
        if (readersRes[0]) setReaderId(readersRes[0].id);
        if (booksRes[0]) setBookId(booksRes[0].id);
      })
      .catch((err) => {
        notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити дані');
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredReaders = useMemo(() => {
    const q = readerFilter.trim().toLowerCase();
    if (!q) return readers;
    return readers.filter(
      (r) => r.fullName.toLowerCase().includes(q) || r.phone.toLowerCase().includes(q)
    );
  }, [readers, readerFilter]);

  const selectedReader = readers.find((r) => r.id === readerId) ?? null;
  const selectedBook = books.find((b) => b.id === bookId) ?? null;

  const expectedReturnDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + Math.max(1, days));
    return d.toISOString().slice(0, 10);
  }, [days]);

  const estimatedRent = useMemo(() => {
    if (!selectedBook || !selectedReader) return 0;
    const raw = selectedBook.dailyRentalRate * Math.max(1, days);
    return raw * (1 - selectedReader.category.discountPercent / 100);
  }, [selectedBook, selectedReader, days]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!readerId || !bookId) return;
    setSubmitting(true);
    try {
      const loan = await api.issueLoan({ readerId, bookId, days });
      notify(
        'success',
        `Книгу «${loan.book.title}» (${loan.copy.inventoryCode}) видано! Прийнято заставу ${formatMoney(loan.depositPaid)}.`
      );
      navigate('/loans');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося оформити видачу');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Підготовка форми видачі...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Видача книги напрокат</h2>
        <p className="mt-1 text-sm text-slate-500">
          Перевірка доступності примірника, фіксація дати повернення та прийом заставної вартості
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-3"
        >
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">1. Оберіть читача</label>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={readerFilter}
                onChange={(e) => setReaderFilter(e.target.value)}
                placeholder="Швидкий пошук читача за ПІБ чи телефоном..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm"
              />
            </div>
            <select
              required
              value={readerId}
              onChange={(e) => setReaderId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              {filteredReaders.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.phone}) — {r.category.name} (−{r.category.discountPercent}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              2. Оберіть книгу (доступні у фонді)
            </label>
            {books.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                Наразі немає вільних примірників для видачі.
              </div>
            ) : (
              <select
                required
                value={bookId}
                onChange={(e) => setBookId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} — {b.author} (вільно: {b.availableCopies}, застава {b.depositAmount} грн)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              3. Термін прокату (днів, макс. {settings.maxLoanDays})
            </label>
            <input
              type="number"
              min={1}
              max={settings.maxLoanDays}
              required
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || books.length === 0 || !readerId}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <BookCheck className="h-4 w-4" />
            {submitting ? 'Оформлення...' : 'Підтвердити видачу книги'}
          </button>
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h3 className="text-base font-semibold text-slate-900">Попередній розрахунок</h3>

          <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Wallet className="h-4 w-4 text-amber-600" />
                Застава до внесення:
              </span>
              <span className="text-lg font-bold text-slate-900">
                {selectedBook ? formatMoney(selectedBook.depositAmount) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Calendar className="h-4 w-4 text-indigo-600" />
                Очікуване повернення:
              </span>
              <span className="font-semibold text-slate-900">{expectedReturnDate}</span>
            </div>
          </div>

          {selectedBook && selectedReader && (
            <div className="space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Добовий тариф книги:</span>
                <span>{formatMoney(selectedBook.dailyRentalRate)}</span>
              </div>
              <div className="flex justify-between">
                <span>Категорія читача:</span>
                <span>
                  {selectedReader.category.name} (−{selectedReader.category.discountPercent}%)
                </span>
              </div>
              <div className="flex justify-between font-semibold text-slate-900">
                <span>Орієнтовна вартість за {days} дн.:</span>
                <span>{formatMoney(estimatedRent)}</span>
              </div>
              <p className="pt-1 text-[11px] text-slate-500">
                Оплата прокату списується при поверненні книги із внесеної застави, а залишок повертається читачу.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
