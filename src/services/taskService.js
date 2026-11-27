import { 
  collection, 
  doc, 
  onSnapshot, 
  updateDoc, 
  getDoc,
  getDocs,
  arrayUnion,
  serverTimestamp 
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';

export const TASK_CATEGORIES = [
  { id: 'PAYMENT_COLLECTION', label: 'Payment Collection', color: 'amber', icon: 'Coins' },
  { id: 'MEETING', label: 'Meeting', color: 'indigo', icon: 'Users' },
  { id: 'FOLLOW_UP', label: 'Follow-up', color: 'purple', icon: 'PhoneCall' },
  { id: 'SCHEDULE', label: 'Schedule / Event', color: 'sky', icon: 'Calendar' },
  { id: 'DAILY_TASK', label: 'Daily Task', color: 'emerald', icon: 'CheckSquare' },
];

export const TASK_PRIORITIES = [
  { id: 'HIGH', label: 'High Priority', color: 'rose' },
  { id: 'MEDIUM', label: 'Medium Priority', color: 'amber' },
  { id: 'LOW', label: 'Low Priority', color: 'slate' },
];

/**
 * Helper to get tomorrow's date string YYYY-MM-DD
 */
export function getNextDayString(fromDateStr) {
  let baseDate = new Date();
  if (fromDateStr) {
    const parts = fromDateStr.split('-');
    if (parts.length === 3) {
      baseDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  baseDate.setDate(baseDate.getDate() + 1);
  return baseDate.toISOString().split('T')[0];
}

/**
 * Real-time listener for tasks across all team members in Firestore.
 */
export function subscribeTasks(callback, onError) {
  if (!db || !isFirebaseConfigured()) {
    onError && onError(new Error('Firestore not initialized'));
    return () => {};
  }

  const usersCollection = collection(db, 'users');

  return onSnapshot(
    usersCollection,
    (snapshot) => {
      const allTasks = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const docId = docSnap.id;

        if (data.isDeleted || data.isAlias) return;

        if (Array.isArray(data.tasks)) {
          data.tasks.forEach((task) => {
            allTasks.push({
              ...task,
              docOwnerId: docId,
              assigneeName: task.assigneeName || data.displayName || 'Team Member',
              assigneeId: task.assigneeId || docId,
            });
          });
        }
      });

      // Sort: Pending first (by dueDate asc), then completed (by completedAt desc)
      allTasks.sort((a, b) => {
        if (a.status === 'COMPLETED' && b.status !== 'COMPLETED') return 1;
        if (a.status !== 'COMPLETED' && b.status === 'COMPLETED') return -1;
        
        const dateA = a.dueDate || a.createdAt || '';
        const dateB = b.dueDate || b.createdAt || '';
        return dateA.localeCompare(dateB);
      });

      callback(allTasks);
    },
    (err) => {
      console.error('Tasks subscription error:', err);
      onError && onError(err);
    }
  );
}

/**
 * Create a new task (automatically assigned to current user or team)
 */
export async function createTask(taskData, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }
  if (!currentUser) {
    throw new Error('You must be signed in to create a task.');
  }

  if (!taskData.title || !taskData.title.trim()) {
    throw new Error('Please enter a task title.');
  }

  const assigneeName = (currentUser.displayName || currentUser.email || 'Team Member').trim();
  const assigneeId = currentUser.uid;

  const newTask = {
    id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: taskData.title.trim(),
    description: (taskData.description || '').trim(),
    category: taskData.category || 'DAILY_TASK', // PAYMENT_COLLECTION, MEETING, FOLLOW_UP, SCHEDULE, DAILY_TASK
    priority: taskData.priority || 'MEDIUM', // HIGH, MEDIUM, LOW
    status: 'PENDING', // PENDING, IN_PROGRESS, COMPLETED
    dueDate: taskData.dueDate || new Date().toISOString().split('T')[0],
    
    // Optional collection / contact info for follow-ups & payment collections
    collectionAmount: taskData.collectionAmount ? parseFloat(taskData.collectionAmount) : null,
    contactName: (taskData.contactName || '').trim(),
    contactPhone: (taskData.contactPhone || '').trim(),
    meetingLocationOrLink: (taskData.meetingLocationOrLink || '').trim(),

    assigneeId,
    assigneeName,
    createdBy: currentUser.uid,
    createdByName: currentUser.displayName || currentUser.email || 'Authorized Member',
    createdAt: new Date().toISOString(),
    postponeCount: 0,
    history: [],
  };

  const userRef = doc(db, 'users', currentUser.uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    await updateDoc(userRef, {
      tasks: arrayUnion(newTask),
      updatedAt: serverTimestamp(),
    });
  } else {
    // If user doc doesn't exist, try first user doc or create
    const usersCollection = collection(db, 'users');
    const snap = await getDocs(usersCollection);
    if (!snap.empty) {
      await updateDoc(doc(db, 'users', snap.docs[0].id), {
        tasks: arrayUnion(newTask),
        updatedAt: serverTimestamp(),
      });
    }
  }

  return newTask;
}

/**
 * Create multiple tasks at once in a single batch arrayUnion
 */
export async function createMultipleTasks(tasksArray, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }
  if (!currentUser) {
    throw new Error('You must be signed in to create tasks.');
  }
  if (!Array.isArray(tasksArray) || tasksArray.length === 0) {
    throw new Error('No tasks provided.');
  }

  const validTasks = [];
  const assigneeName = (currentUser.displayName || currentUser.email || 'Team Member').trim();
  const assigneeId = currentUser.uid;

  for (let i = 0; i < tasksArray.length; i++) {
    const taskData = tasksArray[i];
    if (!taskData.title || !taskData.title.trim()) continue;

    validTasks.push({
      id: `task_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
      title: taskData.title.trim(),
      description: (taskData.description || '').trim(),
      category: taskData.category || 'DAILY_TASK',
      priority: taskData.priority || 'MEDIUM',
      status: 'PENDING',
      dueDate: taskData.dueDate || new Date().toISOString().split('T')[0],
      collectionAmount: taskData.collectionAmount ? parseFloat(taskData.collectionAmount) : null,
      contactName: (taskData.contactName || '').trim(),
      contactPhone: (taskData.contactPhone || '').trim(),
      meetingLocationOrLink: (taskData.meetingLocationOrLink || '').trim(),
      assigneeId,
      assigneeName,
      createdBy: currentUser.uid,
      createdByName: currentUser.displayName || currentUser.email || 'Authorized Member',
      createdAt: new Date().toISOString(),
      postponeCount: 0,
      history: [],
    });
  }

  if (validTasks.length === 0) {
    throw new Error('Please enter at least one task title.');
  }

  const userRef = doc(db, 'users', currentUser.uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    await updateDoc(userRef, {
      tasks: arrayUnion(...validTasks),
      updatedAt: serverTimestamp(),
    });
  } else {
    const usersCollection = collection(db, 'users');
    const snap = await getDocs(usersCollection);
    if (!snap.empty) {
      await updateDoc(doc(db, 'users', snap.docs[0].id), {
        tasks: arrayUnion(...validTasks),
        updatedAt: serverTimestamp(),
      });
    }
  }

  return validTasks;
}

/**
 * Update task fields
 */
export async function updateTask(taskId, updatedFields, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  const usersCollection = collection(db, 'users');
  const snap = await getDocs(usersCollection);

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (Array.isArray(data.tasks)) {
      const index = data.tasks.findIndex((t) => t.id === taskId);
      if (index !== -1) {
        const existing = data.tasks[index];

        const updatedTask = {
          ...existing,
          ...updatedFields,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUser.uid,
        };

        const updatedList = [...data.tasks];
        updatedList[index] = updatedTask;

        await updateDoc(doc(db, 'users', docSnap.id), {
          tasks: updatedList,
          updatedAt: serverTimestamp(),
        });

        return updatedTask;
      }
    }
  }

  throw new Error(`Task #${taskId} not found.`);
}

/**
 * Toggle task status between COMPLETED and PENDING
 */
export async function toggleTaskStatus(taskId, targetStatus, currentUser) {
  const isDone = targetStatus === 'COMPLETED';
  const payload = {
    status: isDone ? 'COMPLETED' : 'PENDING',
    completedAt: isDone ? new Date().toISOString() : null,
    completedBy: isDone ? (currentUser.displayName || currentUser.email) : null,
  };

  return await updateTask(taskId, payload, currentUser);
}

/**
 * Move a task to the next day for follow-up (postpone / reschedule)
 */
export async function moveTaskToNextDay(taskId, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  const usersCollection = collection(db, 'users');
  const snap = await getDocs(usersCollection);

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (Array.isArray(data.tasks)) {
      const index = data.tasks.findIndex((t) => t.id === taskId);
      if (index !== -1) {
        const existing = data.tasks[index];
        const nextDay = getNextDayString(existing.dueDate);

        const newPostponeCount = (existing.postponeCount || 0) + 1;
        const newHistoryEntry = {
          action: 'MOVED_TO_NEXT_DAY',
          from: existing.dueDate,
          to: nextDay,
          movedAt: new Date().toISOString(),
          movedBy: currentUser.displayName || currentUser.email,
        };

        const updatedTask = {
          ...existing,
          dueDate: nextDay,
          status: 'PENDING', // Reopen for tomorrow
          postponeCount: newPostponeCount,
          history: [...(existing.history || []), newHistoryEntry],
          updatedAt: new Date().toISOString(),
          updatedBy: currentUser.uid,
        };

        const updatedList = [...data.tasks];
        updatedList[index] = updatedTask;

        await updateDoc(doc(db, 'users', docSnap.id), {
          tasks: updatedList,
          updatedAt: serverTimestamp(),
        });

        return updatedTask;
      }
    }
  }

  throw new Error(`Task #${taskId} not found.`);
}

/**
 * Delete a task
 */
export async function deleteTask(taskId, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  const usersCollection = collection(db, 'users');
  const snap = await getDocs(usersCollection);

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (Array.isArray(data.tasks)) {
      const match = data.tasks.find((t) => t.id === taskId);
      if (match) {
        const filteredList = data.tasks.filter((t) => t.id !== taskId);

        await updateDoc(doc(db, 'users', docSnap.id), {
          tasks: filteredList,
          updatedAt: serverTimestamp(),
        });

        return { success: true, deletedId: taskId };
      }
    }
  }

  throw new Error(`Task #${taskId} not found.`);
}
