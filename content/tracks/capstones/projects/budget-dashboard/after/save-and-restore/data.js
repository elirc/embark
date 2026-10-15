// data.js: sample transactions and monthly budgets. Amounts are in cents: 320000 is $3,200.00.
// Each transaction: { id, date, description, type: "income" or "expense", category, cents }.
export const SAMPLE_TRANSACTIONS = [
  { id: 1, date: "2026-01-02", description: "Salary", type: "income", category: "salary", cents: 320000 },
  { id: 2, date: "2026-01-03", description: "Rent", type: "expense", category: "housing", cents: 120000 },
  { id: 3, date: "2026-01-06", description: "Groceries", type: "expense", category: "food", cents: 8450 },
  { id: 4, date: "2026-01-10", description: "Bus pass", type: "expense", category: "transport", cents: 6500 },
  { id: 5, date: "2026-01-15", description: "Electricity bill", type: "expense", category: "bills", cents: 7320 },
  { id: 6, date: "2026-01-21", description: "Concert tickets", type: "expense", category: "fun", cents: 9000 },
  { id: 7, date: "2026-01-27", description: "Groceries", type: "expense", category: "food", cents: 9175 },
  { id: 8, date: "2026-02-02", description: "Salary", type: "income", category: "salary", cents: 320000 },
  { id: 9, date: "2026-02-03", description: "Rent", type: "expense", category: "housing", cents: 120000 },
  { id: 10, date: "2026-02-08", description: "Groceries", type: "expense", category: "food", cents: 11240 },
  { id: 11, date: "2026-02-12", description: "Logo design job", type: "income", category: "freelance", cents: 45000 },
  { id: 12, date: "2026-02-14", description: "Dinner out", type: "expense", category: "fun", cents: 6400 },
  { id: 13, date: "2026-02-16", description: "Phone plan", type: "expense", category: "bills", cents: 4500 },
  { id: 14, date: "2026-02-22", description: "Train tickets", type: "expense", category: "transport", cents: 3850 },
  { id: 15, date: "2026-03-02", description: "Salary", type: "income", category: "salary", cents: 320000 },
  { id: 16, date: "2026-03-03", description: "Rent", type: "expense", category: "housing", cents: 120000 },
  { id: 17, date: "2026-03-07", description: "Groceries", type: "expense", category: "food", cents: 23960 },
  { id: 18, date: "2026-03-11", description: "Bike repair", type: "expense", category: "transport", cents: 14800 },
  { id: 19, date: "2026-03-18", description: "Water bill", type: "expense", category: "bills", cents: 3900 },
  { id: 20, date: "2026-03-24", description: "Groceries", type: "expense", category: "food", cents: 18200 },
  { id: 21, date: "2026-03-28", description: "Museum trip", type: "expense", category: "fun", cents: 2500 },
];

// How much each spending category may use in one month, in cents.
export const BUDGETS = { housing: 120000, food: 40000, transport: 12000, bills: 20000, fun: 15000 };

// The categories that hold income. Every category in BUDGETS is a spending category.
export const INCOME_CATEGORIES = ["salary", "freelance"];
