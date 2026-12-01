import { round2 } from './types';

export class DamageActEntity {
  public readonly penaltyAmount: number;

  constructor(
    public readonly damageType: string,
    public readonly severityCoef: number,
    bookDepositAmount: number
  ) {
    this.penaltyAmount = DamageActEntity.evaluateDamage(bookDepositAmount, severityCoef);
  }

  public static evaluateDamage(bookDepositAmount: number, severityCoef: number): number {
    const clampedCoef = Math.max(0.01, Math.min(1.0, severityCoef));
    return round2(bookDepositAmount * clampedCoef);
  }
}
