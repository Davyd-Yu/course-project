import { PrismaClient } from '@prisma/client';

/**
 * [GoF #1: Singleton]
 * Гарантує єдиний екземпляр підключення до бази даних (PrismaClient) у межах усього бекенду.
 */
export class DatabaseConnection {
  private static instance: DatabaseConnection | null = null;
  private readonly prisma: PrismaClient;

  private constructor() {
    this.prisma = new PrismaClient();
  }

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public getClient(): PrismaClient {
    return this.prisma;
  }

  public async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
