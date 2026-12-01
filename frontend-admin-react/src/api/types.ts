export type StaffRole = 'ADMIN' | 'LIBRARIAN';
export type ValueTier = 'STANDARD' | 'VALUABLE' | 'RARE';
export type ConditionState = 'GOOD' | 'WORN' | 'DAMAGED';
export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED';

export interface StaffUser {
  id: number;
  username: string;
  fullName: string;
  role: StaffRole;
}

export interface ReaderCategory {
  id: number;
  code: string;
  name: string;
  discountPercent: number;
  description: string | null;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  genre: string;
  valueTier: ValueTier;
  depositAmount: number;
  dailyRentalRate: number;
  totalCopies: number;
  availableCopies: number;
}

export interface BookCopy {
  id: number;
  bookId: number;
  inventoryCode: string;
  isAvailable: boolean;
  conditionState: ConditionState;
  notes: string | null;
}

export interface BookDetail extends Book {
  copies: BookCopy[];
}

export interface Reader {
  id: number;
  fullName: string;
  address: string;
  phone: string;
  email: string | null;
  registeredAt: string;
  category: ReaderCategory;
}

export interface DamageAct {
  id: number;
  damageType: string;
  severityCoef: number;
  penaltyAmount: number;
  recordedAt: string;
}

export interface DamageInput {
  damageType: string;
  severityCoef: number;
}

export interface DamagePreset {
  code: string;
  name: string;
  severityCoef: number;
}

export interface Loan {
  id: number;
  status: LoanStatus;
  issueDate: string;
  expectedReturnDate: string;
  actualReturnDate: string | null;
  depositPaid: number;
  baseRentalCost: number;
  discountAmount: number;
  overdueFine: number;
  damageFine: number;
  finalTotalPaid: number;
  depositRefunded: number;
  overdueDays: number;
  reader: {
    id: number;
    fullName: string;
    phone: string;
    categoryName: string;
  };
  book: {
    id: number;
    title: string;
    author: string;
  };
  copy: {
    id: number;
    inventoryCode: string;
  };
  damages: DamageAct[];
}

export interface ReaderDetail extends Reader {
  loans: Loan[];
}

export interface Settlement {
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

export interface Report {
  type: 'inventory' | 'overdue' | 'finance';
  title: string;
  generatedAt: string;
  engine: 'rust-wasm' | 'typescript';
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | boolean | null>[];
  summary: { label: string; value: number | string; unit?: string }[];
}

export interface DashboardStats {
  booksCount: number;
  copiesCount: number;
  availableCopies: number;
  readersCount: number;
  activeLoans: number;
  overdueLoans: number;
  depositsHeld: number;
  revenueTotal: number;
}

export interface Settings {
  overduePenaltyMultiplier: number;
  maxLoanDays: number;
  defaultLoanDays: number;
}

export interface FinancialTransactionItem {
  id: number;
  loanId: number;
  txType: string;
  amount: number;
  createdAt: string;
}
