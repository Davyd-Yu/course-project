# REST API — Інформаційна система «Абонемент бібліотеки» (Варіант 20)

Базова адреса: `http://localhost:4000/api`

* Формат: JSON (`Content-Type: application/json`). Усі грошові суми — числа у гривнях (2 знаки після коми).
* Дати: `YYYY-MM-DD` (поля `*Date`), мітки часу — ISO 8601 (`*At`).
* Помилки: HTTP 4xx/5xx з тілом `{ "error": "Текст помилки українською", "details"?: any }`.
* Автентифікація: заголовок `Authorization: Bearer <token>` (JWT).

## Ролі

| Роль | Хто | Як отримати токен |
| :-- | :-- | :-- |
| `ADMIN` | Адміністратор (завідувач) — усе, що бібліотекар + фонд, тарифи, фінансовий звіт | `POST /auth/login` |
| `LIBRARIAN` | Бібліотекар — картотека, видача/повернення, звіти по фонду та простроченнях | `POST /auth/login` |
| `READER` | Читач — власний кабінет | `POST /auth/reader-login` |

Демо-облікові записи (seed): `admin / admin123`, `librarian / lib123`; читачі входять за номером телефону та PIN-кодом (напр. `+380501112233`, PIN `1234`).

---

## Автентифікація

### `POST /auth/login`
Body: `{ "username": "admin", "password": "admin123" }`
200: `{ "token": "jwt", "user": { "id": 1, "username": "admin", "fullName": "…", "role": "ADMIN" } }`

### `POST /auth/reader-login`
Body: `{ "phone": "+380501112233", "pin": "1234" }`
200: `{ "token": "jwt", "reader": Reader }`

### `GET /auth/me` (будь-яка роль)
200: `{ "role": "ADMIN"|"LIBRARIAN"|"READER", "user"?: StaffUser, "reader"?: Reader }`

---

## Об'єкти

```ts
type ReaderCategory = { id: number; code: string; name: string; discountPercent: number; description: string | null };

type Book = {
  id: number; title: string; author: string; genre: string;
  valueTier: 'STANDARD' | 'VALUABLE' | 'RARE';
  depositAmount: number; dailyRentalRate: number;
  totalCopies: number; availableCopies: number;
};

type BookCopy = { id: number; bookId: number; inventoryCode: string; isAvailable: boolean; conditionState: 'GOOD' | 'WORN' | 'DAMAGED'; notes: string | null };

type Reader = {
  id: number; fullName: string; address: string; phone: string; email: string | null;
  registeredAt: string; category: ReaderCategory;
};

type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED';

type Loan = {
  id: number; status: LoanStatus;
  issueDate: string; expectedReturnDate: string; actualReturnDate: string | null;
  depositPaid: number; baseRentalCost: number; discountAmount: number;
  overdueFine: number; damageFine: number; finalTotalPaid: number; depositRefunded: number;
  overdueDays: number;               // для активних — поточна кількість днів прострочення
  reader: { id: number; fullName: string; phone: string; categoryName: string };
  book: { id: number; title: string; author: string };
  copy: { id: number; inventoryCode: string };
  damages: DamageAct[];
};

type DamageAct = { id: number; damageType: string; severityCoef: number; penaltyAmount: number; recordedAt: string };

type DamageInput = { damageType: string; severityCoef: number }; // severityCoef 0.05 … 1.0

type Settlement = {
  rentalDays: number; overdueDays: number;
  baseRentalCost: number;      // тариф × дні (до знижки)
  discountPercent: number; discountAmount: number;
  rentAfterDiscount: number;
  overdueFine: number; damageFine: number;
  totalPayable: number;        // rentAfterDiscount + overdueFine + damageFine
  depositPaid: number;
  depositRefundToReader: number;      // скільки застави повертається читачу
  additionalPaymentRequired: number;  // скільки читач доплачує, якщо застави не вистачило
  breakdown: string[];                // рядки опису від ланцюжка декораторів
};

type Report = {
  type: 'inventory' | 'overdue' | 'finance';
  title: string; generatedAt: string;
  engine: 'rust-wasm' | 'typescript';         // чим рахувалася аналітика
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | boolean | null>[];
  summary: { label: string; value: number | string; unit?: string }[];
};

type Notification = { id: number; type: 'ISSUED' | 'OVERDUE' | 'RETURNED'; message: string; isRead: boolean; createdAt: string };

type Settings = { overduePenaltyMultiplier: number; maxLoanDays: number; defaultLoanDays: number };
```

---

## Публічні (без токена)

| Метод | Шлях | Опис |
| :-- | :-- | :-- |
| GET | `/health` | `{ status: 'ok', analyticsEngine: 'rust-wasm' \| 'typescript' }` |
| GET | `/books?search=&genre=&author=&onlyAvailable=true` | Каталог → `Book[]` |
| GET | `/books/:id` | `Book & { copies: BookCopy[] }` |
| GET | `/genres` | `string[]` |
| GET | `/categories` | `ReaderCategory[]` |
| GET | `/damage-types` | `{ code: string; name: string; severityCoef: number }[]` — пресети для форми акту пошкодження |

## Персонал (`LIBRARIAN`, `ADMIN`)

| Метод | Шлях | Опис |
| :-- | :-- | :-- |
| GET | `/readers?search=` | `Reader[]` (пошук за ПІБ/телефоном) |
| GET | `/readers/:id` | `Reader & { loans: Loan[] }` |
| POST | `/readers` | Body `{ fullName, address, phone, email?, categoryId }` → `Reader` (201) |
| PUT | `/readers/:id` | Те саме тіло → `Reader` |
| GET | `/loans?status=ACTIVE\|OVERDUE\|RETURNED&readerId=` | `Loan[]` (найновіші першими) |
| GET | `/loans/:id` | `Loan` |
| POST | `/loans` | Видача: `{ readerId, bookId, days }` → `Loan` (201). 409 якщо немає вільного примірника |
| POST | `/loans/:id/quote` | Попередній розрахунок: `{ damages: DamageInput[], returnDate?: 'YYYY-MM-DD' }` → `Settlement` |
| POST | `/loans/:id/return` | Повернення: те саме тіло → `{ loan: Loan, settlement: Settlement }`. 409 якщо вже повернута |
| POST | `/loans/check-overdue` | Примусова перевірка прострочень → `{ updated: number }` |
| GET | `/reports/inventory` | Звіт по наявному книжковому фонду → `Report` |
| GET | `/reports/overdue` | Звіт за виданими книгами із зазначенням прострочених → `Report` |
| GET | `/dashboard` | `{ booksCount, copiesCount, availableCopies, readersCount, activeLoans, overdueLoans, depositsHeld, revenueTotal }` |

## Адміністратор (`ADMIN`)

| Метод | Шлях | Опис |
| :-- | :-- | :-- |
| POST | `/books` | `{ title, author, genre, valueTier, depositAmount, dailyRentalRate, copiesCount }` → `Book` (201) |
| PUT | `/books/:id` | `{ title, author, genre, valueTier, depositAmount, dailyRentalRate }` → `Book` |
| DELETE | `/books/:id` | 204; 409 якщо є невернені примірники |
| POST | `/books/:id/copies` | `{ count }` → `BookCopy[]` (нові примірники) |
| POST | `/categories` | `{ code, name, discountPercent, description? }` → `ReaderCategory` (201) |
| PUT | `/categories/:id` | `{ name, discountPercent, description? }` → `ReaderCategory` |
| GET | `/settings` | `Settings` |
| PUT | `/settings` | `Partial<Settings>` → `Settings` |
| GET | `/reports/finance` | Звіт щодо фінансового стану абонемента → `Report` |
| GET | `/transactions?limit=50` | `{ id, loanId, txType, amount, createdAt }[]` |

## Читач (`READER`)

| Метод | Шлях | Опис |
| :-- | :-- | :-- |
| GET | `/me` | `{ reader: Reader, activeLoans: Loan[], history: Loan[], depositsHeld: number, notifications: Notification[] }` |
| POST | `/me/notifications/read` | Позначити всі сповіщення прочитаними → `{ updated: number }` |

## Бізнес-правила розрахунку

* При видачі книги в угоді прокату фіксуються `depositPaid`, `dailyRentalRate`, `discountPercent` та `categoryCodeAtIssue`, тому подальше редагування тарифів не змінює умови відкритих угод.
* `returnDate` має належати діапазону `[issueDate, today]`.
* `rentalDays = max(1, днів між issueDate і returnDate)`; `overdueDays = max(0, днів між expectedReturnDate і returnDate)`.
* Базова вартість = `dailyRentalRate × rentalDays`, далі знижка категорії читача (Strategy).
* Пеня за прострочення (Decorator) = `overdueDays × dailyRentalRate × overduePenaltyMultiplier` (типово 1.5).
* Штраф за пошкодження (Decorator) = `min(depositPaid, Σ depositAmount × severityCoef)` — сумарний штраф за актами пошкоджень обмежено 100% застави; при повній втраті чи знищенні примірник списується (`isAvailable = false`).
* `depositRefundToReader = max(0, depositPaid − totalPayable)`, `additionalPaymentRequired = max(0, totalPayable − depositPaid)`.
