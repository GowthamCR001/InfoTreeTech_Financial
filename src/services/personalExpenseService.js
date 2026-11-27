import { 
  collection, 
  doc, 
  onSnapshot, 
  updateDoc, 
  setDoc, 
  getDoc,
  getDocs,
  arrayUnion,
  serverTimestamp 
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';

/**
 * Standardize amount to integer paise
 */
export function toPaise(amount) {
  return Math.round(Number(amount || 0) * 100);
}

/**
 * Real-time listener for personal out-of-pocket expenses across all team members.
 * Extracts personal expenses from member documents in the 'users' collection.
 */
export function subscribePersonalExpenses(callback, onError) {
  if (!db || !isFirebaseConfigured()) {
    onError && onError(new Error('Firestore not initialized'));
    return () => {};
  }

  const usersCollection = collection(db, 'users');

  return onSnapshot(
    usersCollection,
    (snapshot) => {
      const allExpenses = [];
      const spendersMap = new Map();

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const docId = docSnap.id;

        // Skip soft-deleted or alias records
        if (data.isDeleted || data.isAlias) return;

        // Register every active team member or spender into spenders list
        const personName = data.displayName || data.email || 'Team Member';
        spendersMap.set(docId, {
          id: docId,
          uid: data.uid || docId,
          name: personName,
          email: data.email || '',
          phoneNumber: data.phoneNumber || '',
          role: data.role || 'TEAM_MEMBER',
          isPersonalSpender: Boolean(data.isPersonalSpender),
        });

        // Collect all personal expenses recorded on this member's document
        if (Array.isArray(data.personalExpenses)) {
          data.personalExpenses.forEach((exp) => {
            allExpenses.push({
              ...exp,
              docOwnerId: docId,
              personName: exp.spentByPerson || exp.personName || personName,
              personId: exp.personId || docId,
            });
          });
        }
      });

      // Sort all expenses by date descending (newest first)
      allExpenses.sort((a, b) => {
        const dateA = a.date || a.createdAt || '';
        const dateB = b.date || b.createdAt || '';
        return dateB.localeCompare(dateA);
      });

      const spendersList = Array.from(spendersMap.values());
      callback({ expenses: allExpenses, spenders: spendersList });
    },
    (err) => {
      console.error('Personal expenses subscription error:', err);
      onError && onError(err);
    }
  );
}

/**
 * Record a new personal expense paid by a team member for the company.
 */
export async function addPersonalExpense(expenseData, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }
  if (!currentUser) {
    throw new Error('You must be signed in to record an expense.');
  }

  const numAmount = parseFloat(expenseData.amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    throw new Error('Expense amount must be a positive number greater than 0.');
  }

  if (!expenseData.reason || !expenseData.reason.trim()) {
    throw new Error('Please specify where and why this amount was spent (Reason).');
  }

  if (!expenseData.description || !expenseData.description.trim()) {
    throw new Error('Please enter a description for the expense.');
  }

  // Determine the person who spent the money
  const personName = (expenseData.spentByPerson || expenseData.personName || currentUser.displayName || 'Team Member').trim();
  let personId = expenseData.personId;

  // If no personId provided, default to currentUser.uid
  if (!personId || personId === 'CURRENT_USER') {
    personId = currentUser.uid;
  }

  // If currentUser is not an admin, enforce that non-admins can only write to their own account doc
  if (currentUser.role !== 'ADMIN') {
    personId = currentUser.uid;
  }

  const newExpense = {
    id: `pexp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    personId,
    spentByPerson: personName,
    amount: numAmount,
    amountInPaise: toPaise(numAmount),
    reason: expenseData.reason.trim(),
    description: expenseData.description.trim(),
    date: expenseData.date || new Date().toISOString().split('T')[0],
    paymentMethod: expenseData.paymentMethod || 'Personal UPI',
    status: expenseData.status || 'PENDING', // 'PENDING' | 'SETTLED'
    createdAt: new Date().toISOString(),
    createdBy: currentUser.uid,
    createdByName: currentUser.displayName || currentUser.email || 'Authorized Member',
  };

  // Find target user document in Firestore to append to
  let targetDocId = personId;
  const targetRef = doc(db, 'users', targetDocId);
  const targetSnap = await getDoc(targetRef);

  if (targetSnap.exists()) {
    await updateDoc(targetRef, {
      personalExpenses: arrayUnion(newExpense),
      updatedAt: serverTimestamp(),
    });
  } else {
    // Fall back to currentUser document
    const userRef = doc(db, 'users', currentUser.uid);
    await updateDoc(userRef, {
      personalExpenses: arrayUnion(newExpense),
      updatedAt: serverTimestamp(),
    });
  }

  return newExpense;
}

/**
 * Update an existing personal expense
 */
export async function updatePersonalExpense(expenseId, updatedFields, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  // Find which user document contains this expense
  const usersCollection = collection(db, 'users');
  const snap = await getDocs(usersCollection);

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (Array.isArray(data.personalExpenses)) {
      const index = data.personalExpenses.findIndex((e) => e.id === expenseId);
      if (index !== -1) {
        const existing = data.personalExpenses[index];

        // Permissions check: Admin can edit any expense; Team member can edit their own
        if (currentUser.role !== 'ADMIN' && existing.createdBy !== currentUser.uid && existing.personId !== currentUser.uid) {
          throw new Error('Permission Denied: You can only edit your own personal expense records.');
        }

        const numAmount = updatedFields.amount !== undefined ? parseFloat(updatedFields.amount) : existing.amount;
        const updatedExpense = {
          ...existing,
          ...updatedFields,
          amount: numAmount,
          amountInPaise: toPaise(numAmount),
          spentByPerson: (updatedFields.spentByPerson || existing.spentByPerson || '').trim(),
          reason: (updatedFields.reason || existing.reason || '').trim(),
          description: (updatedFields.description || existing.description || '').trim(),
          date: updatedFields.date || existing.date,
          paymentMethod: updatedFields.paymentMethod || existing.paymentMethod,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUser.uid,
        };

        const updatedList = [...data.personalExpenses];
        updatedList[index] = updatedExpense;

        await updateDoc(doc(db, 'users', docSnap.id), {
          personalExpenses: updatedList,
          updatedAt: serverTimestamp(),
        });

        return updatedExpense;
      }
    }
  }

  throw new Error(`Personal expense #${expenseId} not found.`);
}

/**
 * Delete a personal expense
 */
export async function deletePersonalExpense(expenseId, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  const usersCollection = collection(db, 'users');
  const snap = await getDocs(usersCollection);

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (Array.isArray(data.personalExpenses)) {
      const match = data.personalExpenses.find((e) => e.id === expenseId);
      if (match) {
        // Permissions check: Admin can delete any expense; Team member can delete their own
        if (currentUser.role !== 'ADMIN' && match.createdBy !== currentUser.uid && match.personId !== currentUser.uid) {
          throw new Error('Permission Denied: You can only delete your own personal expense records.');
        }

        const filteredList = data.personalExpenses.filter((e) => e.id !== expenseId);

        await updateDoc(doc(db, 'users', docSnap.id), {
          personalExpenses: filteredList,
          updatedAt: serverTimestamp(),
        });

        return { success: true, deletedId: expenseId };
      }
    }
  }

  throw new Error(`Personal expense #${expenseId} not found.`);
}

/**
 * Toggle settlement status between 'PENDING' and 'SETTLED'
 */
export async function toggleExpenseSettlement(expenseId, targetStatus, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }

  const newStatus = targetStatus || 'SETTLED';
  const settlementPayload = {
    status: newStatus,
    settledAt: newStatus === 'SETTLED' ? new Date().toISOString() : null,
    settledBy: newStatus === 'SETTLED' ? (currentUser.displayName || currentUser.email) : null,
  };

  return await updatePersonalExpense(expenseId, settlementPayload, currentUser);
}

/**
 * Admin action: Add a person specifically to track their personal expenses for the company.
 */
export async function addExpensePerson({ displayName, phoneNumber, email, note }, currentUser) {
  if (!db || !isFirebaseConfigured()) {
    throw new Error('Database is not initialized.');
  }
  if (!currentUser || currentUser.role !== 'ADMIN') {
    throw new Error('Unauthorized: Only administrators can add new team persons.');
  }

  if (!displayName || !displayName.trim()) {
    throw new Error('Please enter the person\'s full name.');
  }

  const newPersonId = `spender_${Date.now()}`;
  const personDocRef = doc(db, 'users', newPersonId);

  const personData = {
    uid: newPersonId,
    displayName: displayName.trim(),
    email: email ? email.trim().toLowerCase() : '',
    phoneNumber: phoneNumber ? phoneNumber.trim() : '',
    note: note ? note.trim() : '',
    role: 'TEAM_MEMBER',
    isPersonalSpender: true,
    isActive: true,
    personalExpenses: [],
    createdAt: serverTimestamp(),
    createdBy: currentUser.uid,
  };

  await setDoc(personDocRef, personData);
  return { id: newPersonId, ...personData };
}
