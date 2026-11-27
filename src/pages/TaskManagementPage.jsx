import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  ListPlus,
  Search, 
  CheckSquare, 
  Calendar, 
  Coins, 
  Users, 
  PhoneCall, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles,
  X
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { BulkTaskModal } from '../components/tasks/BulkTaskModal';
import { TASK_PRIORITIES } from '../services/taskService.js';
import { formatCurrency } from '../utils/currency';

export function TaskManagementPage() {
  const { 
    tasks = [], 
    taskMetrics, 
    createTask, 
    createMultipleTasks,
    updateTask, 
    toggleTaskStatus, 
    moveTaskToNextDay, 
    deleteTask 
  } = useFinance();

  const { currentUser } = useAuth();

  // Active view tab: 'all' | 'today' | 'payments' | 'meetings' | 'follow_ups' | 'completed'
  const [activeTab, setActiveTab] = useState('all');
  
  // Secondary filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Modals state
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [modalInitialCategory, setModalInitialCategory] = useState(null);

  // Quick feedback toast / message
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (msg, type = 'success') => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Filter tasks based on tabs, search, and dropdowns
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const isDone = t.status === 'COMPLETED';

      // 1. Tab filter
      if (activeTab === 'today') {
        if (isDone || t.dueDate !== todayStr) return false;
      } else if (activeTab === 'payments') {
        if (t.category !== 'PAYMENT_COLLECTION') return false;
      } else if (activeTab === 'meetings') {
        if (t.category !== 'MEETING' && t.category !== 'SCHEDULE') return false;
      } else if (activeTab === 'follow_ups') {
        if (t.category !== 'FOLLOW_UP') return false;
      } else if (activeTab === 'completed') {
        if (!isDone) return false;
      }

      // 2. Status filter dropdown
      if (selectedStatus === 'PENDING' && isDone) return false;
      if (selectedStatus === 'COMPLETED' && !isDone) return false;

      // 3. Priority filter dropdown
      if (selectedPriority !== 'ALL' && t.priority !== selectedPriority) return false;

      // 4. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = t.title?.toLowerCase().includes(q);
        const descMatch = t.description?.toLowerCase().includes(q);
        const contactMatch = t.contactName?.toLowerCase().includes(q);
        const phoneMatch = t.contactPhone?.toLowerCase().includes(q);
        const locationMatch = t.meetingLocationOrLink?.toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !contactMatch && !phoneMatch && !locationMatch) {
          return false;
        }
      }

      return true;
    });
  }, [tasks, activeTab, selectedStatus, selectedPriority, searchQuery, todayStr]);

  // Handlers for task actions
  const handleOpenSingleModal = (category = null) => {
    setEditingTask(null);
    setModalInitialCategory(category);
    setIsSingleModalOpen(true);
  };

  const handleOpenEditModal = (task) => {
    setEditingTask(task);
    setModalInitialCategory(task.category);
    setIsSingleModalOpen(true);
  };

  const handleSubmitSingle = async (formData) => {
    if (editingTask) {
      await updateTask(editingTask.id, formData);
      showFeedback('Task updated successfully!');
    } else {
      await createTask(formData);
      showFeedback('Task added successfully!');
    }
  };

  const handleSubmitBulk = async (tasksArray) => {
    await createMultipleTasks(tasksArray);
    showFeedback(`Successfully added ${tasksArray.length} tasks! 🎉`);
  };

  const handleToggleStatus = async (taskId, targetStatus) => {
    await toggleTaskStatus(taskId, targetStatus);
    showFeedback(targetStatus === 'COMPLETED' ? 'Task marked as completed! 🎉' : 'Task marked as pending.');
  };

  const handleMoveToNextDay = async (taskId) => {
    await moveTaskToNextDay(taskId);
    showFeedback('Task postponed to tomorrow for follow-up! ⏩');
  };

  const handleDelete = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      await deleteTask(taskId);
      showFeedback('Task removed.', 'info');
    }
  };

  // Group pending tasks vs completed
  const pendingTasksList = filteredTasks.filter(t => t.status !== 'COMPLETED');
  const completedTasksList = filteredTasks.filter(t => t.status === 'COMPLETED');

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Feedback Notification */}
      {feedback && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-xs sm:text-sm font-bold animate-bounce ${
          feedback.type === 'info'
            ? 'bg-slate-900 text-white border-slate-700'
            : 'bg-emerald-950 text-emerald-100 border-emerald-800'
        }`}>
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Top Banner Notice (Matching Team Personal Spends exactly) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-indigo-800/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-xl bg-indigo-600/90 text-white shadow-lg shadow-indigo-950/60 flex-shrink-0">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Task Management & Follow-ups
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                Team Operations & Schedules
              </span>
            </div>
            <p className="text-xs sm:text-sm text-indigo-200/90 mt-1 max-w-2xl leading-relaxed">
              Coordinate daily tasks, client meetings, schedules, payment collections, and next-day follow-ups across the team.
            </p>
          </div>
        </div>

        {/* Action Buttons: Add Multiple Tasks & Single Task */}
        <div className="flex items-center gap-2.5 flex-shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setIsBulkModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
            <span>+ Add Multiple Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenSingleModal()}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Single Task</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards (Clean White Cards matching Team Personal Spends) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Tasks */}
        <div 
          onClick={() => setActiveTab('today')}
          className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm flex items-center justify-between cursor-pointer transition-all ${
            activeTab === 'today'
              ? 'border-indigo-400 ring-2 ring-indigo-200 shadow-indigo-100/50'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
              Today's Focus
            </span>
            <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
              {taskMetrics?.todayCount || 0}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              Tasks scheduled for today
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 flex-shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Overdue / Urgent */}
        <div 
          onClick={() => {
            setActiveTab('all');
            setSelectedStatus('PENDING');
          }}
          className="p-4 sm:p-5 rounded-2xl bg-white border border-rose-200/80 shadow-sm flex items-center justify-between cursor-pointer hover:border-rose-300 transition-all"
        >
          <div>
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider block">
              Overdue Tasks
            </span>
            <div className={`text-xl sm:text-2xl font-black tracking-tight mt-1 ${
              (taskMetrics?.overdueCount || 0) > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}>
              {taskMetrics?.overdueCount || 0}
            </div>
            <p className="text-[11px] text-rose-700/80 mt-1 font-medium">
              Need immediate follow-up
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600 flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Payment Collections */}
        <div 
          onClick={() => setActiveTab('payments')}
          className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm flex items-center justify-between cursor-pointer transition-all ${
            activeTab === 'payments'
              ? 'border-amber-400 ring-2 ring-amber-200 shadow-amber-100/50'
              : 'border-amber-200/80 hover:border-amber-300'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider block">
              Payment Collections
            </span>
            <div className="text-xl sm:text-2xl font-black text-amber-600 tracking-tight mt-1">
              ₹ {formatCurrency(taskMetrics?.paymentPendingAmount || 0)}
            </div>
            <p className="text-[11px] text-amber-700/80 mt-1 font-medium">
              Pending client collection targets
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 text-amber-600 flex-shrink-0">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Completed Tasks */}
        <div 
          onClick={() => setActiveTab('completed')}
          className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm flex items-center justify-between cursor-pointer transition-all ${
            activeTab === 'completed'
              ? 'border-emerald-400 ring-2 ring-emerald-200 shadow-emerald-100/50'
              : 'border-emerald-200/80 hover:border-emerald-300'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
              Completed Tasks
            </span>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 tracking-tight mt-1">
              {taskMetrics?.completedCount || 0}
            </div>
            <p className="text-[11px] text-emerald-700/80 mt-1 font-medium">
              Resolved team tasks
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 flex-shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Filter & Action Card (Clean White Container matching Personal Expenses) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'all'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            All Tasks ({tasks.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'today'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Today ({taskMetrics?.todayCount || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'payments'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'bg-slate-100 hover:bg-amber-100 text-slate-700'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Payment Collections</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('meetings')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'meetings'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-100 hover:bg-indigo-100 text-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Meetings & Schedules</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('follow_ups')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'follow_ups'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'bg-slate-100 hover:bg-purple-100 text-slate-700'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Follow-ups</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('completed')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ml-auto ${
              activeTab === 'completed'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-slate-100 hover:bg-emerald-100 text-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed ({taskMetrics?.completedCount || 0})</span>
          </button>
        </div>

        {/* Search & Secondary Filter Controls */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, client name, phone number, or notes..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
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

          {/* Dropdown Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Priority Filter */}
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              {TASK_PRIORITIES.map(p => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            {activeTab !== 'completed' && activeTab !== 'today' && (
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">⏳ Pending / In-Progress</option>
                <option value="COMPLETED">✅ Completed</option>
              </select>
            )}

            {/* Reset Filters */}
            {(searchQuery || selectedPriority !== 'ALL' || selectedStatus !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedPriority('ALL');
                  setSelectedStatus('ALL');
                }}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-bold underline px-2 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Task List / Grid Section */}
      {filteredTasks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-300 bg-white shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <CheckSquare className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No tasks found</h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
            {searchQuery || selectedPriority !== 'ALL' || selectedStatus !== 'ALL'
              ? 'Try adjusting your search criteria or filters.'
              : 'Add your first task, schedule, client meeting, or payment follow-up target.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsBulkModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 text-white text-xs font-bold shadow-md cursor-pointer transition-all"
            >
              <ListPlus className="w-4 h-4" />
              <span>+ Add Multiple Tasks</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenSingleModal()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Single Task</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pending Tasks */}
          {pendingTasksList.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 uppercase tracking-wider px-1">
                <span>Active & Pending Tasks ({pendingTasksList.length})</span>
                <span className="text-indigo-600 font-semibold normal-case">
                  Click checkmark to complete • Click ⏩ to postpone to next day
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingTasksList.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleStatus={handleToggleStatus}
                    onMoveToNextDay={handleMoveToNextDay}
                    onEdit={handleOpenEditModal}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Completed Tasks */}
          {completedTasksList.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 uppercase tracking-wider px-1">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Completed History ({completedTasksList.length})
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {completedTasksList.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleStatus={handleToggleStatus}
                    onMoveToNextDay={handleMoveToNextDay}
                    onEdit={handleOpenEditModal}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Single Task Modal */}
      <TaskFormModal
        isOpen={isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        onSubmit={handleSubmitSingle}
        editingTask={editingTask}
        initialCategory={modalInitialCategory}
      />

      {/* Multi-Task / Bulk Add Modal */}
      <BulkTaskModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        onSubmit={handleSubmitBulk}
      />
    </div>
  );
}
