import { messaging } from '../../lib/firebase';
import { getToken } from 'firebase/messaging';

export const initializeNotifications = async () => {
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const token = await getToken(messaging, {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      });
      return token;
    }
  } catch (error) {
    console.error('Error initializing notifications:', error);
  }
};