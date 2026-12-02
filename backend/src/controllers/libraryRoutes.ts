import { Router } from 'express';
import { z } from 'zod';
import { getAnalyticsEngineName } from '../analytics/analyticsEngine';
import { LoanStatus } from '../domain/types';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middleware/auth';
import { AppError } from '../middleware/errors';
import { LibraryFacade } from '../patterns/facade/LibraryFacade';

const router = Router();
const facade = LibraryFacade.getInstance();

function parseId(raw: string | string[] | undefined): number {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(val);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Некоректний числовий ідентифікатор');
  }
  return id;
}

const valueTierEnum = z.enum(['STANDARD', 'VALUABLE', 'RARE']);

const createBookSchema = z.object({
  title: z.string().min(1, 'Вкажіть назву книги'),
  author: z.string().min(1, 'Вкажіть автора'),
  genre: z.string().min(1, 'Вкажіть жанр'),
  valueTier: valueTierEnum.default('STANDARD'),
  depositAmount: z.number().positive('Заставна вартість має бути більшою за 0'),
  dailyRentalRate: z.number().positive('Тариф прокату має бути більшим за 0'),
  copiesCount: z.number().int().min(1, 'Мінімум 1 примірник').max(100),
});

const updateBookSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  genre: z.string().min(1),
  valueTier: valueTierEnum,
  depositAmount: z.number().positive(),
  dailyRentalRate: z.number().positive(),
});

const addCopiesSchema = z.object({
  count: z.number().int().min(1).max(50),
});

const readerSchema = z.object({
  fullName: z.string().min(2, 'Вкажіть ПІБ читача'),
  address: z.string().min(3, 'Вкажіть адресу'),
  phone: z.string().min(5, 'Вкажіть телефон'),
  email: z.string().email('Некоректний e-mail').nullable().optional().or(z.literal('')),
  categoryId: z.number().int().positive(),
  pin: z
    .string()
    .min(4, 'PIN-код має містити мінімум 4 символи')
    .max(32)
    .optional()
    .or(z.literal('')),
});

const issueLoanSchema = z.object({
  readerId: z.number().int().positive(),
  bookId: z.number().int().positive(),
  days: z.number().int().min(1),
});

const damageInputSchema = z.object({
  damageType: z.string().min(1, 'Опишіть пошкодження'),
  severityCoef: z.number().min(0.01).max(1.0),
});

const returnLoanSchema = z.object({
  damages: z.array(damageInputSchema).default([]),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const createCategorySchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(2),
  discountPercent: z.number().min(0).max(100),
  description: z.string().nullable().optional(),
});

const updateCategorySchema = z.object({
  name: z.string().min(2),
  discountPercent: z.number().min(0).max(100),
  description: z.string().nullable().optional(),
});

const updateSettingsSchema = z.object({
  overduePenaltyMultiplier: z.number().min(1).max(10).optional(),
  maxLoanDays: z.number().int().min(1).max(365).optional(),
  defaultLoanDays: z.number().int().min(1).max(365).optional(),
});

// ================= ПУБЛІЧНІ МАРШРУТИ =================

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    analyticsEngine: getAnalyticsEngineName(),
  });
});

router.get('/books', async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
  const author = typeof req.query.author === 'string' ? req.query.author : undefined;
  const onlyAvailable = req.query.onlyAvailable === 'true';

  const books = await facade.listBooks({ search, genre, author, onlyAvailable });
  res.json(books);
});

router.get('/books/:id', async (req, res) => {
  const book = await facade.getBookById(parseId(req.params.id));
  res.json(book);
});

router.get('/genres', async (_req, res) => {
  res.json(await facade.listGenres());
});

router.get('/categories', async (_req, res) => {
  res.json(await facade.listCategories());
});

router.get('/damage-types', (_req, res) => {
  res.json(facade.getDamageTypes());
});

// ================= ПЕРСОНАЛ (LIBRARIAN, ADMIN) =================

router.get('/dashboard', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (_req, res) => {
  res.json(await facade.getDashboardStats());
});

router.get('/readers', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  res.json(await facade.listReaders(search));
});

router.get('/readers/:id', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  res.json(await facade.getReaderById(parseId(req.params.id)));
});

router.post('/readers', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const parsed = readerSchema.parse(req.body);
  const reader = await facade.createReader({
    ...parsed,
    email: parsed.email || null,
    pin: parsed.pin || undefined,
  });
  res.status(201).json(reader);
});

router.put('/readers/:id', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const parsed = readerSchema.parse(req.body);
  const reader = await facade.updateReader(parseId(req.params.id), {
    ...parsed,
    email: parsed.email || null,
    pin: parsed.pin || undefined,
  });
  res.json(reader);
});

router.get('/loans', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const statusRaw = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
  const status =
    statusRaw === 'ACTIVE' || statusRaw === 'OVERDUE' || statusRaw === 'RETURNED'
      ? (statusRaw as LoanStatus)
      : undefined;
  const readerId =
    typeof req.query.readerId === 'string' && req.query.readerId
      ? parseId(req.query.readerId)
      : undefined;

  res.json(await facade.listLoans({ status, readerId }));
});

router.get('/loans/:id', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  res.json(await facade.getLoanById(parseId(req.params.id)));
});

router.post('/loans', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const parsed = issueLoanSchema.parse(req.body);
  const loan = await facade.issueBook(parsed);
  res.status(201).json(loan);
});

router.post('/loans/check-overdue', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (_req, res) => {
  res.json(await facade.checkOverdueLoans());
});

router.post('/loans/:id/quote', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const parsed = returnLoanSchema.parse(req.body ?? {});
  res.json(await facade.quoteLoanReturn(parseId(req.params.id), parsed));
});

router.post('/loans/:id/return', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (req, res) => {
  const parsed = returnLoanSchema.parse(req.body ?? {});
  res.json(await facade.returnBook(parseId(req.params.id), parsed));
});

router.get('/reports/inventory', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (_req, res) => {
  res.json(await facade.getInventoryReport());
});

router.get('/reports/overdue', requireAuth, requireRoles('LIBRARIAN', 'ADMIN'), async (_req, res) => {
  res.json(await facade.getOverdueReport());
});

// ================= АДМІНІСТРАТОР (ADMIN) =================

router.post('/books', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = createBookSchema.parse(req.body);
  res.status(201).json(await facade.createBook(parsed));
});

router.put('/books/:id', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = updateBookSchema.parse(req.body);
  res.json(await facade.updateBook(parseId(req.params.id), parsed));
});

router.delete('/books/:id', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  await facade.deleteBook(parseId(req.params.id));
  res.status(204).send();
});

router.post('/books/:id/copies', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = addCopiesSchema.parse(req.body);
  res.status(201).json(await facade.addBookCopies(parseId(req.params.id), parsed.count));
});

router.post('/categories', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = createCategorySchema.parse(req.body);
  res.status(201).json(await facade.createCategory(parsed));
});

router.put('/categories/:id', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = updateCategorySchema.parse(req.body);
  res.json(await facade.updateCategory(parseId(req.params.id), parsed));
});

router.get('/settings', requireAuth, requireRoles('ADMIN', 'LIBRARIAN'), async (_req, res) => {
  res.json(await facade.getSettings());
});

router.put('/settings', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const parsed = updateSettingsSchema.parse(req.body);
  res.json(await facade.updateSettings(parsed));
});

router.get('/reports/finance', requireAuth, requireRoles('ADMIN'), async (_req, res) => {
  res.json(await facade.getFinanceReport());
});

router.get('/transactions', requireAuth, requireRoles('ADMIN'), async (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  res.json(await facade.listTransactions(Number.isFinite(limit) ? limit : 50));
});

// ================= ЧИТАЧ (READER) =================

router.get('/me', requireAuth, requireRoles('READER'), async (req: AuthenticatedRequest, res) => {
  res.json(await facade.getReaderCabinet(req.auth!.sub));
});

router.post('/me/notifications/read', requireAuth, requireRoles('READER'), async (req: AuthenticatedRequest, res) => {
  res.json(await facade.markReaderNotificationsRead(req.auth!.sub));
});

export default router;
