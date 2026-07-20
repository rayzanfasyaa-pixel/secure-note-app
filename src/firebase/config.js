import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD73vGZocF7MD7kPAbDfDG10H3SHLyBxEw",
  authDomain: "note-app-2026.firebaseapp.com",
  projectId: "note-app-2026",
  storageBucket: "note-app-2026.firebasestorage.app",
  messagingSenderId: "212825424472",
  appId: "1:212825424472:web:c692d50466c4c550e7c02d"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;