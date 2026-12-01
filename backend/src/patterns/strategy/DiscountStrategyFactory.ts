import { ReaderCategoryCode } from '../../domain/types';
import {
  CustomDiscountStrategy,
  IDiscountStrategy,
  PrivilegeDiscountStrategy,
  RegularReaderStrategy,
  StudentDiscountStrategy,
} from './IDiscountStrategy';

/**
 * [GoF #3: Factory Method + стик зі Strategy]
 * Інкапсулює вибір та створення конкретної стратегії знижки за кодом категорії читача
 * (або динамічним відсотком з налаштувань БД).
 */
export class DiscountStrategyFactory {
  public static createStrategy(categoryCode: string, configuredPercent?: number): IDiscountStrategy {
    const normalized = categoryCode.trim().toUpperCase();

    if (configuredPercent !== undefined) {
      if (normalized === ReaderCategoryCode.REGULAR && configuredPercent === 0) {
        return new RegularReaderStrategy();
      }
      if (normalized === ReaderCategoryCode.STUDENT && configuredPercent === 15) {
        return new StudentDiscountStrategy();
      }
      if (normalized === ReaderCategoryCode.PRIVILEGED && configuredPercent === 25) {
        return new PrivilegeDiscountStrategy();
      }
      return new CustomDiscountStrategy(configuredPercent);
    }

    switch (normalized) {
      case ReaderCategoryCode.STUDENT:
        return new StudentDiscountStrategy();
      case ReaderCategoryCode.PRIVILEGED:
        return new PrivilegeDiscountStrategy();
      case ReaderCategoryCode.REGULAR:
      default:
        return new RegularReaderStrategy();
    }
  }
}
