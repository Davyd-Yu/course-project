import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { addUtcDays, normalizePhone, toUtcDateOnly } from '../src/domain/types';

const prisma = new PrismaClient();

async function main() {
  const existingBooks = await prisma.book.count();
  if (existingBooks > 0) {
    console.log('Seed skipped: database already contains books.');
    return;
  }

  await prisma.appSettings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      overduePenaltyMultiplier: 1.5,
      maxLoanDays: 30,
      defaultLoanDays: 14,
    },
    update: {},
  });

  const adminHash = await bcrypt.hash('admin123', 10);
  const libHash = await bcrypt.hash('lib123', 10);

  await prisma.staffUser.createMany({
    data: [
      {
        username: 'admin',
        passwordHash: adminHash,
        fullName: 'Ковальчук Олександр Петрович',
        role: 'ADMIN',
      },
      {
        username: 'librarian',
        passwordHash: libHash,
        fullName: 'Мельник Ірина Василівна',
        role: 'LIBRARIAN',
      },
    ],
  });

  const catRegular = await prisma.readerCategory.create({
    data: {
      code: 'REGULAR',
      name: 'Звичайний читач',
      discountPercent: 0,
      description: 'Стандартні умови абонемента без пільгової знижки',
    },
  });

  const catStudent = await prisma.readerCategory.create({
    data: {
      code: 'STUDENT',
      name: 'Студент',
      discountPercent: 15,
      description: 'Знижка 15% на базову вартість прокату за студентським квитком',
    },
  });

  const catPrivileged = await prisma.readerCategory.create({
    data: {
      code: 'PRIVILEGED',
      name: 'Пільгова категорія',
      discountPercent: 25,
      description: 'Знижка 25% для пенсіонерів, ветеранів та постійних читачів',
    },
  });

  const booksData = [
    {
      title: 'Чистий код: створення і рефакторинг за допомогою Agile',
      author: 'Роберт Мартін',
      genre: 'Програмування',
      valueTier: 'VALUABLE',
      depositAmount: 650,
      dailyRentalRate: 18,
      copiesCount: 3,
    },
    {
      title: 'Патерни об’єктно-орієнтованого проєктування (GoF)',
      author: 'Еріх Гамма, Річард Хелм, Ральф Джонсон, Джон Вліссідес',
      genre: 'Програмування',
      valueTier: 'RARE',
      depositAmount: 950,
      dailyRentalRate: 25,
      copiesCount: 2,
    },
    {
      title: 'Тіні забутих предків',
      author: 'Михайло Коцюбинський',
      genre: 'Класика',
      valueTier: 'STANDARD',
      depositAmount: 240,
      dailyRentalRate: 8,
      copiesCount: 4,
    },
    {
      title: 'Дюна',
      author: 'Френк Герберт',
      genre: 'Фантастика',
      valueTier: 'VALUABLE',
      depositAmount: 520,
      dailyRentalRate: 15,
      copiesCount: 3,
    },
    {
      title: 'Брама Європи: Історія України від скіфських воєн до незалежності',
      author: 'Сергій Плохій',
      genre: 'Історія',
      valueTier: 'VALUABLE',
      depositAmount: 580,
      dailyRentalRate: 16,
      copiesCount: 3,
    },
    {
      title: 'Людина розумна (Sapiens)',
      author: 'Ювал Ной Харарі',
      genre: 'Наукова література',
      valueTier: 'STANDARD',
      depositAmount: 420,
      dailyRentalRate: 12,
      copiesCount: 3,
    },
    {
      title: 'Мислення швидке й повільне',
      author: 'Деніел Канеман',
      genre: 'Психологія',
      valueTier: 'STANDARD',
      depositAmount: 460,
      dailyRentalRate: 13,
      copiesCount: 2,
    },
  ];

  const createdBooks = [];
  for (let bIdx = 0; bIdx < booksData.length; bIdx += 1) {
    const b = booksData[bIdx];
    const book = await prisma.book.create({
      data: {
        title: b.title,
        author: b.author,
        genre: b.genre,
        valueTier: b.valueTier,
        depositAmount: b.depositAmount,
        dailyRentalRate: b.dailyRentalRate,
        totalCopiesCount: b.copiesCount,
      },
    });
    const copies = [];
    for (let cIdx = 1; cIdx <= b.copiesCount; cIdx += 1) {
      const copy = await prisma.bookCopy.create({
        data: {
          bookId: book.id,
          inventoryCode: `INV-${String(bIdx + 1).padStart(3, '0')}-${String(cIdx).padStart(2, '0')}`,
          isAvailable: true,
          conditionState: 'GOOD',
        },
      });
      copies.push(copy);
    }
    createdBooks.push({ book, copies });
  }

  const demoReaderPinHash = await bcrypt.hash('1234', 10);

  const reader1 = await prisma.reader.create({
    data: {
      fullName: 'Шевченко Тарас Андрійович',
      address: 'м. Львів, вул. Степана Бандери, 12, кв. 45',
      phone: normalizePhone('+380501112233'),
      email: 'taras.shevchenko@lpnu.ua',
      pinHash: demoReaderPinHash,
      categoryId: catStudent.id,
    },
  });

  const reader2 = await prisma.reader.create({
    data: {
      fullName: 'Бондаренко Олена Ігорівна',
      address: 'м. Львів, просп. Свободи, 28, кв. 9',
      phone: normalizePhone('+380672223344'),
      email: 'olena.bondarenko@example.com',
      pinHash: demoReaderPinHash,
      categoryId: catRegular.id,
    },
  });

  const reader3 = await prisma.reader.create({
    data: {
      fullName: 'Лисенко Микола Григорович',
      address: 'м. Львів, вул. Личаківська, 84, кв. 3',
      phone: normalizePhone('+380933334455'),
      email: null,
      pinHash: demoReaderPinHash,
      categoryId: catPrivileged.id,
    },
  });

  const reader4 = await prisma.reader.create({
    data: {
      fullName: 'Савченко Марія Дмитрівна',
      address: 'м. Львів, вул. Наукова, 19, кв. 112',
      phone: normalizePhone('+380664445566'),
      email: 'mariia.savchenko@example.com',
      pinHash: demoReaderPinHash,
      categoryId: catRegular.id,
    },
  });

  const today = toUtcDateOnly(new Date());

  // 1. Активна угода (reader1, Чистий код)
  const loan1Issue = addUtcDays(today, -3);
  const loan1Expected = addUtcDays(today, 11);
  await prisma.bookCopy.update({
    where: { id: createdBooks[0].copies[0].id },
    data: { isAvailable: false },
  });
  const loan1 = await prisma.rentalLoan.create({
    data: {
      readerId: reader1.id,
      bookCopyId: createdBooks[0].copies[0].id,
      issueDate: loan1Issue,
      expectedReturnDate: loan1Expected,
      loanState: 'ACTIVE',
      depositPaid: createdBooks[0].book.depositAmount,
      dailyRentalRate: createdBooks[0].book.dailyRentalRate,
      discountPercent: catStudent.discountPercent,
      categoryCodeAtIssue: catStudent.code,
    },
  });
  await prisma.financialTransaction.create({
    data: { loanId: loan1.id, txType: 'DEPOSIT_IN', amount: createdBooks[0].book.depositAmount },
  });
  await prisma.notification.create({
    data: {
      readerId: reader1.id,
      loanId: loan1.id,
      type: 'ISSUED',
      message: `Книгу «${createdBooks[0].book.title}» видано напрокат. Очікуване повернення: ${loan1Expected.toISOString().slice(0, 10)}.`,
    },
  });

  // 2. Активна угода (reader2, Дюна)
  const loan2Issue = addUtcDays(today, -2);
  const loan2Expected = addUtcDays(today, 8);
  await prisma.bookCopy.update({
    where: { id: createdBooks[3].copies[0].id },
    data: { isAvailable: false },
  });
  const loan2 = await prisma.rentalLoan.create({
    data: {
      readerId: reader2.id,
      bookCopyId: createdBooks[3].copies[0].id,
      issueDate: loan2Issue,
      expectedReturnDate: loan2Expected,
      loanState: 'ACTIVE',
      depositPaid: createdBooks[3].book.depositAmount,
      dailyRentalRate: createdBooks[3].book.dailyRentalRate,
      discountPercent: catRegular.discountPercent,
      categoryCodeAtIssue: catRegular.code,
    },
  });
  await prisma.financialTransaction.create({
    data: { loanId: loan2.id, txType: 'DEPOSIT_IN', amount: createdBooks[3].book.depositAmount },
  });

  // 3. Прострочена на 5 днів (reader1, GoF)
  const loan3Issue = addUtcDays(today, -19);
  const loan3Expected = addUtcDays(today, -5);
  await prisma.bookCopy.update({
    where: { id: createdBooks[1].copies[0].id },
    data: { isAvailable: false },
  });
  const loan3 = await prisma.rentalLoan.create({
    data: {
      readerId: reader1.id,
      bookCopyId: createdBooks[1].copies[0].id,
      issueDate: loan3Issue,
      expectedReturnDate: loan3Expected,
      loanState: 'OVERDUE',
      depositPaid: createdBooks[1].book.depositAmount,
      dailyRentalRate: createdBooks[1].book.dailyRentalRate,
      discountPercent: catStudent.discountPercent,
      categoryCodeAtIssue: catStudent.code,
    },
  });
  await prisma.financialTransaction.create({
    data: { loanId: loan3.id, txType: 'DEPOSIT_IN', amount: createdBooks[1].book.depositAmount },
  });
  await prisma.notification.create({
    data: {
      readerId: reader1.id,
      loanId: loan3.id,
      type: 'OVERDUE',
      message: `Увага! Прострочено термін повернення книги «${createdBooks[1].book.title}» (мала бути повернена ${loan3Expected.toISOString().slice(0, 10)}).`,
    },
  });

  // 4. Прострочена на 12 днів (reader4, Брама Європи)
  const loan4Issue = addUtcDays(today, -26);
  const loan4Expected = addUtcDays(today, -12);
  await prisma.bookCopy.update({
    where: { id: createdBooks[4].copies[0].id },
    data: { isAvailable: false },
  });
  const loan4 = await prisma.rentalLoan.create({
    data: {
      readerId: reader4.id,
      bookCopyId: createdBooks[4].copies[0].id,
      issueDate: loan4Issue,
      expectedReturnDate: loan4Expected,
      loanState: 'OVERDUE',
      depositPaid: createdBooks[4].book.depositAmount,
      dailyRentalRate: createdBooks[4].book.dailyRentalRate,
      discountPercent: catRegular.discountPercent,
      categoryCodeAtIssue: catRegular.code,
    },
  });
  await prisma.financialTransaction.create({
    data: { loanId: loan4.id, txType: 'DEPOSIT_IN', amount: createdBooks[4].book.depositAmount },
  });

  // 5. Повернена без порушень (reader3, пільговик 25%, Тіні забутих предків)
  const loan5Issue = addUtcDays(today, -20);
  const loan5Expected = addUtcDays(today, -10);
  const loan5Return = addUtcDays(today, -11); // 9 днів прокату × 8 грн = 72; знижка 25% = 18; до сплати = 54
  const loan5 = await prisma.rentalLoan.create({
    data: {
      readerId: reader3.id,
      bookCopyId: createdBooks[2].copies[0].id,
      issueDate: loan5Issue,
      expectedReturnDate: loan5Expected,
      actualReturnDate: loan5Return,
      loanState: 'RETURNED',
      depositPaid: 240,
      dailyRentalRate: 8,
      discountPercent: catPrivileged.discountPercent,
      categoryCodeAtIssue: catPrivileged.code,
      baseRentalCost: 72,
      discountAmount: 18,
      overdueFine: 0,
      damageFine: 0,
      finalTotalPaid: 54,
      depositRefunded: 186,
    },
  });
  await prisma.financialTransaction.createMany({
    data: [
      { loanId: loan5.id, txType: 'DEPOSIT_IN', amount: 240 },
      { loanId: loan5.id, txType: 'RENT_PAYMENT', amount: 54 },
      { loanId: loan5.id, txType: 'DEPOSIT_REFUND', amount: 186 },
    ],
  });

  // 6. Повернена з простроченням і пошкодженням (reader2, Sapiens)
  const loan6Issue = addUtcDays(today, -30);
  const loan6Expected = addUtcDays(today, -16); // 14 дн дозволено
  const loan6Return = addUtcDays(today, -13); // 17 дн фактично, 3 дн прострочення
  // Базово: 17 * 12 = 204; знижка 0; пеня: 3 * 12 * 1.5 = 54; пошкодження 0.1 * 420 = 42; разом 300; застава 420 -> повернено 120
  await prisma.bookCopy.update({
    where: { id: createdBooks[5].copies[1].id },
    data: { conditionState: 'WORN', notes: 'Пом’ята обкладинка / загнуті сторінки' },
  });
  const loan6 = await prisma.rentalLoan.create({
    data: {
      readerId: reader2.id,
      bookCopyId: createdBooks[5].copies[1].id,
      issueDate: loan6Issue,
      expectedReturnDate: loan6Expected,
      actualReturnDate: loan6Return,
      loanState: 'RETURNED',
      depositPaid: 420,
      dailyRentalRate: 12,
      discountPercent: catRegular.discountPercent,
      categoryCodeAtIssue: catRegular.code,
      baseRentalCost: 204,
      discountAmount: 0,
      overdueFine: 54,
      damageFine: 42,
      finalTotalPaid: 300,
      depositRefunded: 120,
    },
  });
  await prisma.damageAct.create({
    data: {
      loanId: loan6.id,
      damageType: 'Пом’ята обкладинка / загнуті сторінки',
      severityCoef: 0.1,
      penaltyAmount: 42,
    },
  });
  await prisma.financialTransaction.createMany({
    data: [
      { loanId: loan6.id, txType: 'DEPOSIT_IN', amount: 420 },
      { loanId: loan6.id, txType: 'RENT_PAYMENT', amount: 204 },
      { loanId: loan6.id, txType: 'FINE_PAYMENT', amount: 96 },
      { loanId: loan6.id, txType: 'DEPOSIT_REFUND', amount: 120 },
    ],
  });

  console.log('Seed completed: 7 books, 20 copies, 4 readers, 6 loans.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
