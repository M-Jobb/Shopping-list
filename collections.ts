// src/lib/collections.ts
// Typed collection path builders — prevents string typos everywhere

import { collection, doc, CollectionReference, DocumentReference } from 'firebase/firestore';
import { db } from './firebase';
import type {
  User,
  Household,
  GroceryList,
  GroceryItem,
  Meal,
  StoreLayout,
  HouseholdEvent,
} from '../types/models';

// ─── Top-level collections ────────────────────────────────────────────────────

export const usersCol = () =>
  collection(db, 'users') as CollectionReference<User>;

export const userDoc = (userId: string) =>
  doc(db, 'users', userId) as DocumentReference<User>;

export const householdsCol = () =>
  collection(db, 'households') as CollectionReference<Household>;

export const householdDoc = (householdId: string) =>
  doc(db, 'households', householdId) as DocumentReference<Household>;

// ─── Household subcollections ─────────────────────────────────────────────────

export const groceryListsCol = (householdId: string) =>
  collection(db, 'households', householdId, 'groceryLists') as CollectionReference<GroceryList>;

export const groceryListDoc = (householdId: string, listId: string) =>
  doc(db, 'households', householdId, 'groceryLists', listId) as DocumentReference<GroceryList>;

export const groceryItemsCol = (householdId: string, listId: string) =>
  collection(
    db,
    'households',
    householdId,
    'groceryLists',
    listId,
    'items',
  ) as CollectionReference<GroceryItem>;

export const groceryItemDoc = (householdId: string, listId: string, itemId: string) =>
  doc(
    db,
    'households',
    householdId,
    'groceryLists',
    listId,
    'items',
    itemId,
  ) as DocumentReference<GroceryItem>;

export const mealsCol = (householdId: string) =>
  collection(db, 'households', householdId, 'meals') as CollectionReference<Meal>;

export const mealDoc = (householdId: string, mealId: string) =>
  doc(db, 'households', householdId, 'meals', mealId) as DocumentReference<Meal>;

export const eventsCol = (householdId: string) =>
  collection(db, 'households', householdId, 'events') as CollectionReference<HouseholdEvent>;

// ─── User subcollections ──────────────────────────────────────────────────────

export const storeLayoutsCol = (userId: string) =>
  collection(db, 'users', userId, 'storeLayouts') as CollectionReference<StoreLayout>;

export const storeLayoutDoc = (userId: string, layoutId: string) =>
  doc(db, 'users', userId, 'storeLayouts', layoutId) as DocumentReference<StoreLayout>;
