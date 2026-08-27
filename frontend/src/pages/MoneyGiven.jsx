import React, { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, HandCoins, ArrowDownToLine, Scale } from "lucide-react";
import Header from "../components/Header.jsx";
import StatCard from "../components/StatCard.jsx";
import MoneyGivenForm from "../components/MoneyGivenForm.jsx";
import MoneyGivenCard from "../components/MoneyGivenCard.jsx";
import { useFinance } from "../context/FinanceContext.jsx";
import { calculateMoneyGivenTotals } from "../utils/calculations.js";

export default function MoneyGiven() {
  const { openSidebar } = useOutletContext();
  const { moneyGiven, deleteMoneyGiven, recordMoneyReturn } = useFinance();
  const [showForm, setShowForm] = useState(false);

  const totals = useMemo(() => calculateMoneyGivenTotals(moneyGiven), [moneyGiven]);

  const sorted = useMemo(
    () => [...moneyGiven].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [moneyGiven]
  );

  return (
    <>
      <Header
        title="Money Given"
        subtitle="Track money you've lent and what's still outstanding"
        onMenuClick={openSidebar}
      />

      <main className="flex-1 px-4 sm:px-6 py-6 space-y-5 max-w-7xl w-full mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Total Given" amount={totals.totalGiven} icon={HandCoins} tone="brand" />
          <StatCard
            label="Total Returned"
            amount={totals.totalReturned}
            icon={ArrowDownToLine}
            tone="income"
          />
          <StatCard
            label="Outstanding Amount"
            amount={totals.totalOutstanding}
            icon={Scale}
            tone="expense"
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-3.5 py-2 rounded-lg shadow-sm transition-colors"
          >
            <Plus size={16} />
            Add Money Given
          </button>
        </div>

        {sorted.length === 0 ? (
          <div className="text-center py-16 text-sm text-ink/45">
            No records yet — add the first one above.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {sorted.map((record) => (
              <MoneyGivenCard
                key={record.id}
                record={record}
                onRecordReturn={recordMoneyReturn}
                onDelete={deleteMoneyGiven}
              />
            ))}
          </div>
        )}
      </main>

      {showForm && <MoneyGivenForm onClose={() => setShowForm(false)} />}
    </>
  );
}
