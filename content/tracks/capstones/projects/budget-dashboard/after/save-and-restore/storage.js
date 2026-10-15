// storage.js: saves the transactions in localStorage and reads them back.
const STORAGE_KEY = "hoist-budget";

// Milestone 9. Stores the list as JSON under STORAGE_KEY.
export function saveTransactions(transactions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// Milestone 9. The saved list, or null when nothing usable is saved.
export function loadTransactions() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    return null;
  }
  try {
    const list = JSON.parse(saved);
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}
