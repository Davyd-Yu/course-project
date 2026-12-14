export interface IRentalCostComponent {
  getCost(): number;
  getBreakdownDescription(): string;
  getBreakdownLines(): string[];
}
