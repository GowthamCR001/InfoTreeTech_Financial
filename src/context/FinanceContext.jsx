import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { isFirebaseConfigured } from '../services/firebase';
import { 
  subscribeTransactions, 
  createTransaction, 
  updateTransaction, 
  softDeleteTransaction,
  purgeAllLedgerTransactions
} from '../services/transactionService';
import { 
  subscribeCompanySettings, 
  updateCompanySettings 
} from '../services/companyService';
import { subscribeAuditLogs } from '../services/auditService';
import { 
  subscribeUsers, 
  toggleUserStatus, 
  changeUserRole,
  createTeamMemberAccount,
  updateTeamMember,
  updateMemberPermissions,
  deleteTeamMember,
  purgeSoftDeletedUsers
} from '../services/teamService';
import {
  subscribePersonalExpenses,
  addPersonalExpense,
  updatePersonalExpense,
  deletePersonalExpense,
  toggleExpenseSettlement,
  addExpensePerson
} from '../services/personalExpenseService';
import {
  subscribeTasks,
  createTask,
  createMultipleTasks,
  updateTask,
  toggleTaskStatus,
  moveTaskToNextDay,
  deleteTask,
  getNextDayString
} from '../services/taskService.js';
import { 
  calculateTotals, 
  computeRunningBalances, 
  toPaise 
} from '../utils/currency';
import { extractYearMonth } from '../utils/dateUtils';
import { 
  INITIAL_COMPANY_SETTINGS, 
  INITIAL_TRANSACTIONS, 
  INITIAL_AUDIT_LOGS, 
  INITIAL_USERS 
} from '../utils/sampleData';

const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const { currentUser, isDemoMode } = useAuth();

  const [companySettings, setCompanySettings] = useState(INITIAL_COMPANY_SETTINGS);
  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [teamMembers, setTeamMembers] = useState(INITIAL_USERS);
  const [archivedMembers, setArchivedMembers] = useState([]);
  const [personalExpenses, setPersonalExpenses] = useState([]);
  const [personalSpenders, setPersonalSpenders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(!isDemoMode);
  const [errorNotice, setErrorNotice] = useState(null);

  // Firestore real-time subscriptions when Firebase is configured
  useEffect(() => {
    if (isDemoMode || !isFirebaseConfigured() || !currentUser) {
      setIsLoadingData(false);
      return;
    }

    setIsLoadingData(true);
    let unsubSettings = () => {};
    let unsubTransactions = () => {};
    let unsubAudit = () => {};
    let unsubUsers = () => {};
    let unsubPersonalExp = () => {};
    let unsubTasks = () => {};

    try {
      // 1. Subscribe Company Settings
      unsubSettings = subscribeCompanySettings(
        (data) => setCompanySettings(data),
        (err) => console.warn('Settings stream warning:', err.message)
      );

      // 2. Subscribe Transactions
      unsubTransactions = subscribeTransactions(
        (data) => {
          setTransactions(data);
          setIsLoadingData(false);
        },
        (err) => {
          console.error('Transactions stream error:', err);
          setErrorNotice(err.message);
          setIsLoadingData(false);
        }
      );

      // 3. Subscribe Audit Logs (if Admin)
      if (currentUser.role === 'ADMIN') {
        unsubAudit = subscribeAuditLogs(
          (data) => setAuditLogs(data),
          (err) => console.warn('Audit logs permission/stream notice:', err.message)
        );
      }

      // 4. Subscribe Team Members (for all authenticated members)
      unsubUsers = subscribeUsers(
        (active, archived) => {
          setTeamMembers(active);
          setArchivedMembers(archived || []);
        },
        (err) => console.warn('Users stream notice:', err.message)
      );

      // 5. Subscribe Personal Expenses (for all authenticated members)
      unsubPersonalExp = subscribePersonalExpenses(
        ({ expenses, spenders }) => {
          setPersonalExpenses(expenses);
          setPersonalSpenders(spenders);
        },
        (err) => console.warn('Personal expenses stream notice:', err.message)
      );

      // 6. Subscribe Tasks (for all authenticated members)
      unsubTasks = subscribeTasks(
        (allTasks) => {
          setTasks(allTasks);
        },
        (err) => console.warn('Tasks stream notice:', err.message)
      );
    } catch (err) {
      console.error('Firestore subscription error:', err);
      setIsLoadingData(false);
    }

    return () => {
      unsubSettings();
      unsubTransactions();
      unsubAudit();
      unsubUsers();
      unsubPersonalExp();
      unsubTasks();
    };
  }, [isDemoMode, currentUser]);

  // Dynamic calculations using integer paise arithmetic
  const activeTransactions = useMemo(() => {
    return transactions.filter(t => !t.isDeleted);
  }, [transactions]);

  // Overall financial totals
  const totals = useMemo(() => {
    return calculateTotals(companySettings.openingBalance, activeTransactions);
  }, [companySettings.openingBalance, activeTransactions]);

  // Current month totals (Oct 2026 / current date month)
  const currentMonthTotals = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');

    const monthTxs = activeTransactions.filter(t => {
      if (t.month && t.year) {
        return Number(t.year) === currentYear && String(t.month).padStart(2, '0') === currentMonth;
      }
      if (t.transactionDate) {
        const parts = t.transactionDate.split('-');
        return Number(parts[0]) === currentYear && parts[1] === currentMonth;
      }
      return false;
    });

    let creditsPaise = 0;
    let debitsPaise = 0;

    for (const tx of monthTxs) {
      const paise = tx.amountInPaise !== undefined ? tx.amountInPaise : toPaise(tx.amount);
      if (tx.transactionType === 'CREDIT') {
        creditsPaise += paise;
      } else {
        debitsPaise += paise;
      }
    }

    return {
      monthString: `${currentMonth}/${currentYear}`,
      credits: creditsPaise / 100,
      debits: debitsPaise / 100,
      count: monthTxs.length,
    };
  }, [activeTransactions]);

  // Transactions with running balances calculated chronologically and returned in descending display order
  const transactionsWithRunningBalance = useMemo(() => {
    return computeRunningBalances(companySettings.openingBalance, activeTransactions, 'desc');
  }, [companySettings.openingBalance, activeTransactions]);

  // Personal Expenses metrics and per-person breakdown (COMPLETELY SEPARATE FROM LEDGER)
  const personalExpenseMetrics = useMemo(() => {
    let totalSpentPaise = 0;
    let pendingPaise = 0;
    let settledPaise = 0;

    const personMap = {};

    for (const exp of personalExpenses) {
      const paise = exp.amountInPaise !== undefined ? exp.amountInPaise : toPaise(exp.amount);
      totalSpentPaise += paise;

      const isSettled = exp.status === 'SETTLED';
      if (isSettled) {
        settledPaise += paise;
      } else {
        pendingPaise += paise;
      }

      const pKey = (exp.spentByPerson || exp.personName || 'Team Member').trim();
      if (!personMap[pKey]) {
        personMap[pKey] = {
          name: pKey,
          personId: exp.personId,
          totalSpentPaise: 0,
          pendingPaise: 0,
          settledPaise: 0,
          count: 0,
        };
      }

      personMap[pKey].totalSpentPaise += paise;
      personMap[pKey].count += 1;
      if (isSettled) {
        personMap[pKey].settledPaise += paise;
      } else {
        personMap[pKey].pendingPaise += paise;
      }
    }

    const byPerson = Object.values(personMap).map(p => ({
      ...p,
      totalSpent: p.totalSpentPaise / 100,
      pending: p.pendingPaise / 100,
      settled: p.settledPaise / 100,
    })).sort((a, b) => b.totalSpent - a.totalSpent);

    return {
      totalSpent: totalSpentPaise / 100,
      totalPending: pendingPaise / 100,
      totalSettled: settledPaise / 100,
      count: personalExpenses.length,
      byPerson,
    };
  }, [personalExpenses]);

  // Task metrics calculation (Daily tasks, meetings, follow-ups, payment collections)
  const taskMetrics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    let pendingCount = 0;
    let inProgressCount = 0;
    let completedCount = 0;
    let todayCount = 0;
    let overdueCount = 0;
    let paymentPendingAmount = 0;

    for (const t of tasks) {
      const isDone = t.status === 'COMPLETED';
      if (isDone) {
        completedCount++;
      } else {
        pendingCount++;
        if (t.status === 'IN_PROGRESS') {
          inProgressCount++;
        }
        if (t.dueDate === todayStr) {
          todayCount++;
        } else if (t.dueDate && t.dueDate < todayStr) {
          overdueCount++;
        }
        if (t.category === 'PAYMENT_COLLECTION' && t.collectionAmount) {
          paymentPendingAmount += Number(t.collectionAmount || 0);
        }
      }
    }

    return {
      total: tasks.length,
      pendingCount,
      inProgressCount,
      completedCount,
      todayCount,
      overdueCount,
      paymentPendingAmount,
    };
  }, [tasks]);

  // Add Transaction
  const handleAddTransaction = async (txData) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      const numAmount = parseFloat(txData.amount);
      const { year, month } = extractYearMonth(txData.transactionDate);
      const newTx = {
        id: `tx-${Date.now().toString().slice(-6)}`,
        ...txData,
        amount: numAmount,
        amountInPaise: toPaise(numAmount),
        createdBy: currentUser.uid,
        createdByName: currentUser.displayName,
        createdByEmail: currentUser.email,
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
        isDeleted: false,
        month,
        year,
      };

      setTransactions(prev => [newTx, ...prev]);

      // Append demo audit log
      const newAudit = {
        id: `audit-${Date.now().toString().slice(-6)}`,
        transactionId: newTx.id,
        action: 'CREATE',
        userId: currentUser.uid,
        userEmail: currentUser.email,
        timestamp: { seconds: Math.floor(Date.now() / 1000) },
        summary: `Created ${newTx.transactionType} of ₹ ${numAmount.toLocaleString('en-IN')} for ${newTx.contactName}`,
        previousValues: null,
        newValues: newTx,
      };
      setAuditLogs(prev => [newAudit, ...prev]);
      return newTx;
    }

    const created = await createTransaction(txData, currentUser);
    if (created && created.id) {
      setTransactions(prev => {
        if (prev.some(t => t.id === created.id)) return prev;
        return [created, ...prev];
      });
    }
    return created;
  };

  // Edit Transaction (Admin only)
  const handleEditTransaction = async (id, updatedData, previousData) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can edit transactions.');
    }

    if (isDemoMode) {
      const numAmount = parseFloat(updatedData.amount);
      const { year, month } = extractYearMonth(updatedData.transactionDate);

      setTransactions(prev => prev.map(t => {
        if (t.id === id) {
          return {
            ...t,
            ...updatedData,
            amount: numAmount,
            amountInPaise: toPaise(numAmount),
            updatedBy: currentUser.uid,
            updatedByName: currentUser.displayName,
            updatedAt: { seconds: Math.floor(Date.now() / 1000) },
            month,
            year,
          };
        }
        return t;
      }));

      const newAudit = {
        id: `audit-${Date.now().toString().slice(-6)}`,
        transactionId: id,
        action: 'UPDATE',
        userId: currentUser.uid,
        userEmail: currentUser.email,
        timestamp: { seconds: Math.floor(Date.now() / 1000) },
        summary: `Updated transaction #${id.slice(0, 8)}: Amount changed to ₹ ${numAmount.toLocaleString('en-IN')}`,
        previousValues: previousData,
        newValues: updatedData,
      };
      setAuditLogs(prev => [newAudit, ...prev]);
      return;
    }

    const updated = await updateTransaction(id, updatedData, previousData, currentUser);
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updatedData } : t));
    return updated;
  };

  // Delete Transaction (Admin only, Soft Delete)
  const handleDeleteTransaction = async (id, previousData) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can delete transactions.');
    }

    if (isDemoMode) {
      setTransactions(prev => prev.map(t => {
        if (t.id === id) {
          return {
            ...t,
            isDeleted: true,
            deletedBy: currentUser.uid,
            deletedByName: currentUser.displayName,
            deletedAt: { seconds: Math.floor(Date.now() / 1000) },
          };
        }
        return t;
      }));

      const newAudit = {
        id: `audit-${Date.now().toString().slice(-6)}`,
        transactionId: id,
        action: 'DELETE',
        userId: currentUser.uid,
        userEmail: currentUser.email,
        timestamp: { seconds: Math.floor(Date.now() / 1000) },
        summary: `Soft-deleted transaction #${id.slice(0, 8)} (${previousData?.description}, ₹ ${(previousData?.amount || 0).toLocaleString('en-IN')})`,
        previousValues: previousData,
        newValues: { isDeleted: true },
      };
      setAuditLogs(prev => [newAudit, ...prev]);
      return;
    }

    const res = await softDeleteTransaction(id, previousData, currentUser);
    setTransactions(prev => prev.filter(t => t.id !== id));
    return res;
  };

  // Update Company Settings (Admin only)
  const handleUpdateCompanySettings = async (newSettings) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can change company settings.');
    }

    if (isDemoMode) {
      const numOpening = parseFloat(newSettings.openingBalance || 0);
      setCompanySettings(prev => ({
        ...prev,
        ...newSettings,
        openingBalance: numOpening,
        openingBalanceInPaise: toPaise(numOpening),
      }));
      return;
    }

    return await updateCompanySettings(newSettings, currentUser);
  };

  // Toggle Team Member Status (Admin only)
  const handleToggleUserStatus = async (uid, isActive) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can modify user accounts.');
    }

    if (isDemoMode) {
      setTeamMembers(prev => prev.map(u => u.uid === uid ? { ...u, isActive } : u));
      return;
    }

    return await toggleUserStatus(uid, isActive, currentUser);
  };

  // Change Team Member Role (Admin only)
  const handleChangeUserRole = async (uid, role) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can change account roles.');
    }

    if (isDemoMode) {
      setTeamMembers(prev => prev.map(u => u.uid === uid ? { ...u, role } : u));
      return;
    }

    return await changeUserRole(uid, role, currentUser);
  };

  // Provision New Team Member
  const handleProvisionMember = async ({ displayName, email, phoneNumber, role, password, permissions }) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can provision new team members.');
    }

    if (isDemoMode) {
      const cleanPermissions = role === 'ADMIN'
        ? { canAddCredit: true, canAddDebit: true }
        : {
            canAddCredit: Boolean(permissions?.canAddCredit),
            canAddDebit: Boolean(permissions?.canAddDebit),
          };

      const newMember = {
        uid: `user-demo-${Date.now().toString().slice(-4)}`,
        displayName: displayName.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: phoneNumber || '',
        role: role || 'TEAM_MEMBER',
        isActive: true,
        permissions: cleanPermissions,
        createdAt: new Date().toISOString(),
      };
      setTeamMembers(prev => [newMember, ...prev]);
      return newMember;
    }

    return await createTeamMemberAccount({ displayName, email, phoneNumber, role, password, permissions }, currentUser);
  };

  // Edit Team Member (Admin only)
  const handleEditTeamMember = async (uid, updatedData) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can edit team member accounts.');
    }

    if (isDemoMode) {
      setTeamMembers(prev => prev.map(u => {
        if (u.uid === uid) {
          return {
            ...u,
            ...updatedData,
            displayName: updatedData.displayName?.trim() || u.displayName,
            email: updatedData.email?.trim().toLowerCase() || u.email,
            phoneNumber: updatedData.phoneNumber !== undefined ? updatedData.phoneNumber : u.phoneNumber,
            role: updatedData.role || u.role,
            permissions: updatedData.permissions !== undefined ? updatedData.permissions : u.permissions,
          };
        }
        return u;
      }));
      return;
    }

    return await updateTeamMember(uid, updatedData, currentUser);
  };

  // Configure Granular Permissions for Team Member (Admin only)
  const handleUpdateMemberPermissions = async (uid, permissions) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can modify member permissions.');
    }

    if (isDemoMode) {
      setTeamMembers(prev => prev.map(u => {
        if (u.uid === uid) {
          return {
            ...u,
            permissions: {
              canAddCredit: Boolean(permissions?.canAddCredit),
              canAddDebit: Boolean(permissions?.canAddDebit),
            },
          };
        }
        return u;
      }));
      return permissions;
    }

    return await updateMemberPermissions(uid, permissions, currentUser);
  };

  // Delete Team Member (Admin only)
  const handleDeleteTeamMember = async (uid) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can delete team member accounts.');
    }

    if (uid === currentUser.uid) {
      throw new Error('Operation denied: You cannot delete your own administrative account.');
    }

    if (isDemoMode) {
      setTeamMembers(prev => prev.filter(u => u.uid !== uid));
      return;
    }

    return await deleteTeamMember(uid, currentUser);
  };

  // Permanently purge archived member documents from Firestore (Admin only)
  const handlePurgeArchivedMembers = async () => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can purge archived accounts.');
    }
    if (isDemoMode) {
      setArchivedMembers([]);
      return 0;
    }
    return await purgeSoftDeletedUsers(currentUser);
  };

  // Permanently purge all ledger transactions and audit logs (Admin only)
  const handlePurgeAllTransactions = async () => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can reset the ledger.');
    }
    if (isDemoMode) {
      setTransactions([]);
      setAuditLogs([]);
      setCompanySettings(prev => ({
        ...prev,
        openingBalance: 0,
        openingBalanceInPaise: 0,
      }));
      return { purgedTxCount: 0, purgedAuditCount: 0 };
    }
    const result = await purgeAllLedgerTransactions(currentUser);
    setTransactions([]);
    setAuditLogs([]);
    return result;
  };

  // =========================================================================
  // PERSONAL EXPENSES ACTIONS (Team Out-of-Pocket Spends)
  // =========================================================================

  const handleAddPersonalExpense = async (expenseData) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      const numAmount = parseFloat(expenseData.amount);
      const newExp = {
        id: `pexp_demo_${Date.now()}`,
        personId: expenseData.personId || currentUser.uid,
        spentByPerson: expenseData.spentByPerson || currentUser.displayName || 'Team Member',
        amount: numAmount,
        amountInPaise: toPaise(numAmount),
        reason: expenseData.reason,
        description: expenseData.description,
        date: expenseData.date || new Date().toISOString().split('T')[0],
        paymentMethod: expenseData.paymentMethod || 'Personal UPI',
        status: expenseData.status || 'PENDING',
        createdAt: new Date().toISOString(),
        createdBy: currentUser.uid,
        createdByName: currentUser.displayName,
      };
      setPersonalExpenses(prev => [newExp, ...prev]);
      return newExp;
    }

    return await addPersonalExpense(expenseData, currentUser);
  };

  const handleEditPersonalExpense = async (expenseId, updatedFields) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setPersonalExpenses(prev => prev.map(e => {
        if (e.id === expenseId) {
          const numAmount = updatedFields.amount !== undefined ? parseFloat(updatedFields.amount) : e.amount;
          return {
            ...e,
            ...updatedFields,
            amount: numAmount,
            amountInPaise: toPaise(numAmount),
            updatedAt: new Date().toISOString(),
          };
        }
        return e;
      }));
      return;
    }

    return await updatePersonalExpense(expenseId, updatedFields, currentUser);
  };

  const handleDeletePersonalExpense = async (expenseId) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setPersonalExpenses(prev => prev.filter(e => e.id !== expenseId));
      return { success: true };
    }

    return await deletePersonalExpense(expenseId, currentUser);
  };

  const handleToggleExpenseSettlement = async (expenseId, targetStatus) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setPersonalExpenses(prev => prev.map(e => {
        if (e.id === expenseId) {
          const newStatus = targetStatus || (e.status === 'SETTLED' ? 'PENDING' : 'SETTLED');
          return {
            ...e,
            status: newStatus,
            settledAt: newStatus === 'SETTLED' ? new Date().toISOString() : null,
            settledBy: newStatus === 'SETTLED' ? (currentUser.displayName || currentUser.email) : null,
          };
        }
        return e;
      }));
      return;
    }

    return await toggleExpenseSettlement(expenseId, targetStatus, currentUser);
  };

  const handleAddExpensePerson = async (personData) => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Only administrators can add new team persons.');
    }

    if (isDemoMode) {
      const newPerson = {
        id: `spender_demo_${Date.now()}`,
        uid: `spender_demo_${Date.now()}`,
        name: personData.displayName.trim(),
        displayName: personData.displayName.trim(),
        email: personData.email || '',
        phoneNumber: personData.phoneNumber || '',
        role: 'TEAM_MEMBER',
        isPersonalSpender: true,
      };
      setPersonalSpenders(prev => [...prev, newPerson]);
      return newPerson;
    }

    return await addExpensePerson(personData, currentUser);
  };

  // =========================================================================
  // TASK MANAGEMENT ACTIONS (Daily tasks, meetings, follow-ups, collections)
  // =========================================================================

  const handleCreateTask = async (taskData) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      const newTask = {
        id: `task_demo_${Date.now()}`,
        ...taskData,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        createdBy: currentUser.uid,
        createdByName: currentUser.displayName || 'Authorized Member',
        postponeCount: 0,
        history: [],
      };
      setTasks(prev => [newTask, ...prev]);
      return newTask;
    }

    return await createTask(taskData, currentUser);
  };

  const handleCreateMultipleTasks = async (tasksArray) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      const created = tasksArray.map((t, idx) => ({
        id: `task_demo_${Date.now()}_${idx}`,
        ...t,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        createdBy: currentUser.uid,
        createdByName: currentUser.displayName || 'Authorized Member',
        postponeCount: 0,
        history: [],
      }));
      setTasks(prev => [...created, ...prev]);
      return created;
    }

    return await createMultipleTasks(tasksArray, currentUser);
  };

  const handleUpdateTask = async (taskId, updatedFields) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...updatedFields } : t));
      return;
    }

    return await updateTask(taskId, updatedFields, currentUser);
  };

  const handleToggleTaskStatus = async (taskId, targetStatus) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setTasks(prev => prev.map(t => {
        if (t.id === taskId) {
          const isDone = targetStatus === 'COMPLETED';
          return {
            ...t,
            status: isDone ? 'COMPLETED' : 'PENDING',
            completedAt: isDone ? new Date().toISOString() : null,
            completedBy: isDone ? (currentUser.displayName || currentUser.email) : null,
          };
        }
        return t;
      }));
      return;
    }

    return await toggleTaskStatus(taskId, targetStatus, currentUser);
  };

  const handleMoveTaskToNextDay = async (taskId) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setTasks(prev => prev.map(t => {
        if (t.id === taskId) {
          const nextDay = getNextDayString(t.dueDate);
          return {
            ...t,
            dueDate: nextDay,
            status: 'PENDING',
            postponeCount: (t.postponeCount || 0) + 1,
            history: [
              ...(t.history || []),
              {
                action: 'MOVED_TO_NEXT_DAY',
                from: t.dueDate,
                to: nextDay,
                movedAt: new Date().toISOString(),
                movedBy: currentUser.displayName || currentUser.email,
              }
            ],
          };
        }
        return t;
      }));
      return;
    }

    return await moveTaskToNextDay(taskId, currentUser);
  };

  const handleDeleteTask = async (taskId) => {
    if (!currentUser) throw new Error('You must be signed in.');

    if (isDemoMode) {
      setTasks(prev => prev.filter(t => t.id !== taskId));
      return { success: true };
    }

    return await deleteTask(taskId, currentUser);
  };

  const value = {
    companySettings,
    transactions: activeTransactions,
    allTransactions: transactions,
    transactionsWithRunningBalance,
    totals,
    currentMonthTotals,
    auditLogs,
    teamMembers,
    archivedMembers,
    personalExpenses,
    personalSpenders,
    personalExpenseMetrics,
    tasks,
    taskMetrics,
    isLoadingData,
    errorNotice,
    setErrorNotice,
    addTransaction: handleAddTransaction,
    editTransaction: handleEditTransaction,
    deleteTransaction: handleDeleteTransaction,
    saveCompanySettings: handleUpdateCompanySettings,
    toggleUserStatus: handleToggleUserStatus,
    changeUserRole: handleChangeUserRole,
    provisionMember: handleProvisionMember,
    editTeamMember: handleEditTeamMember,
    updateMemberPermissions: handleUpdateMemberPermissions,
    deleteTeamMember: handleDeleteTeamMember,
    purgeArchivedMembers: handlePurgeArchivedMembers,
    purgeAllTransactions: handlePurgeAllTransactions,
    addPersonalExpense: handleAddPersonalExpense,
    editPersonalExpense: handleEditPersonalExpense,
    deletePersonalExpense: handleDeletePersonalExpense,
    toggleExpenseSettlement: handleToggleExpenseSettlement,
    addExpensePerson: handleAddExpensePerson,
    createTask: handleCreateTask,
    createMultipleTasks: handleCreateMultipleTasks,
    updateTask: handleUpdateTask,
    toggleTaskStatus: handleToggleTaskStatus,
    moveTaskToNextDay: handleMoveTaskToNextDay,
    deleteTask: handleDeleteTask,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}
