use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

fn default_multiplier() -> f64 {
    1.5
}

fn round2(val: f64) -> f64 {
    (val * 100.0).round() / 100.0
}

/// Вхідна структура активної/виданої угоди прокату, що передається з Node.js
#[derive(Deserialize)]
pub struct LoanInput {
    pub loan_id: u32,
    pub days_elapsed: u32,
    pub allowed_days: u32,
    pub daily_rate: f64,
    pub deposit_paid: f64,
    #[serde(default = "default_multiplier")]
    pub penalty_multiplier: f64,
}

/// Вихідна структура агрегованого звіту по прострочених угодах
#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct OverdueAnalyticsSummary {
    pub total_checked_loans: usize,
    pub overdue_loans_count: usize,
    pub total_deposits_locked: f64,
    pub projected_overdue_fines: f64,
    pub overdue_loan_ids: Vec<u32>,
}

/// Вхідна структура фінансової транзакції для фінансового звіту
#[derive(Deserialize)]
pub struct TransactionInput {
    pub tx_type: String,
    pub amount: f64,
    #[serde(default)]
    pub loan_is_active: Option<bool>,
}

/// Вихідна структура агрегованого фінансового звіту абонемента
#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct FinancialAnalyticsSummary {
    pub active_deposits_held: f64,
    pub total_rental_revenue: f64,
    pub total_fines_collected: f64,
    pub total_deposits_refunded: f64,
    pub net_revenue: f64,
    pub total_cash_in_library: f64,
}

/// Пакетний аналіз портфеля активних угод прокату та прогноз пені за прострочення
#[wasm_bindgen]
pub fn analyze_overdue_portfolio(loans_json: &str) -> String {
    let loans: Vec<LoanInput> = serde_json::from_str(loans_json).unwrap_or_default();

    let mut overdue_count: usize = 0;
    let mut deposits_locked: f64 = 0.0;
    let mut projected_fines: f64 = 0.0;
    let mut overdue_ids: Vec<u32> = Vec::new();

    for loan in &loans {
        deposits_locked += loan.deposit_paid;

        if loan.days_elapsed > loan.allowed_days {
            overdue_count += 1;
            overdue_ids.push(loan.loan_id);

            let overdue_days = (loan.days_elapsed - loan.allowed_days) as f64;
            projected_fines += overdue_days * (loan.daily_rate * loan.penalty_multiplier);
        }
    }

    let summary = OverdueAnalyticsSummary {
        total_checked_loans: loans.len(),
        overdue_loans_count: overdue_count,
        total_deposits_locked: round2(deposits_locked),
        projected_overdue_fines: round2(projected_fines),
        overdue_loan_ids: overdue_ids,
    };

    serde_json::to_string(&summary).unwrap_or_else(|_| "{}".to_string())
}

/// Агрегація фінансового стану абонемента на основі журналу транзакцій
#[wasm_bindgen]
pub fn calculate_financial_summary(transactions_json: &str) -> String {
    let transactions: Vec<TransactionInput> =
        serde_json::from_str(transactions_json).unwrap_or_default();

    let mut deposits_in: f64 = 0.0;
    let mut active_deposits_exact: f64 = 0.0;
    let mut has_active_flags = false;
    let mut deposits_refunded: f64 = 0.0;
    let mut rental_revenue: f64 = 0.0;
    let mut fines_collected: f64 = 0.0;

    for tx in &transactions {
        if tx.loan_is_active.is_some() {
            has_active_flags = true;
        }
        match tx.tx_type.as_str() {
            "DEPOSIT_IN" => {
                deposits_in += tx.amount;
                if tx.loan_is_active == Some(true) {
                    active_deposits_exact += tx.amount;
                }
            }
            "DEPOSIT_REFUND" => deposits_refunded += tx.amount,
            "RENT_PAYMENT" => rental_revenue += tx.amount,
            "FINE_PAYMENT" => fines_collected += tx.amount,
            _ => {}
        }
    }

    let net_revenue = round2(rental_revenue + fines_collected);
    let active_deposits_held = if has_active_flags {
        round2(active_deposits_exact)
    } else {
        round2((deposits_in - deposits_refunded - net_revenue).max(0.0))
    };
    let total_cash_in_library = round2(active_deposits_held + net_revenue);

    let summary = FinancialAnalyticsSummary {
        active_deposits_held,
        total_rental_revenue: round2(rental_revenue),
        total_fines_collected: round2(fines_collected),
        total_deposits_refunded: round2(deposits_refunded),
        net_revenue,
        total_cash_in_library,
    };

    serde_json::to_string(&summary).unwrap_or_else(|_| "{}".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_analyze_overdue_empty() {
        let res_json = analyze_overdue_portfolio("[]");
        let parsed: OverdueAnalyticsSummary = serde_json::from_str(&res_json).unwrap();
        assert_eq!(parsed.total_checked_loans, 0);
        assert_eq!(parsed.overdue_loans_count, 0);
        assert_eq!(parsed.total_deposits_locked, 0.0);
        assert_eq!(parsed.projected_overdue_fines, 0.0);
        assert!(parsed.overdue_loan_ids.is_empty());
    }

    #[test]
    fn test_analyze_overdue_with_default_and_custom_multiplier() {
        let input = r#"[
            {"loan_id": 1, "days_elapsed": 10, "allowed_days": 14, "daily_rate": 10.0, "deposit_paid": 200.0},
            {"loan_id": 2, "days_elapsed": 19, "allowed_days": 14, "daily_rate": 10.0, "deposit_paid": 300.0},
            {"loan_id": 3, "days_elapsed": 16, "allowed_days": 14, "daily_rate": 20.0, "deposit_paid": 500.0, "penalty_multiplier": 2.0}
        ]"#;
        let res_json = analyze_overdue_portfolio(input);
        let parsed: OverdueAnalyticsSummary = serde_json::from_str(&res_json).unwrap();
        assert_eq!(parsed.total_checked_loans, 3);
        assert_eq!(parsed.overdue_loans_count, 2);
        assert_eq!(parsed.total_deposits_locked, 1000.0);
        // loan 2: 5 * 10 * 1.5 = 75.0; loan 3: 2 * 20 * 2.0 = 80.0 => 155.0
        assert_eq!(parsed.projected_overdue_fines, 155.0);
        assert_eq!(parsed.overdue_loan_ids, vec![2, 3]);
    }

    #[test]
    fn test_calculate_financial_summary() {
        let input = r#"[
            {"tx_type": "DEPOSIT_IN", "amount": 500.0},
            {"tx_type": "DEPOSIT_IN", "amount": 300.0},
            {"tx_type": "RENT_PAYMENT", "amount": 120.0},
            {"tx_type": "FINE_PAYMENT", "amount": 45.0},
            {"tx_type": "DEPOSIT_REFUND", "amount": 135.0}
        ]"#;
        let res_json = calculate_financial_summary(input);
        let parsed: FinancialAnalyticsSummary = serde_json::from_str(&res_json).unwrap();
        assert_eq!(parsed.total_rental_revenue, 120.0);
        assert_eq!(parsed.total_fines_collected, 45.0);
        assert_eq!(parsed.total_deposits_refunded, 135.0);
        assert_eq!(parsed.net_revenue, 165.0);
        // active_deposits_held = 800 - 135 - 165 = 500.0
        assert_eq!(parsed.active_deposits_held, 500.0);
        assert_eq!(parsed.total_cash_in_library, 665.0);
    }
}
