import { cert, getApps, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore, initializeFirestore } from "firebase-admin/firestore"
import { getStorage } from "firebase-admin/storage"

export function adminServices() {
  const app = getApps()[0] ?? initializeApp({
    credential: cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  })

  return { auth: getAuth(app), db: getFirestore(app), storage: getStorage(app) }
}

export function adminRestFirestore() {
  const name = "firestore-rest"
  const { auth } = adminServices()
  const app = getApps().find((entry) => entry.name === name) ?? initializeApp(auth.app.options, name)
  return initializeFirestore(app, { preferRest: true })
}
