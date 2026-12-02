import { NotificationType, formatDateOnly } from '../../domain/types';
import { IRentalObserver, RentalLoanContext } from './IRentalObserver';

export interface PendingNotificationRecord {
  readerId: number;
  loanId: number;
  type: NotificationType;
  message: string;
}

/**
 * [GoF #6: Observer — Concrete Observer]
 * Формує персональні сповіщення для читача при видачі, простроченні чи поверненні книги.
 */
export class ReaderNotificationService implements IRentalObserver {
  private pendingNotifications: PendingNotificationRecord[] = [];

  public update(loan: RentalLoanContext, event: NotificationType): void {
    const expectedDate = formatDateOnly(loan.expectedReturnDate);
    let message = '';

    if (event === 'ISSUED') {
      message = `Книгу «${loan.bookTitle}» видано напрокат. Внесено заставу ${loan.depositPaid.toFixed(2)} грн. Очікувана дата повернення: ${expectedDate}.`;
    } else if (event === 'OVERDUE') {
      message = `Увага! Прострочено термін повернення книги «${loan.bookTitle}» (очікувалась до ${expectedDate}). Нараховується щоденна пеня.`;
    } else if (event === 'RETURNED') {
      const total = (loan.rentPaid + loan.finesPaid).toFixed(2);
      message = `Книгу «${loan.bookTitle}» повернено. Нараховано за прокат та штрафи: ${total} грн, повернено застави: ${loan.depositRefunded.toFixed(2)} грн.`;
    }

    if (message) {
      this.pendingNotifications.push({
        readerId: loan.readerId,
        loanId: loan.id,
        type: event,
        message,
      });
    }
  }

  public drainPendingNotifications(loanId: number): PendingNotificationRecord[] {
    const matched = this.pendingNotifications.filter((n) => n.loanId === loanId);
    this.pendingNotifications = this.pendingNotifications.filter((n) => n.loanId !== loanId);
    return matched;
  }

  public clearPendingNotifications(loanId: number): void {
    this.pendingNotifications = this.pendingNotifications.filter((n) => n.loanId !== loanId);
  }
}
