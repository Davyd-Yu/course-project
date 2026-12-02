import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { DatabaseConnection } from '../config/DatabaseConnection';
import { StaffRole, normalizePhone } from '../domain/types';
import { AuthenticatedRequest, requireAuth, signAuthToken } from '../middleware/auth';
import { AppError } from '../middleware/errors';

const router = Router();
const db = DatabaseConnection.getInstance().getClient();

const staffLoginSchema = z.object({
  username: z.string().min(1, 'Вкажіть логін'),
  password: z.string().min(1, 'Вкажіть пароль'),
});

const readerLoginSchema = z.object({
  phone: z.string().min(5, 'Вкажіть номер телефону'),
  pin: z.string().min(4, 'Введіть PIN-код (мінімум 4 символи)'),
});

router.post('/login', async (req, res) => {
  const { username, password } = staffLoginSchema.parse(req.body);

  const user = await db.staffUser.findUnique({ where: { username: username.trim() } });
  if (!user) {
    throw new AppError(401, 'Невірний логін або пароль');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Невірний логін або пароль');
  }

  const role = user.role as StaffRole;
  const token = signAuthToken({
    sub: user.id,
    role,
    username: user.username,
  });

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role,
    },
  });
});

router.post('/reader-login', async (req, res) => {
  const { phone, pin } = readerLoginSchema.parse(req.body);
  const normalized = normalizePhone(phone);

  const reader = await db.reader.findUnique({
    where: { phone: normalized },
    include: { category: true },
  });

  const validPin = Boolean(reader?.pinHash) && (await bcrypt.compare(pin.trim(), reader!.pinHash));
  if (!reader || !validPin) {
    throw new AppError(401, 'Невірний номер телефону або PIN-код');
  }

  const token = signAuthToken({
    sub: reader.id,
    role: 'READER',
    phone: reader.phone,
  });

  res.json({
    token,
    reader: {
      id: reader.id,
      fullName: reader.fullName,
      address: reader.address,
      phone: reader.phone,
      email: reader.email,
      registeredAt: reader.registeredAt.toISOString(),
      category: {
        id: reader.category.id,
        code: reader.category.code,
        name: reader.category.name,
        discountPercent: reader.category.discountPercent,
        description: reader.category.description,
      },
    },
  });
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const auth = req.auth!;
  if (auth.role === 'READER') {
    const reader = await db.reader.findUnique({
      where: { id: auth.sub },
      include: { category: true },
    });
    if (!reader) {
      throw new AppError(401, 'Обліковий запис читача не знайдено');
    }
    res.json({
      role: 'READER',
      reader: {
        id: reader.id,
        fullName: reader.fullName,
        address: reader.address,
        phone: reader.phone,
        email: reader.email,
        registeredAt: reader.registeredAt.toISOString(),
        category: {
          id: reader.category.id,
          code: reader.category.code,
          name: reader.category.name,
          discountPercent: reader.category.discountPercent,
          description: reader.category.description,
        },
      },
    });
    return;
  }

  const user = await db.staffUser.findUnique({ where: { id: auth.sub } });
  if (!user) {
    throw new AppError(401, 'Користувача не знайдено');
  }
  res.json({
    role: user.role as StaffRole,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role as StaffRole,
    },
  });
});

export default router;
