import React, { useState, useEffect } from 'react';
import { 
  X, 
  Wallet, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  MapPin, 
  UserPlus, 
  Info 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const QUICK_REASONS = [
  'Domain & Hosting',
  'Travel & Petrol',
  'Client Meeting & Refreshments',
  'Office Supplies',
  'Hardware & Equipment',
  'Software Subscription',
  'Electricity & Utilities',
  'Printing & Courier',
  'Emergency Maintenance',
  'Other Personal Expense'
];

const PAYMENT_METHODS = [
  'Personal UPI (GPay/PhonePe/Paytm)',
  'Personal Credit Card',
  'Personal Debit Card',
  'Cash Out-of-Pocket',
  'Personal Net Banking',
  'Other'
];

export function AddPersonalExpenseModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  onOpenAddPerson,
  spenders = [], 
  editingExpense = null,
  initialPerson = null,
}) {
  const { currentUser, isAdmin } = useAuth();

  const [formData, setFormData] = useState({
    personId: '',
    spentByPerson: '',
    amount: '',
    reason: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'Personal UPI (GPay/PhonePe/Paytm)',
    status: 'PENDING',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Initialize form state
  useEffect(() => {
    if (editingExpense) {
      setFormData({
        personId: editingExpense.personId || '',
        spentByPerson: editingExpense.spentByPerson || editingExpense.personName || '',
        amount: editingExpense.amount || '',
        reason: editingExpense.reason || '',
        description: editingExpense.description || '',
        date: editingExpense.date || new Date().toISOString().split('T')[0],
        paymentMethod: editingExpense.paymentMethod || 'Personal UPI (GPay/PhonePe/Paytm)',
        status: editingExpense.status || 'PENDING',
      });
    } else if (initialPerson) {
      const targetName = initialPerson.name || initialPerson.displayName || currentUser?.displayName || 'Team Member';
      const targetId = initialPerson.uid || initialPerson.id || currentUser?.uid;
      setFormData({
        personId: targetId,
        spentByPerson: targetName,
        amount: '',
        reason: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'Personal UPI (GPay/PhonePe/Paytm)',
        status: 'PENDING',
      });
    } else {
      // Default to current user
      const defaultName = currentUser?.displayName || currentUser?.email || 'Team Member';
      setFormData({
        personId: currentUser?.uid || '',
        spentByPerson: defaultName,
        amount: '',
        reason: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'Personal UPI (GPay/PhonePe/Paytm)',
        status: 'PENDING',
      });
    }
    setError(null);
  }, [editingExpense, initialPerson, currentUser, isOpen]);

  if (!isOpen) return null;

  const handleSelectPerson = (e) => {
    const selectedId = e.target.value;
    const matched = spenders.find(s => s.id === selectedId || s.uid === selectedId);
    if (matched) {
      setFormData(prev => ({
        ...prev,
        personId: matched.uid || matched.id,
        spentByPerson: matched.name || matched.displayName,
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        personId: selectedId,
        spentByPerson: selectedId,
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(formData.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    if (!formData.spentByPerson || !formData.spentByPerson.trim()) {
      setError('Please select or specify the person who spent this amount.');
      return;
    }

    if (!formData.reason || !formData.reason.trim()) {
      setError('Please enter the reason / purpose where this amount was spent.');
      return;
    }

    if (!formData.description || !formData.description.trim()) {
      setError('Please provide a description of the expenditure.');
      return;
    }

    setIsLoading(true);
    try {
      await onSubmit({
        ...formData,
        amount: numAmount,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save personal expense');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-900/40 flex-shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">
                {editingExpense ? 'Edit Personal Expense' : 'Record Personal Out-of-Pocket Expense'}
              </h3>
              <p className="text-xs text-indigo-200 truncate">
                Money spent by team member for company needs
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
        <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-start gap-2 text-xs text-indigo-950">
          <Info className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Independent of Company Ledger:</strong> This expense is tracked separately and will <u>not</u> deduct or add to the core Add Credit/Debit company balance.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto touch-scroll">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Person Who Spent */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-indigo-600" />
                <span>Person Who Spent Personal Funds</span>
                <span className="text-rose-500">*</span>
              </label>

              {isAdmin && onOpenAddPerson && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddPerson();
                  }}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>+ Add New Person</span>
                </button>
              )}
            </div>

            <select
              value={formData.personId}
              onChange={handleSelectPerson}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white shadow-sm"
              required
            >
              <option value="">Select Team Member / Person</option>
              {spenders.map((person) => (
                <option key={person.id || person.uid} value={person.uid || person.id}>
                  {person.name || person.displayName} {person.role === 'ADMIN' ? '(Admin)' : ''}
                </option>
              ))}
              {/* Fallback if current user is not in list */}
              {currentUser && !spenders.some(s => s.id === currentUser.uid || s.uid === currentUser.uid) && (
                <option value={currentUser.uid}>
                  {currentUser.displayName || currentUser.email} (You)
                </option>
              )}
            </select>
          </div>

          {/* Amount & Date in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Amount Spent (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-bold text-sm">
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-base font-bold focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Date of Spend <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                />
              </div>
            </div>
          </div>

          {/* Reason / Where Spent */}
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              <span>Where & Why Spent (Reason)</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Domain purchase on GoDaddy, Client lunch, Petrol travel"
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
            />

            {/* Quick chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_REASONS.slice(0, 6).map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, reason }))}
                  className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 border border-slate-200 transition-colors cursor-pointer"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          {/* Detailed Description */}
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span>Detailed Description / Notes</span>
              <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows="2"
              required
              placeholder="e.g. Paid from my personal GPay for Krishan hospital website domain renewal receipt attached."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
            />
          </div>

          {/* Payment Method & Status in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Paid Via (Personal Rail)
              </label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm bg-white"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Settlement Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shadow-sm bg-white ${
                  formData.status === 'SETTLED'
                    ? 'border-emerald-300 text-emerald-800 bg-emerald-50/50'
                    : 'border-amber-300 text-amber-800 bg-amber-50/50'
                }`}
              >
                <option value="PENDING">⏳ Pending Reimbursement (Company owes you)</option>
                <option value="SETTLED">✅ Already Settled / Reimbursed</option>
              </select>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/30 flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isLoading ? 'Saving...' : (editingExpense ? 'Update Expense' : 'Save Personal Expense')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
