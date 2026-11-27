import React, { useState } from 'react';
import { 
  CheckCircle2, 
  Circle, 
  Calendar, 
  Clock, 
  Coins, 
  Users, 
  PhoneCall, 
  CheckSquare, 
  FastForward, 
  Edit2, 
  Trash2, 
  AlertTriangle, 
  Phone, 
  MapPin, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  History
} from 'lucide-react';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../../services/taskService.js';

export function TaskCard({ 
  task, 
  onToggleStatus, 
  onMoveToNextDay, 
  onEdit, 
  onDelete 
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const isCompleted = task.status === 'COMPLETED';
  const todayStr = new Date().toISOString().split('T')[0];
  const isOverdue = !isCompleted && task.dueDate && task.dueDate < todayStr;
  const isToday = !isCompleted && task.dueDate === todayStr;

  const categoryMeta = TASK_CATEGORIES.find(c => c.id === task.category) || {
    id: task.category,
    label: task.category || 'Task',
    color: 'emerald',
    icon: 'CheckSquare'
  };

  const priorityMeta = TASK_PRIORITIES.find(p => p.id === task.priority) || {
    id: 'MEDIUM',
    label: 'Medium Priority',
    color: 'amber'
  };

  const renderCategoryIcon = () => {
    switch (task.category) {
      case 'PAYMENT_COLLECTION':
        return <Coins className="w-3.5 h-3.5" />;
      case 'MEETING':
        return <Users className="w-3.5 h-3.5" />;
      case 'FOLLOW_UP':
        return <PhoneCall className="w-3.5 h-3.5" />;
      case 'SCHEDULE':
        return <Calendar className="w-3.5 h-3.5" />;
      default:
        return <CheckSquare className="w-3.5 h-3.5" />;
    }
  };

  const handleToggle = async () => {
    try {
      setIsActionLoading(true);
      await onToggleStatus(task.id, isCompleted ? 'PENDING' : 'COMPLETED');
    } catch (err) {
      console.error('Failed to toggle status:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleMove = async () => {
    try {
      setIsActionLoading(true);
      await onMoveToNextDay(task.id);
    } catch (err) {
      console.error('Failed to move task to next day:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  const formatDisplayDate = (dateStr) => {
    if (!dateStr) return 'No due date';
    const [y, m, d] = dateStr.split('-');
    if (!y || !m || !d) return dateStr;
    const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
    return dateObj.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const getOverdueDays = () => {
    if (!isOverdue || !task.dueDate) return 0;
    const due = new Date(task.dueDate);
    const now = new Date(todayStr);
    const diffTime = Math.abs(now - due);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const overdueDays = getOverdueDays();

  return (
    <div className={`
      relative rounded-2xl border transition-all duration-200 overflow-hidden shadow-sm hover:shadow-md
      ${isCompleted 
        ? 'bg-slate-50/80 border-slate-200 text-slate-400 opacity-75' 
        : isOverdue
          ? 'bg-rose-50/40 border-rose-300 shadow-rose-100/50'
          : isToday
            ? 'bg-white border-indigo-300 ring-1 ring-indigo-200 shadow-indigo-100/50'
            : 'bg-white border-slate-200/90 hover:border-slate-300'}
    `}>
      {/* Category accent bar */}
      <div className={`h-1.5 w-full ${
        task.category === 'PAYMENT_COLLECTION' ? 'bg-amber-500' :
        task.category === 'MEETING' ? 'bg-indigo-500' :
        task.category === 'FOLLOW_UP' ? 'bg-purple-500' :
        task.category === 'SCHEDULE' ? 'bg-sky-500' : 'bg-emerald-500'
      }`} />

      <div className="p-4 sm:p-5">
        {/* Top Badges Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Category Badge */}
            <span className={`
              inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold
              ${task.category === 'PAYMENT_COLLECTION' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                task.category === 'MEETING' ? 'bg-indigo-50 text-indigo-800 border border-indigo-200' :
                task.category === 'FOLLOW_UP' ? 'bg-purple-50 text-purple-800 border border-purple-200' :
                task.category === 'SCHEDULE' ? 'bg-sky-50 text-sky-800 border border-sky-200' :
                'bg-emerald-50 text-emerald-800 border border-emerald-200'}
            `}>
              {renderCategoryIcon()}
              {categoryMeta.label}
            </span>

            {/* Priority Badge */}
            <span className={`
              inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold
              ${task.priority === 'HIGH' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                task.priority === 'LOW' ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                'bg-amber-50 text-amber-800 border border-amber-200'}
            `}>
              {priorityMeta.label}
            </span>

            {/* Postpone / Follow-up Count indicator */}
            {task.postponeCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                <FastForward className="w-3 h-3 text-purple-600" />
                Rescheduled {task.postponeCount}x
              </span>
            )}
          </div>

          {/* Overdue / Due status tag */}
          <div>
            {isCompleted ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Completed
              </span>
            ) : isOverdue ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-300 px-2.5 py-1 rounded-lg animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                Overdue by {overdueDays}d
              </span>
            ) : isToday ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                Due Today
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-medium">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDisplayDate(task.dueDate)}
              </span>
            )}
          </div>
        </div>

        {/* Task Title & Status Checkbox */}
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={handleToggle}
            disabled={isActionLoading}
            className="mt-0.5 text-slate-300 hover:text-emerald-600 focus:outline-none transition-colors cursor-pointer"
            aria-label={isCompleted ? 'Mark task as pending' : 'Mark task as completed'}
            title={isCompleted ? 'Mark Pending' : 'Mark Completed'}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 fill-emerald-100" />
            ) : (
              <Circle className="w-5 h-5 text-slate-400 hover:text-emerald-600" />
            )}
          </button>

          <div className="flex-1 min-w-0">
            <h3 className={`text-base font-bold leading-snug break-words ${
              isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
            }`}>
              {task.title}
            </h3>

            {task.description && (
              <p className={`mt-1 text-xs sm:text-sm leading-relaxed ${
                isCompleted ? 'text-slate-400' : 'text-slate-600'
              }`}>
                {task.description}
              </p>
            )}
          </div>
        </div>

        {/* Category-Specific Highlight Sections */}
        {task.category === 'PAYMENT_COLLECTION' && (
          <div className="mt-3.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200/90 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
                <Coins className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] text-amber-800 font-bold uppercase tracking-wider">
                  Target Collection
                </div>
                <div className="text-lg font-black text-amber-950">
                  ₹ {Number(task.collectionAmount || 0).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {(task.contactName || task.contactPhone) && (
              <div className="text-xs text-slate-700 flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-amber-200 shadow-sm">
                <span className="text-slate-500">Party:</span>
                <span className="font-bold text-slate-900">{task.contactName || 'Client'}</span>
                {task.contactPhone && (
                  <a 
                    href={`tel:${task.contactPhone}`}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 hover:underline font-mono ml-1 font-bold"
                  >
                    <Phone className="w-3 h-3 text-indigo-600" />
                    {task.contactPhone}
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {task.category === 'MEETING' && task.meetingLocationOrLink && (
          <div className="mt-3 p-3 rounded-xl bg-indigo-50/80 border border-indigo-200/90 flex items-center gap-2 text-xs text-indigo-950">
            {task.meetingLocationOrLink.startsWith('http') ? (
              <>
                <ExternalLink className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-slate-500 font-medium">Link:</span>
                <a 
                  href={task.meetingLocationOrLink} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:text-indigo-800 hover:underline truncate max-w-xs font-mono font-bold"
                >
                  {task.meetingLocationOrLink}
                </a>
              </>
            ) : (
              <>
                <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-slate-500 font-medium">Venue:</span>
                <span className="text-slate-900 font-bold">{task.meetingLocationOrLink}</span>
              </>
            )}
          </div>
        )}

        {task.category === 'FOLLOW_UP' && (task.contactName || task.contactPhone) && (
          <div className="mt-3 p-3 rounded-xl bg-purple-50/80 border border-purple-200/90 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-purple-950">
              <PhoneCall className="w-4 h-4 text-purple-600 shrink-0" />
              <span>Contact: <strong className="text-slate-900">{task.contactName}</strong></span>
            </div>
            {task.contactPhone && (
              <a 
                href={`tel:${task.contactPhone}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-purple-700 hover:bg-purple-100 border border-purple-200 font-mono font-bold shadow-sm transition-colors"
              >
                <Phone className="w-3 h-3 text-purple-600" />
                {task.contactPhone}
              </a>
            )}
          </div>
        )}

        {/* Due Date & Action Footer */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium">Due: {formatDisplayDate(task.dueDate)}</span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Quick Button: Move to Next Day (Follow-up) */}
            {!isCompleted && (
              <button
                type="button"
                onClick={handleMove}
                disabled={isActionLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors shadow-sm cursor-pointer"
                title="Postpone to tomorrow for next day follow-up"
              >
                <FastForward className="w-3.5 h-3.5 text-indigo-600" />
                <span>Move to Next Day</span>
              </button>
            )}

            {/* Quick Toggle Done/Pending button */}
            <button
              type="button"
              onClick={handleToggle}
              disabled={isActionLoading}
              className={`
                px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors shadow-sm cursor-pointer
                ${isCompleted
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'}
              `}
            >
              {isCompleted ? 'Mark Pending' : 'Mark Done'}
            </button>

            {/* Edit button */}
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Edit Task"
            >
              <Edit2 className="w-4 h-4" />
            </button>

            {/* Delete button */}
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              title="Delete Task"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Reschedule History Toggle */}
        {Array.isArray(task.history) && task.history.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer transition-colors font-medium"
            >
              <History className="w-3 h-3 text-slate-400" />
              <span>Reschedule History ({task.history.length})</span>
              {showHistory ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {showHistory && (
              <div className="mt-2 space-y-1 pl-3 border-l-2 border-indigo-200 text-[11px] text-slate-600">
                {task.history.map((h, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span>
                      Moved from <strong className="text-slate-800">{h.from}</strong> to <strong className="text-indigo-700">{h.to}</strong>
                    </span>
                    <span className="text-slate-400 font-mono">
                      by {h.movedBy || 'Member'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
