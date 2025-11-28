import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, serverTimestamp, updateDoc, getDoc } from "firebase/firestore";
import { 
  getAuth, 
  onAuthStateChanged, 
  signOut 
} from "firebase/auth";  // Added missing imports
import { 
  getStorage, 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAkadKnMl-MrkSHAU0cAgup8d5LYBIPAOk",
  authDomain: "futsalmate-d709c.firebaseapp.com",
  projectId: "futsalmate-d709c",
  storageBucket: "futsalmate-d709c.appspot.com",
  messagingSenderId: "943334865164",
  appId: "1:943334865164:web:ef630fe2c032948d6eb129"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// Export all Firebase services
export { 
  db, 
  auth, 
  storage,
  serverTimestamp,
  // Firestore functions
  doc,
  updateDoc,
  getDoc,
  // Storage functions
  ref,
  uploadBytes,
  getDownloadURL,
  // Auth functions
  onAuthStateChanged,
  signOut
};