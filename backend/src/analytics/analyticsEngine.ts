import fs from 'fs';
import path from 'path';
import { round2 } from '../domain/types';

export interface OverdueLoanInput {
  loan_id: number;
  days_elapsed: number;
  allowed_days: number;
  daily_rate: number;
  deposit_paid: number;
  penalty_multiplier?: number;
}

export interface OverdueAnalyticsSummary {
  total_checked_loans: number;
  overdue_loans_count: number;
  total_deposits_locked: number;
  projected_overdue_fines: number;
  overdue_loan_ids: number[];
}

export interface TransactionAnalyticsInput {
  tx_type: string;
  amount: number;
  loan_is_active?: boolean;
}

export interface FinancialAnalyticsSummary {
  active_deposits_held: number;
  total_rental_revenue: number;
  total_fines_collected: number;
  total_deposits_refunded: number;
  net_revenue: number;
  total_cash_in_library: number;
}

interface WasmAnalyticsModule {
  analyze_overdue_portfolio: (loansJson: string) => string;
  calculate_financial_summary: (transactionsJson: string) => string;
}

let cachedWasm: WasmAnalyticsModule | null | undefined = undefined;

function loadWasmModule(): WasmAnalyticsModule | null {
  if (cachedWasm !== undefined) {
    return cachedWasm;
  }

  const candidatePaths = [
    path.resolve(__dirname, '../../../rust-analytics-wasm/pkg/rust_analytics_wasm.js'),
    path.resolve(process.cwd(), '../rust-analytics-wasm/pkg/rust_analytics_wasm.js'),
  ];

  for (const pkgPath of candidatePaths) {
    if (fs.existsSync(pkgPath)) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const loaded = require(pkgPath) as WasmAnalyticsModule;
        if (
          typeof loaded.analyze_overdue_portfolio === 'function' &&
          typeof loaded.calculate_financial_summary === 'function'
        ) {
          cachedWasm = loaded;
          return cachedWasm;
        }
      } catch {
        // Фолбек на TypeScript-реалізацію
      }
    }
  }

  cachedWasm = null;
  return null;
}

export function getAnalyticsEngineName(): 'rust-wasm' | 'typescript' {
  return loadWasmModule() ? 'rust-wasm' : 'typescript';
}

export function analyzeOverduePortfolio(loans: OverdueLoanInput[]): OverdueAnalyticsSummary {
  const wasm = loadWasmModule();
  if (wasm) {
    const raw = wasm.analyze_overdue_portfolio(JSON.stringify(loans));
    return JSON.parse(raw) as OverdueAnalyticsSummary;
  }

  let overdueCount = 0;
  let depositsLocked = 0;
  let projectedFines = 0;
  const overdueIds: number[] = [];

  for (const loan of loans) {
    depositsLocked += loan.deposit_paid;
    if (loan.days_elapsed > loan.allowed_days) {
      overdueCount += 1;
      overdueIds.push(loan.loan_id);
      const overdueDays = loan.days_elapsed - loan.allowed_days;
      const multiplier = loan.penalty_multiplier ?? 1.5;
      projectedFines += overdueDays * (loan.daily_rate * multiplier);
    }
  }

  return {
    total_checked_loans: loans.length,
    overdue_loans_count: overdueCount,
    total_deposits_locked: round2(depositsLocked),
    projected_overdue_fines: round2(projectedFines),
    overdue_loan_ids: overdueIds,
  };
}

export function calculateFinancialSummary(
  transactions: TransactionAnalyticsInput[]
): FinancialAnalyticsSummary {
  const wasm = loadWasmModule();
  if (wasm) {
    const raw = wasm.calculate_financial_summary(JSON.stringify(transactions));
    return JSON.parse(raw) as FinancialAnalyticsSummary;
  }

  let depositsIn = 0;
  let activeDepositsExact = 0;
  let hasActiveFlags = false;
  let depositsRefunded = 0;
  let rentalRevenue = 0;
  let finesCollected = 0;

  for (const tx of transactions) {
    if (tx.loan_is_active !== undefined) {
      hasActiveFlags = true;
    }
    switch (tx.tx_type) {
      case 'DEPOSIT_IN':
        depositsIn += tx.amount;
        if (tx.loan_is_active === true) {
          activeDepositsExact += tx.amount;
        }
        break;
      case 'DEPOSIT_REFUND':
        depositsRefunded += tx.amount;
        break;
      case 'RENT_PAYMENT':
        rentalRevenue += tx.amount;
        break;
      case 'FINE_PAYMENT':
        finesCollected += tx.amount;
        break;
      default:
        break;
    }
  }

  const netRevenue = round2(rentalRevenue + finesCollected);
  const activeDepositsHeld = hasActiveFlags
    ? round2(activeDepositsExact)
    : round2(Math.max(0, depositsIn - depositsRefunded - netRevenue));
  const totalCashInLibrary = round2(activeDepositsHeld + netRevenue);

  return {
    active_deposits_held: activeDepositsHeld,
    total_rental_revenue: round2(rentalRevenue),
    total_fines_collected: round2(finesCollected),
    total_deposits_refunded: round2(depositsRefunded),
    net_revenue: netRevenue,
    total_cash_in_library: totalCashInLibrary,
  };
}
