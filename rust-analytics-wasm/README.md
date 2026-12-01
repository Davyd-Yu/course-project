# Модуль аналітики на Rust (`rust-analytics-wasm`)

Високопродуктивний модуль обчислення прострочень та фінансових показників абонемента бібліотеки, скомпільований у **WebAssembly (WASM)** для виклику з Node.js / Express без блокування Event Loop.

## Експортовані функції (`#[wasm_bindgen]`)

1. `analyze_overdue_portfolio(loans_json: &str) -> String` — приймає масив активних угод прокату та обчислює кількість прострочених книг, заблоковані застави і прогноз пені.
2. `calculate_financial_summary(transactions_json: &str) -> String` — агрегує фінансові транзакції (`DEPOSIT_IN`, `DEPOSIT_REFUND`, `RENT_PAYMENT`, `FINE_PAYMENT`) для фінансового звіту абонемента.

## Тестування та збірка

```bash
# Запуск модульних тестів Rust
cargo test

# Встановлення target для WebAssembly та збірка під Node.js
rustup target add wasm32-unknown-unknown
wasm-pack build --target nodejs
```

Після збірки створюється папка `pkg/`, яку автоматично підхоплює `backend/src/analytics/analyticsEngine.ts` (а за її відсутності бекенд прозоро використовує ідентичний TypeScript-фолбек).
