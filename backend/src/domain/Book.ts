import { ConditionState, ValueTier, round2 } from './types';

export class BookCopyEntity {
  constructor(
    public readonly id: number,
    public readonly bookId: number,
    public readonly inventoryCode: string,
    public isAvailable: boolean,
    public conditionState: ConditionState,
    public notes: string | null = null
  ) {}

  public markIssued(): void {
    if (!this.isAvailable) {
      throw new Error(`Примірник ${this.inventoryCode} уже виданий на руки`);
    }
    this.isAvailable = false;
  }

  public markReturned(condition: ConditionState, notes: string | null = null): void {
    this.isAvailable = true;
    this.conditionState = condition;
    if (notes !== null) {
      this.notes = notes;
    }
  }
}

export class BookEntity {
  constructor(
    public readonly id: number,
    public readonly title: string,
    public readonly author: string,
    public readonly genre: string,
    public readonly valueTier: ValueTier,
    public readonly depositAmount: number,
    public readonly dailyRentalRate: number,
    public readonly copies: BookCopyEntity[] = []
  ) {}

  public getAvailableCopies(): BookCopyEntity[] {
    return this.copies.filter((c) => c.isAvailable);
  }

  public calculateBaseRent(days: number): number {
    return round2(this.dailyRentalRate * Math.max(1, days));
  }
}
