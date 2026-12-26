// Run with the server's Firebase credentials. No writes without --apply.
// Audit: node scripts/migrate-mail.mjs > /secure/mail-review.json
// Set owner on independently verified rows only (@platform or the sender's org ID).
// Apply: node scripts/migrate-mail.mjs --apply /secure/mail-review.json
import { readFileSync } from 'node:fs'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
if (!projectId || (emulator && !projectId.startsWith('demo-'))) throw Error('Set the Firebase project ID. Emulator runs require demo-*')
const db = getFirestore(initializeApp({
  projectId,
  ...(!emulator && { credential: cert({ projectId, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') }) }),
}))
const kinds = ['emailMessages', 'emailLists', 'emailDrafts', 'emailTemplates', 'hiddenReceivedEmails']
const validId = id => typeof id === 'string' && id.trim() === id && id && !id.includes('/') && id !== '.' && id !== '..'
const version = row => `${row.updateTime.seconds}.${row.updateTime.nanoseconds}`

if (!process.argv[2]) {
  const rows = []
  for (const kind of kinds) {
    const snapshot = await db.collection(kind).select('companyId', 'createdBy', 'from').get()
    for (const row of snapshot.docs) {
      rows.push({ kind, id: row.id, version: version(row), ...row.data(), owner: null })
    }
  }
  console.log(JSON.stringify({ projectId, rows }, null, 2))
} else {
  if (process.argv[2] !== '--apply' || !process.argv[3]) throw Error('Expected --apply <review.json>')
  const review = JSON.parse(readFileSync(process.argv[3], 'utf8'))
  if (review.projectId !== projectId) throw Error('Project mismatch')
  let copied = 0, skipped = 0
  for (const { kind, id, owner, version: expected } of review.rows) {
    if (!owner) { skipped++; continue }
    if (!kinds.includes(kind) || !validId(id) || !validId(owner)) throw Error('Invalid review entry')
    const platform = owner === '@platform'
    if (!platform && kind === 'hiddenReceivedEmails') throw Error('Company connections are send-only')
    const source = db.collection(kind).doc(id)
    const root = platform ? 'platformMail/shared' : `companyMail/${owner}`
    const changed = await db.runTransaction(async tx => {
      const row = await tx.get(source)
      if (!row.exists || version(row) !== expected) throw Error('Review stale: ' + source.path)
      const data = row.data()
      if (!platform) {
        const org = await tx.get(db.collection('organizations').doc(owner))
        if (!org.exists || data.createdBy === 'automatic-reminder') throw Error('Invalid company assignment')
      }
      const targetId = kind === 'emailTemplates' ? `${owner}__${data.id}`
        : kind === 'hiddenReceivedEmails' ? `${owner}_${data.receivedId}` : id
      if (!validId(targetId)) throw Error('Invalid destination')
      const target = db.collection(`${root}/${kind}`).doc(targetId)
      const marker = db.collection('mailMigration').doc(kind).collection('records').doc(id)
      const previous = await tx.get(marker)
      if (previous.exists) {
        if (previous.get('target') !== target.path) throw Error('Already assigned elsewhere')
        return false
      }
      tx.create(target, { ...data, companyId: owner, ...(platform && data.companyId && { relatedCompanyId: data.companyId }) })
      tx.create(marker, { target: target.path, version: expected })
      return true
    })
    if (changed) copied++
    else skipped++
  }
  console.log({ copied, skipped })
}
