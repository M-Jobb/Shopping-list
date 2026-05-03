// src/services/groceryService.ts
// Data access layer — all Firestore reads/writes for grocery lists and items.
// UI never calls Firestore directly; it calls these functions.

import {
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
  doc,
  increment,
  query,
  orderBy,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  groceryListsCol,
  groceryListDoc,
  groceryItemsCol,
  groceryItemDoc,
  eventsCol,
} from '../lib/collections';
import { DEFAULT_CATEGORY_ORDER } from '../types/models';
import type {
  GroceryList,
  GroceryItem,
  ItemCategory,
  StoreLayout,
  FirestoreUpdate,
} from '../types/models';

// ─── List Operations ──────────────────────────────────────────────────────────

export async function createGroceryList(
  householdId: string,
  name: string,
  userId: string,
): Promise<string> {
  const ref = await addDoc(groceryListsCol(householdId), {
    householdId,
    name,
    createdBy: userId,
    itemCount: 0,
    checkedCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  } as Omit<GroceryList, 'id'>);

  return ref.id;
}

export async function completeGroceryList(householdId: string, listId: string): Promise<void> {
  await updateDoc(groceryListDoc(householdId, listId), {
    completedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ─── Item Operations ──────────────────────────────────────────────────────────

export async function addGroceryItem(
  householdId: string,
  listId: string,
  item: Pick<GroceryItem, 'name' | 'quantity' | 'unit' | 'category' | 'addedBy' | 'note' | 'fromMealId'>,
): Promise<string> {
  const batch = writeBatch(db);

  // Add item
  const itemRef = doc(groceryItemsCol(householdId, listId));
  batch.set(itemRef, {
    ...item,
    id: itemRef.id,
    listId,
    householdId,
    checked: false,
    deletedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Increment list counter (denormalized)
  batch.update(groceryListDoc(householdId, listId), {
    itemCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  // Write event for notification
  const eventRef = doc(eventsCol(householdId));
  batch.set(eventRef, {
    id: eventRef.id,
    householdId,
    type: 'item_added',
    triggeredBy: item.addedBy,
    payload: { itemName: item.name, listId },
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return itemRef.id;
}

export async function toggleItemChecked(
  householdId: string,
  listId: string,
  item: GroceryItem,
  userId: string,
): Promise<void> {
  const newChecked = !item.checked;
  const batch = writeBatch(db);

  // Update item
  batch.update(groceryItemDoc(householdId, listId, item.id), {
    checked: newChecked,
    checkedBy: newChecked ? userId : null,
    checkedAt: newChecked ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });

  // Update list's checked counter
  batch.update(groceryListDoc(householdId, listId), {
    checkedCount: increment(newChecked ? 1 : -1),
    updatedAt: serverTimestamp(),
  });

  // Write notification event
  const eventRef = doc(eventsCol(householdId));
  batch.set(eventRef, {
    id: eventRef.id,
    householdId,
    type: newChecked ? 'item_checked' : 'item_unchecked',
    triggeredBy: userId,
    payload: { itemName: item.name, listId },
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function updateGroceryItem(
  householdId: string,
  listId: string,
  itemId: string,
  updates: FirestoreUpdate<GroceryItem>,
): Promise<void> {
  await updateDoc(groceryItemDoc(householdId, listId, itemId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function removeGroceryItem(
  householdId: string,
  listId: string,
  item: GroceryItem,
): Promise<void> {
  const batch = writeBatch(db);

  // Soft delete
  batch.update(groceryItemDoc(householdId, listId, item.id), {
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Decrement counters
  batch.update(groceryListDoc(householdId, listId), {
    itemCount: increment(-1),
    checkedCount: item.checked ? increment(-1) : increment(0),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

// ─── Bulk Operations (Meal → List) ────────────────────────────────────────────

export async function addMealIngredientsToList(
  householdId: string,
  listId: string,
  mealId: string,
  ingredients: Array<Pick<GroceryItem, 'name' | 'quantity' | 'unit' | 'category'>>,
  userId: string,
): Promise<void> {
  // Firestore batch limit is 500 ops; meals rarely have that many ingredients
  const batch = writeBatch(db);

  for (const ingredient of ingredients) {
    const itemRef = doc(groceryItemsCol(householdId, listId));
    batch.set(itemRef, {
      id: itemRef.id,
      listId,
      householdId,
      name: ingredient.name,
      quantity: ingredient.quantity,
      unit: ingredient.unit ?? null,
      category: ingredient.category,
      checked: false,
      addedBy: userId,
      fromMealId: mealId,
      note: null,
      deletedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Update item count in one shot
  batch.update(groceryListDoc(householdId, listId), {
    itemCount: increment(ingredients.length),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

// ─── Sorting ──────────────────────────────────────────────────────────────────

/**
 * Sorts items by store layout category order.
 * Checked items always go to the bottom (they're "done").
 */
export function sortItemsByStoreLayout(
  items: GroceryItem[],
  layout?: StoreLayout | null,
): GroceryItem[] {
  const order = layout?.categoryOrder ?? DEFAULT_CATEGORY_ORDER;
  const categoryIndex = (cat: ItemCategory) => {
    const idx = order.indexOf(cat);
    return idx === -1 ? order.length : idx; // Unknown categories go to end
  };

  return [...items].sort((a, b) => {
    // Checked items always last
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    // Then by category order
    const catDiff = categoryIndex(a.category) - categoryIndex(b.category);
    if (catDiff !== 0) return catDiff;
    // Then alphabetically within category
    return a.name.localeCompare(b.name);
  });
}

// ─── Queries (for useRealtime hooks to consume) ───────────────────────────────

export const activeItemsQuery = (householdId: string, listId: string) =>
  query(
    groceryItemsCol(householdId, listId),
    where('deletedAt', '==', null),
    orderBy('createdAt', 'asc'),
  );
