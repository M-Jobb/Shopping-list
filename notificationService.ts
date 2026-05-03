// src/services/notificationService.ts
// Firebase Cloud Messaging setup for Expo

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { userDoc } from '../lib/collections';

// Configure foreground notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Request permission and register FCM token for this device.
 * Called once after sign-in. Token stored on User doc (array for multi-device).
 */
export async function registerForPushNotifications(userId: string): Promise<string | null> {
  if (!Device.isDevice) {
    console.log('[FCM] Push notifications require a physical device');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[FCM] Permission not granted');
    return null;
  }

  // Get the Expo Push Token (works with FCM under the hood via Expo)
  const token = (
    await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID!,
    })
  ).data;

  // Store token on user doc (arrayUnion prevents duplicates)
  await updateDoc(userDoc(userId), {
    fcmTokens: arrayUnion(token),
    updatedAt: serverTimestamp(),
  });

  return token;
}

/**
 * Remove FCM token on logout (prevents notifications to signed-out devices).
 */
export async function unregisterPushToken(userId: string, token: string): Promise<void> {
  const { arrayRemove } = await import('firebase/firestore');
  await updateDoc(userDoc(userId), {
    fcmTokens: arrayRemove(token),
    updatedAt: serverTimestamp(),
  });
}

// ─── Cloud Function (reference implementation) ─────────────────────────────
// Deploy this to Firebase Functions. Triggered by HouseholdEvent writes.
//
// export const onHouseholdEvent = functions.firestore
//   .document('households/{householdId}/events/{eventId}')
//   .onCreate(async (snap, context) => {
//     const event = snap.data() as HouseholdEvent;
//     if (event.processedAt) return; // Already handled
//
//     const householdSnap = await admin.firestore()
//       .doc(`households/${context.params.householdId}`).get();
//     const household = householdSnap.data() as Household;
//
//     // Get FCM tokens for all OTHER members (not the triggerer)
//     const memberIds = household.memberIds.filter(id => id !== event.triggeredBy);
//     const tokens: string[] = [];
//     for (const memberId of memberIds) {
//       const userSnap = await admin.firestore().doc(`users/${memberId}`).get();
//       const user = userSnap.data() as User;
//       if (user.notificationsEnabled) tokens.push(...user.fcmTokens);
//     }
//
//     if (tokens.length === 0) return;
//
//     const message = buildMessage(event);
//     await admin.messaging().sendEachForMulticast({ tokens, notification: message });
//
//     // Mark processed
//     await snap.ref.update({ processedAt: admin.firestore.FieldValue.serverTimestamp() });
//   });
