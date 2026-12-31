import { initializeApp, getApps } from "firebase/app"
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore"
import { browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, getAuth, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth } from "firebase/auth"
import { getStorage } from "firebase/storage"
import { accountSlot, isAddingAccount } from "@/lib/accounts"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// One app per page, named after the account that is open: Firebase keeps a separate
// sign-in for every name. The first account uses the unnamed app.
const appName = accountSlot ? `account-${accountSlot}` : "[DEFAULT]"
const openApp = getApps().find((entry) => entry.name === appName)
const firstInitialization = !openApp
const app = openApp ?? initializeApp(firebaseConfig, appName)
const db = getFirestore(app)
// getAuth also loads Google's popup code, and phones wait for it before saying who is
// signed in. The dashboard has no Google button, so it opens without waiting for that.
// Sign-in pages keep it: a phone can block the popup if its code isn't ready at the tap.
const opensDashboard = typeof window !== "undefined"
  && /^\/(dashboard|admin)(\/|$)/.test(window.location.pathname)
  && !window.location.pathname.startsWith("/admin/tasks/")
const auth = firstInitialization && opensDashboard
  ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] })
  : getAuth(app)
const storage = getStorage(app)
const googleProvider = new GoogleAuthProvider()
// Google would otherwise sign the same person straight back in.
if (isAddingAccount()) googleProvider.setCustomParameters({ prompt: "select_account" })

// Explicit demo-only opt-in for local integration tests; never targets live data.
if (firstInitialization && process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true") {
  if (!firebaseConfig.projectId?.startsWith("demo-")) throw new Error("Emulators require a demo- Firebase project")
  connectFirestoreEmulator(db, "127.0.0.1", 8088)
  connectAuthEmulator(auth, "http://127.0.0.1:9098", { disableWarnings: true })
}

export { db, auth, storage, googleProvider }
