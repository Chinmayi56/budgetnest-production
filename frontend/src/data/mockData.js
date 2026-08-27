// Generates realistic sample transactions spread across many days,
// months, and years, so Daily / Monthly / Yearly reports all have
// something meaningful to show the very first time the app is opened.

const pad = (n) => String(n).padStart(2, "0");
const toISODate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

let counter = 0;
function nextId() {
  counter += 1;
  return `mock-${String(counter).padStart(4, "0")}`;
}

function tx({ type, category, amount, description, date }) {
  return {
    id: nextId(),
    type, // "income" | "expense"
    category,
    amount,
    description,
    date, // YYYY-MM-DD
  };
}

/**
 * Builds mock data anchored to "today" so the demo always looks current.
 * @param {Date} today
 */
export function generateMockData(today = new Date()) {
  const transactions = [];

  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1; // 1-12

  // Walk backwards 19 months (so we cover parts of two calendar years)
  // and lay down a realistic recurring pattern for each month.
  const months = [];
  let y = currentYear;
  let m = currentMonth;
  for (let i = 0; i < 19; i++) {
    months.push({ year: y, month: m });
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  months.reverse(); // oldest first

  months.forEach(({ year, month }, idx) => {
    const isCurrentMonth = year === currentYear && month === currentMonth;

    // --- Income ---
    transactions.push(
      tx({
        type: "income",
        category: "Salary",
        amount: 50000,
        description: "Monthly salary",
        date: toISODate(year, month, 1),
      })
    );

    // Freelance income roughly every other month
    if (idx % 2 === 0) {
      transactions.push(
        tx({
          type: "income",
          category: "Freelance",
          amount: 8000 + (idx % 3) * 1000,
          description: "Freelance project payment",
          date: toISODate(year, month, 14),
        })
      );
    }

    // Occasional investment payout
    if (idx % 5 === 0) {
      transactions.push(
        tx({
          type: "income",
          category: "Investment",
          amount: 2200,
          description: "Dividend payout",
          date: toISODate(year, month, 20),
        })
      );
    }

    // --- Expenses ---
    transactions.push(
      tx({
        type: "expense",
        category: "Rent",
        amount: 12000,
        description: "Monthly rent",
        date: toISODate(year, month, 3),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Food",
        amount: 1400 + (idx % 4) * 150,
        description: "Groceries",
        date: toISODate(year, month, 6),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Food",
        amount: 900 + (idx % 3) * 100,
        description: "Dining out",
        date: toISODate(year, month, 18),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Transport",
        amount: 2000,
        description: "Fuel & cab rides",
        date: toISODate(year, month, 9),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Shopping",
        amount: 1500 + (idx % 5) * 300,
        description: "Clothing & essentials",
        date: toISODate(year, month, 16),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Entertainment",
        amount: 1200,
        description: "Movies & subscriptions",
        date: toISODate(year, month, 22),
      })
    );
    transactions.push(
      tx({
        type: "expense",
        category: "Bills",
        amount: 2100,
        description: "Electricity & internet",
        date: toISODate(year, month, 11),
      })
    );

    if (idx % 3 === 0) {
      transactions.push(
        tx({
          type: "expense",
          category: "Health",
          amount: 800,
          description: "Pharmacy",
          date: toISODate(year, month, 24),
        })
      );
    }

    if (idx % 4 === 0) {
      transactions.push(
        tx({
          type: "expense",
          category: "Education",
          amount: 1600,
          description: "Online course",
          date: toISODate(year, month, 27),
        })
      );
    }

    // Give the current month a couple of very recent entries, including
    // "today", so the Daily report always has data on first load.
    if (isCurrentMonth) {
      transactions.push(
        tx({
          type: "expense",
          category: "Food",
          amount: 350,
          description: "Lunch",
          date: toISODate(year, month, today.getDate()),
        })
      );
      transactions.push(
        tx({
          type: "expense",
          category: "Transport",
          amount: 180,
          description: "Cab ride",
          date: toISODate(year, month, today.getDate()),
        })
      );
      if (today.getDate() > 1) {
        transactions.push(
          tx({
            type: "income",
            category: "Other",
            amount: 500,
            description: "Cashback reward",
            date: toISODate(year, month, Math.max(1, today.getDate() - 1)),
          })
        );
      }
    }
  });

  // Sort newest first, matching how transaction lists should read.
  transactions.sort((a, b) => (a.date < b.date ? 1 : -1));

  return {
    startingBalance: 10000,
    transactions,
  };
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return toISODate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

let billCounter = 0;
function nextBillId() {
  billCounter += 1;
  return `bill-${String(billCounter).padStart(4, "0")}`;
}

let mgCounter = 0;
function nextMoneyGivenId() {
  mgCounter += 1;
  return `mg-${String(mgCounter).padStart(4, "0")}`;
}

let returnCounter = 0;
function nextReturnId() {
  returnCounter += 1;
  return `ret-${String(returnCounter).padStart(4, "0")}`;
}

/**
 * Builds mock bills anchored to "today" so every reminder bucket
 * (overdue, due today, upcoming, paid) has something to show.
 * A single paid bill also produces a matching expense transaction
 * so Dashboard/Reports totals stay consistent from first load.
 */
export function generateMockBills(today = new Date()) {
  const bills = [
    {
      id: nextBillId(),
      name: "Electricity Bill",
      amount: 2400,
      dueDate: addDays(today, -6),
      category: "Bills",
      status: "unpaid",
      paidDate: null,
      transactionId: null,
    },
    {
      id: nextBillId(),
      name: "Internet Bill",
      amount: 1200,
      dueDate: addDays(today, 0),
      category: "Bills",
      status: "unpaid",
      paidDate: null,
      transactionId: null,
    },
    {
      id: nextBillId(),
      name: "Credit Card Payment",
      amount: 5500,
      dueDate: addDays(today, 3),
      category: "Shopping",
      status: "unpaid",
      paidDate: null,
      transactionId: null,
    },
    {
      id: nextBillId(),
      name: "Health Insurance Premium",
      amount: 3200,
      dueDate: addDays(today, 7),
      category: "Health",
      status: "unpaid",
      paidDate: null,
      transactionId: null,
    },
  ];

  const paidBillId = nextBillId();
  const paidBillDate = addDays(today, -19);
  const paidBillTxId = `${paidBillId}-tx`;
  bills.push({
    id: paidBillId,
    name: "Water Bill",
    amount: 600,
    dueDate: addDays(today, -20),
    category: "Bills",
    status: "paid",
    paidDate: paidBillDate,
    transactionId: paidBillTxId,
  });

  const paidBillTransaction = {
    id: paidBillTxId,
    type: "expense",
    category: "Bills",
    amount: 600,
    description: "Bill payment: Water Bill",
    date: paidBillDate,
  };

  return { bills, paidBillTransaction };
}

/**
 * Builds mock "Money Given" records showing a partial return,
 * a fully returned amount, and a fully outstanding one.
 */
export function generateMockMoneyGiven(today = new Date()) {
  return [
    {
      id: nextMoneyGivenId(),
      personName: "Rahul",
      amount: 10000,
      date: addDays(today, -40),
      description: "Personal loan",
      returns: [
        { id: nextReturnId(), amount: 4000, date: addDays(today, -10) },
      ],
    },
    {
      id: nextMoneyGivenId(),
      personName: "Priya",
      amount: 5000,
      date: addDays(today, -15),
      description: "Emergency help",
      returns: [],
    },
    {
      id: nextMoneyGivenId(),
      personName: "Amit",
      amount: 3000,
      date: addDays(today, -90),
      description: "Travel expense",
      returns: [
        { id: nextReturnId(), amount: 3000, date: addDays(today, -80) },
      ],
    },
  ];
}

/**
 * Builds the full set of demo data (transactions, bills, money given)
 * anchored to "today", kept consistent with one another — e.g. the
 * one pre-paid bill's amount is included in the transactions list.
 */
export function generateInitialAppData(today = new Date()) {
  const { startingBalance, transactions } = generateMockData(today);
  const { bills, paidBillTransaction } = generateMockBills(today);
  const moneyGiven = generateMockMoneyGiven(today);

  const allTransactions = [paidBillTransaction, ...transactions].sort((a, b) =>
    a.date < b.date ? 1 : -1
  );

  return {
    startingBalance,
    transactions: allTransactions,
    bills,
    moneyGiven,
  };
}
