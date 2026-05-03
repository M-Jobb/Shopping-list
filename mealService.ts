// src/services/mealService.ts
// All Firestore operations for meals

import {
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDocs,
  query,
  orderBy,
} from 'firebase/firestore';
import { mealsCol, mealDoc } from '../lib/collections';
import { addMealIngredientsToList } from './groceryService';
import type { Meal, MealIngredient, GroceryItem } from '../types/models';

export async function createMeal(
  householdId: string,
  data: Pick<Meal, 'name' | 'description' | 'ingredients' | 'servings' | 'tags'>,
  userId: string,
): Promise<string> {
  const ref = await addDoc(mealsCol(householdId), {
    ...data,
    householdId,
    isFavorite: false,
    createdBy: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  } as Omit<Meal, 'id'>);

  return ref.id;
}

export async function updateMeal(
  householdId: string,
  mealId: string,
  updates: Partial<Pick<Meal, 'name' | 'description' | 'ingredients' | 'servings' | 'tags' | 'isFavorite'>>,
): Promise<void> {
  await updateDoc(mealDoc(householdId, mealId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteMeal(householdId: string, mealId: string): Promise<void> {
  await deleteDoc(mealDoc(householdId, mealId));
}

export async function toggleMealFavorite(
  householdId: string,
  mealId: string,
  isFavorite: boolean,
): Promise<void> {
  await updateDoc(mealDoc(householdId, mealId), {
    isFavorite: !isFavorite,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Adds a meal's ingredients to the grocery list.
 * Scales quantities by serving multiplier.
 */
export async function addMealToList(
  householdId: string,
  listId: string,
  meal: Meal,
  servings: number,
  userId: string,
): Promise<void> {
  const scale = servings / meal.servings;

  const ingredients: Array<Pick<GroceryItem, 'name' | 'quantity' | 'unit' | 'category'>> =
    meal.ingredients.map((ing) => ({
      name: ing.name,
      quantity: Math.round(ing.quantity * scale * 100) / 100, // Round to 2dp
      unit: ing.unit,
      category: ing.category,
    }));

  await addMealIngredientsToList(householdId, listId, meal.id, ingredients, userId);

  // Update lastCooked timestamp
  await updateDoc(mealDoc(householdId, meal.id), {
    lastCooked: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
