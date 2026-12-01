import { LoanStatus, NotificationType, toUtcDateOnly } from '../../domain/types';
import { IRentalObserver, IRentalSubject, RentalLoanContext } from '../observer/IRentalObserver';

/**
 * [GoF #5: State]
 * Інтерфейс стану договору прокату книги.
 */
export interface IRentalState {
  getStatusName(): LoanStatus;
  checkOverdue(loan: RentalLoan, currentDate: Date): boolean;
  closeLoan(loan: RentalLoan, rentPaid: number, finesPaid: number, depositRefunded: number): void;
}

export class ActiveLoanState implements IRentalState {
  public getStatusName(): LoanStatus {
    return 'ACTIVE';
  }

  public checkOverdue(loan: RentalLoan, currentDate: Date): boolean {
    if (toUtcDateOnly(currentDate).getTime() > toUtcDateOnly(loan.expectedReturnDate).getTime()) {
      loan.setState(new OverdueLoanState());
      loan.notifyObservers('OVERDUE');
      return true;
    }
    return false;
  }

  public closeLoan(
    loan: RentalLoan,
    rentPaid: number,
    finesPaid: number,
    depositRefunded: number
  ): void {
    loan.rentPaid = rentPaid;
    loan.finesPaid = finesPaid;
    loan.depositRefunded = depositRefunded;
    loan.setState(new ReturnedLoanState());
    loan.notifyObservers('RETURNED');
  }
}

export class OverdueLoanState implements IRentalState {
  public getStatusName(): LoanStatus {
    return 'OVERDUE';
  }

  public checkOverdue(): boolean {
    return false;
  }

  public closeLoan(
    loan: RentalLoan,
    rentPaid: number,
    finesPaid: number,
    depositRefunded: number
  ): void {
    loan.rentPaid = rentPaid;
    loan.finesPaid = finesPaid;
    loan.depositRefunded = depositRefunded;
    loan.setState(new ReturnedLoanState());
    loan.notifyObservers('RETURNED');
  }
}

export class ReturnedLoanState implements IRentalState {
  public getStatusName(): LoanStatus {
    return 'RETURNED';
  }

  public checkOverdue(): boolean {
    return false;
  }

  public closeLoan(): void {
    throw new Error('Угода прокату вже закрита — книга раніше повернена до бібліотеки');
  }
}

/**
 * [Стик GoF-патернів State + Observer]
 * Контекст договору прокату: делегує переходи станів конкретному IRentalState
 * та сповіщає підписаних спостерігачів (FinancialLedger, ReaderNotificationService).
 */
export class RentalLoan implements IRentalSubject, RentalLoanContext {
  private state: IRentalState;
  private observers: IRentalObserver[] = [];

  public rentPaid = 0;
  public finesPaid = 0;
  public depositRefunded = 0;

  constructor(
    public readonly id: number,
    public readonly readerId: number,
    public readonly bookCopyId: number,
    public readonly bookTitle: string,
    public readonly issueDate: Date,
    public readonly expectedReturnDate: Date,
    public readonly depositPaid: number,
    initialStatus: LoanStatus = 'ACTIVE'
  ) {
    this.state = RentalLoan.stateFromStatus(initialStatus);
  }

  public static stateFromStatus(status: LoanStatus): IRentalState {
    switch (status) {
      case 'OVERDUE':
        return new OverdueLoanState();
      case 'RETURNED':
        return new ReturnedLoanState();
      case 'ACTIVE':
      default:
        return new ActiveLoanState();
    }
  }

  public setState(newState: IRentalState): void {
    this.state = newState;
  }

  public getStatus(): LoanStatus {
    return this.state.getStatusName();
  }

  public attach(observer: IRentalObserver): void {
    if (!this.observers.includes(observer)) {
      this.observers.push(observer);
    }
  }

  public detach(observer: IRentalObserver): void {
    this.observers = this.observers.filter((o) => o !== observer);
  }

  public notifyObservers(event: NotificationType): void {
    for (const observer of this.observers) {
      observer.update(this, event);
    }
  }

  public markIssued(): void {
    this.notifyObservers('ISSUED');
  }

  public checkOverdueStatus(now: Date = new Date()): boolean {
    return this.state.checkOverdue(this, now);
  }

  public completeReturn(rentPaid: number, finesPaid: number, depositRefunded: number): void {
    this.state.closeLoan(this, rentPaid, finesPaid, depositRefunded);
  }
}
