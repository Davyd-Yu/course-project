import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardList,
  Coins,
  FileBarChart2,
  Library,
  PlusCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError, api, formatMoney } from '../api/client';
import type { DashboardStats } from '../api/types';

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDashboard()
      .then(setStats)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Помилка завантаження'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Завантаження показників...</div>;
  }

  if (error || !stats) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error ?? 'Не вдалося завантажити дані'}
      </div>
    );
  }

  const cards = [
    {
      label: 'Книг у каталозі',
      value: String(stats.booksCount),
      sub: `${stats.availableCopies} з ${stats.copiesCount} прим. доступно`,
      icon: BookOpen,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Читачів у картотеці',
      value: String(stats.readersCount),
      sub: 'Зареєстровані абоненти',
      icon: Users,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Активних прокатів',
      value: String(stats.activeLoans),
      sub: 'Примірників на руках',
      icon: Library,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Прострочених угод',
      value: String(stats.overdueLoans),
      sub: 'Потребують повернення',
      icon: AlertTriangle,
      tone: stats.overdueLoans > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600',
    },
    {
      label: 'Застави на утриманні',
      value: formatMoney(stats.depositsHeld),
      sub: 'Активні заставні суми',
      icon: Wallet,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Загальний дохід',
      value: formatMoney(stats.revenueTotal),
      sub: 'Прокат та стягнені штрафи',
      icon: Coins,
      tone: 'bg-purple-50 text-purple-600',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Огляд стану абонемента</h2>
        <p className="mt-1 text-sm text-slate-500">
          Оперативна статистика книжкового фонду, виданих примірників та фінансів бібліотеки
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {c.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">{c.value}</p>
                  <p className="mt-1 text-xs text-slate-500">{c.sub}</p>
                </div>
                <div className={`rounded-xl p-2.5 ${c.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-semibold text-slate-900">Швидкі дії</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            to="/issue"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Видати книгу</p>
              <p className="text-xs text-slate-500">Оформити прокат і заставу</p>
            </div>
          </Link>
          <Link
            to="/loans"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <ClipboardList className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Прийняти повернення</p>
              <p className="text-xs text-slate-500">Розрахунок прокату та штрафів</p>
            </div>
          </Link>
          <Link
            to="/reports"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <FileBarChart2 className="h-5 w-5 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Звіти абонемента</p>
              <p className="text-xs text-slate-500">Фонд, прострочення, фінанси</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
