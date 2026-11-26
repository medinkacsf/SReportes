import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyB6XL6bg7qaeDnWtJQOUUivfHnasPUhIEA",
  authDomain: "reportes-mantenimiento-fb760.firebaseapp.com",
  projectId: "reportes-mantenimiento-fb760",
  storageBucket: "reportes-mantenimiento-fb760.firebasestorage.app",
  messagingSenderId: "945216988202",
  appId: "1:945216988202:web:b5bd5ad144bfd8ec8a0f53",
  measurementId: "G-KENJ5MJPEK"
};


const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth;
try {
  auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
} catch (e) {
  auth = getAuth(app); // si ya estaba inicializado (hot reload)
}

export { auth };
export const db = getFirestore(app);
