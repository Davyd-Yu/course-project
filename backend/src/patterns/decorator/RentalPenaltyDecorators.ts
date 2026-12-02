import { DamageActEntity } from '../../domain/DamageAct';
import { round2 } from '../../domain/types';
import { IDiscountStrategy } from '../strategy/IDiscountStrategy';
import { IRentalCostComponent } from './IRentalCostComponent';

/**
 * Конкретний компонент: базова вартість прокату за тарифом книги, терміном та знижкою читача.
 */
export class BaseDurationRentalCost implements IRentalCostComponent {
  public readonly effectiveDays: number;

  constructor(
    private readonly bookDailyRate: number,
    rentalDays: number,
    private readonly discountStrategy: IDiscountStrategy
  ) {
    this.effectiveDays = Math.max(1, rentalDays);
  }

  public getRawCost(): number {
    return round2(this.bookDailyRate * this.effectiveDays);
  }

  public getDiscountAmount(): number {
    return round2(this.getRawCost() - this.getCost());
  }

  public getCost(): number {
    return this.discountStrategy.applyDiscount(this.getRawCost());
  }

  public getBreakdownDescription(): string {
    return this.getBreakdownLines().join(' + ');
  }

  public getBreakdownLines(): string[] {
    const raw = this.getRawCost();
    const afterDiscount = this.getCost();
    const pct = this.discountStrategy.getDiscountPercent();
    const baseLine = `Базовий прокат (${this.effectiveDays} дн. × ${this.bookDailyRate.toFixed(2)} грн): ${raw.toFixed(2)} грн`;
    if (pct > 0) {
      const disc = this.getDiscountAmount();
      return [
        baseLine,
        `Знижка категорії читача (${pct}%): −${disc.toFixed(2)} грн (до сплати за прокат: ${afterDiscount.toFixed(2)} грн)`,
      ];
    }
    return [baseLine];
  }
}

/**
 * [GoF #4: Decorator — Abstract Decorator]
 * Абстрактна обгортка для динамічного накладання штрафів поверх базової вартості прокату.
 */
export abstract class RentalPenaltyDecorator implements IRentalCostComponent {
  constructor(protected readonly wrappedComponent: IRentalCostComponent) {}

  public getCost(): number {
    return this.wrappedComponent.getCost();
  }

  public getBreakdownDescription(): string {
    return this.getBreakdownLines().join(' + ');
  }

  public getBreakdownLines(): string[] {
    return this.wrappedComponent.getBreakdownLines();
  }
}

/**
 * Декоратор пені за прострочення очікуваної дати повернення книги.
 */
export class OverdueDaysFineDecorator extends RentalPenaltyDecorator {
  private readonly fineAmount: number;

  constructor(
    wrappedComponent: IRentalCostComponent,
    private readonly overdueDays: number,
    private readonly dailyPenaltyRate: number
  ) {
    super(wrappedComponent);
    this.fineAmount = round2(Math.max(0, overdueDays) * dailyPenaltyRate);
  }

  public getFineAmount(): number {
    return this.fineAmount;
  }

  public override getCost(): number {
    return round2(super.getCost() + this.fineAmount);
  }

  public override getBreakdownLines(): string[] {
    return [
      ...super.getBreakdownLines(),
      `Пеня за прострочення (${this.overdueDays} дн. × ${this.dailyPenaltyRate.toFixed(2)} грн): +${this.fineAmount.toFixed(2)} грн`,
    ];
  }
}

/**
 * Декоратор штрафів за завдану книзі шкоду (акти пошкоджень).
 */
export class BookDamageFineDecorator extends RentalPenaltyDecorator {
  private readonly damageTotal: number;
  private readonly wasCapped: boolean;

  constructor(
    wrappedComponent: IRentalCostComponent,
    private readonly damages: DamageActEntity[],
    maxDamageCap?: number
  ) {
    super(wrappedComponent);
    const rawDamageTotal = round2(damages.reduce((sum, d) => sum + d.penaltyAmount, 0));
    if (maxDamageCap !== undefined) {
      this.damageTotal = round2(Math.min(rawDamageTotal, Math.max(0, maxDamageCap)));
      this.wasCapped = rawDamageTotal > this.damageTotal;
    } else {
      this.damageTotal = rawDamageTotal;
      this.wasCapped = false;
    }
  }

  public getFineAmount(): number {
    return this.damageTotal;
  }

  public override getCost(): number {
    return round2(super.getCost() + this.damageTotal);
  }

  public override getBreakdownLines(): string[] {
    const details = this.damages
      .map((d) => `${d.damageType}: ${d.penaltyAmount.toFixed(2)} грн`)
      .join('; ');
    const capNote = this.wasCapped
      ? ` (обмежено розміром застави ${this.damageTotal.toFixed(2)} грн)`
      : '';
    return [
      ...super.getBreakdownLines(),
      `Штраф за пошкодження (${details})${capNote}: +${this.damageTotal.toFixed(2)} грн`,
    ];
  }
}
