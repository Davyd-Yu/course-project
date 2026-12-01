import { round2 } from '../../domain/types';

/**
 * [GoF #2: Strategy]
 * Інтерфейс алгоритму розрахунку знижки залежно від категорії читача.
 */
export interface IDiscountStrategy {
  applyDiscount(baseCost: number): number;
  getDiscountPercent(): number;
}

export class RegularReaderStrategy implements IDiscountStrategy {
  public applyDiscount(baseCost: number): number {
    return round2(baseCost);
  }

  public getDiscountPercent(): number {
    return 0;
  }
}

export class StudentDiscountStrategy implements IDiscountStrategy {
  public applyDiscount(baseCost: number): number {
    return round2(baseCost * 0.85);
  }

  public getDiscountPercent(): number {
    return 15;
  }
}

export class PrivilegeDiscountStrategy implements IDiscountStrategy {
  public applyDiscount(baseCost: number): number {
    return round2(baseCost * 0.75);
  }

  public getDiscountPercent(): number {
    return 25;
  }
}

export class CustomDiscountStrategy implements IDiscountStrategy {
  private readonly clampedPercent: number;

  constructor(discountPercent: number) {
    this.clampedPercent = Math.max(0, Math.min(100, round2(discountPercent)));
  }

  public applyDiscount(baseCost: number): number {
    return round2(baseCost * (1 - this.clampedPercent / 100));
  }

  public getDiscountPercent(): number {
    return this.clampedPercent;
  }
}
