import { NotificationType } from '../../domain/types';

export interface RentalLoanContext {
  id: number;
  readerId: number;
  bookCopyId: number;
  bookTitle: string;
  issueDate: Date;
  expectedReturnDate: Date;
  depositPaid: number;
  rentPaid: number;
  finesPaid: number;
  depositRefunded: number;
}

export interface IRentalObserver {
  update(loan: RentalLoanContext, event: NotificationType): void;
}

export interface IRentalSubject {
  attach(observer: IRentalObserver): void;
  detach(observer: IRentalObserver): void;
  notifyObservers(event: NotificationType): void;
}
