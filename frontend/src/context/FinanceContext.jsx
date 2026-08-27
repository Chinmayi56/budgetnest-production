import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  loadOrSeedFinanceData,
  saveTransactions,
  saveStartingBalance,
  saveBills,
  saveMoneyGiven,
  resetToMockData,
} from "../utils/storage.js";
import {
  calculateTotalIncome,
  calculateTotalExpenses,
  calculateCurrentBalance,
  calculateDailySummary,
  calculateMonthlySummary,
  groupBillsByStatus,
  calculateMoneyGivenTotals,
  calculateOutstandingAmount,
} from "../utils/calculations.js";
import { todayISO } from "../utils/formatters.js";

const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const [startingBalance, setStartingBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [bills, setBills] = useState([]);
  const [moneyGiven, setMoneyGiven] = useState([]);
  const [ready, setReady] = useState(false);

  // Load from localStorage (or seed mock data) once, on first mount.
  useEffect(() => {
    const data = loadOrSeedFinanceData();
    setStartingBalance(data.startingBalance);
    setTransactions(data.transactions);
    setBills(data.bills);
    setMoneyGiven(data.moneyGiven);
    setReady(true);
  }, []);

  // --- Transactions ---------------------------------------------------

  const addTransaction = useCallback((transaction) => {
    const newTransaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...transaction,
      amount: Number(transaction.amount),
    };
    setTransactions((prev) => {
      const next = [newTransaction, ...prev];
      saveTransactions(next);
      return next;
    });
    return newTransaction;
  }, []);

  const deleteTransaction = useCallback((id) => {
    setTransactions((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveTransactions(next);
      return next;
    });
  }, []);

  const updateStartingBalance = useCallback((amount) => {
    const value = Number(amount);
    setStartingBalance(value);
    saveStartingBalance(value);
  }, []);

  // --- Bills & Payments -------------------------------------------------

  const addBill = useCallback((bill) => {
    const newBill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: bill.name,
      amount: Number(bill.amount),
      dueDate: bill.dueDate,
      category: bill.category,
      status: "unpaid",
      paidDate: null,
      transactionId: null,
    };
    setBills((prev) => {
      const next = [newBill, ...prev];
      saveBills(next);
      return next;
    });
  }, []);

  const deleteBill = useCallback(
    (id) => {
      // Read current state from the closure rather than reaching into
      // another setState's updater — keeps each updater a pure,
      // side-effect-free function of its own previous state (safe
      // under React StrictMode's dev-time double-invocation).
      const target = bills.find((b) => b.id === id);

      if (target && target.transactionId) {
        setTransactions((prevTx) => {
          const nextTx = prevTx.filter((t) => t.id !== target.transactionId);
          saveTransactions(nextTx);
          return nextTx;
        });
      }

      setBills((prev) => {
        const next = prev.filter((b) => b.id !== id);
        saveBills(next);
        return next;
      });
    },
    [bills]
  );

  const markBillPaid = useCallback(
    (id) => {
      const bill = bills.find((b) => b.id === id);
      // Already paid — never add a second expense transaction for it.
      if (!bill || bill.status === "paid") return;

      // Build the new transaction once, outside any setState updater,
      // so a dev-mode double-invocation can't create two of them.
      const paidDate = todayISO();
      const newTransaction = {
        id: `bill-tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type: "expense",
        category: bill.category,
        amount: Number(bill.amount),
        description: `Bill payment: ${bill.name}`,
        date: paidDate,
      };

      setTransactions((prevTx) => {
        const nextTx = [newTransaction, ...prevTx];
        saveTransactions(nextTx);
        return nextTx;
      });

      setBills((prevBills) => {
        const nextBills = prevBills.map((b) =>
          b.id === id
            ? { ...b, status: "paid", paidDate, transactionId: newTransaction.id }
            : b
        );
        saveBills(nextBills);
        return nextBills;
      });
    },
    [bills]
  );

  // --- Money Given -----------------------------------------------------

  const addMoneyGiven = useCallback((record) => {
    const newRecord = {
      id: `mg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      personName: record.personName,
      amount: Number(record.amount),
      date: record.date,
      description: record.description || "",
      returns: [],
    };
    setMoneyGiven((prev) => {
      const next = [newRecord, ...prev];
      saveMoneyGiven(next);
      return next;
    });
  }, []);

  const deleteMoneyGiven = useCallback((id) => {
    setMoneyGiven((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveMoneyGiven(next);
      return next;
    });
  }, []);

  const recordMoneyReturn = useCallback(
    (id, amount, date) => {
      const record = moneyGiven.find((r) => r.id === id);
      if (!record) return;

      const outstanding = calculateOutstandingAmount(record);
      const returnAmount = Math.min(Number(amount), outstanding);
      if (!returnAmount || returnAmount <= 0) return;

      // Built once, outside the updater, so a dev-mode double-invoke
      // can't record the same return twice with different ids.
      const newReturn = {
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        amount: returnAmount,
        date: date || todayISO(),
      };

      setMoneyGiven((prev) => {
        const next = prev.map((r) =>
          r.id === id ? { ...r, returns: [...r.returns, newReturn] } : r
        );
        saveMoneyGiven(next);
        return next;
      });
    },
    [moneyGiven]
  );

  // --- Reset -------------------------------------------------------------

  const resetDemoData = useCallback(() => {
    const seed = resetToMockData();
    setStartingBalance(seed.startingBalance);
    setTransactions(seed.transactions);
    setBills(seed.bills);
    setMoneyGiven(seed.moneyGiven);
  }, []);

  // --- Derived totals ------------------------------------------------

  const totals = useMemo(() => {
    const totalIncome = calculateTotalIncome(transactions);
    const totalExpenses = calculateTotalExpenses(transactions);
    const currentBalance = calculateCurrentBalance(startingBalance, transactions);
    const today = todayISO();
    const now = new Date();
    const todaySummary = calculateDailySummary(transactions, today);
    const monthSummary = calculateMonthlySummary(
      transactions,
      now.getMonth() + 1,
      now.getFullYear()
    );

    const billGroups = groupBillsByStatus(bills, today);
    const moneyGivenTotals = calculateMoneyGivenTotals(moneyGiven);

    return {
      totalIncome,
      totalExpenses,
      currentBalance,
      todayExpenses: todaySummary.expenses,
      monthExpenses: monthSummary.expenses,
      upcomingBillsCount: billGroups.upcoming.length,
      overdueBillsCount: billGroups.overdue.length,
      dueTodayBillsCount: billGroups.dueToday.length,
      outstandingMoneyGiven: moneyGivenTotals.totalOutstanding,
    };
  }, [transactions, startingBalance, bills, moneyGiven]);

  const value = {
    ready,
    startingBalance,
    transactions,
    bills,
    moneyGiven,
    addTransaction,
    deleteTransaction,
    updateStartingBalance,
    addBill,
    deleteBill,
    markBillPaid,
    addMoneyGiven,
    deleteMoneyGiven,
    recordMoneyReturn,
    resetDemoData,
    ...totals,
  };

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used within a FinanceProvider");
  }
  return ctx;
}
