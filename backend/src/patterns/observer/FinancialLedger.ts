import { NotificationType, TransactionType, round2 } from '../../domain/types';
import { IRentalObserver, RentalLoanContext } from './IRentalObserver';

export interface LedgerTransactionRecord {
  loanId: number;
  txType: TransactionType;
  amount: number;
}

/**
 * [Стик GoF-патернів Singleton + Observer]
 * Єдина фінансова книга абонемента: реагує на події видачі та повернення книг,
 * підтримує оперативний фінансовий стан і формує перелік транзакцій для запису в БД.
 */
export class FinancialLedger implements IRentalObserver {
  private static instance: FinancialLedger | null = null;

  public totalDepositsHeld = 0;
  public totalRentalRevenue = 0;
  public totalFinesCollected = 0;
  private pendingTransactions: LedgerTransactionRecord[] = [];

  private constructor() {}

  public static getInstance(): FinancialLedger {
    if (!FinancialLedger.instance) {
      FinancialLedger.instance = new FinancialLedger();
    }
    return FinancialLedger.instance;
  }

  public syncFromTotals(depositsHeld: number, rentalRevenue: number, finesCollected: number): void {
    this.totalDepositsHeld = round2(depositsHeld);
    this.totalRentalRevenue = round2(rentalRevenue);
    this.totalFinesCollected = round2(finesCollected);
  }

  public update(loan: RentalLoanContext, event: NotificationType): void {
    if (event === 'ISSUED') {
      this.totalDepositsHeld = round2(this.totalDepositsHeld + loan.depositPaid);
      this.pendingTransactions.push({
        loanId: loan.id,
        txType: 'DEPOSIT_IN',
        amount: round2(loan.depositPaid),
      });
    } else if (event === 'RETURNED') {
      this.totalDepositsHeld = round2(Math.max(0, this.totalDepositsHeld - loan.depositPaid));
      if (loan.rentPaid > 0) {
        this.totalRentalRevenue = round2(this.totalRentalRevenue + loan.rentPaid);
        this.pendingTransactions.push({
          loanId: loan.id,
          txType: 'RENT_PAYMENT',
          amount: round2(loan.rentPaid),
        });
      }
      if (loan.finesPaid > 0) {
        this.totalFinesCollected = round2(this.totalFinesCollected + loan.finesPaid);
        this.pendingTransactions.push({
          loanId: loan.id,
          txType: 'FINE_PAYMENT',
          amount: round2(loan.finesPaid),
        });
      }
      if (loan.depositRefunded > 0) {
        this.pendingTransactions.push({
          loanId: loan.id,
          txType: 'DEPOSIT_REFUND',
          amount: round2(loan.depositRefunded),
        });
      }
    }
  }

  public drainPendingTransactions(loanId: number): LedgerTransactionRecord[] {
    const matched = this.pendingTransactions.filter((t) => t.loanId === loanId);
    this.pendingTransactions = this.pendingTransactions.filter((t) => t.loanId !== loanId);
    return matched;
  }

  public clearPendingTransactions(loanId: number): void {
    this.pendingTransactions = this.pendingTransactions.filter((t) => t.loanId !== loanId);
  }
}
