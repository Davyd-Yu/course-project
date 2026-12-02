import { DamageActEntity } from '../domain/DamageAct';
import { DamageInput, SettlementDTO, round2 } from '../domain/types';
import { IRentalCostComponent } from '../patterns/decorator/IRentalCostComponent';
import {
  BaseDurationRentalCost,
  BookDamageFineDecorator,
  OverdueDaysFineDecorator,
} from '../patterns/decorator/RentalPenaltyDecorators';
import { DiscountStrategyFactory } from '../patterns/strategy/DiscountStrategyFactory';

export interface SettlementInput {
  bookDailyRate: number;
  depositPaid: number;
  rentalDays: number;
  overdueDays: number;
  overduePenaltyMultiplier: number;
  readerCategoryCode: string;
  discountPercent?: number;
  damages: DamageInput[];
}

export interface SettlementWithActs {
  settlement: SettlementDTO;
  damageActs: DamageActEntity[];
}

/**
 * [Стик GoF-патернів Strategy + Decorator]
 * Комбінує стратегію знижки категорії читача з ланцюжком декораторів штрафів
 * для формування остаточного взаєморозрахунку при поверненні книги.
 */
export class RentalSettlementService {
  public calculateSettlement(input: SettlementInput): SettlementWithActs {
    const strategy = DiscountStrategyFactory.createStrategy(
      input.readerCategoryCode,
      input.discountPercent
    );

    const rentalDays = Math.max(1, input.rentalDays);
    const overdueDays = Math.max(0, input.overdueDays);

    const baseComponent = new BaseDurationRentalCost(input.bookDailyRate, rentalDays, strategy);
    const baseRentalCost = baseComponent.getRawCost();
    const rentAfterDiscount = baseComponent.getCost();
    const discountAmount = baseComponent.getDiscountAmount();

    let costComponent: IRentalCostComponent = baseComponent;

    let overdueFine = 0;
    if (overdueDays > 0) {
      const dailyPenaltyRate = round2(input.bookDailyRate * input.overduePenaltyMultiplier);
      const overdueDecorator = new OverdueDaysFineDecorator(
        costComponent,
        overdueDays,
        dailyPenaltyRate
      );
      overdueFine = overdueDecorator.getFineAmount();
      costComponent = overdueDecorator;
    }

    const damageActs = input.damages.map(
      (d) => new DamageActEntity(d.damageType, d.severityCoef, input.depositPaid)
    );

    let damageFine = 0;
    if (damageActs.length > 0) {
      const damageDecorator = new BookDamageFineDecorator(
        costComponent,
        damageActs,
        input.depositPaid
      );
      damageFine = damageDecorator.getFineAmount();
      costComponent = damageDecorator;
    }

    const totalPayable = costComponent.getCost();
    const diff = round2(input.depositPaid - totalPayable);

    const settlement: SettlementDTO = {
      rentalDays,
      overdueDays,
      baseRentalCost,
      discountPercent: strategy.getDiscountPercent(),
      discountAmount,
      rentAfterDiscount,
      overdueFine,
      damageFine,
      totalPayable,
      depositPaid: round2(input.depositPaid),
      depositRefundToReader: diff >= 0 ? diff : 0,
      additionalPaymentRequired: diff < 0 ? Math.abs(diff) : 0,
      breakdown: costComponent.getBreakdownLines(),
    };

    return { settlement, damageActs };
  }
}
