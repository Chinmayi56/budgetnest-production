import { generateInitialAppData } from "../data/mockData.js";

export const STORAGE_KEYS = {
  transactions: "budgetnest_transactions",
  startingBalance: "budgetnest_starting_balance",
  bills: "budgetnest_bills",
  moneyGiven: "budgetnest_money_given",
};

function loadJSON(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadTransactions() {
  return loadJSON(STORAGE_KEYS.transactions);
}

export function loadStartingBalance() {
  const raw = localStorage.getItem(STORAGE_KEYS.startingBalance);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function loadBills() {
  return loadJSON(STORAGE_KEYS.bills);
}

export function loadMoneyGiven() {
  return loadJSON(STORAGE_KEYS.moneyGiven);
}

export function saveTransactions(transactions) {
  saveJSON(STORAGE_KEYS.transactions, transactions);
}

export function saveStartingBalance(amount) {
  localStorage.setItem(STORAGE_KEYS.startingBalance, String(amount));
}

export function saveBills(bills) {
  saveJSON(STORAGE_KEYS.bills, bills);
}

export function saveMoneyGiven(records) {
  saveJSON(STORAGE_KEYS.moneyGiven, records);
}

/**
 * Loads existing data from localStorage, or seeds it with mock data on
 * the very first run. Transactions, bills, and money-given records are
 * seeded together so they stay consistent with one another (e.g. the
 * one pre-paid mock bill's amount is already reflected in transactions).
 */
export function loadOrSeedFinanceData() {
  const existingTx = loadTransactions();
  const existingBalance = loadStartingBalance();
  const existingBills = loadBills();
  const existingMoneyGiven = loadMoneyGiven();

  if (
    existingTx !== null &&
    existingBalance !== null &&
    existingBills !== null &&
    existingMoneyGiven !== null
  ) {
    return {
      transactions: existingTx,
      startingBalance: existingBalance,
      bills: existingBills,
      moneyGiven: existingMoneyGiven,
    };
  }

  const seed = generateInitialAppData(new Date());
  saveTransactions(seed.transactions);
  saveStartingBalance(seed.startingBalance);
  saveBills(seed.bills);
  saveMoneyGiven(seed.moneyGiven);
  return seed;
}

export function resetToMockData() {
  const seed = generateInitialAppData(new Date());
  saveTransactions(seed.transactions);
  saveStartingBalance(seed.startingBalance);
  saveBills(seed.bills);
  saveMoneyGiven(seed.moneyGiven);
  return seed;
}
