// ─────────────────────────────────────────────────────────────────────────────
// SmartCart — Core Data Models
// Firestore path annotations show the collection structure
// ─────────────────────────────────────────────────────────────────────────────

// ─── Enums & Constants ───────────────────────────────────────────────────────

export type ItemCategory =
  | 'produce'
  | 'dairy'
  | 'meat'
  | 'seafood'
  | 'bakery'
  | 'frozen'
  | 'pantry'
  | 'beverages'
  | 'snacks'
  | 'personal_care'
  | 'household'
  | 'other';

export const DEFAULT_CATEGORY_ORDER: ItemCategory[] = [
  'produce',
  'meat',
  'seafood',
  'dairy',
  'frozen',
  'bakery',
  'beverages',
  'snacks',
  'pantry',
  'personal_care',
  'household',
  'other',
];

// ─── User ────────────────────────────────────────────────────────────────────
// Firestore: /users/{userId}

export interface User {
  id: string;                       // Firebase Auth UID
  email: string;
  displayName: string;
  photoURL?: string;
  householdId?: string;             // Current active household
  fcmTokens: string[];              // Multi-device push tokens
  notificationsEnabled: boolean;
  preferences: UserPreferences;
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

export interface UserPreferences {
  darkMode: boolean;
  notifyOnItemAdded: boolean;
  notifyOnItemChecked: boolean;
  defaultStoreId?: string;          // Preferred store layout
}

// ─── Household ───────────────────────────────────────────────────────────────
// Firestore: /households/{householdId}

export interface Household {
  id: string;
  name: string;
  ownerId: string;                  // User who created it
  memberIds: string[];              // All member UIDs (includes owner)
  inviteCode: string;               // Short code for joining
  activeListId?: string;            // Currently active grocery list
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

// ─── Grocery List ─────────────────────────────────────────────────────────────
// Firestore: /households/{householdId}/groceryLists/{listId}

export interface GroceryList {
  id: string;
  householdId: string;
  name: string;                     // e.g. "Weekly Shop", "Costco Run"
  createdBy: string;                // userId
  completedAt?: FirebaseTimestamp;  // null = active list
  itemCount: number;                // Denormalized for quick display
  checkedCount: number;             // Denormalized for progress indicator
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

// ─── Grocery Item ─────────────────────────────────────────────────────────────
// Firestore: /households/{householdId}/groceryLists/{listId}/items/{itemId}
// Real-time listeners attach at this subcollection level

export interface GroceryItem {
  id: string;
  listId: string;
  householdId: string;
  name: string;
  quantity: number;
  unit?: string;                    // 'kg', 'L', 'pcs', etc.
  category: ItemCategory;
  checked: boolean;
  checkedBy?: string;               // userId
  checkedAt?: FirebaseTimestamp;
  addedBy: string;                  // userId
  fromMealId?: string;              // If auto-added from a meal
  note?: string;                    // e.g. "ripe ones please"
  barcode?: string;                 // For barcode scan feature
  deletedAt?: FirebaseTimestamp;    // Soft delete for conflict resolution
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

// ─── Meal ────────────────────────────────────────────────────────────────────
// Firestore: /households/{householdId}/meals/{mealId}

export interface Meal {
  id: string;
  householdId: string;
  name: string;                     // e.g. "Spaghetti Bolognese"
  description?: string;
  imageURL?: string;
  ingredients: MealIngredient[];    // Embedded (not subcollection) — meals are atomic
  servings: number;                 // Base serving count
  tags: string[];                   // e.g. ['italian', 'pasta', 'quick']
  isFavorite: boolean;
  lastCooked?: FirebaseTimestamp;
  createdBy: string;                // userId
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

export interface MealIngredient {
  name: string;
  quantity: number;
  unit?: string;
  category: ItemCategory;
}

// ─── Store Layout ─────────────────────────────────────────────────────────────
// Firestore: /users/{userId}/storeLayouts/{layoutId}
// Per-user (not per-household) — shopping preference is personal

export interface StoreLayout {
  id: string;
  userId: string;
  name: string;                     // e.g. "My Rema 1000", "IKEA Food"
  categoryOrder: ItemCategory[];    // Ordered list — index = aisle position
  createdAt: FirebaseTimestamp;
  updatedAt: FirebaseTimestamp;
}

// ─── Notification Event ───────────────────────────────────────────────────────
// Firestore: /households/{householdId}/events/{eventId}
// Write-once event log; Cloud Functions read this to send FCM

export interface HouseholdEvent {
  id: string;
  householdId: string;
  type: 'item_added' | 'item_checked' | 'item_unchecked' | 'list_completed' | 'member_joined';
  triggeredBy: string;              // userId
  payload: Record<string, unknown>; // Type-specific data (itemName, listName, etc.)
  processedAt?: FirebaseTimestamp;  // Set by Cloud Function after FCM send
  createdAt: FirebaseTimestamp;
}

// ─── Utility Types ────────────────────────────────────────────────────────────

// Firestore Timestamp — use this instead of Date for Firestore compat
export interface FirebaseTimestamp {
  seconds: number;
  nanoseconds: number;
  toDate(): Date;
}

// Optimistic update wrapper — local state before Firestore confirms
export interface OptimisticUpdate<T> {
  data: T;
  isPending: boolean;
  error?: string;
}

// Partial update type for Firestore writes
export type FirestoreUpdate<T> = Partial<Omit<T, 'id' | 'createdAt'>>;
