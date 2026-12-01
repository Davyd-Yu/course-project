import React, { useEffect, useState } from 'react';
import { BookPlus, CopyPlus, Eye, Pencil, Search, Trash2 } from 'lucide-react';
import { ApiError, api, formatMoney } from '../api/client';
import type { Book, BookDetail, ValueTier } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../components/Modal';
import { ConditionBadge, ValueTierBadge } from '../components/StatusBadge';

export function BooksPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const { isAdmin } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [form, setForm] = useState({
    title: '',
    author: '',
    genre: '',
    valueTier: 'STANDARD' as ValueTier,
    depositAmount: '300',
    dailyRentalRate: '10',
    copiesCount: '3',
  });
  const [saving, setSaving] = useState(false);

  const [detailBook, setDetailBook] = useState<BookDetail | null>(null);
  const [addCopiesCount, setAddCopiesCount] = useState('1');

  async function loadData() {
    setLoading(true);
    try {
      const [booksRes, genresRes] = await Promise.all([
        api.getBooks({ search: search || undefined, genre: genre || undefined }),
        api.getGenres(),
      ]);
      setBooks(booksRes);
      setGenres(genresRes);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося завантажити книги');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [genre]);

  function openCreate() {
    setEditingBook(null);
    setForm({
      title: '',
      author: '',
      genre: '',
      valueTier: 'STANDARD',
      depositAmount: '300',
      dailyRentalRate: '12',
      copiesCount: '3',
    });
    setFormOpen(true);
  }

  function openEdit(book: Book) {
    setEditingBook(book);
    setForm({
      title: book.title,
      author: book.author,
      genre: book.genre,
      valueTier: book.valueTier,
      depositAmount: String(book.depositAmount),
      dailyRentalRate: String(book.dailyRentalRate),
      copiesCount: String(book.totalCopies),
    });
    setFormOpen(true);
  }

  async function handleSaveBook(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingBook) {
        await api.updateBook(editingBook.id, {
          title: form.title,
          author: form.author,
          genre: form.genre,
          valueTier: form.valueTier,
          depositAmount: Number(form.depositAmount),
          dailyRentalRate: Number(form.dailyRentalRate),
        });
        notify('success', 'Дані книги оновлено');
      } else {
        await api.createBook({
          title: form.title,
          author: form.author,
          genre: form.genre,
          valueTier: form.valueTier,
          depositAmount: Number(form.depositAmount),
          dailyRentalRate: Number(form.dailyRentalRate),
          copiesCount: Number(form.copiesCount),
        });
        notify('success', 'Нову книгу та примірники додано до фонду');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Помилка збереження книги');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(book: Book) {
    if (!window.confirm(`Видалити книгу «${book.title}» разом з усіма вільними примірниками?`)) {
      return;
    }
    try {
      await api.deleteBook(book.id);
      notify('success', 'Книгу видалено з фонду');
      await loadData();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося видалити книгу');
    }
  }

  async function openCopies(bookId: number) {
    try {
      const detail = await api.getBook(bookId);
      setDetailBook(detail);
      setAddCopiesCount('1');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося відкрити примірники');
    }
  }

  async function handleAddCopies(e: React.FormEvent) {
    e.preventDefault();
    if (!detailBook) return;
    try {
      await api.addBookCopies(detailBook.id, Number(addCopiesCount));
      notify('success', `Додано примірників: ${addCopiesCount}`);
      const refreshed = await api.getBook(detailBook.id);
      setDetailBook(refreshed);
      await loadData();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося додати примірники');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Книжковий фонд</h2>
          <p className="mt-1 text-sm text-slate-500">
            Каталог видань, заставна вартість, добовий тариф прокату та фізичні примірники
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <BookPlus className="h-4 w-4" />
            Додати книгу
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadData();
            }}
            placeholder="Пошук за назвою, автором або жанром..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">Усі жанри</option>
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void loadData()}
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Знайти
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Завантаження каталогу...</div>
        ) : books.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Книги за запитом не знайдено</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Назва та автор</th>
                  <th className="px-4 py-3">Жанр</th>
                  <th className="px-4 py-3">Цінність</th>
                  <th className="px-4 py-3 text-right">Застава</th>
                  <th className="px-4 py-3 text-right">Тариф/день</th>
                  <th className="px-4 py-3 text-center">Примірники</th>
                  <th className="px-4 py-3 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{book.title}</p>
                      <p className="text-xs text-slate-500">{book.author}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{book.genre}</td>
                    <td className="px-4 py-3">
                      <ValueTierBadge tier={book.valueTier} />
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatMoney(book.depositAmount)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatMoney(book.dailyRentalRate)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          book.availableCopies > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {book.availableCopies} / {book.totalCopies}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openCopies(book.id)}
                          title="Примірники"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(book)}
                              title="Редагувати"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(book)}
                              title="Видалити"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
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
        title={editingBook ? 'Редагувати книгу' : 'Додати нову книгу'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveBook} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Назва книги</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Автор</label>
              <input
                type="text"
                required
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Жанр</label>
              <input
                type="text"
                required
                value={form.genre}
                onChange={(e) => setForm({ ...form, genre: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Цінність</label>
              <select
                value={form.valueTier}
                onChange={(e) => setForm({ ...form, valueTier: e.target.value as ValueTier })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="STANDARD">Стандарт</option>
                <option value="VALUABLE">Цінне видання</option>
                <option value="RARE">Рідкісна книга</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Застава (грн)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={form.depositAmount}
                onChange={(e) => setForm({ ...form, depositAmount: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Тариф/день (грн)</label>
              <input
                type="number"
                step="0.01"
                min="0.5"
                required
                value={form.dailyRentalRate}
                onChange={(e) => setForm({ ...form, dailyRentalRate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {!editingBook && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Початкова кількість примірників
              </label>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={form.copiesCount}
                onChange={(e) => setForm({ ...form, copiesCount: e.target.value })}
                className="w-32 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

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
        open={Boolean(detailBook)}
        title={detailBook ? `Примірники: ${detailBook.title}` : ''}
        onClose={() => setDetailBook(null)}
      >
        {detailBook && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <span>Автор: {detailBook.author}</span>
              <span>
                Застава: <strong>{formatMoney(detailBook.depositAmount)}</strong> · Тариф:{' '}
                <strong>{formatMoney(detailBook.dailyRentalRate)}/дн.</strong>
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Інвентарний №</th>
                    <th className="px-3 py-2">Наявність</th>
                    <th className="px-3 py-2">Фізичний стан</th>
                    <th className="px-3 py-2">Примітка</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailBook.copies.map((copy) => (
                    <tr key={copy.id}>
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-800">
                        {copy.inventoryCode}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            copy.isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {copy.isAvailable ? 'У фонді' : 'Видана'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <ConditionBadge condition={copy.conditionState} />
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">{copy.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {isAdmin && (
              <form
                onSubmit={handleAddCopies}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <CopyPlus className="h-4 w-4 text-indigo-600" />
                  <span>Докупити примірники:</span>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={addCopiesCount}
                    onChange={(e) => setAddCopiesCount(e.target.value)}
                    className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Додати
                </button>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
