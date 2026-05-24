import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Apne Firebase Console se copy karke yahan direct values daal dein
const firebaseConfig = {
  apiKey: "AIzaSyA1...", // <-- Yahan apni asli Firebase API Key paste karein
  authDomain: "nexagram-v1.firebaseapp.com", // <-- Apni auth domain daalein
  projectId: "nexagram-v1", // <-- Apna project ID daalein
  storageBucket: "nexagram-v1.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:123456:web:abcdef"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export karke use karein
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;