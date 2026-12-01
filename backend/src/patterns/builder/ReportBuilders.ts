import {
  FinancialAnalyticsSummary,
  OverdueAnalyticsSummary,
} from '../../analytics/analyticsEngine';
import { ReportColumn, ReportDTO, ReportSummaryMetric, round2 } from '../../domain/types';

/**
 * [GoF #7: Builder]
 * Інтерфейс покрокового будівельника аналітичних звітів системи.
 */
export interface IReportBuilder {
  reset(): void;
  buildHeader(): void;
  buildColumns(): void;
  buildRows(): void;
  buildSummary(): void;
  getResult(): ReportDTO;
}

export interface InventoryBookItem {
  id: number;
  title: string;
  author: string;
  genre: string;
  valueTier: string;
  depositAmount: number;
  dailyRentalRate: number;
  totalCopies: number;
  availableCopies: number;
}

/**
 * Будівельник #1: Звіт по наявному книжковому фонду.
 */
export class InventoryReportBuilder implements IReportBuilder {
  private report!: ReportDTO;

  constructor(
    private readonly books: InventoryBookItem[],
    private readonly engine: 'rust-wasm' | 'typescript'
  ) {
    this.reset();
  }

  public reset(): void {
    this.report = {
      type: 'inventory',
      title: '',
      generatedAt: new Date().toISOString(),
      engine: this.engine,
      columns: [],
      rows: [],
      summary: [],
    };
  }

  public buildHeader(): void {
    this.report.title = 'Звіт по наявному книжковому фонду бібліотеки';
  }

  public buildColumns(): void {
    const cols: ReportColumn[] = [
      { key: 'title', label: 'Назва книги' },
      { key: 'author', label: 'Автор' },
      { key: 'genre', label: 'Жанр' },
      { key: 'valueTier', label: 'Цінність' },
      { key: 'depositAmount', label: 'Застава (грн)' },
      { key: 'dailyRentalRate', label: 'Тариф/день (грн)' },
      { key: 'totalCopies', label: 'Усього прим.' },
      { key: 'availableCopies', label: 'Доступно' },
      { key: 'issuedCopies', label: 'На руках' },
    ];
    this.report.columns = cols;
  }

  public buildRows(): void {
    this.report.rows = this.books.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      genre: b.genre,
      valueTier: b.valueTier,
      depositAmount: round2(b.depositAmount),
      dailyRentalRate: round2(b.dailyRentalRate),
      totalCopies: b.totalCopies,
      availableCopies: b.availableCopies,
      issuedCopies: Math.max(0, b.totalCopies - b.availableCopies),
    }));
  }

  public buildSummary(): void {
    const totalTitles = this.books.length;
    const totalCopies = this.books.reduce((acc, b) => acc + b.totalCopies, 0);
    const availableCopies = this.books.reduce((acc, b) => acc + b.availableCopies, 0);
    const issuedCopies = Math.max(0, totalCopies - availableCopies);
    const totalFundDepositValue = round2(
      this.books.reduce((acc, b) => acc + b.depositAmount * b.totalCopies, 0)
    );

    const summary: ReportSummaryMetric[] = [
      { label: 'Найменувань книг', value: totalTitles, unit: 'шт.' },
      { label: 'Всього примірників', value: totalCopies, unit: 'прим.' },
      { label: 'Доступно у фонді', value: availableCopies, unit: 'прим.' },
      { label: 'Видано на руки', value: issuedCopies, unit: 'прим.' },
      { label: 'Заставна вартість фонду', value: totalFundDepositValue, unit: 'грн' },
    ];
    this.report.summary = summary;
  }

  public getResult(): ReportDTO {
    return this.report;
  }
}

export interface IssuedLoanItem {
  id: number;
  readerName: string;
  readerPhone: string;
  bookTitle: string;
  inventoryCode: string;
  issueDate: string;
  expectedReturnDate: string;
  status: string;
  overdueDays: number;
  depositPaid: number;
  projectedOverdueFine: number;
}

/**
 * Будівельник #2: Звіт за виданими книгами із зазначенням прострочених книг.
 */
export class OverdueBooksReportBuilder implements IReportBuilder {
  private report!: ReportDTO;

  constructor(
    private readonly issuedLoans: IssuedLoanItem[],
    private readonly analytics: OverdueAnalyticsSummary,
    private readonly engine: 'rust-wasm' | 'typescript'
  ) {
    this.reset();
  }

  public reset(): void {
    this.report = {
      type: 'overdue',
      title: '',
      generatedAt: new Date().toISOString(),
      engine: this.engine,
      columns: [],
      rows: [],
      summary: [],
    };
  }

  public buildHeader(): void {
    this.report.title = 'Звіт за виданими книгами із зазначенням прострочених';
  }

  public buildColumns(): void {
    this.report.columns = [
      { key: 'id', label: '№ угоди' },
      { key: 'readerName', label: 'Читач' },
      { key: 'readerPhone', label: 'Телефон' },
      { key: 'bookTitle', label: 'Книга' },
      { key: 'inventoryCode', label: 'Інв. №' },
      { key: 'issueDate', label: 'Дата видачі' },
      { key: 'expectedReturnDate', label: 'Очік. повернення' },
      { key: 'status', label: 'Статус' },
      { key: 'overdueDays', label: 'Прострочення (дн.)' },
      { key: 'depositPaid', label: 'Застава (грн)' },
      { key: 'projectedOverdueFine', label: 'Нарахована пеня (грн)' },
    ];
  }

  public buildRows(): void {
    this.report.rows = this.issuedLoans.map((l) => ({
      id: l.id,
      readerName: l.readerName,
      readerPhone: l.readerPhone,
      bookTitle: l.bookTitle,
      inventoryCode: l.inventoryCode,
      issueDate: l.issueDate,
      expectedReturnDate: l.expectedReturnDate,
      status: l.overdueDays > 0 ? 'OVERDUE' : l.status,
      overdueDays: l.overdueDays,
      depositPaid: round2(l.depositPaid),
      projectedOverdueFine: round2(l.projectedOverdueFine),
    }));
  }

  public buildSummary(): void {
    this.report.summary = [
      { label: 'Усього видано книг', value: this.analytics.total_checked_loans, unit: 'шт.' },
      { label: 'Прострочених книг', value: this.analytics.overdue_loans_count, unit: 'шт.' },
      { label: 'Сума активних застав', value: this.analytics.total_deposits_locked, unit: 'грн' },
      {
        label: 'Прогнозована пеня за прострочення',
        value: this.analytics.projected_overdue_fines,
        unit: 'грн',
      },
    ];
  }

  public getResult(): ReportDTO {
    return this.report;
  }
}

export interface FinancialReportRow {
  category: string;
  operationsCount: number;
  amountUah: number;
  description: string;
}

/**
 * Будівельник #3: Звіт щодо фінансового стану абонемента.
 */
export class FinancialStateReportBuilder implements IReportBuilder {
  private report!: ReportDTO;

  constructor(
    private readonly analytics: FinancialAnalyticsSummary,
    private readonly counts: {
      depositsInCount: number;
      rentPaymentsCount: number;
      finesCount: number;
      refundsCount: number;
      totalReturnedLoans: number;
      totalActiveLoans: number;
    },
    private readonly engine: 'rust-wasm' | 'typescript'
  ) {
    this.reset();
  }

  public reset(): void {
    this.report = {
      type: 'finance',
      title: '',
      generatedAt: new Date().toISOString(),
      engine: this.engine,
      columns: [],
      rows: [],
      summary: [],
    };
  }

  public buildHeader(): void {
    this.report.title = 'Звіт щодо фінансового стану абонемента бібліотеки';
  }

  public buildColumns(): void {
    this.report.columns = [
      { key: 'category', label: 'Фінансова стаття' },
      { key: 'operationsCount', label: 'Кількість операцій' },
      { key: 'amountUah', label: 'Сума (грн)' },
      { key: 'description', label: 'Пояснення' },
    ];
  }

  public buildRows(): void {
    const rows: FinancialReportRow[] = [
      {
        category: 'Активні застави на руках',
        operationsCount: this.counts.totalActiveLoans,
        amountUah: this.analytics.active_deposits_held,
        description: 'Заставні суми за неповернутими книгами (підлягають поверненню)',
      },
      {
        category: 'Дохід від прокату книг',
        operationsCount: this.counts.rentPaymentsCount,
        amountUah: this.analytics.total_rental_revenue,
        description: 'Оплата вартості прокату з урахуванням знижок категорій читачів',
      },
      {
        category: 'Стягнені штрафи та пеня',
        operationsCount: this.counts.finesCount,
        amountUah: this.analytics.total_fines_collected,
        description: 'Компенсація за завдану книгам шкоду та прострочення повернення',
      },
      {
        category: 'Повернено застав читачам',
        operationsCount: this.counts.refundsCount,
        amountUah: this.analytics.total_deposits_refunded,
        description: 'Залишок застави, повернутий клієнтам після остаточного розрахунку',
      },
    ];
    this.report.rows = rows.map((r) => ({ ...r }));
  }

  public buildSummary(): void {
    this.report.summary = [
      { label: 'Чистий дохід (прокат + штрафи)', value: this.analytics.net_revenue, unit: 'грн' },
      { label: 'Застави на утриманні', value: this.analytics.active_deposits_held, unit: 'грн' },
      { label: 'Загальна каса абонемента', value: this.analytics.total_cash_in_library, unit: 'грн' },
      { label: 'Закритих угод прокату', value: this.counts.totalReturnedLoans, unit: 'шт.' },
    ];
  }

  public getResult(): ReportDTO {
    return this.report;
  }
}

/**
 * Директор побудови звітів: задає єдину послідовність кроків для будь-якого IReportBuilder.
 */
export class ReportDirector {
  public construct(builder: IReportBuilder): ReportDTO {
    builder.reset();
    builder.buildHeader();
    builder.buildColumns();
    builder.buildRows();
    builder.buildSummary();
    return builder.getResult();
  }
}
