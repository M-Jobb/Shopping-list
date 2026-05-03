// src/screens/list/GroceryListScreen.tsx
// Main shopping screen — real-time items, one-handed UX, optimistic toggle

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Alert,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useGroceryItems, useOptimisticToggle } from '../../hooks/useGroceryList';
import {
  addGroceryItem,
  toggleItemChecked,
  removeGroceryItem,
} from '../../services/groceryService';
import { CategoryBadge } from '../../components/CategoryBadge';
import { ProgressBar } from '../../components/ProgressBar';
import type { GroceryItem, ItemCategory } from '../../types/models';

interface Props {
  listId: string;
  listName: string;
}

export default function GroceryListScreen({ listId, listName }: Props) {
  const { appUser } = useAuth();
  const { household } = useHousehold();
  const [newItemName, setNewItemName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const { items, isLoading } = useGroceryItems(household?.id, listId);

  const handleToggle = useCallback(
    async (item: GroceryItem) => {
      if (!household || !appUser) return;
      await toggleItemChecked(household.id, listId, item, appUser.id);
    },
    [household, listId, appUser],
  );

  const { optimisticItems, toggle, pendingIds } = useOptimisticToggle(items, handleToggle);

  const handleAddItem = useCallback(async () => {
    const name = newItemName.trim();
    if (!name || !household || !appUser) return;

    setIsAdding(true);
    setNewItemName('');

    try {
      await addGroceryItem(household.id, listId, {
        name,
        quantity: 1,
        category: inferCategory(name),
        addedBy: appUser.id,
        fromMealId: undefined,
        note: undefined,
      });
    } catch {
      setNewItemName(name); // Restore on failure
      Alert.alert('Error', 'Failed to add item. Try again.');
    } finally {
      setIsAdding(false);
    }
  }, [newItemName, household, listId, appUser]);

  const handleRemove = useCallback(
    async (item: GroceryItem) => {
      if (!household) return;
      await removeGroceryItem(household.id, listId, item);
    },
    [household, listId],
  );

  const checkedCount = optimisticItems.filter((i) => i.checked).length;
  const total = optimisticItems.length;

  const renderItem = ({ item }: { item: GroceryItem }) => (
    <GroceryItemRow
      item={item}
      isPending={pendingIds.has(item.id)}
      onToggle={() => toggle(item)}
      onRemove={() => handleRemove(item)}
    />
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.listName} numberOfLines={1}>
            {listName}
          </Text>
          <Text style={styles.counter}>
            {checkedCount}/{total} items
          </Text>
          {total > 0 && (
            <ProgressBar progress={checkedCount / total} style={styles.progress} />
          )}
        </View>

        {/* Items */}
        <FlatList
          data={optimisticItems}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !isLoading ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🛒</Text>
                <Text style={styles.emptyText}>List is empty</Text>
                <Text style={styles.emptySubtext}>Add items below to get started</Text>
              </View>
            ) : null
          }
        />

        {/* Add Item Bar — at bottom for one-handed use */}
        <View style={styles.addBar}>
          <TextInput
            ref={inputRef}
            style={styles.addInput}
            placeholder="Add item…"
            value={newItemName}
            onChangeText={setNewItemName}
            returnKeyType="done"
            onSubmitEditing={handleAddItem}
            placeholderTextColor="#9CA3AF"
          />
          <TouchableOpacity
            style={[styles.addButton, !newItemName.trim() && styles.addButtonDisabled]}
            onPress={handleAddItem}
            disabled={!newItemName.trim() || isAdding}
            accessibilityLabel="Add item"
          >
            <Text style={styles.addButtonIcon}>+</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Item Row ─────────────────────────────────────────────────────────────────

interface RowProps {
  item: GroceryItem;
  isPending: boolean;
  onToggle: () => void;
  onRemove: () => void;
}

function GroceryItemRow({ item, isPending, onToggle, onRemove }: RowProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    // Bounce animation for tactile feedback
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.95, duration: 60, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
    onToggle();
  };

  return (
    <Animated.View style={[styles.row, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={styles.rowTouchable}
        onPress={handlePress}
        activeOpacity={0.7}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityLabel={`${item.name}, ${item.checked ? 'checked' : 'unchecked'}`}
      >
        {/* Checkbox */}
        <View style={[styles.checkbox, item.checked && styles.checkboxChecked]}>
          {item.checked && <Text style={styles.checkmark}>✓</Text>}
          {isPending && <View style={styles.pendingDot} />}
        </View>

        {/* Item details */}
        <View style={styles.rowContent}>
          <Text style={[styles.itemName, item.checked && styles.itemNameChecked]}>
            {item.name}
          </Text>
          <View style={styles.rowMeta}>
            {item.quantity > 1 && (
              <Text style={styles.qty}>
                ×{item.quantity}
                {item.unit ? ` ${item.unit}` : ''}
              </Text>
            )}
            <CategoryBadge category={item.category} />
          </View>
        </View>
      </TouchableOpacity>

      {/* Remove button */}
      <TouchableOpacity
        style={styles.removeBtn}
        onPress={onRemove}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel={`Remove ${item.name}`}
      >
        <Text style={styles.removeIcon}>×</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Simple category inference (expands with barcode scan later) ──────────────

function inferCategory(name: string): ItemCategory {
  const n = name.toLowerCase();
  if (/milk|cheese|yogurt|butter|cream|egg/.test(n)) return 'dairy';
  if (/apple|banana|tomato|lettuce|carrot|onion|pepper|potato|berry|fruit|veg/.test(n)) return 'produce';
  if (/chicken|beef|pork|lamb|sausage|bacon|mince/.test(n)) return 'meat';
  if (/salmon|tuna|shrimp|prawn|fish/.test(n)) return 'seafood';
  if (/bread|roll|bun|croissant|cake/.test(n)) return 'bakery';
  if (/frozen|pizza|ice cream/.test(n)) return 'frozen';
  if (/water|juice|soda|beer|wine|coffee|tea/.test(n)) return 'beverages';
  if (/chip|crisp|chocolate|candy|snack/.test(n)) return 'snacks';
  if (/shampoo|soap|toothpaste|deodorant/.test(n)) return 'personal_care';
  if (/bleach|detergent|toilet|bin bag/.test(n)) return 'household';
  return 'pantry';
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFAF9' },
  flex: { flex: 1 },

  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F4',
  },
  listName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1917',
    letterSpacing: -0.3,
  },
  counter: {
    fontSize: 13,
    color: '#78716C',
    marginTop: 2,
  },
  progress: { marginTop: 8 },

  listContent: {
    padding: 12,
    paddingBottom: 24,
  },

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F5F5F4',
    minHeight: 56, // One-handed tap target
  },
  rowTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D6D3D1',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  checkmark: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '700',
  },
  pendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FCD34D',
  },
  rowContent: { flex: 1 },
  itemName: {
    fontSize: 16,
    color: '#1C1917',
    fontWeight: '500',
  },
  itemNameChecked: {
    color: '#A8A29E',
    textDecorationLine: 'line-through',
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  qty: {
    fontSize: 12,
    color: '#78716C',
  },
  removeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  removeIcon: {
    fontSize: 22,
    color: '#D4B8A8',
    lineHeight: 24,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 17, fontWeight: '600', color: '#1C1917' },
  emptySubtext: { fontSize: 14, color: '#78716C', marginTop: 4 },

  // Add bar
  addBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F4',
    backgroundColor: '#fff',
    gap: 8,
  },
  addInput: {
    flex: 1,
    height: 44,
    backgroundColor: '#F5F5F4',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#1C1917',
  },
  addButton: {
    width: 44,
    height: 44,
    backgroundColor: '#22C55E',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: { backgroundColor: '#D6D3D1' },
  addButtonIcon: {
    fontSize: 24,
    color: '#fff',
    lineHeight: 26,
  },
});
