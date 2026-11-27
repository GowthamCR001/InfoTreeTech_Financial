import React, { useState } from 'react';
import { 
  X, 
  ListPlus, 
  Plus, 
  Trash2, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Coins, 
  Users, 
  PhoneCall, 
  CheckSquare,
  Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../../services/taskService.js';

export function BulkTaskModal({ isOpen, onClose, onSubmit }) {
  const { currentUser } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  const createEmptyRow = (idx) => ({
    id: `temp_${Date.now()}_${idx}_${Math.random()}`,
    category: 'DAILY_TASK',
    title: '',
    dueDate: todayStr,
    priority: 'MEDIUM',
    collectionAmount: '',
    contactName: '',
    contactPhone: '',
    meetingLocationOrLink: '',
    description: '',
  });

  const [rows, setRows] = useState([
    createEmptyRow(1),
    createEmptyRow(2),
    createEmptyRow(3),
  ]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleAddRow = () => {
    setRows(prev => [...prev, createEmptyRow(prev.length + 1)]);
  };

  const handleRemoveRow = (index) => {
    if (rows.length <= 1) {
      setRows([createEmptyRow(1)]);
      return;
    }
    setRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleRowChange = (index, field, value) => {
    setRows(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Filter only rows that have a title
    const filledRows = rows.filter(r => r.title.trim().length > 0);

    if (filledRows.length === 0) {
      setError('Please fill in at least one task title before saving.');
      return;
    }

    setIsLoading(true);

    try {
      await onSubmit(filledRows);
      // Reset rows
      setRows([createEmptyRow(1), createEmptyRow(2), createEmptyRow(3)]);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save tasks.');
    } finally {
      setIsLoading(false);
    }
  };

  const filledCount = rows.filter(r => r.title.trim().length > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-900/40 flex-shrink-0">
              <ListPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">
                Bulk Add Tasks & Schedules
              </h3>
              <p className="text-xs text-indigo-200 truncate">
                Add multiple daily tasks, meetings, client follow-ups, and payment targets at once
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informative Callout */}
        <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between text-xs text-indigo-950 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <span>Type titles below. Empty rows will be ignored automatically.</span>
          </div>
          <span className="font-bold text-indigo-700 bg-indigo-100/70 px-2 py-0.5 rounded-md">
            {filledCount} of {rows.length} Ready
          </span>
        </div>

        {/* Body Rows */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 flex-1 overflow-y-auto touch-scroll">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3">
            {rows.map((row, index) => {
              const isPayment = row.category === 'PAYMENT_COLLECTION';
              const isMeeting = row.category === 'MEETING';
              const isFollowUp = row.category === 'FOLLOW_UP';

              return (
                <div 
                  key={row.id} 
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-indigo-300 transition-all space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                        {index + 1}
                      </span>
                      
                      {/* Category selector */}
                      <select
                        value={row.category}
                        onChange={(e) => handleRowChange(index, 'category', e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-800 bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-sm"
                      >
                        {TASK_CATEGORIES.map(cat => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>

                      {/* Priority selector */}
                      <select
                        value={row.priority}
                        onChange={(e) => handleRowChange(index, 'priority', e.target.value)}
                        className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-sm"
                      >
                        {TASK_PRIORITIES.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Due Date */}
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          value={row.dueDate}
                          onChange={(e) => handleRowChange(index, 'dueDate', e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white font-semibold focus:ring-2 focus:ring-indigo-500 shadow-sm"
                        />
                      </div>

                      {/* Remove Row Button */}
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(index)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Remove Row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Title Input */}
                  <div>
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) => handleRowChange(index, 'title', e.target.value)}
                      placeholder={
                        isPayment ? 'e.g. Collect ₹ 25,000 from client XYZ for completed design phase' :
                        isMeeting ? 'e.g. Sprint review meeting with client leadership team' :
                        isFollowUp ? 'e.g. Call vendor regarding pending equipment delivery' :
                        'e.g. Prepare monthly company financial reconciliation report'
                      }
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-slate-900 text-sm font-medium bg-white focus:ring-2 focus:ring-indigo-500 shadow-sm placeholder-slate-400"
                    />
                  </div>

                  {/* Dynamic Category Specific Row inputs */}
                  {isPayment && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <input
                          type="number"
                          placeholder="Target Amount (₹)"
                          value={row.collectionAmount}
                          onChange={(e) => handleRowChange(index, 'collectionAmount', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 text-slate-900 font-bold bg-white focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="Client Name"
                          value={row.contactName}
                          onChange={(e) => handleRowChange(index, 'contactName', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 text-slate-900 bg-white focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <input
                          type="tel"
                          placeholder="Client Phone"
                          value={row.contactPhone}
                          onChange={(e) => handleRowChange(index, 'contactPhone', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 text-slate-900 bg-white focus:ring-2 focus:ring-amber-500 font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {isMeeting && (
                    <div className="pt-1 text-xs">
                      <input
                        type="text"
                        placeholder="Meeting Location or Google Meet / Zoom link"
                        value={row.meetingLocationOrLink}
                        onChange={(e) => handleRowChange(index, 'meetingLocationOrLink', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 text-slate-900 bg-white focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}

                  {isFollowUp && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                      <input
                        type="text"
                        placeholder="Person / Client Name"
                        value={row.contactName}
                        onChange={(e) => handleRowChange(index, 'contactName', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-purple-300 text-slate-900 bg-white focus:ring-2 focus:ring-purple-500"
                      />
                      <input
                        type="tel"
                        placeholder="Phone Number"
                        value={row.contactPhone}
                        onChange={(e) => handleRowChange(index, 'contactPhone', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-purple-300 text-slate-900 bg-white focus:ring-2 focus:ring-purple-500 font-mono"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Row Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="w-full py-2.5 rounded-xl border border-dashed border-indigo-300 hover:border-indigo-500 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Another Task Row</span>
            </button>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isLoading || filledCount === 0}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isLoading ? 'Saving All...' : `Save All Tasks (${filledCount})`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
