import { initializeApp, getApps } from "firebase/app"
import { getFirestore, initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore"
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth"
import { getStorage } from "firebase/storage"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// Initialize Firebase (singleton pattern)
const firstInitialization = getApps().length === 0
const app = firstInitialization ? initializeApp(firebaseConfig) : getApps()[0]
// In the browser, keep a copy of read data on the device so a new window can
// show it straight away and then update from the server. Shared by all open tabs.
const db = firstInitialization && typeof window !== "undefined"
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : getFirestore(app)
const auth = getAuth(app)
const storage = getStorage(app)
const googleProvider = new GoogleAuthProvider()

// Explicit demo-only opt-in for local integration tests; never targets live data.
if (firstInitialization && process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true") {
  if (!firebaseConfig.projectId?.startsWith("demo-")) throw new Error("Emulators require a demo- Firebase project")
  connectFirestoreEmulator(db, "127.0.0.1", 8088)
  connectAuthEmulator(auth, "http://127.0.0.1:9098", { disableWarnings: true })
}

export { db, auth, storage, googleProvider }
