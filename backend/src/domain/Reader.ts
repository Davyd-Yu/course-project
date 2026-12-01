export class ReaderEntity {
  constructor(
    public readonly id: number,
    public readonly fullName: string,
    public readonly address: string,
    public readonly phone: string,
    public readonly email: string | null,
    public readonly categoryCode: string,
    public readonly categoryName: string,
    public readonly discountPercent: number
  ) {}
}
