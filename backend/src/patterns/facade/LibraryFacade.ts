import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import {
  analyzeOverduePortfolio,
  calculateFinancialSummary,
  getAnalyticsEngineName,
} from '../../analytics/analyticsEngine';
import { DatabaseConnection } from '../../config/DatabaseConnection';
import {
  ConditionState,
  DAMAGE_PRESETS,
  DamageInput,
  LoanStatus,
  ReportDTO,
  SettlementDTO,
  ValueTier,
  addUtcDays,
  diffUtcDays,
  formatDateOnly,
  normalizePhone,
  round2,
  toUtcDateOnly,
} from '../../domain/types';
import { AppError } from '../../middleware/errors';
import { RentalSettlementService } from '../../services/RentalSettlementService';
import {
  FinancialStateReportBuilder,
  InventoryBookItem,
  InventoryReportBuilder,
  IssuedLoanItem,
  OverdueBooksReportBuilder,
  ReportDirector,
} from '../builder/ReportBuilders';
import { FinancialLedger } from '../observer/FinancialLedger';
import { ReaderNotificationService } from '../observer/ReaderNotificationService';
import { RentalLoan } from '../state/LoanStates';

type BookWithCopies = Prisma.BookGetPayload<{ include: { copies: true } }>;
type ReaderWithCategory = Prisma.ReaderGetPayload<{ include: { category: true } }>;
type LoanWithRelations = Prisma.RentalLoanGetPayload<{
  include: {
    reader: { include: { category: true } };
    bookCopy: { include: { book: true } };
    damages: true;
  };
}>;

/**
 * [Стик GoF-патернів Singleton + Facade]
 * Єдина точка входу до бізнес-логіки бібліотеки для REST-контролерів клієнтської та адмін-частини.
 * Координує роботу БД (Singleton), Factory Method, Strategy, Decorator, State, Observer, Builder та Rust/WASM.
 */
export class LibraryFacade {
  private static instance: LibraryFacade | null = null;

  private readonly db = DatabaseConnection.getInstance().getClient();
  private readonly settlementService = new RentalSettlementService();
  private readonly ledger = FinancialLedger.getInstance();
  private readonly notificationService = new ReaderNotificationService();
  private readonly reportDirector = new ReportDirector();

  private constructor() {}

  public static getInstance(): LibraryFacade {
    if (!LibraryFacade.instance) {
      LibraryFacade.instance = new LibraryFacade();
    }
    return LibraryFacade.instance;
  }

  private mapBook(book: BookWithCopies) {
    const totalCopies = book.copies.length;
    const availableCopies = book.copies.filter((c) => c.isAvailable).length;
    return {
      id: book.id,
      title: book.title,
      author: book.author,
      genre: book.genre,
      valueTier: book.valueTier as ValueTier,
      depositAmount: round2(book.depositAmount),
      dailyRentalRate: round2(book.dailyRentalRate),
      totalCopies,
      availableCopies,
    };
  }

  private mapCopy(copy: Prisma.BookCopyGetPayload<object>) {
    return {
      id: copy.id,
      bookId: copy.bookId,
      inventoryCode: copy.inventoryCode,
      isAvailable: copy.isAvailable,
      conditionState: copy.conditionState as ConditionState,
      notes: copy.notes,
    };
  }

  private mapCategory(cat: Prisma.ReaderCategoryGetPayload<object>) {
    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      discountPercent: round2(cat.discountPercent),
      description: cat.description,
    };
  }

  private mapReader(reader: ReaderWithCategory) {
    return {
      id: reader.id,
      fullName: reader.fullName,
      address: reader.address,
      phone: reader.phone,
      email: reader.email,
      registeredAt: reader.registeredAt.toISOString(),
      category: this.mapCategory(reader.category),
    };
  }

  private mapLoan(loan: LoanWithRelations, referenceDate: Date = new Date()) {
    const refDay = toUtcDateOnly(referenceDate);
    const endDay = loan.actualReturnDate ? toUtcDateOnly(loan.actualReturnDate) : refDay;
    const overdueDays = Math.max(0, diffUtcDays(loan.expectedReturnDate, endDay));

    const effectiveStatus: LoanStatus =
      loan.loanState === 'RETURNED'
        ? 'RETURNED'
        : overdueDays > 0 || loan.loanState === 'OVERDUE'
          ? 'OVERDUE'
          : 'ACTIVE';

    return {
      id: loan.id,
      status: effectiveStatus,
      issueDate: formatDateOnly(loan.issueDate),
      expectedReturnDate: formatDateOnly(loan.expectedReturnDate),
      actualReturnDate: loan.actualReturnDate ? formatDateOnly(loan.actualReturnDate) : null,
      depositPaid: round2(loan.depositPaid),
      baseRentalCost: round2(loan.baseRentalCost),
      discountAmount: round2(loan.discountAmount),
      overdueFine: round2(loan.overdueFine),
      damageFine: round2(loan.damageFine),
      finalTotalPaid: round2(loan.finalTotalPaid),
      depositRefunded: round2(loan.depositRefunded),
      overdueDays,
      reader: {
        id: loan.reader.id,
        fullName: loan.reader.fullName,
        phone: loan.reader.phone,
        categoryName: loan.reader.category.name,
      },
      book: {
        id: loan.bookCopy.book.id,
        title: loan.bookCopy.book.title,
        author: loan.bookCopy.book.author,
      },
      copy: {
        id: loan.bookCopy.id,
        inventoryCode: loan.bookCopy.inventoryCode,
      },
      damages: loan.damages.map((d) => ({
        id: d.id,
        damageType: d.damageType,
        severityCoef: round2(d.severityCoef),
        penaltyAmount: round2(d.penaltyAmount),
        recordedAt: d.recordedAt.toISOString(),
      })),
    };
  }

  public async getSettings() {
    let settings = await this.db.appSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await this.db.appSettings.create({
        data: { id: 1, overduePenaltyMultiplier: 1.5, maxLoanDays: 30, defaultLoanDays: 14 },
      });
    }
    return {
      overduePenaltyMultiplier: round2(settings.overduePenaltyMultiplier),
      maxLoanDays: settings.maxLoanDays,
      defaultLoanDays: settings.defaultLoanDays,
    };
  }

  public async updateSettings(input: {
    overduePenaltyMultiplier?: number;
    maxLoanDays?: number;
    defaultLoanDays?: number;
  }) {
    const current = await this.getSettings();
    const updated = await this.db.appSettings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        overduePenaltyMultiplier:
          input.overduePenaltyMultiplier ?? current.overduePenaltyMultiplier,
        maxLoanDays: input.maxLoanDays ?? current.maxLoanDays,
        defaultLoanDays: input.defaultLoanDays ?? current.defaultLoanDays,
      },
      update: {
        ...(input.overduePenaltyMultiplier !== undefined
          ? { overduePenaltyMultiplier: input.overduePenaltyMultiplier }
          : {}),
        ...(input.maxLoanDays !== undefined ? { maxLoanDays: input.maxLoanDays } : {}),
        ...(input.defaultLoanDays !== undefined ? { defaultLoanDays: input.defaultLoanDays } : {}),
      },
    });
    return {
      overduePenaltyMultiplier: round2(updated.overduePenaltyMultiplier),
      maxLoanDays: updated.maxLoanDays,
      defaultLoanDays: updated.defaultLoanDays,
    };
  }

  public async listBooks(filters: {
    search?: string;
    genre?: string;
    author?: string;
    onlyAvailable?: boolean;
  }) {
    const books = await this.db.book.findMany({
      include: { copies: true },
      orderBy: { id: 'asc' },
    });

    const search = filters.search?.trim().toLowerCase() ?? '';
    const genre = filters.genre?.trim().toLowerCase() ?? '';
    const author = filters.author?.trim().toLowerCase() ?? '';

    return books
      .map((b) => this.mapBook(b))
      .filter((b) => {
        if (search) {
          const match =
            b.title.toLowerCase().includes(search) ||
            b.author.toLowerCase().includes(search) ||
            b.genre.toLowerCase().includes(search);
          if (!match) return false;
        }
        if (genre && b.genre.toLowerCase() !== genre) return false;
        if (author && !b.author.toLowerCase().includes(author)) return false;
        if (filters.onlyAvailable && b.availableCopies <= 0) return false;
        return true;
      });
  }

  public async getBookById(id: number) {
    const book = await this.db.book.findUnique({
      where: { id },
      include: { copies: { orderBy: { id: 'asc' } } },
    });
    if (!book) {
      throw new AppError(404, 'Книгу не знайдено');
    }
    return {
      ...this.mapBook(book),
      copies: book.copies.map((c) => this.mapCopy(c)),
    };
  }

  public async listGenres(): Promise<string[]> {
    const books = await this.db.book.findMany({
      select: { genre: true },
      distinct: ['genre'],
      orderBy: { genre: 'asc' },
    });
    return books.map((b) => b.genre);
  }

  public async createBook(input: {
    title: string;
    author: string;
    genre: string;
    valueTier: ValueTier;
    depositAmount: number;
    dailyRentalRate: number;
    copiesCount: number;
  }) {
    const created = await this.db.$transaction(async (tx) => {
      const book = await tx.book.create({
        data: {
          title: input.title.trim(),
          author: input.author.trim(),
          genre: input.genre.trim(),
          valueTier: input.valueTier,
          depositAmount: round2(input.depositAmount),
          dailyRentalRate: round2(input.dailyRentalRate),
          totalCopiesCount: input.copiesCount,
        },
      });

      const prefix = `INV-${String(book.id).padStart(3, '0')}`;
      for (let i = 1; i <= input.copiesCount; i += 1) {
        await tx.bookCopy.create({
          data: {
            bookId: book.id,
            inventoryCode: `${prefix}-${String(i).padStart(2, '0')}`,
            isAvailable: true,
            conditionState: 'GOOD',
          },
        });
      }

      return tx.book.findUniqueOrThrow({
        where: { id: book.id },
        include: { copies: true },
      });
    });

    return this.mapBook(created);
  }

  public async updateBook(
    id: number,
    input: {
      title: string;
      author: string;
      genre: string;
      valueTier: ValueTier;
      depositAmount: number;
      dailyRentalRate: number;
    }
  ) {
    const existing = await this.db.book.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Книгу не знайдено');
    }

    const updated = await this.db.book.update({
      where: { id },
      data: {
        title: input.title.trim(),
        author: input.author.trim(),
        genre: input.genre.trim(),
        valueTier: input.valueTier,
        depositAmount: round2(input.depositAmount),
        dailyRentalRate: round2(input.dailyRentalRate),
      },
      include: { copies: true },
    });

    return this.mapBook(updated);
  }

  public async deleteBook(id: number): Promise<void> {
    const book = await this.db.book.findUnique({
      where: { id },
      include: { copies: { include: { loans: { select: { id: true, loanState: true } } } } },
    });
    if (!book) {
      throw new AppError(404, 'Книгу не знайдено');
    }
    const hasOpenLoans = book.copies.some((c) => c.loans.some((l) => l.loanState !== 'RETURNED'));
    if (hasOpenLoans) {
      throw new AppError(409, 'Неможливо видалити книгу, оскільки є неповернуті примірники на руках');
    }
    const hasAnyLoans = book.copies.some((c) => c.loans.length > 0);
    if (hasAnyLoans) {
      throw new AppError(
        409,
        'Неможливо видалити книгу, оскільки за нею існує історія прокатів та фінансових операцій'
      );
    }
    await this.db.book.delete({ where: { id } });
  }

  public async addBookCopies(bookId: number, count: number) {
    const book = await this.db.book.findUnique({
      where: { id: bookId },
      include: { copies: { orderBy: { id: 'asc' } } },
    });
    if (!book) {
      throw new AppError(404, 'Книгу не знайдено');
    }

    const prefix = `INV-${String(book.id).padStart(3, '0')}`;
    const startIndex = book.copies.length + 1;

    const newCopies = await this.db.$transaction(async (tx) => {
      const createdList = [];
      for (let i = 0; i < count; i += 1) {
        let idx = startIndex + i;
        let code = `${prefix}-${String(idx).padStart(2, '0')}`;
        while (await tx.bookCopy.findUnique({ where: { inventoryCode: code } })) {
          idx += 1;
          code = `${prefix}-${String(idx).padStart(2, '0')}`;
        }
        const copy = await tx.bookCopy.create({
          data: {
            bookId,
            inventoryCode: code,
            isAvailable: true,
            conditionState: 'GOOD',
          },
        });
        createdList.push(copy);
      }
      await tx.book.update({
        where: { id: bookId },
        data: { totalCopiesCount: book.copies.length + count },
      });
      return createdList;
    });

    return newCopies.map((c) => this.mapCopy(c));
  }

  public async listCategories() {
    const cats = await this.db.readerCategory.findMany({ orderBy: { id: 'asc' } });
    return cats.map((c) => this.mapCategory(c));
  }

  public async createCategory(input: {
    code: string;
    name: string;
    discountPercent: number;
    description?: string | null;
  }) {
    const created = await this.db.readerCategory.create({
      data: {
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        discountPercent: round2(input.discountPercent),
        description: input.description?.trim() || null,
      },
    });
    return this.mapCategory(created);
  }

  public async updateCategory(
    id: number,
    input: { name: string; discountPercent: number; description?: string | null }
  ) {
    const existing = await this.db.readerCategory.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Категорію читачів не знайдено');
    }
    const updated = await this.db.readerCategory.update({
      where: { id },
      data: {
        name: input.name.trim(),
        discountPercent: round2(input.discountPercent),
        description: input.description?.trim() || null,
      },
    });
    return this.mapCategory(updated);
  }

  public getDamageTypes() {
    return DAMAGE_PRESETS;
  }

  public async listReaders(search?: string) {
    const readers = await this.db.reader.findMany({
      include: { category: true },
      orderBy: { id: 'desc' },
    });
    const q = search?.trim().toLowerCase() ?? '';
    const qDigits = q.replace(/\D/g, '');
    return readers
      .filter((r) => {
        if (!q) return true;
        return (
          r.fullName.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && r.phone.replace(/\D/g, '').includes(qDigits)) ||
          r.address.toLowerCase().includes(q)
        );
      })
      .map((r) => this.mapReader(r));
  }

  public async getReaderById(id: number) {
    const reader = await this.db.reader.findUnique({
      where: { id },
      include: {
        category: true,
        loans: {
          include: {
            reader: { include: { category: true } },
            bookCopy: { include: { book: true } },
            damages: true,
          },
          orderBy: { id: 'desc' },
        },
      },
    });
    if (!reader) {
      throw new AppError(404, 'Читача не знайдено');
    }
    return {
      ...this.mapReader(reader),
      loans: reader.loans.map((l) => this.mapLoan(l)),
    };
  }

  public async createReader(input: {
    fullName: string;
    address: string;
    phone: string;
    email?: string | null;
    categoryId: number;
    pin?: string;
  }) {
    const normalizedPhone = normalizePhone(input.phone);
    if (normalizedPhone.replace(/\D/g, '').length < 5) {
      throw new AppError(400, 'Вкажіть коректний номер телефону');
    }
    const duplicate = await this.db.reader.findUnique({ where: { phone: normalizedPhone } });
    if (duplicate) {
      throw new AppError(409, 'Читач із таким номером телефону вже зареєстрований');
    }
    const cat = await this.db.readerCategory.findUnique({ where: { id: input.categoryId } });
    if (!cat) {
      throw new AppError(400, 'Обрана категорія читача не існує');
    }
    const digitsOnly = normalizedPhone.replace(/\D/g, '');
    const rawPin = input.pin?.trim() || digitsOnly.slice(-4) || '1234';
    const pinHash = await bcrypt.hash(rawPin, 10);

    const created = await this.db.reader.create({
      data: {
        fullName: input.fullName.trim(),
        address: input.address.trim(),
        phone: normalizedPhone,
        email: input.email?.trim() || null,
        categoryId: input.categoryId,
        pinHash,
      },
      include: { category: true },
    });
    return this.mapReader(created);
  }

  public async updateReader(
    id: number,
    input: {
      fullName: string;
      address: string;
      phone: string;
      email?: string | null;
      categoryId: number;
      pin?: string;
    }
  ) {
    const existing = await this.db.reader.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Читача не знайдено');
    }
    const normalizedPhone = normalizePhone(input.phone);
    if (normalizedPhone.replace(/\D/g, '').length < 5) {
      throw new AppError(400, 'Вкажіть коректний номер телефону');
    }
    const duplicate = await this.db.reader.findUnique({ where: { phone: normalizedPhone } });
    if (duplicate && duplicate.id !== id) {
      throw new AppError(409, 'Читач із таким номером телефону вже зареєстрований');
    }
    const cat = await this.db.readerCategory.findUnique({ where: { id: input.categoryId } });
    if (!cat) {
      throw new AppError(400, 'Обрана категорія читача не існує');
    }
    const nextPinHash = input.pin?.trim() ? await bcrypt.hash(input.pin.trim(), 10) : undefined;
    const updated = await this.db.reader.update({
      where: { id },
      data: {
        fullName: input.fullName.trim(),
        address: input.address.trim(),
        phone: normalizedPhone,
        email: input.email?.trim() || null,
        categoryId: input.categoryId,
        ...(nextPinHash ? { pinHash: nextPinHash } : {}),
      },
      include: { category: true },
    });
    return this.mapReader(updated);
  }

  public async listLoans(filters: { status?: LoanStatus; readerId?: number }) {
    const loans = await this.db.rentalLoan.findMany({
      where: filters.readerId ? { readerId: filters.readerId } : undefined,
      include: {
        reader: { include: { category: true } },
        bookCopy: { include: { book: true } },
        damages: true,
      },
      orderBy: { id: 'desc' },
    });

    const mapped = loans.map((l) => this.mapLoan(l));
    if (filters.status) {
      return mapped.filter((l) => l.status === filters.status);
    }
    return mapped;
  }

  public async getLoanById(id: number) {
    const loan = await this.db.rentalLoan.findUnique({
      where: { id },
      include: {
        reader: { include: { category: true } },
        bookCopy: { include: { book: true } },
        damages: true,
      },
    });
    if (!loan) {
      throw new AppError(404, 'Угоду прокату не знайдено');
    }
    return this.mapLoan(loan);
  }

  public async issueBook(input: { readerId: number; bookId: number; days: number }) {
    const settings = await this.getSettings();
    if (input.days < 1 || input.days > settings.maxLoanDays) {
      throw new AppError(
        400,
        `Термін прокату повинен становити від 1 до ${settings.maxLoanDays} днів`
      );
    }

    const reader = await this.db.reader.findUnique({
      where: { id: input.readerId },
      include: { category: true },
    });
    if (!reader) {
      throw new AppError(404, 'Читача не знайдено в картотеці');
    }

    const book = await this.db.book.findUnique({
      where: { id: input.bookId },
      include: { copies: { where: { isAvailable: true }, orderBy: { id: 'asc' } } },
    });
    if (!book) {
      throw new AppError(404, 'Книгу не знайдено у фонді');
    }
    const availableCopy = book.copies[0];
    if (!availableCopy) {
      throw new AppError(409, `Усі примірники книги «${book.title}» наразі видані на руки`);
    }

    const issueDate = toUtcDateOnly(new Date());
    const expectedReturnDate = addUtcDays(issueDate, input.days);
    const depositPaid = round2(book.depositAmount);
    const dailyRentalRate = round2(book.dailyRentalRate);
    const discountPercent = round2(reader.category.discountPercent);
    const categoryCodeAtIssue = reader.category.code;

    let createdLoanId: number | null = null;
    let createdLoan: LoanWithRelations;
    try {
      createdLoan = await this.db.$transaction(async (tx) => {
        const updatedCount = await tx.bookCopy.updateMany({
          where: { id: availableCopy.id, isAvailable: true },
          data: { isAvailable: false },
        });
        if (updatedCount.count === 0) {
          throw new AppError(409, 'Обраний примірник щойно було видано іншому читачу');
        }

        const dbLoan = await tx.rentalLoan.create({
          data: {
            readerId: reader.id,
            bookCopyId: availableCopy.id,
            issueDate,
            expectedReturnDate,
            loanState: 'ACTIVE',
            depositPaid,
            dailyRentalRate,
            discountPercent,
            categoryCodeAtIssue,
          },
        });
        createdLoanId = dbLoan.id;

        const domainLoan = new RentalLoan(
          dbLoan.id,
          reader.id,
          availableCopy.id,
          book.title,
          issueDate,
          expectedReturnDate,
          depositPaid,
          'ACTIVE'
        );
        domainLoan.attach(this.ledger);
        domainLoan.attach(this.notificationService);
        domainLoan.markIssued();

        const ledgerRecords = this.ledger.drainPendingTransactions(dbLoan.id);
        for (const rec of ledgerRecords) {
          await tx.financialTransaction.create({
            data: {
              loanId: rec.loanId,
              txType: rec.txType,
              amount: rec.amount,
            },
          });
        }

        const notifs = this.notificationService.drainPendingNotifications(dbLoan.id);
        for (const notif of notifs) {
          await tx.notification.create({
            data: {
              readerId: notif.readerId,
              loanId: notif.loanId,
              type: notif.type,
              message: notif.message,
            },
          });
        }

        return tx.rentalLoan.findUniqueOrThrow({
          where: { id: dbLoan.id },
          include: {
            reader: { include: { category: true } },
            bookCopy: { include: { book: true } },
            damages: true,
          },
        });
      });
    } catch (err) {
      if (createdLoanId !== null) {
        this.ledger.clearPendingTransactions(createdLoanId);
        this.notificationService.clearPendingNotifications(createdLoanId);
      }
      throw err;
    }

    return this.mapLoan(createdLoan);
  }

  private async computeQuoteInternal(
    loan: LoanWithRelations,
    damages: DamageInput[],
    returnDateStr?: string
  ) {
    const settings = await this.getSettings();
    const today = toUtcDateOnly(new Date());
    const returnDate = returnDateStr ? toUtcDateOnly(returnDateStr) : today;
    const issueDay = toUtcDateOnly(loan.issueDate);

    if (returnDate.getTime() < issueDay.getTime()) {
      throw new AppError(400, 'Дата повернення не може передувати даті видачі книги');
    }
    if (returnDate.getTime() > today.getTime()) {
      throw new AppError(400, 'Дата повернення не може бути у майбутньому');
    }

    const rentalDays = Math.max(1, diffUtcDays(issueDay, returnDate));
    const overdueDays = Math.max(0, diffUtcDays(loan.expectedReturnDate, returnDate));

    const hasIssueSnapshot = loan.dailyRentalRate > 0;
    const bookDailyRate = hasIssueSnapshot
      ? loan.dailyRentalRate
      : loan.bookCopy.book.dailyRentalRate;
    const discountPercent = hasIssueSnapshot
      ? loan.discountPercent
      : loan.reader.category.discountPercent;
    const readerCategoryCode = hasIssueSnapshot
      ? loan.categoryCodeAtIssue
      : loan.reader.category.code;

    return this.settlementService.calculateSettlement({
      bookDailyRate,
      depositPaid: loan.depositPaid,
      rentalDays,
      overdueDays,
      overduePenaltyMultiplier: settings.overduePenaltyMultiplier,
      readerCategoryCode,
      discountPercent,
      damages,
    });
  }

  public async quoteLoanReturn(
    loanId: number,
    input: { damages: DamageInput[]; returnDate?: string }
  ): Promise<SettlementDTO> {
    const loan = await this.db.rentalLoan.findUnique({
      where: { id: loanId },
      include: {
        reader: { include: { category: true } },
        bookCopy: { include: { book: true } },
        damages: true,
      },
    });
    if (!loan) {
      throw new AppError(404, 'Угоду прокату не знайдено');
    }
    if (loan.loanState === 'RETURNED') {
      throw new AppError(409, 'Угода прокату вже закрита');
    }

    const { settlement } = await this.computeQuoteInternal(loan, input.damages, input.returnDate);
    return settlement;
  }

  public async returnBook(
    loanId: number,
    input: { damages: DamageInput[]; returnDate?: string }
  ): Promise<{ loan: ReturnType<LibraryFacade['mapLoan']>; settlement: SettlementDTO }> {
    const loan = await this.db.rentalLoan.findUnique({
      where: { id: loanId },
      include: {
        reader: { include: { category: true } },
        bookCopy: { include: { book: true } },
        damages: true,
      },
    });
    if (!loan) {
      throw new AppError(404, 'Угоду прокату не знайдено');
    }
    if (loan.loanState === 'RETURNED') {
      throw new AppError(409, 'Ця книга вже повернена до бібліотеки');
    }

    const returnDate = input.returnDate ? toUtcDateOnly(input.returnDate) : toUtcDateOnly(new Date());
    const { settlement, damageActs } = await this.computeQuoteInternal(
      loan,
      input.damages,
      input.returnDate
    );

    const maxSeverity = input.damages.reduce((m, d) => Math.max(m, d.severityCoef), 0);
    const isLostOrRuined =
      maxSeverity >= 1.0 ||
      input.damages.some(
        (d) =>
          d.damageType === 'LOST_OR_RUINED' ||
          d.damageType.toLowerCase().includes('втрата') ||
          d.damageType.toLowerCase().includes('знищен')
      );
    const nextCondition: ConditionState = isLostOrRuined || maxSeverity >= 0.35
      ? 'DAMAGED'
      : maxSeverity > 0
        ? 'WORN'
        : (loan.bookCopy.conditionState as ConditionState);

    let updatedLoan: LoanWithRelations;
    try {
      updatedLoan = await this.db.$transaction(async (tx) => {
        const claimed = await tx.rentalLoan.updateMany({
          where: { id: loan.id, loanState: { not: 'RETURNED' } },
          data: {
            actualReturnDate: returnDate,
            loanState: 'RETURNED',
            baseRentalCost: settlement.baseRentalCost,
            discountAmount: settlement.discountAmount,
            overdueFine: settlement.overdueFine,
            damageFine: settlement.damageFine,
            finalTotalPaid: settlement.totalPayable,
            depositRefunded: settlement.depositRefundToReader,
          },
        });
        if (claimed.count === 0) {
          throw new AppError(409, 'Ця книга вже повернена до бібліотеки');
        }

        const domainLoan = new RentalLoan(
          loan.id,
          loan.readerId,
          loan.bookCopyId,
          loan.bookCopy.book.title,
          loan.issueDate,
          loan.expectedReturnDate,
          loan.depositPaid,
          loan.loanState as LoanStatus
        );
        domainLoan.attach(this.ledger);
        domainLoan.attach(this.notificationService);

        const finesPaid = round2(settlement.overdueFine + settlement.damageFine);
        try {
          domainLoan.completeReturn(
            settlement.rentAfterDiscount,
            finesPaid,
            settlement.depositRefundToReader
          );
        } catch (err) {
          throw new AppError(409, err instanceof Error ? err.message : 'Неможливо закрити угоду');
        }

        for (const act of damageActs) {
          await tx.damageAct.create({
            data: {
              loanId: loan.id,
              damageType: act.damageType,
              severityCoef: act.severityCoef,
              penaltyAmount: act.penaltyAmount,
            },
          });
        }

        await tx.bookCopy.update({
          where: { id: loan.bookCopyId },
          data: {
            isAvailable: !isLostOrRuined,
            conditionState: nextCondition,
            ...(damageActs.length > 0
              ? { notes: damageActs.map((a) => a.damageType).join('; ') }
              : {}),
          },
        });

        const ledgerRecords = this.ledger.drainPendingTransactions(loan.id);
        for (const rec of ledgerRecords) {
          await tx.financialTransaction.create({
            data: {
              loanId: rec.loanId,
              txType: rec.txType,
              amount: rec.amount,
            },
          });
        }

        const notifs = this.notificationService.drainPendingNotifications(loan.id);
        for (const notif of notifs) {
          await tx.notification.create({
            data: {
              readerId: notif.readerId,
              loanId: notif.loanId,
              type: notif.type,
              message: notif.message,
            },
          });
        }

        return tx.rentalLoan.findUniqueOrThrow({
          where: { id: loan.id },
          include: {
            reader: { include: { category: true } },
            bookCopy: { include: { book: true } },
            damages: true,
          },
        });
      });
    } catch (err) {
      this.ledger.clearPendingTransactions(loan.id);
      this.notificationService.clearPendingNotifications(loan.id);
      throw err;
    }

    return {
      loan: this.mapLoan(updatedLoan, returnDate),
      settlement,
    };
  }

  public async checkOverdueLoans(now: Date = new Date()): Promise<{ updated: number }> {
    const activeLoans = await this.db.rentalLoan.findMany({
      where: { loanState: 'ACTIVE' },
      include: {
        bookCopy: { include: { book: true } },
      },
    });

    let updatedCount = 0;

    for (const loan of activeLoans) {
      const domainLoan = new RentalLoan(
        loan.id,
        loan.readerId,
        loan.bookCopyId,
        loan.bookCopy.book.title,
        loan.issueDate,
        loan.expectedReturnDate,
        loan.depositPaid,
        'ACTIVE'
      );
      domainLoan.attach(this.notificationService);

      if (domainLoan.checkOverdueStatus(now)) {
        try {
          await this.db.$transaction(async (tx) => {
            await tx.rentalLoan.update({
              where: { id: loan.id },
              data: { loanState: 'OVERDUE' },
            });
            const notifs = this.notificationService.drainPendingNotifications(loan.id);
            for (const notif of notifs) {
              await tx.notification.create({
                data: {
                  readerId: notif.readerId,
                  loanId: notif.loanId,
                  type: notif.type,
                  message: notif.message,
                },
              });
            }
          });
        } catch (err) {
          this.notificationService.clearPendingNotifications(loan.id);
          throw err;
        }
        updatedCount += 1;
      }
    }

    return { updated: updatedCount };
  }

  public async getInventoryReport(): Promise<ReportDTO> {
    const books = await this.db.book.findMany({
      include: { copies: true },
      orderBy: { id: 'asc' },
    });
    const items: InventoryBookItem[] = books.map((b) => this.mapBook(b));
    const builder = new InventoryReportBuilder(items, getAnalyticsEngineName());
    return this.reportDirector.construct(builder);
  }

  public async getOverdueReport(): Promise<ReportDTO> {
    const settings = await this.getSettings();
    const today = toUtcDateOnly(new Date());
    const openLoans = await this.db.rentalLoan.findMany({
      where: { loanState: { in: ['ACTIVE', 'OVERDUE'] } },
      include: {
        reader: true,
        bookCopy: { include: { book: true } },
      },
      orderBy: { expectedReturnDate: 'asc' },
    });

    const engine = getAnalyticsEngineName();
    const analytics = analyzeOverduePortfolio(
      openLoans.map((l) => ({
        loan_id: l.id,
        days_elapsed: Math.max(1, diffUtcDays(l.issueDate, today)),
        allowed_days: Math.max(1, diffUtcDays(l.issueDate, l.expectedReturnDate)),
        daily_rate: l.dailyRentalRate > 0 ? l.dailyRentalRate : l.bookCopy.book.dailyRentalRate,
        deposit_paid: l.depositPaid,
        penalty_multiplier: settings.overduePenaltyMultiplier,
      }))
    );

    const items: IssuedLoanItem[] = openLoans.map((l) => {
      const overdueDays = Math.max(0, diffUtcDays(l.expectedReturnDate, today));
      const dailyRate = l.dailyRentalRate > 0 ? l.dailyRentalRate : l.bookCopy.book.dailyRentalRate;
      const projectedFine = round2(
        overdueDays * dailyRate * settings.overduePenaltyMultiplier
      );
      return {
        id: l.id,
        readerName: l.reader.fullName,
        readerPhone: l.reader.phone,
        bookTitle: l.bookCopy.book.title,
        inventoryCode: l.bookCopy.inventoryCode,
        issueDate: formatDateOnly(l.issueDate),
        expectedReturnDate: formatDateOnly(l.expectedReturnDate),
        status: overdueDays > 0 ? 'OVERDUE' : l.loanState,
        overdueDays,
        depositPaid: round2(l.depositPaid),
        projectedOverdueFine: projectedFine,
      };
    });

    const builder = new OverdueBooksReportBuilder(items, analytics, engine);
    return this.reportDirector.construct(builder);
  }

  public async getFinanceReport(): Promise<ReportDTO> {
    const [transactions, activeLoansCount, returnedLoansCount] = await Promise.all([
      this.db.financialTransaction.findMany({
        include: { loan: { select: { loanState: true } } },
      }),
      this.db.rentalLoan.count({ where: { loanState: { in: ['ACTIVE', 'OVERDUE'] } } }),
      this.db.rentalLoan.count({ where: { loanState: 'RETURNED' } }),
    ]);

    const engine = getAnalyticsEngineName();
    const analytics = calculateFinancialSummary(
      transactions.map((t) => ({
        tx_type: t.txType,
        amount: t.amount,
        loan_is_active: t.loan.loanState !== 'RETURNED',
      }))
    );

    this.ledger.syncFromTotals(
      analytics.active_deposits_held,
      analytics.total_rental_revenue,
      analytics.total_fines_collected
    );

    const builder = new FinancialStateReportBuilder(
      analytics,
      {
        depositsInCount: transactions.filter((t) => t.txType === 'DEPOSIT_IN').length,
        rentPaymentsCount: transactions.filter((t) => t.txType === 'RENT_PAYMENT').length,
        finesCount: transactions.filter((t) => t.txType === 'FINE_PAYMENT').length,
        refundsCount: transactions.filter((t) => t.txType === 'DEPOSIT_REFUND').length,
        totalReturnedLoans: returnedLoansCount,
        totalActiveLoans: activeLoansCount,
      },
      engine
    );

    return this.reportDirector.construct(builder);
  }

  public async getDashboardStats() {
    const today = toUtcDateOnly(new Date());
    const [booksCount, copiesCount, availableCopies, readersCount, openLoans, revenueAgg] =
      await Promise.all([
        this.db.book.count(),
        this.db.bookCopy.count(),
        this.db.bookCopy.count({ where: { isAvailable: true } }),
        this.db.reader.count(),
        this.db.rentalLoan.findMany({
          where: { loanState: { in: ['ACTIVE', 'OVERDUE'] } },
          select: { loanState: true, expectedReturnDate: true, depositPaid: true },
        }),
        this.db.financialTransaction.aggregate({
          where: { txType: { in: ['RENT_PAYMENT', 'FINE_PAYMENT'] } },
          _sum: { amount: true },
        }),
      ]);

    let overdueLoans = 0;
    let depositsHeld = 0;
    for (const loan of openLoans) {
      depositsHeld += loan.depositPaid;
      if (loan.loanState === 'OVERDUE' || diffUtcDays(loan.expectedReturnDate, today) > 0) {
        overdueLoans += 1;
      }
    }

    return {
      booksCount,
      copiesCount,
      availableCopies,
      readersCount,
      activeLoans: openLoans.length,
      overdueLoans,
      depositsHeld: round2(depositsHeld),
      revenueTotal: round2(revenueAgg._sum.amount ?? 0),
    };
  }

  public async listTransactions(limit = 50) {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const rows = await this.db.financialTransaction.findMany({
      take: safeLimit,
      orderBy: { id: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      loanId: r.loanId,
      txType: r.txType,
      amount: round2(r.amount),
      createdAt: r.createdAt.toISOString(),
    }));
  }

  public async getReaderCabinet(readerId: number) {
    const reader = await this.db.reader.findUnique({
      where: { id: readerId },
      include: {
        category: true,
        loans: {
          include: {
            reader: { include: { category: true } },
            bookCopy: { include: { book: true } },
            damages: true,
          },
          orderBy: { id: 'desc' },
        },
        notifications: {
          orderBy: { id: 'desc' },
          take: 50,
        },
      },
    });
    if (!reader) {
      throw new AppError(404, 'Читача не знайдено');
    }

    const mappedLoans = reader.loans.map((l) => this.mapLoan(l));
    const activeLoans = mappedLoans.filter((l) => l.status !== 'RETURNED');
    const history = mappedLoans.filter((l) => l.status === 'RETURNED');
    const depositsHeld = round2(activeLoans.reduce((sum, l) => sum + l.depositPaid, 0));

    return {
      reader: this.mapReader(reader),
      activeLoans,
      history,
      depositsHeld,
      notifications: reader.notifications.map((n) => ({
        id: n.id,
        type: n.type as 'ISSUED' | 'OVERDUE' | 'RETURNED',
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
    };
  }

  public async markReaderNotificationsRead(readerId: number): Promise<{ updated: number }> {
    const res = await this.db.notification.updateMany({
      where: { readerId, isRead: false },
      data: { isRead: true },
    });
    return { updated: res.count };
  }
}
