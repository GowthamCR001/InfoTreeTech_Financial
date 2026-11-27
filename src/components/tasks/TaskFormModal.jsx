import React, { useState, useEffect } from 'react';
import { 
  X, 
  CheckSquare, 
  Calendar, 
  Coins, 
  Users, 
  PhoneCall, 
  AlertCircle, 
  CheckCircle2, 
  FileText,
  Flag,
  Info,
  Plus
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../../services/taskService.js';

export function TaskFormModal({
  isOpen,
  onClose,
  onSubmit,
  editingTask = null,
  initialCategory = null,
}) {
  const { currentUser } = useAuth();

  const [formData, setFormData] = useState({
    title: '',
    category: 'DAILY_TASK',
    priority: 'MEDIUM',
    dueDate: new Date().toISOString().split('T')[0],
    description: '',
    collectionAmount: '',
    contactName: '',
    contactPhone: '',
    meetingLocationOrLink: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (editingTask) {
      setFormData({
        title: editingTask.title || '',
        category: editingTask.category || 'DAILY_TASK',
        priority: editingTask.priority || 'MEDIUM',
        dueDate: editingTask.dueDate || new Date().toISOString().split('T')[0],
        description: editingTask.description || '',
        collectionAmount: editingTask.collectionAmount || '',
        contactName: editingTask.contactName || '',
        contactPhone: editingTask.contactPhone || '',
        meetingLocationOrLink: editingTask.meetingLocationOrLink || '',
      });
    } else {
      setFormData({
        title: '',
        category: initialCategory || 'DAILY_TASK',
        priority: 'MEDIUM',
        dueDate: new Date().toISOString().split('T')[0],
        description: '',
        collectionAmount: '',
        contactName: '',
        contactPhone: '',
        meetingLocationOrLink: '',
      });
    }
    setError(null);
  }, [editingTask, initialCategory, isOpen]);

  if (!isOpen) return null;

  const handleQuickDate = (daysAhead) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    setFormData(prev => ({
      ...prev,
      dueDate: d.toISOString().split('T')[0]
    }));
  };

  const handleSubmit = async (e, addAnother = false) => {
    if (e) e.preventDefault();
    if (!formData.title.trim()) {
      setError('Please enter a task title.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onSubmit({
        ...formData,
        assigneeName: currentUser?.displayName || currentUser?.email || 'Team Member',
        assigneeId: currentUser?.uid || '',
      });

      if (addAnother) {
        // Reset title & specifics for quick consecutive adding
        setFormData(prev => ({
          ...prev,
          title: '',
          description: '',
          collectionAmount: '',
          contactName: '',
          contactPhone: '',
          meetingLocationOrLink: '',
        }));
      } else {
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Failed to save task.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (Matching Personal Expenses) */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-900/40 flex-shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">
                {editingTask ? 'Edit Task or Schedule' : 'Add New Task or Schedule'}
              </h3>
              <p className="text-xs text-indigo-200 truncate">
                Daily task, client meeting, follow-up, or payment collection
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
            <strong>Team Operations Register:</strong> Tasks and schedules are visible to all members for live coordination and 1-click next-day follow-up.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto touch-scroll">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Task Category Selection */}
          <div>
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">
              Task Category <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TASK_CATEGORIES.map((cat) => {
                const isSelected = formData.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, category: cat.id }))}
                    className={`
                      p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer text-left
                      ${isSelected
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-950 shadow-sm ring-1 ring-indigo-500'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'}
                    `}
                  >
                    <span className={`p-1.5 rounded-lg ${
                      cat.id === 'PAYMENT_COLLECTION' ? 'bg-amber-100 text-amber-700' :
                      cat.id === 'MEETING' ? 'bg-indigo-100 text-indigo-700' :
                      cat.id === 'FOLLOW_UP' ? 'bg-purple-100 text-purple-700' :
                      cat.id === 'SCHEDULE' ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {cat.id === 'PAYMENT_COLLECTION' && <Coins className="w-3.5 h-3.5" />}
                      {cat.id === 'MEETING' && <Users className="w-3.5 h-3.5" />}
                      {cat.id === 'FOLLOW_UP' && <PhoneCall className="w-3.5 h-3.5" />}
                      {cat.id === 'SCHEDULE' && <Calendar className="w-3.5 h-3.5" />}
                      {cat.id === 'DAILY_TASK' && <CheckSquare className="w-3.5 h-3.5" />}
                    </span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task Title */}
          <div>
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-1.5">
              Task Title / Subject <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Follow up on invoice payment, Client demo, Server maintenance..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white shadow-sm placeholder-slate-400"
            />
          </div>

          {/* Category-Specific Dynamic Fields */}
          {formData.category === 'PAYMENT_COLLECTION' && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                <Coins className="w-4 h-4 text-amber-600" />
                <span>Payment Collection Target Details</span>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-amber-900 block mb-1">
                    Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={formData.collectionAmount}
                    onChange={(e) => setFormData(prev => ({ ...prev, collectionAmount: e.target.value }))}
                    placeholder="e.g. 25000"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 text-slate-900 text-sm font-bold bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-amber-900 block mb-1">
                    Client / Party Name
                  </label>
                  <input
                    type="text"
                    value={formData.contactName}
                    onChange={(e) => setFormData(prev => ({ ...prev, contactName: e.target.value }))}
                    placeholder="e.g. ABC Enterprises"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 text-slate-900 text-sm bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-amber-900 block mb-1">
                    Contact Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData(prev => ({ ...prev, contactPhone: e.target.value }))}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 text-slate-900 text-sm bg-white focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {formData.category === 'MEETING' && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 uppercase tracking-wider">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>Meeting Venue or Video Conference URL</span>
              </div>
              <input
                type="text"
                value={formData.meetingLocationOrLink}
                onChange={(e) => setFormData(prev => ({ ...prev, meetingLocationOrLink: e.target.value }))}
                placeholder="e.g. Google Meet link, Zoom URL, or Office Meeting Room 1"
                className="w-full px-3.5 py-2.5 rounded-lg border border-indigo-300 text-slate-900 text-sm bg-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {formData.category === 'FOLLOW_UP' && (
            <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 uppercase tracking-wider">
                <PhoneCall className="w-4 h-4 text-purple-600" />
                <span>Client Follow-up Contact Info</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-purple-900 block mb-1">
                    Person / Client Name
                  </label>
                  <input
                    type="text"
                    value={formData.contactName}
                    onChange={(e) => setFormData(prev => ({ ...prev, contactName: e.target.value }))}
                    placeholder="e.g. Mr. Ramesh / Purchase Lead"
                    className="w-full px-3 py-2 rounded-lg border border-purple-300 text-slate-900 text-sm bg-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-purple-900 block mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData(prev => ({ ...prev, contactPhone: e.target.value }))}
                    placeholder="e.g. 9845012345"
                    className="w-full px-3 py-2 rounded-lg border border-purple-300 text-slate-900 text-sm bg-white focus:ring-2 focus:ring-purple-500 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Priority & Due Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Priority Level */}
            <div>
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-indigo-600" />
                <span>Priority Level</span>
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 bg-white shadow-sm"
              >
                {TASK_PRIORITIES.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Due Date */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Due Date</span>
                  <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleQuickDate(0)}
                    className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDate(1)}
                    className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                  >
                    Tomorrow
                  </button>
                </div>
              </div>

              <input
                type="date"
                required
                value={formData.dueDate}
                onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 bg-white shadow-sm"
              />
            </div>
          </div>

          {/* Notes / Description (Optional) */}
          <div>
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>Notes & Detailed Instructions (Optional)</span>
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="e.g. Ensure client has sent previous payment confirmation before meeting..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 bg-white shadow-sm placeholder-slate-400"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <div className="flex items-center gap-2">
              {!editingTask && (
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e, true)}
                  disabled={isLoading}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold border border-slate-300 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-indigo-600" />
                  <span>Save & Add Another</span>
                </button>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isLoading ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
