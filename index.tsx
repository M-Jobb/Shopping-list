// src/components/CategoryBadge.tsx

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { ItemCategory } from '../types/models';

const CATEGORY_CONFIG: Record<ItemCategory, { label: string; color: string; bg: string }> = {
  produce:      { label: '🥦 Produce',      color: '#166534', bg: '#DCFCE7' },
  dairy:        { label: '🥛 Dairy',         color: '#1E3A5F', bg: '#DBEAFE' },
  meat:         { label: '🥩 Meat',          color: '#7F1D1D', bg: '#FEE2E2' },
  seafood:      { label: '🐟 Seafood',       color: '#1E3A5F', bg: '#E0F2FE' },
  bakery:       { label: '🍞 Bakery',        color: '#78350F', bg: '#FEF3C7' },
  frozen:       { label: '🧊 Frozen',        color: '#1E3A5F', bg: '#E0F2FE' },
  pantry:       { label: '🥫 Pantry',        color: '#44403C', bg: '#F5F5F4' },
  beverages:    { label: '🧃 Beverages',     color: '#3B0764', bg: '#F3E8FF' },
  snacks:       { label: '🍿 Snacks',        color: '#78350F', bg: '#FEF3C7' },
  personal_care:{ label: '🧴 Personal',      color: '#831843', bg: '#FCE7F3' },
  household:    { label: '🧹 Household',     color: '#44403C', bg: '#F5F5F4' },
  other:        { label: '📦 Other',         color: '#44403C', bg: '#F5F5F4' },
};

interface Props {
  category: ItemCategory;
}

export function CategoryBadge({ category }: Props) {
  const cfg = CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG.other;

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.label, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});


// ─────────────────────────────────────────────────────────────────────────────
// src/components/ProgressBar.tsx

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';

interface ProgressBarProps {
  progress: number; // 0–1
  style?: ViewStyle;
}

export function ProgressBar({ progress, style }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, progress));

  return (
    <View style={[styles.track, style]}>
      <View style={[styles.fill, { width: `${clamped * 100}%` as any }]} />
    </View>
  );
}

const progressStyles = StyleSheet.create({
  track: {
    height: 4,
    backgroundColor: '#F5F5F4',
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#22C55E',
    borderRadius: 2,
  },
});


// ─────────────────────────────────────────────────────────────────────────────
// src/components/LoadingScreen.tsx — Reusable full-screen loader

import React from 'react';
import { View, ActivityIndicator, Text, StyleSheet as RNStyleSheet } from 'react-native';

export function LoadingScreen({ message }: { message?: string }) {
  return (
    <View style={loadStyles.container}>
      <ActivityIndicator size="large" color="#22C55E" />
      {message && <Text style={loadStyles.message}>{message}</Text>}
    </View>
  );
}

const loadStyles = RNStyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFAF9',
    gap: 16,
  },
  message: {
    fontSize: 14,
    color: '#78716C',
  },
});
