// storage.js: saves expenses in localStorage and reads them back safely.
const STORAGE_KEY = "hoist-expenses";

export class StorageError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "StorageError";
  }
}

export function parseExpenses(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new StorageError("The saved expenses are not valid JSON.", { cause: error });
  }
  if (!Array.isArray(data)) {
    throw new StorageError("The saved expenses are not a list.");
  }
  return data;
}

export function saveExpenses(expenses) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

export function loadExpenses() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    return null;
  }
  return parseExpenses(saved);
}
