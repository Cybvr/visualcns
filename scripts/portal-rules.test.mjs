import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { test, before, after } from 'node:test'
const require = createRequire(path.join(process.env.PORTAL_TEST_TOOLS || process.cwd(), 'package.json'))
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing')
const { doc, setDoc, getDoc, getDocs, collection, query, where, updateDoc, deleteDoc } = require('firebase/firestore')
let env, boss, admin, a, b, loose, pending, anon
// Superadmin-only when the record names no company. Every one of these has such records live.
const NO_COMPANY = ['companyDocuments', 'documents', 'settings', 'leads', 'statusEvents', 'feedback', 'siteVisits']
// Open to a company's own people, closed to everyone else's.
const MAIL = ['emailMessages', 'emailLists', 'emailDrafts', 'emailTemplates', 'hiddenReceivedEmails']
const COMPANY = ['documents', 'customers', 'visitors', 'storeOrders', 'storeCustomers', 'storePayouts', 'companyMessages', 'notes']
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-visualhq-portal', firestore: { host: '127.0.0.1', port: 8088, rules: fs.readFileSync('firestore.rules', 'utf8') } })
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const data = {
      'users/boss': { role: 'superadmin', companyId: 'visual' },
      'users/admin-a': { role: 'admin', companyId: 'company-a' },
      'users/client-a': { role: 'client', companyId: 'company-a' },
      'users/client-b': { role: 'client', companyId: 'company-b' },
      'users/loose': { role: 'client' },
      'users/pending': { onboardingStatus: 'pending-invite', email: 'p@example.com' },
      'organizations/company-a': { name: 'Sample Studio' },
      'organizations/company-b': { name: 'Other' },
      'platform/settings': { name: 'VisualCNS' }, 'platform/secrets': { KEY: 'x' }, 'platform/usage': { emailsSent: 1 },
      'invoices/i-a': { companyId: 'company-a', status: 'sent' }, 'invoices/draft': { companyId: 'company-a', status: 'draft' },
      'contracts/c-a': { companyId: 'company-a', status: 'sent' },
    }
    for (const kind of MAIL) {
      data[`${kind}/legacy`] = { companyId: 'company-a' }
      data[`platformMail/shared/${kind}/one`] = { companyId: '@platform', relatedCompanyId: 'company-a' }
      data[`companyMail/company-a/${kind}/one`] = { companyId: 'company-a' }
    }
    for (const name of COMPANY) data[`${name}/a`] = { companyId: 'company-a', createdBy: 'client-a' }
    for (const name of NO_COMPANY) {
      data[`${name}/none`] = { status: 'sent' }
      data[`${name}/empty`] = { companyId: '', status: 'sent' }
      data[`${name}/null`] = { companyId: null, status: 'sent' }
    }
    data['notes/none'] = { createdBy: 'boss' }
    for (const [name, value] of Object.entries(data)) await setDoc(doc(ctx.firestore(), name), value)
  })
  const as = (uid) => env.authenticatedContext(uid).firestore()
  boss = as('boss'); admin = as('admin-a'); a = as('client-a'); b = as('client-b'); loose = as('loose'); pending = as('pending')
  anon = env.unauthenticatedContext().firestore()
})
after(async () => { await env?.cleanup() })

test('records with no company are for the superadmin only', async () => {
  for (const path of [...NO_COMPANY.flatMap((name) => [`${name}/none`, `${name}/empty`, `${name}/null`]), 'notes/none']) {
    await assertSucceeds(getDoc(doc(boss, path)))
    for (const db of [admin, a, loose, pending, anon]) await assertFails(getDoc(doc(db, path)))
  }
  await assertSucceeds(getDocs(collection(boss, 'leads')))
  await assertFails(getDocs(collection(a, 'leads')))
  await assertFails(setDoc(doc(a, 'leads/new'), { createdBy: 'client-a' }))
  await assertFails(setDoc(doc(loose, 'notes/new'), { createdBy: 'loose', companyId: '' }))
  await assertFails(setDoc(doc(a, 'emailLists/new'), { name: 'No company' }))
})
test('company records open to that company alone', async () => {
  for (const name of COMPANY) {
    for (const db of [boss, admin, a]) await assertSucceeds(getDoc(doc(db, name, 'a')))
    for (const db of [b, loose, pending, anon]) await assertFails(getDoc(doc(db, name, 'a')))
    await assertSucceeds(getDocs(query(collection(a, name), where('companyId', '==', 'company-a'))))
    await assertFails(getDocs(query(collection(b, name), where('companyId', '==', 'company-a'))))
    await assertFails(getDocs(collection(a, name)))
  }
  await assertSucceeds(setDoc(doc(a, 'customers/new'), { companyId: 'company-a', createdBy: 'client-a' }))
  await assertSucceeds(setDoc(doc(a, 'customers/old-style'), { companyId: 'company-a', createdBy: 'client-a' }))
  await assertFails(setDoc(doc(a, 'customers/theirs'), { companyId: 'company-b', createdBy: 'client-a' }))
  await assertFails(updateDoc(doc(a, 'customers/new'), { companyId: 'company-b' }))
})
test('organizations are read by members and changed by their admins', async () => {
  for (const db of [boss, admin, a]) await assertSucceeds(getDoc(doc(db, 'organizations/company-a')))
  for (const db of [b, loose, pending, anon]) await assertFails(getDoc(doc(db, 'organizations/company-a')))
  await assertSucceeds(updateDoc(doc(admin, 'organizations/company-a'), { name: 'Renamed' }))
  await assertFails(updateDoc(doc(admin, 'organizations/company-a'), { isOwner: true }))
  await assertFails(updateDoc(doc(a, 'organizations/company-a'), { name: 'No' }))
  await assertFails(updateDoc(doc(admin, 'organizations/company-b'), { name: 'No' }))
  await assertFails(setDoc(doc(admin, 'organizations/new'), { name: 'No' }))
})
test('platform settings are the superadmin\'s, keys and usage are server only', async () => {
  await assertSucceeds(getDoc(doc(boss, 'platform/settings')))
  await assertSucceeds(setDoc(doc(boss, 'platform/settings'), { name: 'New' }, { merge: true }))
  await assertFails(deleteDoc(doc(boss, 'platform/settings')))
  for (const path of ['platform/secrets', 'platform/usage']) await assertFails(getDoc(doc(boss, path)))
  for (const db of [admin, a, loose, anon]) for (const path of ['platform/settings', 'platform/secrets']) await assertFails(getDoc(doc(db, path)))
})
test('people cannot change their own role or company', async () => {
  await assertSucceeds(updateDoc(doc(a, 'users/client-a'), { displayName: 'A' }))
  await assertSucceeds(updateDoc(doc(b, 'users/client-b'), { displayName: 'B' }))
  for (const change of [{ role: 'superadmin' }, { companyId: 'company-b' }, { companyIds: ['company-b'] }]) await assertFails(updateDoc(doc(a, 'users/client-a'), change))
  await assertFails(updateDoc(doc(loose, 'users/loose'), { companyId: 'company-a' }))
  await assertFails(updateDoc(doc(pending, 'users/pending'), { role: 'client' }))
  await assertFails(updateDoc(doc(pending, 'users/pending'), { companyId: 'company-a' }))
  await assertFails(updateDoc(doc(admin, 'users/client-a'), { displayName: 'No' }))
  await assertFails(getDoc(doc(admin, 'users/client-a')))
  await assertFails(deleteDoc(doc(a, 'users/client-a')))
  await assertFails(setDoc(doc(env.authenticatedContext('fresh').firestore(), 'users/fresh'), { onboardingStatus: 'pending-invite', companyId: 'company-a' }))
  await assertSucceeds(updateDoc(doc(boss, 'users/loose'), { companyId: 'company-b' }))
})
test('sent invoices and contracts open from their link, drafts do not', async () => {
  for (const path of ['invoices/i-a', 'contracts/c-a']) await assertSucceeds(getDoc(doc(anon, path)))
  for (const db of [anon, a, b]) await assertFails(getDoc(doc(db, 'invoices/draft')))
  await assertFails(updateDoc(doc(a, 'invoices/i-a'), { amount: 0 }))
  for (const name of ['invoices', 'contracts']) {
    const sent = (db) => getDocs(query(collection(db, name), where('companyId', '==', 'company-a'), where('status', '!=', 'draft')))
    for (const db of [boss, admin, a]) await assertSucceeds(sent(db))
    for (const db of [b, loose, pending, anon]) {
      await assertFails(sent(db))
      await assertFails(getDocs(query(collection(db, name), where('status', '==', 'sent'))))
    }
    await assertFails(getDocs(query(collection(a, name), where('companyId', '==', 'company-a'))))
  }
})

test('mailbox isolation, legacy quarantine and server-owned sent records', async () => {
  for (const kind of MAIL) {
    const platform = `platformMail/shared/${kind}`
    const company = `companyMail/company-a/${kind}`
    await assertSucceeds(getDocs(collection(boss, platform)))
    for (const db of [a, admin, b, anon]) {
      await assertFails(getDoc(doc(db, kind, 'legacy')))
      await assertFails(getDocs(collection(db, platform)))
      await assertFails(setDoc(doc(db, platform, 'new'), { companyId: 'company-a' }))
    }
    await assertFails(getDocs(collection(b, company)))
    await assertFails(getDocs(collection(a, 'companyMail/company-b/' + kind)))
    if (kind === 'hiddenReceivedEmails') continue
    await assertSucceeds(getDocs(collection(a, company)))
    const record = { companyId: 'company-a', createdBy: 'client-a' }
    await assertFails(setDoc(doc(b, company, 'new'), record))
    await assertFails(setDoc(doc(a, company, 'new'), { ...record, companyId: 'company-b' }))
    if (kind === 'emailMessages') {
      await assertFails(setDoc(doc(a, company, 'new'), record))
      await assertFails(updateDoc(doc(a, company, 'one'), { bodyText: 'changed' }))
      await assertSucceeds(updateDoc(doc(a, company, 'one'), { trashedAt: 'today' }))
    } else await assertSucceeds(setDoc(doc(a, company, 'new'), record))
  }
})
