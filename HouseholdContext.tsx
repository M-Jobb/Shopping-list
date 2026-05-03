// src/context/HouseholdContext.tsx
// Manages the active household and exposes it app-wide

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import {
  onSnapshot,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { nanoid } from 'nanoid/non-secure';
import { useAuth } from './AuthContext';
import { householdDoc, householdsCol, userDoc } from '../lib/collections';
import type { Household } from '../types/models';

interface HouseholdContextValue {
  household: Household | null;
  isLoading: boolean;
  createHousehold: (name: string) => Promise<string>;
  joinHousehold: (inviteCode: string) => Promise<void>;
  leaveHousehold: () => Promise<void>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { appUser } = useAuth();
  const [household, setHousehold] = useState<Household | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Subscribe to the user's household in real-time
  useEffect(() => {
    if (!appUser?.householdId) {
      setHousehold(null);
      setIsLoading(false);
      return;
    }

    const unsub = onSnapshot(householdDoc(appUser.householdId), (snap) => {
      setHousehold(snap.exists() ? (snap.data() as Household) : null);
      setIsLoading(false);
    });

    return unsub;
  }, [appUser?.householdId]);

  const createHousehold = useCallback(
    async (name: string): Promise<string> => {
      if (!appUser) throw new Error('Must be signed in');

      const householdId = nanoid(10);
      const inviteCode = nanoid(6).toUpperCase();

      const newHousehold: Household = {
        id: householdId,
        name,
        ownerId: appUser.id,
        memberIds: [appUser.id],
        inviteCode,
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any,
      };

      await setDoc(householdDoc(householdId), newHousehold);

      // Link user to household
      await updateDoc(userDoc(appUser.id), {
        householdId,
        updatedAt: serverTimestamp(),
      });

      return householdId;
    },
    [appUser],
  );

  const joinHousehold = useCallback(
    async (inviteCode: string) => {
      if (!appUser) throw new Error('Must be signed in');

      // Find household by invite code
      const q = query(householdsCol(), where('inviteCode', '==', inviteCode.toUpperCase()));
      const snap = await getDocs(q);

      if (snap.empty) throw new Error('Invalid invite code');

      const householdData = snap.docs[0].data() as Household;

      // Add user to household
      await updateDoc(householdDoc(householdData.id), {
        memberIds: arrayUnion(appUser.id),
        updatedAt: serverTimestamp(),
      });

      // Link user to household
      await updateDoc(userDoc(appUser.id), {
        householdId: householdData.id,
        updatedAt: serverTimestamp(),
      });
    },
    [appUser],
  );

  const leaveHousehold = useCallback(async () => {
    if (!appUser || !household) return;

    // Remove from memberIds (Cloud Function handles cleanup if owner leaves)
    await updateDoc(householdDoc(household.id), {
      memberIds: household.memberIds.filter((id) => id !== appUser.id),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(userDoc(appUser.id), {
      householdId: null,
      updatedAt: serverTimestamp(),
    });
  }, [appUser, household]);

  return (
    <HouseholdContext.Provider
      value={{ household, isLoading, createHousehold, joinHousehold, leaveHousehold }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold must be used inside <HouseholdProvider>');
  return ctx;
}
