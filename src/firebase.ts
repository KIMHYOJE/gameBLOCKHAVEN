import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCG_7xM9euNHViGx0eil-pQXxxwIJk06yI',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'river7777-7.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'river7777-7',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'river7777-7.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '624910911522',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:624910911522:web:4651716ca0effe81eba27b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-R5Y28V0VYL',
};

export const firebaseApp = initializeApp(firebaseConfig);
const analyticsPromise: Promise<Analytics | null> = isSupported().then((supported) => supported ? getAnalytics(firebaseApp) : null).catch(() => null);

export async function trackFirebaseEvent(name: string, parameters: Record<string, string | number | boolean> = {}) {
  const analytics = await analyticsPromise;
  if (analytics) logEvent(analytics, name, parameters);
}
