export type ValueTier = 'STANDARD' | 'VALUABLE' | 'RARE';
export type ConditionState = 'GOOD' | 'WORN' | 'DAMAGED';
export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED';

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

export interface NotificationItem {
  id: number;
  type: 'ISSUED' | 'OVERDUE' | 'RETURNED';
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReaderCabinet {
  reader: Reader;
  activeLoans: Loan[];
  history: Loan[];
  depositsHeld: number;
  notifications: NotificationItem[];
}
