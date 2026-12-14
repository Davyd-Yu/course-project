import {
  BookOpen,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Palette,
  PlusCircle,
  Settings,
  Users,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { THEME_OPTIONS, type ThemeId, useTheme } from '../theme/ThemeContext';

export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const navItems = [
    { to: '/', label: 'Огляд', icon: LayoutDashboard, end: true },
    { to: '/books', label: 'Книжковий фонд', icon: BookOpen },
    { to: '/readers', label: 'Картотека читачів', icon: Users },
    { to: '/issue', label: 'Видача книги', icon: PlusCircle },
    { to: '/loans', label: 'Угоди прокату', icon: ClipboardList },
    { to: '/reports', label: 'Звіти', icon: FileBarChart2 },
    ...(isAdmin ? [{ to: '/settings', label: 'Налаштування', icon: Settings }] : []),
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="no-print flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">Абонемент</p>
              <p className="text-xs text-slate-500">ІС «Бібліотека»</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 rounded-xl bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-slate-500">@{user?.username}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isAdmin ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                }`}
              >
                {isAdmin ? 'ADMIN' : 'LIBRARIAN'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Вийти
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-8 py-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Автоматизоване робоче місце персоналу бібліотеки
            </h1>
            <p className="text-xs text-slate-500">
              Облік прокату, застав, знижок, штрафів та звітності
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
              <Palette className="h-3.5 w-3.5 shrink-0" />
              <select
                aria-label="Стиль оформлення"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeId)}
                className="bg-transparent text-xs font-medium text-slate-700 outline-none cursor-pointer"
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <a
              href="http://localhost:5174"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Портал читача ↗
            </a>
          </div>
        </header>

        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
