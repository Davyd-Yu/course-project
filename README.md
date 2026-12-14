# 📚 Інформаційна система «Абонемент бібліотеки» (Варіант 20)

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-REST%20API-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-Admin%20UI-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vue.js](https://img.shields.io/badge/Vue%203-Client%20UI-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-WASM%20Analytics-000000?style=for-the-badge&logo=rust&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2F%20SQLite-Prisma%20ORM-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

> **Курсова робота** з дисципліни *«Документування програмного забезпечення та шаблони проектування»*  
> **Національний університет «Львівська політехніка»**

---

## 📌 Зміст
1. [Про проєкт](#-про-проєкт)
2. [Основний функціонал](#-основний-функціонал)
3. [Архітектура та GoF-патерни](#-архітектура-та-gof-патерни)
4. [Технологічний стек](#-технологічний-стек)
5. [Структура проєкту](#-структура-проєкту)
6. [Встановлення та запуск](#-встановлення-та-запуск)
7. [Демо-облікові записи](#-демо-облікові-записи)
8. [REST API (Документація)](#-rest-api-документація)
9. [Скріншоти та демонстрація](#-скріншоти-та-демонстрація)
10. [План розробки (Roadmap)](#-план-розробки-roadmap)
11. [Автор](#-автор)

---

## 📖 Про проєкт

Веб-додаток призначений для автоматизації роботи комерційного абонемента бібліотеки, яка надає книги в прокат на платній основі із заставною системою. Система забезпечує повний цикл обліку книжкового фонду, картотеки читачів, видачі та повернення примірників, гнучкого розрахунку вартості прокату (зі знижками та штрафами), а також формування фінансової та операційної звітності.

---

## ✨ Основний функціонал

* **Облік книжкового фонду:** ведення каталогу книг (назва, автор, жанр, цінність видання, заставна вартість, добовий тариф прокату) та інвентарний облік фізичних примірників.
* **Картотека читачів:** реєстрація клієнтів (ПІБ, адреса, телефон, e-mail, пільгова категорія) та ведення історії багаторазових звернень.
* **Видача та повернення книг:** перевірка наявності вільного примірника, фіксація дати видачі та очікуваної дати повернення, прийом застави та фінансовий взаєморозрахунок при поверненні.
* **Система знижок і штрафів:**
  * автоматичні знижки залежно від категорії читача (звичайний — `0%`, студент — `15%`, пільговик — `25%`, плюс можливість налаштування власних категорій адміністратором);
  * нарахування штрафів за завдану книзі шкоду (пресети та довільні акти пошкоджень) та пені за прострочення терміну повернення.
* **Аналітична звітність:**
  1. Звіт по наявному книжковому фонду.
  2. Звіт за виданими книгами із зазначенням прострочених.
  3. Звіт щодо фінансового стану абонемента.
* **Персоналізація інтерфейсу:** перемикач 4 стилів вигляду сайту (*Світла (Класична)*, *Темна (Нічна)*, *Бібліотечна (Сепія)*, *Смарагдова (Контрастна)*) зі збереженням вибору в `localStorage` на обох клієнтських застосунках.

---

## 🧩 Архітектура та GoF-патерни

У проєкті реалізовано **8 шаблонів проєктування GoF** (з усіх трьох категорій), а також принципи **SOLID** та клієнт-серверний **REST**-підхід. На UML-діаграмі класів кожен патерн має власне колірне кодування, а класи на стику двох патернів виділені градієнтом.

| Патерн (GoF) | Категорія | Колір на діаграмі | Роль у системі |
| :--- | :--- | :--- | :--- |
| **Singleton** | Creational | 🩷 `#FF66CC` | Єдиний пул підключення до БД (`DatabaseConnection`), фасад (`LibraryFacade`) та фінансова книга (`FinancialLedger`). |
| **Factory Method** | Creational | 🤎 `#996633` | Створення об'єкта стратегії знижки за категорією читача (`DiscountStrategyFactory`). |
| **Builder** | Creational | 🧡 `#FF9933` | Покрокова генерація трьох типів аналітичних звітів (`ReportDirector`, `IReportBuilder`). |
| **Facade** | Structural | 🩵 `#00CCCC` | Єдина точка входу (`LibraryFacade`) для REST-контролерів клієнтської та адмін-частини. |
| **Decorator** | Structural | 💜 `#B266FF` | Динамічне додавання штрафів за пошкодження та прострочення до базової вартості прокату. |
| **Strategy** | Behavioral | 💛 `#FFFF66` | Інкапсуляція алгоритмів знижок для різних категорій читачів (`IDiscountStrategy`). |
| **Observer** | Behavioral | 💚 `#66FF66` | Автоматичне сповіщення читачів (`ReaderNotificationService`) та оновлення фінансового балансу (`FinancialLedger`) при зміні стану угоди. |
| **State** | Behavioral | ❤️ `#FF6666` | Керування життєвим циклом угоди прокату (`ActiveLoanState`, `OverdueLoanState`, `ReturnedLoanState`). |

> 📁 *Готові діаграми проєкту (`UseCases`, `UseClass`, `UseER`, `UseSequence` у форматах `.png` та `.xml`) знаходяться у папці [`docs/diagrams`](docs/diagrams).*

---

## 🛠 Технологічний стек

* **Backend:** Node.js 20+, Express.js 5, TypeScript, Zod, JWT
* **Analytics Engine:** Rust + WebAssembly (`wasm-bindgen`) — швидкісний пакетний розрахунок прострочень та фінансових метрик без блокування Event Loop (із прозорим TypeScript-фолбеком)
* **Frontend (Admin / Бібліотекар):** React 19 + TypeScript + Tailwind CSS v4 + Vite (4 теми оформлення)
* **Frontend (Client / Читач):** Vue 3 (Composition API) + Pinia + Vue Router + Vite (4 теми оформлення)
* **Database:** Prisma ORM (SQLite за замовчуванням для швидкого локального запуску + готова конфігурація PostgreSQL через `docker-compose.yml` та `schema.postgresql.prisma`)

---

## 📂 Структура проєкту

```text
course-project/
├── backend/                     # Node.js + Express + TypeScript (REST API, Prisma, GoF-ядро, тести)
├── rust-analytics-wasm/         # Модуль фінансової аналітики на Rust (WASM)
├── frontend-admin-react/        # Адмін-панель та АРМ бібліотекаря (React 19)
├── frontend-client-vue/         # Кабінет читача та каталог книг (Vue 3)
├── docs/
│   ├── API.md                   # Повна специфікація REST API та бізнес-правил
│   └── diagrams/                # Діаграми draw.io (.png та .xml)
├── docker-compose.yml           # Опційний контейнер PostgreSQL 16
└── README.md                    # Документація проєкту
```

---

## 🚀 Встановлення та запуск

### Передумови
* [Node.js](https://nodejs.org/) (версія 20+)
* *(Опційно)* [Rust & wasm-pack](https://rustwasm.github.io/wasm-pack/installer/) — для перезбірки WASM-модуля
* *(Опційно)* [Docker](https://www.docker.com/) або локальний [PostgreSQL](https://www.postgresql.org/) 15+ (якщо потрібно працювати з PostgreSQL замість вбудованого SQLite)

### 1. Клонування репозиторію
```bash
git clone https://github.com/Davyd-Yu/course-project.git
cd course-project
```

### 2. Збірка Rust WASM-модуля (опційно)
```bash
cd rust-analytics-wasm
cargo test
wasm-pack build --target nodejs
cd ..
```
> Якщо `pkg/` не зібрано, бекенд автоматично використає еквівалентний TypeScript-рушій; якщо `pkg/` зібрано — API автоматично перемикається на `rust-wasm`.

### 3. Налаштування та запуск бекенду

**Варіант А — швидкий старт (SQLite, без встановлення СУБД):**
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```

**Варіант Б — PostgreSQL через Docker Compose:**
```bash
docker compose up -d
cd backend
cp .env.example .env
# У backend/.env вкажіть DATABASE_URL="postgresql://library:library@localhost:5432/library_db?schema=public"
# Скопіюйте prisma/schema.postgresql.prisma у prisma/schema.prisma
npm install
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```

Бекенд запускається на `http://localhost:4000/api`.

### 4. Запуск фронтендів
**Адмін-панель та АРМ бібліотекаря (React, порт `5173`):**
```bash
cd frontend-admin-react
npm install
npm run dev
```

**Клієнтський кабінет читача (Vue 3, порт `5174`):**
```bash
cd frontend-client-vue
npm install
npm run dev
```

### 5. Тестування
```bash
# Unit-тести GoF-патернів і калькуляції (Vitest)
cd backend && npm test

# Unit-тести аналітики Rust
cd rust-analytics-wasm && cargo test
```

---

## 🔑 Демо-облікові записи

Після виконання `npm run seed` у системі створюються готові тестові дані (7 книг, 20 примірників, 4 читачі, 6 угод прокату):

| Інтерфейс | Роль | Логін / Телефон | Пароль / PIN |
| :--- | :--- | :--- | :--- |
| React (`:5173`) | Адміністратор (`ADMIN`) | `admin` | `admin123` |
| React (`:5173`) | Бібліотекар (`LIBRARIAN`) | `librarian` | `lib123` |
| Vue 3 (`:5174`) | Читач — Студент (−15%) | `+380501112233` | `1234` |
| Vue 3 (`:5174`) | Читач — Звичайний (0%) | `+380672223344` | `1234` |
| Vue 3 (`:5174`) | Читач — Пільговий (−25%) | `+380933334455` | `1234` |

---

## 📡 REST API (Документація)

Повна специфікація форматів запитів, відповідей і бізнес-правил наведена у файлі [`docs/API.md`](docs/API.md). Основні ендпоінти:

| Метод | Ендпоінт | Опис | Доступ |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Перевірка стану та активного рушія аналітики | Публічний |
| `POST` | `/api/auth/login` | Вхід адміністратора або бібліотекаря | Публічний |
| `POST` | `/api/auth/reader-login` | Вхід читача за номером телефону та PIN-кодом | Публічний |
| `GET` | `/api/books` | Каталог книг із фільтрами та кількістю доступних примірників | Публічний |
| `GET` | `/api/books/:id` | Деталі книги та перелік інвентарних примірників | Публічний |
| `POST` / `PUT` / `DELETE` | `/api/books`, `/api/books/:id`, `/api/books/:id/copies` | Керування книжковим фондом та примірниками | `ADMIN` |
| `GET` / `POST` / `PUT` | `/api/readers`, `/api/readers/:id` | Картотека читачів та історія звернень | `LIBRARIAN`, `ADMIN` |
| `GET` / `POST` | `/api/loans` | Перегляд угод прокату та видача книги із заставою | `LIBRARIAN`, `ADMIN` |
| `POST` | `/api/loans/:id/quote` | Попередній розрахунок вартості повернення (Strategy + Decorator) | `LIBRARIAN`, `ADMIN` |
| `POST` | `/api/loans/:id/return` | Закриття угоди, фіксація пошкоджень і повернення застави | `LIBRARIAN`, `ADMIN` |
| `POST` | `/api/loans/check-overdue` | Примусова перевірка прострочених угод | `LIBRARIAN`, `ADMIN` |
| `GET` | `/api/reports/inventory` | Звіт по наявному книжковому фонду | `LIBRARIAN`, `ADMIN` |
| `GET` | `/api/reports/overdue` | Звіт за виданими книгами із зазначенням прострочених | `LIBRARIAN`, `ADMIN` |
| `GET` | `/api/reports/finance` | Звіт щодо фінансового стану абонемента | `ADMIN` |
| `GET` / `PUT` | `/api/settings`, `/api/categories`, `/api/transactions` | Налаштування штрафів, знижок і журнал транзакцій | `ADMIN` |
| `GET` / `POST` | `/api/me`, `/api/me/notifications/read` | Особистий кабінет читача та сповіщення | `READER` |

---

## 🖼 Скріншоти та демонстрація

### Клієнтська частина (Vue 3)

**Каталог книг абонемента:**
![Каталог книг (Vue 3)](docs/screenshots/client-catalog.png)

**Особистий кабінет читача:**
![Особистий кабінет читача (Vue 3)](docs/screenshots/client-cabinet.png)

### Адміністративна панель та АРМ бібліотекаря (React 19)

**Угоди прокату, прострочення та повернення:**
![Угоди прокату (React 19)](docs/screenshots/librarian-loans.png)

**Звіт за виданими та простроченими книгами (`rust-wasm`):**
![Звіти бібліотекаря (React 19 + Rust WASM)](docs/screenshots/librarian-reports.png)

### База даних

**Таблиці БД та записи угод прокату (`Prisma Studio`):**
![Таблиці бази даних у Prisma Studio](docs/screenshots/prisma-studio.png)

---

## 🗺 План розробки (Roadmap)

- [x] Аналіз предметної області (Варіант 20)
- [x] Розробка Use Cases діаграми
- [x] Проєктування UML-діаграми класів із 8 GoF-патернами
- [x] Проєктування ER-діаграми БД та Sequence-діаграми повернення книги
- [x] Реалізація 8 GoF-патернів на TypeScript та аналітичного модуля на Rust (WASM)
- [x] Налаштування Prisma ORM (SQLite + PostgreSQL), схеми БД та Seed-даних
- [x] Реалізація Express REST-контролерів, JWT-авторизації та валідації запитів (Zod)
- [x] Розробка інтерфейсу бібліотекаря / адміністратора (React 19 + Tailwind CSS v4)
- [x] Розробка клієнтського кабінету читача та каталогу (Vue 3 + Pinia)
- [x] Написання модульних тестів (Vitest + Cargo test) та end-to-end перевірка API
- [x] Додавання скріншотів у README
- [x] Фінальне оформлення пояснювальної записки

---

## 👤 Автор

* **Студент:** Юхимчук Давид Андрійович
* **Група:** ІР-41
* **Керівник курсової роботи:** Доскочинський Д.С.
* **Університет:** Національний університет «Львівська політехніка»

---

*Цей проєкт розроблено в навчальних цілях у межах курсової роботи 2026.*
