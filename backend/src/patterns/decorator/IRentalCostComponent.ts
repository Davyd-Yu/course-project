/**
 * [GoF #4: Decorator — Component]
 * Базовий компонент калькуляції вартості прокату книги.
 */
export interface IRentalCostComponent {
  getCost(): number;
  getBreakdownDescription(): string;
  getBreakdownLines(): string[];
}
