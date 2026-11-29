import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Seeds the five VisualCNS newsletters as reusable email templates.
//
// Uses the Firebase ADMIN SDK (service account), so it bypasses the
// emailTemplates security rules (create requires an admin) and can run
// unattended, including in a Claude cloud session.
//
// Reads the same service-account env vars as lib/firebase-admin.ts:
//   FIREBASE_PROJECT_ID (or NEXT_PUBLIC_FIREBASE_PROJECT_ID)
//   FIREBASE_CLIENT_EMAIL
//   FIREBASE_PRIVATE_KEY
// Add them in the environment's settings, then run:
//   node scripts/seed-newsletters.mjs
// Override the workspace owner with SEED_OWNER_EMAIL=you@example.com.
//
// Each body is EMAIL-SAFE inner content only. The app wraps every template
// in its branded shell at send time (logo header, the subject as the <h1>,
// and the footer with address, socials and unsubscribe), so the body holds
// just the message: inline-styled <p>, <ul>, a button and the sign-off.

const app = getApps()[0] ?? initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
});

const db = getFirestore(app);
// REST transport instead of gRPC, so writes go through the cloud HTTPS proxy.
db.settings({ preferRest: true });

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || 'jide.pinheiro@gmail.com';

// A styled button baked into the body so it shows in the editor and travels
// with the template. Same look as scripts/seed-email-templates.mjs.
function ctaButton(url, text) {
  return `<p><a href="${url}" style="display:inline-block;background:#2856d9;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px">${text}</a></p>`;
}

const SIGNOFF = '<p>Jide<br />Founder, VisualCNS</p>';

// "Hi there," is a safe default — the composer swaps a greeting for the
// recipient's name when one is known. Promo codes stay as [CODE] for the
// sender to fill in.
const newsletterTemplates = [
  {
    id: 'newsletter-marketing-suite',
    name: 'Newsletter — Marketing Suite',
    subject: 'Let VisualCNS handle your marketing, free for 30 days',
    body: [
      '<p>Hi there,</p>',
      "<p>89% of people expect a business to reply to its online reviews, and 42% say they are unlikely to use one that ignores them, according to BrightLocal's 2026 consumer survey.</p>",
      '<p>Most business owners know this, but replying to reviews, posting every week and running ads keep slipping because customers and staff come first.</p>',
      '<p>Our new Marketing Suite does that work for you:</p>',
      '<ul>',
      '<li>It writes and schedules your social posts, and you can approve each one or let it post on its own.</li>',
      '<li>It shows you what is keeping you off Google and how to fix it.</li>',
      '<li>It drafts a reply to every Google and Facebook review.</li>',
      '<li>It writes your Google ads and tells you what each new customer costs.</li>',
      '</ul>',
      '<p>You can use all of it free for 30 days without giving us a card.</p>',
      ctaButton('https://www.visualcns.com/marketing', 'Try it free for 30 days'),
      '<p>If you have a question before you start, just reply to this email.</p>',
      SIGNOFF,
    ].join(''),
  },
  {
    id: 'newsletter-sites',
    name: 'Newsletter — Sites',
    subject: 'Build your website in an afternoon',
    body: [
      '<p>Hi there,</p>',
      '<p>7 in 10 people see a business as less trustworthy when they cannot find its website, and 44% say they would go to a competitor instead, according to a Hostinger survey from October 2026.</p>',
      '<p>Getting a website made usually means weeks with a designer, a separate hosting bill, and waiting on someone else every time you want to change your prices or opening hours.</p>',
      '<p>With VisualCNS Sites you can do it yourself in an afternoon:</p>',
      '<ul>',
      '<li>Write a few lines about your business or pick a template, and AI builds the pages and the words while you watch.</li>',
      '<li>Ask for changes in plain language and see them happen straight away.</li>',
      '<li>Publish when you are happy, and connect your own domain whenever you are ready.</li>',
      '<li>Read every enquiry from your site in one inbox on your dashboard.</li>',
      '</ul>',
      '<p>There is nothing extra to pay, because Sites comes with every Growth plan along with Marketing, Pass and Pulse.</p>',
      ctaButton('https://www.visualcns.com/sites', 'Build your website'),
      '<p>If you would rather have our team build a custom site for you, reply and tell us what you need.</p>',
      SIGNOFF,
    ].join(''),
  },
  {
    id: 'newsletter-black-friday',
    name: 'Newsletter — Black Friday',
    subject: 'Black Friday: 10% off every VisualCNS tool',
    body: [
      '<p>Hi there,</p>',
      "<p>Black Friday is here, and we're keeping it simple this year.</p>",
      '<p>From Friday 27 to Monday 30 November, you get 10% off all our tools: Website, Growth Marketing, Finance, Security and CRM.</p>',
      "<p>If there's admin you keep putting off, like replying to reviews, following up leads or updating your website, this is a good weekend to hand it over.</p>",
      '<p>Use the code <strong>[CODE]</strong> when you check out.</p>',
      ctaButton('https://www.visualcns.com/pricing', 'Get 10% off'),
      SIGNOFF,
    ].join(''),
  },
  {
    id: 'newsletter-christmas',
    name: 'Newsletter — Christmas',
    subject: 'Merry Christmas: 10% off until 31 December',
    body: [
      '<p>Hi there,</p>',
      '<p>Merry Christmas from all of us at VisualCNS, and thank you for building with us this year.</p>',
      '<p>As a small present, you get 10% off all our tools until 31 December.</p>',
      '<p>If you set things up now, you can start January with less admin and more time for your customers.</p>',
      '<p>Use the code <strong>[CODE]</strong> when you check out.</p>',
      ctaButton('https://www.visualcns.com/pricing', 'Claim your 10%'),
      SIGNOFF,
    ].join(''),
  },
  {
    id: 'newsletter-new-year',
    name: 'Newsletter — New Year',
    subject: 'Happy New Year: 10% off all January',
    body: [
      '<p>Hi there,</p>',
      '<p>Happy New Year.</p>',
      "<p>If 2027 is the year you stop losing evenings to admin, we'd like to help. All through January, you get 10% off all our tools.</p>",
      '<p>You can run them yourself, or our team can set them up and keep an eye on them for you.</p>',
      '<p>Use the code <strong>[CODE]</strong> when you check out.</p>',
      ctaButton('https://www.visualcns.com/pricing', 'Start your year'),
      SIGNOFF,
    ].join(''),
  },
];

async function resolveOwner() {
  const snapshot = await db.collection('users').where('email', '==', OWNER_EMAIL).limit(1).get();
  if (snapshot.empty) throw new Error(`No users doc for ${OWNER_EMAIL}`);
  const owner = snapshot.docs[0];
  const data = owner.data();
  if (!data.agencyId) throw new Error(`No agencyId for ${OWNER_EMAIL}`);
  return {
    companyId: data.companyId || owner.id,
    createdBy: owner.id,
    agencyId: data.agencyId,
  };
}

async function seed() {
  console.log('Seeding newsletters...');
  const { companyId, createdBy, agencyId } = await resolveOwner();
  const updatedAt = new Date().toISOString();

  for (const template of newsletterTemplates) {
    try {
      const record = { ...template, companyId, createdBy, agencyId, updatedAt };
      await db.collection('emailTemplates').doc(`${companyId}__${template.id}`).set(record, { merge: true });
      console.log(`Seeded ${template.id}`);
    } catch (e) {
      console.error(`Failed to seed ${template.id}:`, e);
    }
  }
  console.log('Seeding finished.');
  process.exit(0);
}

seed();
