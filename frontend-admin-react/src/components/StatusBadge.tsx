import type { ConditionState, LoanStatus, ValueTier } from '../api/types';

export function LoanStatusBadge({ status }: { status: LoanStatus }) {
  const map: Record<LoanStatus, { label: string; classes: string }> = {
    ACTIVE: {
      label: 'Активна',
      classes: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    },
    OVERDUE: {
      label: 'Прострочена',
      classes: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    },
    RETURNED: {
      label: 'Повернута',
      classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function ValueTierBadge({ tier }: { tier: ValueTier }) {
  const map: Record<ValueTier, { label: string; classes: string }> = {
    STANDARD: {
      label: 'Стандарт',
      classes: 'bg-slate-100 text-slate-700',
    },
    VALUABLE: {
      label: 'Цінне видання',
      classes: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    },
    RARE: {
      label: 'Рідкісна книга',
      classes: 'bg-purple-50 text-purple-800 ring-1 ring-inset ring-purple-200',
    },
  };
  const cfg = map[tier];
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function ConditionBadge({ condition }: { condition: ConditionState }) {
  const map: Record<ConditionState, { label: string; classes: string }> = {
    GOOD: { label: 'Добрий', classes: 'bg-emerald-50 text-emerald-700' },
    WORN: { label: 'Зношений', classes: 'bg-amber-50 text-amber-700' },
    DAMAGED: { label: 'Пошкоджений', classes: 'bg-rose-50 text-rose-700' },
  };
  const cfg = map[condition];
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}
