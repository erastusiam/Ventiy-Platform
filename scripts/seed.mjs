// Seeds the four example vents into Firestore (marked "Example" in the app) and can grant moderator rights.
// Usage:
//   FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" node scripts/seed.mjs
//   FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" node scripts/seed.mjs --admin someone@example.com
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();

const adminIdx = process.argv.indexOf("--admin");
if (adminIdx > -1) {
  const email = process.argv[adminIdx + 1];
  const u = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(u.uid, { admin: true });
  console.log(`Granted moderator rights to ${email}. They need to sign out and back in.`);
  process.exit(0);
}

const now = Date.now();
const zero = { hug: 0, alone: 0, heal: 0, listen: 0 };
const vents = [
  { id: "example-1", pseudo: "Quiet Acacia", c: "Hustle and career", e: "Overwhelmed", t: "Carrying the financial weight of my whole family while trying to keep my job", b: "I'm 26 and the first in my family to get a tech job in Nairobi. Everyone assumes I have made it and calls for rent, school fees, medical bills. I love them deeply, but I haven't slept a full night in three months.", i: "Your devotion to your family is real, and so are your limits. Naming them is not failure; it is how you keep going.", age: 18 * 60e3 },
  { id: "example-2", pseudo: "Midnight River", c: "Campus and youth life", e: "Isolated", t: "Surrounded by classmates but feeling completely invisible", b: "Moved to a new city for university. Everyone seems to have found their people in week one. I eat lunch alone pretending to be busy on my phone. Just wanted to type this somewhere people won't laugh.", i: "Feeling invisible in a new place is one of the most common and painful experiences. You are seen here.", age: 60 * 60e3 },
  { id: "example-3", pseudo: "Sunlit Baobab", c: "Healing and small wins", e: "Hopeful", t: "First week without a panic attack in nearly two years", b: "Two years ago I couldn't ride a matatu without my chest tightening. Through daily breathing, colour journaling here, and finally talking with a counsellor, I made it 7 whole days feeling calm. To anyone in the dark right now: please stay. It really shifts.", i: "Celebrate this milestone. Repeated moments of calm really do build on each other. Be proud of your courage.", age: 3 * 3600e3 },
  { id: "example-4", pseudo: "Amber Ember", c: "Relationships and family", e: "Frustrated", t: 'Tired of being told to "just pray it away" whenever I speak about depression', b: "Faith is important to me, but depression is real. Every time I open up to family, I get lectured that I lack gratitude. Ventiy is the only place I can say 'I am hurting' without being judged.", i: "Faith and mental health care can sit side by side. Your pain is valid and is not a moral failing.", age: 5 * 3600e3 },
];
for (const { id, age, ...v } of vents) {
  await db.doc(`vents/${id}`).set({ ...v, authorId: "ventiy", sample: true, createdAt: now - age, counts: zero, replyCount: 0 });
}
console.log(`Seeded ${vents.length} example vents.`);
