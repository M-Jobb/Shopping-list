// src/hooks/useGroceryList.ts
// Real-time Firestore subscription hooks.
// Handles loading state, errors, and unsubscription automatically.

import { useState, useEffect, useCallback } from 'react';
import {
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  DocumentData,
} from 'firebase/firestore';
import { groceryItemsCol, groceryListsCol } from '../lib/collections';
import { sortItemsByStoreLayout } from '../services/groceryService';
import type { GroceryItem, GroceryList, StoreLayout } from '../types/models';

// ─── Active List Items (real-time) ────────────────────────────────────────────

interface UseGroceryItemsResult {
  items: GroceryItem[];
  uncheckedItems: GroceryItem[];
  checkedItems: GroceryItem[];
  isLoading: boolean;
  error: string | null;
}

export function useGroceryItems(
  householdId: string | undefined,
  listId: string | undefined,
  storeLayout?: StoreLayout | null,
): UseGroceryItemsResult {
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!householdId || !listId) {
      setIsLoading(false);
      return;
    }

    const q = query(
      groceryItemsCol(householdId, listId),
      where('deletedAt', '==', null),
      orderBy('createdAt', 'asc'),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const raw = snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as GroceryItem));
        const sorted = sortItemsByStoreLayout(raw, storeLayout);
        setItems(sorted);
        setIsLoading(false);
        setError(null);
      },
      (err) => {
        console.error('[useGroceryItems] Firestore error:', err);
        setError(err.message);
        setIsLoading(false);
      },
    );

    return unsubscribe;
  }, [householdId, listId, storeLayout]);

  // Derived state — avoids recomputing in every render
  const uncheckedItems = items.filter((i) => !i.checked);
  const checkedItems = items.filter((i) => i.checked);

  return { items, uncheckedItems, checkedItems, isLoading, error };
}

// ─── Household Lists (real-time) ──────────────────────────────────────────────

interface UseGroceryListsResult {
  lists: GroceryList[];
  activeList: GroceryList | undefined;
  isLoading: boolean;
  error: string | null;
}

export function useGroceryLists(householdId: string | undefined): UseGroceryListsResult {
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!householdId) {
      setIsLoading(false);
      return;
    }

    // Active lists only (no completedAt)
    const q = query(
      groceryListsCol(householdId),
      where('completedAt', '==', null),
      orderBy('createdAt', 'desc'),
      limit(20),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const raw = snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as GroceryList));
        setLists(raw);
        setIsLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setIsLoading(false);
      },
    );

    return unsubscribe;
  }, [householdId]);

  const activeList = lists[0]; // Most recent active list

  return { lists, activeList, isLoading, error };
}

// ─── Optimistic Item Toggle ───────────────────────────────────────────────────
// Returns an optimistically-updated items array while Firestore confirms the write.
// If the write fails, the optimistic update is rolled back.

export function useOptimisticToggle(
  items: GroceryItem[],
  toggleFn: (item: GroceryItem) => Promise<void>,
) {
  const [optimisticItems, setOptimisticItems] = useState<GroceryItem[]>(items);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  // Keep in sync with real Firestore data (after server confirms)
  useEffect(() => {
    setOptimisticItems(items);
  }, [items]);

  const toggle = useCallback(
    async (item: GroceryItem) => {
      if (pendingIds.has(item.id)) return; // Debounce rapid taps

      // Optimistic update
      setPendingIds((prev) => new Set(prev).add(item.id));
      setOptimisticItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)),
      );

      try {
        await toggleFn(item);
      } catch (err) {
        // Rollback on failure
        setOptimisticItems(items);
        console.error('[useOptimisticToggle] Write failed, rolling back:', err);
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    },
    [items, pendingIds, toggleFn],
  );

  return { optimisticItems, toggle, pendingIds };
}
