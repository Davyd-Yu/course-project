import { useEffect, useState } from 'react';
import { Cpu, Download, Printer } from 'lucide-react';
import { ApiError, api, formatDateTime } from '../api/client';
import type { Report } from '../api/types';
import { useAuth } from '../auth/AuthContext';

type ReportType = 'inventory' | 'overdue' | 'finance';

export function ReportsPage({
  notify,
}: {
  notify: (type: 'success' | 'error', text: string) => void;
}) {
  const { isAdmin } = useAuth();
  const [activeType, setActiveType] = useState<ReportType>('inventory');
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadReport(type: ReportType) {
    setLoading(true);
    try {
      const res = await api.getReport(type);
      setReport(res);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Не вдалося сформувати звіт');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReport(activeType);
  }, [activeType]);

  function exportCsv() {
    if (!report) return;
    const escape = (val: unknown) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const header = report.columns.map((c) => escape(c.label)).join(';');
    const body = report.rows
      .map((row) => report.columns.map((c) => escape(row[c.key])).join(';'))
      .join('\n');
    const csv = `\uFEFF${header}\n${body}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `library-report-${report.type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { key: ReportType; label: string; adminOnly?: boolean }[] = [
    { key: 'inventory', label: 'Наявний книжковий фонд' },
    { key: 'overdue', label: 'Видані та прострочені книги' },
    { key: 'finance', label: 'Фінансовий стан абонемента', adminOnly: true },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Аналітична звітність</h2>
          <p className="mt-1 text-sm text-slate-500">
            Три обов’язкові звіти абонемента, збудовані патерном GoF Builder
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!report}
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Експорт CSV
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Друк
          </button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        {tabs
          .filter((t) => !t.adminOnly || isAdmin)
          .map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveType(t.key)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeType === t.key
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          Генерація звіту...
        </div>
      ) : report ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">{report.title}</h3>
              <p className="text-xs text-slate-500">
                Сформовано: {formatDateTime(report.generatedAt)}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                report.engine === 'rust-wasm'
                  ? 'bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-200'
                  : 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Аналітика: {report.engine}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {report.summary.map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <p className="text-xs text-slate-500">{s.label}</p>
                <p className="mt-1.5 text-xl font-bold text-slate-900">
                  {typeof s.value === 'number' && s.unit === 'грн'
                    ? s.value.toFixed(2)
                    : s.value}{' '}
                  {s.unit ? <span className="text-sm font-normal text-slate-500">{s.unit}</span> : null}
                </p>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    {report.columns.map((col) => (
                      <th key={col.key} className="px-4 py-3">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={report.columns.length}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        Дані для таблиці відсутні
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70">
                        {report.columns.map((col) => {
                          const val = row[col.key];
                          const isOverdueCell = col.key === 'status' && val === 'OVERDUE';
                          return (
                            <td
                              key={col.key}
                              className={`px-4 py-3 ${
                                isOverdueCell ? 'font-semibold text-rose-600' : 'text-slate-700'
                              }`}
                            >
                              {val === null || val === undefined ? '—' : String(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
