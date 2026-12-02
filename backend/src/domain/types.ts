export type ValueTier = 'STANDARD' | 'VALUABLE' | 'RARE';
export type ConditionState = 'GOOD' | 'WORN' | 'DAMAGED';
export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED';
export type StaffRole = 'ADMIN' | 'LIBRARIAN';
export type UserRole = StaffRole | 'READER';
export type NotificationType = 'ISSUED' | 'OVERDUE' | 'RETURNED';
export type TransactionType = 'DEPOSIT_IN' | 'RENT_PAYMENT' | 'FINE_PAYMENT' | 'DEPOSIT_REFUND';

export enum ReaderCategoryCode {
  REGULAR = 'REGULAR',
  STUDENT = 'STUDENT',
  PRIVILEGED = 'PRIVILEGED',
}

export interface DamagePreset {
  code: string;
  name: string;
  severityCoef: number;
}

export const DAMAGE_PRESETS: DamagePreset[] = [
  { code: 'MINOR_CREASE', name: 'Пом’ята обкладинка / загнуті сторінки', severityCoef: 0.1 },
  { code: 'WATER_STAIN', name: 'Плями від рідини на сторінках', severityCoef: 0.25 },
  { code: 'TORN_PAGES', name: 'Надірвані або випалі сторінки', severityCoef: 0.35 },
  { code: 'SPINE_BROKEN', name: 'Пошкоджений або розклеєний корінець', severityCoef: 0.5 },
  { code: 'LOST_OR_RUINED', name: 'Втрата книги або повне знищення', severityCoef: 1.0 },
];

export interface DamageInput {
  damageType: string;
  severityCoef: number;
}

export interface SettlementDTO {
  rentalDays: number;
  overdueDays: number;
  baseRentalCost: number;
  discountPercent: number;
  discountAmount: number;
  rentAfterDiscount: number;
  overdueFine: number;
  damageFine: number;
  totalPayable: number;
  depositPaid: number;
  depositRefundToReader: number;
  additionalPaymentRequired: number;
  breakdown: string[];
}

export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportSummaryMetric {
  label: string;
  value: number | string;
  unit?: string;
}

export interface ReportDTO {
  type: 'inventory' | 'overdue' | 'finance';
  title: string;
  generatedAt: string;
  engine: 'rust-wasm' | 'typescript';
  columns: ReportColumn[];
  rows: Record<string, string | number | boolean | null>[];
  summary: ReportSummaryMetric[];
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

const MS_PER_DAY = 86_400_000;

export function toUtcDateOnly(dateInput: Date | string): Date {
  if (typeof dateInput === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput.trim());
    if (match) {
      return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    }
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function formatDateOnly(date: Date): string {
  return toUtcDateOnly(date).toISOString().slice(0, 10);
}

export function addUtcDays(date: Date, days: number): Date {
  const base = toUtcDateOnly(date);
  return new Date(base.getTime() + days * MS_PER_DAY);
}

export function diffUtcDays(start: Date, end: Date): number {
  const s = toUtcDateOnly(start).getTime();
  const e = toUtcDateOnly(end).getTime();
  return Math.round((e - s) / MS_PER_DAY);
}
