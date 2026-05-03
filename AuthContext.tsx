// src/context/AuthContext.tsx
// Wraps Firebase Auth in React context with typed user state

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  FirebaseError,
  User as FirebaseUser,
} from 'firebase/auth';
import { setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { userDoc } from '../lib/collections';
import type { User } from '../types/models';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuthState {
  firebaseUser: FirebaseUser | null;
  appUser: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthActions {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
}

type AuthContextValue = AuthState & AuthActions;

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Sync Firebase auth state → app user doc
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        // Load the extended User doc from Firestore
        const snap = await getDoc(userDoc(fbUser.uid));
        if (snap.exists()) {
          setAppUser(snap.data() as User);
        }
      } else {
        setAppUser(null);
      }

      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  // Creates the Firestore User document on first sign-up
  const createUserDoc = useCallback(async (fbUser: FirebaseUser) => {
    const ref = userDoc(fbUser.uid);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      const newUser: Omit<User, 'id'> = {
        email: fbUser.email!,
        displayName: fbUser.displayName ?? 'Anonymous',
        photoURL: fbUser.photoURL ?? undefined,
        fcmTokens: [],
        notificationsEnabled: true,
        preferences: {
          darkMode: false,
          notifyOnItemAdded: true,
          notifyOnItemChecked: true,
        },
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any,
      };

      await setDoc(ref, { id: fbUser.uid, ...newUser });
      setAppUser({ id: fbUser.uid, ...newUser } as User);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(user, { displayName });
      await createUserDoc(user);
    },
    [createUserDoc],
  );

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    const { user } = await signInWithPopup(auth, provider);
    await createUserDoc(user);
  }, [createUserDoc]);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setAppUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        isLoading,
        isAuthenticated: !!firebaseUser,
        signIn,
        signUp,
        signInWithGoogle,
        logOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
