import React, { useState } from "react";
import { Trash2, Undo2 } from "lucide-react";
import { formatCurrency, formatDate, todayISO } from "../utils/formatters.js";
import { calculateReturnedAmount, calculateOutstandingAmount } from "../utils/calculations.js";

export default function MoneyGivenCard({ record, onRecordReturn, onDelete }) {
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnAmount, setReturnAmount] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const returned = calculateReturnedAmount(record);
  const outstanding = calculateOutstandingAmount(record);
  const isFullyReturned = outstanding <= 0;

  const handleReturnSubmit = (e) => {
    e.preventDefault();
    const amount = Number(returnAmount);
    if (!amount || amount <= 0) return;
    onRecordReturn(record.id, amount, todayISO());
    setReturnAmount("");
    setShowReturnForm(false);
  };

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{record.personName}</p>
          <p className="text-xs text-ink/50 mt-0.5">
            {formatDate(record.date)}
            {record.description ? ` · ${record.description}` : ""}
          </p>
        </div>
        {onDelete &&
          (confirmDelete ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onDelete(record.id)}
                className="text-xs font-medium text-expense hover:underline"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="text-xs font-medium text-ink/50 hover:underline"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="text-ink/35 hover:text-expense transition-colors shrink-0"
              aria-label="Delete record"
            >
              <Trash2 size={16} />
            </button>
          ))}
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3 text-center">
        <div className="rounded-md bg-paper py-2">
          <p className="text-[11px] text-ink/45 uppercase tracking-wide">Given</p>
          <p className="text-sm font-semibold text-ink">{formatCurrency(record.amount)}</p>
        </div>
        <div className="rounded-md bg-paper py-2">
          <p className="text-[11px] text-ink/45 uppercase tracking-wide">Returned</p>
          <p className="text-sm font-semibold text-income">{formatCurrency(returned)}</p>
        </div>
        <div className="rounded-md bg-paper py-2">
          <p className="text-[11px] text-ink/45 uppercase tracking-wide">Outstanding</p>
          <p className={`text-sm font-semibold ${isFullyReturned ? "text-ink/40" : "text-expense"}`}>
            {formatCurrency(outstanding)}
          </p>
        </div>
      </div>

      {!isFullyReturned && (
        <div className="mt-3">
          {showReturnForm ? (
            <form onSubmit={handleReturnSubmit} className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                max={outstanding}
                value={returnAmount}
                onChange={(e) => setReturnAmount(e.target.value)}
                placeholder={`Up to ${formatCurrency(outstanding)}`}
                autoFocus
                className="flex-1 rounded-lg border border-border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              <button
                type="button"
                onClick={() => setReturnAmount(String(outstanding))}
                className="text-xs font-medium text-brand-600 hover:underline whitespace-nowrap"
              >
                Full Amount
              </button>
              <button
                type="submit"
                className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-medium px-3 py-1.5 rounded-lg"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowReturnForm(false)}
                className="text-xs font-medium text-ink/50 hover:underline"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => setShowReturnForm(true)}
              className="flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              <Undo2 size={14} />
              Record Return
            </button>
          )}
        </div>
      )}
    </div>
  );
}
