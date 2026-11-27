import React from 'react';
import { User, Clock, CheckCircle2, ArrowRight, PlusCircle, Wallet } from 'lucide-react';
import { formatCurrency } from '../../utils/currency';

const AVATAR_COLORS = [
  'from-indigo-600 to-sky-600',
  'from-emerald-600 to-teal-600',
  'from-amber-600 to-orange-600',
  'from-purple-600 to-pink-600',
  'from-rose-600 to-red-600',
  'from-cyan-600 to-blue-600',
];

export function SpenderSummaryCard({ 
  spender, 
  isSelected, 
  onClickFilter, 
  onAddSpend,
  index = 0 
}) {
  const colorClass = AVATAR_COLORS[index % AVATAR_COLORS.length];
  const initials = spender.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || 'TM';

  const percentSettled = spender.totalSpent > 0 
    ? Math.round((spender.settled / spender.totalSpent) * 100) 
    : 0;

  return (
    <div 
      className={`
        p-4 rounded-2xl border transition-all relative overflow-hidden group flex flex-col justify-between
        ${isSelected 
          ? 'bg-indigo-950/20 border-indigo-500 shadow-md ring-2 ring-indigo-500/30' 
          : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'}
      `}
    >
      <div>
        {/* Top row: Avatar + Name + Total count */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${colorClass} text-white flex items-center justify-center font-bold text-sm shadow-sm flex-shrink-0`}>
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-sm font-bold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                  {spender.name}
                </h4>
                {spender.role === 'ADMIN' && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {spender.count} personal {spender.count === 1 ? 'expense' : 'expenses'}
              </p>
            </div>
          </div>

          {isSelected && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white flex-shrink-0">
              Filtered
            </span>
          )}
        </div>

        {/* Total amount */}
        <div className="mb-3">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
            Total Personal Spend
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
            ₹ {formatCurrency(spender.totalSpent)}
          </div>
        </div>

        {/* Progress bar of settled percentage */}
        <div className="w-full bg-slate-100 rounded-full h-1.5 mb-3 overflow-hidden">
          <div 
            className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
            style={{ width: `${percentSettled}%` }}
          />
        </div>

        {/* Breakdown: Pending vs Settled */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 mb-3">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-700">
              <Clock className="w-3 h-3 text-amber-500" />
              <span>Pending</span>
            </div>
            <div className="font-bold text-slate-800 text-xs mt-0.5">
              ₹ {formatCurrency(spender.pending)}
            </div>
          </div>

          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span>Settled</span>
            </div>
            <div className="font-bold text-slate-800 text-xs mt-0.5">
              ₹ {formatCurrency(spender.settled)}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons: Add Spend & Filter Receipts */}
      <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddSpend && onAddSpend(spender);
          }}
          className="flex-1 py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          title={`Record personal amount spent by ${spender.name}`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>+ Add Spend</span>
        </button>

        <button
          type="button"
          onClick={onClickFilter}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            isSelected 
              ? 'bg-slate-200 text-slate-800 border-slate-300' 
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
          title={isSelected ? 'Clear filter' : 'Filter list below'}
        >
          {isSelected ? 'Clear' : 'Receipts'}
        </button>
      </div>
    </div>
  );
}
