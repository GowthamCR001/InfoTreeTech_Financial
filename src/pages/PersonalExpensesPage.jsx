import React, { useState, useMemo } from 'react';
import { 
  Wallet, 
  Search, 
  Download, 
  Clock, 
  CheckCircle2, 
  RotateCcw, 
  Trash2, 
  Edit3, 
  Users, 
  TrendingUp, 
  Check, 
  X,
  CreditCard,
  MapPin
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { SpenderSummaryCard } from '../components/personal/SpenderSummaryCard';
import { AddPersonalExpenseModal } from '../components/personal/AddPersonalExpenseModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { formatCurrency } from '../utils/currency';
import { formatDisplayDate } from '../utils/dateUtils';

export function PersonalExpensesPage() {
  const { 
    personalExpenses = [], 
    personalSpenders = [], 
    personalExpenseMetrics,
    teamMembers = [],
    addPersonalExpense,
    editPersonalExpense,
    deletePersonalExpense,
    toggleExpenseSettlement,
    addExpensePerson
  } = useFinance();

  const { currentUser, isAdmin } = useAuth();

  // Modals state
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
  const [selectedSpenderForAdd, setSelectedSpenderForAdd] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deletingExpense, setDeletingExpense] = useState(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPersonFilter, setSelectedPersonFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'SETTLED'
  const [selectedMonthFilter, setSelectedMonthFilter] = useState('ALL'); // 'YYYY-MM' | 'ALL'
  const [sortBy, setSortBy] = useState('date-desc'); // 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'

  // Primary team spenders: all active team account members (including Admin)
  const allAvailableSpenders = useMemo(() => {
    const map = new Map();

    // 1. Add active team members from Team Accounts
    teamMembers.forEach(m => {
      const name = m.displayName || m.email || 'Team Member';
      // Exclude synthetic or legacy test names
      if (!name.includes('Finance Lead') && !name.includes('dfgdf') && !name.includes('Test Person')) {
        map.set(name.toLowerCase(), {
          id: m.id || m.uid,
          uid: m.uid || m.id,
          name,
          displayName: name,
          email: m.email || '',
          phoneNumber: m.phoneNumber || '',
          role: m.role || 'TEAM_MEMBER',
        });
      }
    });

    // 2. Ensure current user is in list
    if (currentUser) {
      const currentName = currentUser.displayName || currentUser.email || 'Gowtham';
      if (!map.has(currentName.toLowerCase())) {
        map.set(currentName.toLowerCase(), {
          id: currentUser.uid,
          uid: currentUser.uid,
          name: currentName,
          displayName: currentName,
          email: currentUser.email || '',
          phoneNumber: currentUser.phoneNumber || '',
          role: currentUser.role || 'ADMIN',
        });
      }
    }

    return Array.from(map.values());
  }, [teamMembers, currentUser]);

  // Combined member cards: ALWAYS shows all team members with their real-time spend metrics
  const combinedMemberCards = useMemo(() => {
    return allAvailableSpenders.map(spender => {
      const metrics = personalExpenseMetrics?.byPerson?.find(
        p => p.name.toLowerCase() === spender.name.toLowerCase()
      );
      return {
        ...spender,
        name: spender.name,
        role: spender.role,
        count: metrics?.count || 0,
        totalSpent: metrics?.totalSpent || 0,
        pending: metrics?.pending || 0,
        settled: metrics?.settled || 0,
      };
    }).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [allAvailableSpenders, personalExpenseMetrics?.byPerson]);

  // Months available for filter
  const availableMonths = useMemo(() => {
    const monthsSet = new Set();
    personalExpenses.forEach(exp => {
      if (exp.date) {
        monthsSet.add(exp.date.slice(0, 7)); // YYYY-MM
      }
    });
    return Array.from(monthsSet).sort().reverse();
  }, [personalExpenses]);

  // Filtered and sorted expenses
  const filteredExpenses = useMemo(() => {
    return personalExpenses.filter(exp => {
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const person = (exp.spentByPerson || exp.personName || '').toLowerCase();
        const reason = (exp.reason || '').toLowerCase();
        const desc = (exp.description || '').toLowerCase();
        const payment = (exp.paymentMethod || '').toLowerCase();
        if (!person.includes(q) && !reason.includes(q) && !desc.includes(q) && !payment.includes(q)) {
          return false;
        }
      }

      // Person filter
      if (selectedPersonFilter !== 'ALL') {
        const personName = (exp.spentByPerson || exp.personName || '').toLowerCase();
        if (personName !== selectedPersonFilter.toLowerCase()) {
          return false;
        }
      }

      // Status filter
      if (selectedStatusFilter !== 'ALL') {
        if (exp.status !== selectedStatusFilter) {
          return false;
        }
      }

      // Month filter
      if (selectedMonthFilter !== 'ALL') {
        if (!exp.date || !exp.date.startsWith(selectedMonthFilter)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'date-desc') {
        return (b.date || '').localeCompare(a.date || '');
      }
      if (sortBy === 'date-asc') {
        return (a.date || '').localeCompare(b.date || '');
      }
      if (sortBy === 'amount-desc') {
        return (b.amount || 0) - (a.amount || 0);
      }
      if (sortBy === 'amount-asc') {
        return (a.amount || 0) - (b.amount || 0);
      }
      return 0;
    });
  }, [personalExpenses, searchQuery, selectedPersonFilter, selectedStatusFilter, selectedMonthFilter, sortBy]);

  // Handlers
  const handleSaveExpense = async (data) => {
    if (editingExpense) {
      await editPersonalExpense(editingExpense.id, data);
      setEditingExpense(null);
    } else {
      await addPersonalExpense(data);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    await deletePersonalExpense(deletingExpense.id);
    setDeletingExpense(null);
  };

  const handleToggleStatus = async (expense) => {
    const nextStatus = expense.status === 'SETTLED' ? 'PENDING' : 'SETTLED';
    await toggleExpenseSettlement(expense.id, nextStatus);
  };

  const handleExportCSV = () => {
    if (filteredExpenses.length === 0) {
      alert('No expense records to export.');
      return;
    }

    const headers = ['Date', 'Spent By', 'Amount (INR)', 'Where/Reason', 'Description', 'Payment Method', 'Status', 'Recorded By', 'Created At'];
    const rows = filteredExpenses.map(e => [
      e.date || '',
      `"${(e.spentByPerson || e.personName || '').replace(/"/g, '""')}"`,
      e.amount || 0,
      `"${(e.reason || '').replace(/"/g, '""')}"`,
      `"${(e.description || '').replace(/"/g, '""')}"`,
      `"${(e.paymentMethod || '').replace(/"/g, '""')}"`,
      e.status || 'PENDING',
      `"${(e.createdByName || '').replace(/"/g, '""')}"`,
      e.createdAt || ''
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `InfoTreeTech_Team_Personal_Spends_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner Notice */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-indigo-800/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-xl bg-indigo-600/90 text-white shadow-lg shadow-indigo-950/60 flex-shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Team Personal Spends
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                Out-of-Pocket Reimbursements
              </span>
            </div>
            <p className="text-xs sm:text-sm text-indigo-200/90 mt-1 max-w-2xl leading-relaxed">
              Track money spent by each team member from their personal funds for company expenses. 
              Maintained strictly as a separate register so it does <strong>not</strong> distort the main Add Credit or Add Debit company cash ledger.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <button
            onClick={() => {
              setEditingExpense(null);
              setSelectedSpenderForAdd(null);
              setIsAddExpenseModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            <span>+ Record Personal Spend</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Spent */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
              Total Personal Spends
            </span>
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
              ₹ {formatCurrency(personalExpenseMetrics.totalSpent)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              Across {personalExpenseMetrics.count} recorded vouchers
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 flex-shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Pending Reimbursement */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-amber-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider block">
              Pending Reimbursement
            </span>
            <div className="text-xl sm:text-2xl font-black text-amber-600 tracking-tight mt-1">
              ₹ {formatCurrency(personalExpenseMetrics.totalPending)}
            </div>
            <p className="text-[11px] text-amber-700/80 mt-1 font-medium">
              Company owes to team members
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 text-amber-600 flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Settled Amount */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-emerald-200/80 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
              Settled / Reimbursed
            </span>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 tracking-tight mt-1">
              ₹ {formatCurrency(personalExpenseMetrics.totalSettled)}
            </div>
            <p className="text-[11px] text-emerald-700/80 mt-1 font-medium">
              Cleared & settled expenses
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 flex-shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Team Spenders */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
              Active Team Spenders
            </span>
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
              {personalExpenseMetrics.byPerson.length || allAvailableSpenders.length} Members
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              {allAvailableSpenders.map(s => s.name.split(' ')[0]).slice(0, 3).join(', ')}...
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 text-slate-700 flex-shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* SECTION: How much each person spent */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Personal Amount Spent by Each Member</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any member card to immediately filter the expense register below
            </p>
          </div>

          {selectedPersonFilter !== 'ALL' && (
            <button
              onClick={() => setSelectedPersonFilter('ALL')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Show All Team Members</span>
            </button>
          )}
        </div>

        {/* Grid of Persons: Always displays each Team Account Member (Gowtham, Adarsh, Karthik) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {combinedMemberCards.map((spender, idx) => (
            <SpenderSummaryCard
              key={spender.name}
              spender={spender}
              index={idx}
              isSelected={selectedPersonFilter.toLowerCase() === spender.name.toLowerCase()}
              onClickFilter={() => {
                if (selectedPersonFilter.toLowerCase() === spender.name.toLowerCase()) {
                  setSelectedPersonFilter('ALL');
                } else {
                  setSelectedPersonFilter(spender.name);
                }
              }}
              onAddSpend={(targetSpender) => {
                setSelectedSpenderForAdd(targetSpender);
                setEditingExpense(null);
                setIsAddExpenseModalOpen(true);
              }}
            />
          ))}
        </div>
      </div>

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search description, reason/location, spender name, or payment rail..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filters & Export */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter by Spender */}
            <select
              value={selectedPersonFilter}
              onChange={(e) => setSelectedPersonFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Team Members</option>
              {allAvailableSpenders.map(s => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Filter by Status */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">⏳ Pending Reimbursement</option>
              <option value="SETTLED">✅ Settled / Reimbursed</option>
            </select>

            {/* Filter by Month */}
            {availableMonths.length > 0 && (
              <select
                value={selectedMonthFilter}
                onChange={(e) => setSelectedMonthFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Months</option>
                {availableMonths.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            {/* Export CSV */}
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Export filtered records to CSV"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </div>

        {/* Active filter summary pill */}
        {(selectedPersonFilter !== 'ALL' || selectedStatusFilter !== 'ALL' || selectedMonthFilter !== 'ALL' || searchQuery) && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex-wrap">
            <span className="font-semibold text-slate-700">Active filters:</span>
            {selectedPersonFilter !== 'ALL' && (
              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold flex items-center gap-1">
                Member: {selectedPersonFilter}
                <button onClick={() => setSelectedPersonFilter('ALL')}><X className="w-3 h-3" /></button>
              </span>
            )}
            {selectedStatusFilter !== 'ALL' && (
              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold flex items-center gap-1">
                Status: {selectedStatusFilter}
                <button onClick={() => setSelectedStatusFilter('ALL')}><X className="w-3 h-3" /></button>
              </span>
            )}
            {selectedMonthFilter !== 'ALL' && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold flex items-center gap-1">
                Month: {selectedMonthFilter}
                <button onClick={() => setSelectedMonthFilter('ALL')}><X className="w-3 h-3" /></button>
              </span>
            )}
            {searchQuery && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold flex items-center gap-1">
                Search: "{searchQuery}"
                <button onClick={() => setSearchQuery('')}><X className="w-3 h-3" /></button>
              </span>
            )}
            <button
              onClick={() => {
                setSelectedPersonFilter('ALL');
                setSelectedStatusFilter('ALL');
                setSelectedMonthFilter('ALL');
                setSearchQuery('');
              }}
              className="text-xs text-rose-600 hover:text-rose-700 font-semibold underline cursor-pointer ml-auto"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>

      {/* EXPENSE TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Personal Expense Ledger
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
              {filteredExpenses.length} records
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="font-medium text-slate-700 bg-transparent border-0 cursor-pointer focus:outline-none"
            >
              <option value="date-desc">Newest Date First</option>
              <option value="date-asc">Oldest Date First</option>
              <option value="amount-desc">Highest Amount First</option>
              <option value="amount-asc">Lowest Amount First</option>
            </select>
          </div>
        </div>

        {filteredExpenses.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Spent By</th>
                  <th className="py-3 px-4">Reason / Where Spent</th>
                  <th className="py-3 px-4">Description & Payment</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredExpenses.map((exp) => {
                  const isSettled = exp.status === 'SETTLED';
                  const personName = exp.spentByPerson || exp.personName || 'Team Member';

                  return (
                    <tr 
                      key={exp.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Date */}
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(exp.date)}
                      </td>

                      {/* Spent By */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center flex-shrink-0">
                            {personName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight">
                              {personName}
                            </span>
                            {exp.createdByName && exp.createdByName !== personName && (
                              <span className="text-[10px] text-slate-400 block leading-none mt-0.5">
                                by {exp.createdByName}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Reason / Where Spent */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 font-semibold text-xs border border-indigo-100">
                          <MapPin className="w-3 h-3 text-indigo-600 flex-shrink-0" />
                          <span className="truncate max-w-[180px]">{exp.reason}</span>
                        </div>
                      </td>

                      {/* Description & Payment Mode */}
                      <td className="py-3.5 px-4">
                        <p className="text-slate-800 font-medium text-xs sm:text-sm leading-snug line-clamp-2 max-w-sm">
                          {exp.description}
                        </p>
                        <span className="text-[11px] text-slate-500 font-mono mt-0.5 inline-flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-slate-400" />
                          {exp.paymentMethod || 'Personal UPI'}
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="font-extrabold text-slate-900 text-sm sm:text-base">
                          ₹ {formatCurrency(exp.amount)}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isSettled ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Settled</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Toggle Settlement (Admin or any user) */}
                          <button
                            onClick={() => handleToggleStatus(exp)}
                            title={isSettled ? 'Mark as Pending Reimbursement' : 'Mark as Settled / Reimbursed'}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                              isSettled
                                ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'
                                : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {isSettled ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Edit */}
                          <button
                            onClick={() => {
                              setEditingExpense(exp);
                              setIsAddExpenseModalOpen(true);
                            }}
                            title="Edit Expense"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => setDeletingExpense(exp)}
                            title="Delete Expense"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
              <Wallet className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-slate-800">
              No Personal Expenses Found
            </h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {searchQuery || selectedPersonFilter !== 'ALL' || selectedStatusFilter !== 'ALL'
                ? 'No expenses matched your filter criteria. Try adjusting your search or filters.'
                : 'No personal out-of-pocket expenses have been recorded yet. Click below to record the first expense.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                onClick={() => {
                  setEditingExpense(null);
                  setIsAddExpenseModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Wallet className="w-4 h-4" />
                <span>+ Record First Personal Expense</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Record / Edit Expense Modal */}
      <AddPersonalExpenseModal
        isOpen={isAddExpenseModalOpen}
        onClose={() => {
          setIsAddExpenseModalOpen(false);
          setEditingExpense(null);
          setSelectedSpenderForAdd(null);
        }}
        onSubmit={handleSaveExpense}
        spenders={allAvailableSpenders}
        editingExpense={editingExpense}
        initialPerson={selectedSpenderForAdd}
      />

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingExpense)}
        title="Delete Personal Expense Record?"
        message={`Are you sure you want to delete this ₹ ${formatCurrency(deletingExpense?.amount || 0)} personal expense (${deletingExpense?.reason}) spent by ${deletingExpense?.spentByPerson}? This action cannot be undone.`}
        confirmLabel="Yes, Delete Record"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingExpense(null)}
      />
    </div>
  );
}
