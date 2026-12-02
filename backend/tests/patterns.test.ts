import { describe, expect, it } from 'vitest';
import {
  analyzeOverduePortfolio,
  calculateFinancialSummary,
} from '../src/analytics/analyticsEngine';
import { DatabaseConnection } from '../src/config/DatabaseConnection';
import { ReaderCategoryCode, normalizePhone } from '../src/domain/types';
import {
  FinancialStateReportBuilder,
  InventoryReportBuilder,
  OverdueBooksReportBuilder,
  ReportDirector,
} from '../src/patterns/builder/ReportBuilders';
import { FinancialLedger } from '../src/patterns/observer/FinancialLedger';
import { ReaderNotificationService } from '../src/patterns/observer/ReaderNotificationService';
import { RentalLoan } from '../src/patterns/state/LoanStates';
import { DiscountStrategyFactory } from '../src/patterns/strategy/DiscountStrategyFactory';
import { RentalSettlementService } from '../src/services/RentalSettlementService';

describe('GoF Patterns — Library Subscription System (Variant 20)', () => {
  it('Singleton: DatabaseConnection & FinancialLedger return single instance', () => {
    const db1 = DatabaseConnection.getInstance();
    const db2 = DatabaseConnection.getInstance();
    expect(db1).toBe(db2);

    const l1 = FinancialLedger.getInstance();
    const l2 = FinancialLedger.getInstance();
    expect(l1).toBe(l2);
  });

  it('Factory Method + Strategy: applies category discounts accurately', () => {
    const reg = DiscountStrategyFactory.createStrategy(ReaderCategoryCode.REGULAR);
    const stud = DiscountStrategyFactory.createStrategy(ReaderCategoryCode.STUDENT);
    const priv = DiscountStrategyFactory.createStrategy(ReaderCategoryCode.PRIVILEGED);
    const custom = DiscountStrategyFactory.createStrategy('CUSTOM_VIP', 40);

    expect(reg.applyDiscount(200)).toBe(200);
    expect(stud.applyDiscount(200)).toBe(170);
    expect(priv.applyDiscount(200)).toBe(150);
    expect(custom.applyDiscount(200)).toBe(120);
  });

  it('Decorator + Strategy Junction: calculates settlement with deposit refund', () => {
    const service = new RentalSettlementService();
    const { settlement } = service.calculateSettlement({
      bookDailyRate: 20,
      depositPaid: 500,
      rentalDays: 10,
      overdueDays: 2,
      overduePenaltyMultiplier: 1.5,
      readerCategoryCode: 'STUDENT',
      discountPercent: 15,
      damages: [{ damageType: 'Плями від рідини', severityCoef: 0.2 }],
    });

    // base: 10 * 20 = 200; discount 15% => 30 => rent 170
    // overdue: 2 * 20 * 1.5 = 60
    // damage: 500 * 0.2 = 100
    // total: 170 + 60 + 100 = 330; deposit 500 => refund 170
    expect(settlement.baseRentalCost).toBe(200);
    expect(settlement.discountAmount).toBe(30);
    expect(settlement.rentAfterDiscount).toBe(170);
    expect(settlement.overdueFine).toBe(60);
    expect(settlement.damageFine).toBe(100);
    expect(settlement.totalPayable).toBe(330);
    expect(settlement.depositRefundToReader).toBe(170);
    expect(settlement.additionalPaymentRequired).toBe(0);
    expect(settlement.breakdown.length).toBe(4);
  });

  it('Decorator + Strategy Junction: requires additional payment when total exceeds deposit', () => {
    const service = new RentalSettlementService();
    const { settlement } = service.calculateSettlement({
      bookDailyRate: 25,
      depositPaid: 200,
      rentalDays: 12,
      overdueDays: 4,
      overduePenaltyMultiplier: 1.5,
      readerCategoryCode: 'REGULAR',
      discountPercent: 0,
      damages: [{ damageType: 'Втрата книги', severityCoef: 1.0 }],
    });

    // base 300 + overdue 150 + damage 200 = 650; deposit 200 => additional 450
    expect(settlement.totalPayable).toBe(650);
    expect(settlement.depositRefundToReader).toBe(0);
    expect(settlement.additionalPaymentRequired).toBe(450);
  });

  it('State + Observer: transitions ACTIVE -> OVERDUE -> RETURNED and blocks double return', () => {
    const ledger = FinancialLedger.getInstance();
    const notifier = new ReaderNotificationService();

    const loan = new RentalLoan(
      999,
      1,
      2,
      'Патерни GoF',
      new Date('2026-11-01T00:00:00Z'),
      new Date('2026-11-10T00:00:00Z'),
      500,
      'ACTIVE'
    );
    loan.attach(ledger);
    loan.attach(notifier);

    loan.markIssued();
    expect(loan.getStatus()).toBe('ACTIVE');

    const becameOverdue = loan.checkOverdueStatus(new Date('2026-11-12T00:00:00Z'));
    expect(becameOverdue).toBe(true);
    expect(loan.getStatus()).toBe('OVERDUE');

    loan.completeReturn(150, 50, 300);
    expect(loan.getStatus()).toBe('RETURNED');

    expect(() => loan.completeReturn(150, 50, 300)).toThrow();

    const txs = ledger.drainPendingTransactions(999);
    expect(txs.map((t) => t.txType)).toEqual([
      'DEPOSIT_IN',
      'RENT_PAYMENT',
      'FINE_PAYMENT',
      'DEPOSIT_REFUND',
    ]);

    const notifs = notifier.drainPendingNotifications(999);
    expect(notifs.map((n) => n.type)).toEqual(['ISSUED', 'OVERDUE', 'RETURNED']);
  });

  it('Builder + Analytics Engine: constructs all 3 required reports', () => {
    const director = new ReportDirector();

    const invReport = director.construct(
      new InventoryReportBuilder(
        [
          {
            id: 1,
            title: 'Книга',
            author: 'Автор',
            genre: 'Програмування',
            valueTier: 'STANDARD',
            depositAmount: 300,
            dailyRentalRate: 10,
            totalCopies: 3,
            availableCopies: 2,
          },
        ],
        'typescript'
      )
    );
    expect(invReport.type).toBe('inventory');
    expect(invReport.rows).toHaveLength(1);
    expect(invReport.rows[0].issuedCopies).toBe(1);

    const overdueSummary = analyzeOverduePortfolio([
      {
        loan_id: 10,
        days_elapsed: 20,
        allowed_days: 14,
        daily_rate: 10,
        deposit_paid: 300,
        penalty_multiplier: 1.5,
      },
    ]);
    expect(overdueSummary.overdue_loans_count).toBe(1);
    expect(overdueSummary.projected_overdue_fines).toBe(90);

    const overdueReport = director.construct(
      new OverdueBooksReportBuilder([], overdueSummary, 'typescript')
    );
    expect(overdueReport.type).toBe('overdue');

    const finSummary = calculateFinancialSummary([
      { tx_type: 'DEPOSIT_IN', amount: 500, loan_is_active: true },
      { tx_type: 'DEPOSIT_IN', amount: 300, loan_is_active: false },
      { tx_type: 'RENT_PAYMENT', amount: 120, loan_is_active: false },
      { tx_type: 'FINE_PAYMENT', amount: 45, loan_is_active: false },
      { tx_type: 'DEPOSIT_REFUND', amount: 135, loan_is_active: false },
    ]);
    expect(finSummary.active_deposits_held).toBe(500);
    expect(finSummary.net_revenue).toBe(165);

    const finReport = director.construct(
      new FinancialStateReportBuilder(
        finSummary,
        {
          depositsInCount: 2,
          rentPaymentsCount: 1,
          finesCount: 1,
          refundsCount: 1,
          totalReturnedLoans: 1,
          totalActiveLoans: 1,
        },
        'typescript'
      )
    );
    expect(finReport.type).toBe('finance');
    expect(finReport.rows).toHaveLength(4);
  });

  it('Audit fixes: caps cumulative damage fine at 100% of deposit, normalizes phones, clears observer buffers', () => {
    const service = new RentalSettlementService();
    const { settlement } = service.calculateSettlement({
      bookDailyRate: 15,
      depositPaid: 400,
      rentalDays: 5,
      overdueDays: 0,
      overduePenaltyMultiplier: 1.5,
      readerCategoryCode: 'REGULAR',
      discountPercent: 0,
      damages: [
        { damageType: 'LOST_OR_RUINED', severityCoef: 1.0 },
        { damageType: 'SPINE_BROKEN', severityCoef: 0.5 },
      ],
    });

    // Without the cap, 1.0 + 0.5 would be 600 (150% of deposit).
    expect(settlement.damageFine).toBe(400);
    expect(settlement.totalPayable).toBe(475); // 5 * 15 + 400

    expect(normalizePhone('+380 50 111 22 33')).toBe('+380501112233');
    expect(normalizePhone(' +380 (50) 111-22-33 ')).toBe('+380501112233');

    const ledger = FinancialLedger.getInstance();
    const notifier = new ReaderNotificationService();
    const failedLoan = new RentalLoan(
      777,
      1,
      2,
      'Тестова книга',
      new Date('2026-11-01T00:00:00Z'),
      new Date('2026-11-10T00:00:00Z'),
      300,
      'ACTIVE'
    );
    failedLoan.attach(ledger);
    failedLoan.attach(notifier);
    failedLoan.markIssued();

    ledger.clearPendingTransactions(777);
    notifier.clearPendingNotifications(777);
    expect(ledger.drainPendingTransactions(777)).toHaveLength(0);
    expect(notifier.drainPendingNotifications(777)).toHaveLength(0);
  });
});
