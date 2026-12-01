import express from 'express';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs, addDoc, query, where } from 'firebase/firestore';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Parse JSON bodies
app.use(express.json({ limit: '1mb' }));

// Serve static files from the root directory with html extension support
app.use(express.static(__dirname, { extensions: ['html', 'htm'] }));

// Direct clean routes for main portals
app.get('/parent-app', (req, res) => res.sendFile(path.join(__dirname, 'parent-app.html')));
app.get('/teacher-app', (req, res) => res.sendFile(path.join(__dirname, 'teacher-app.html')));
app.get('/nursery-admin', (req, res) => res.sendFile(path.join(__dirname, 'nursery-admin.html')));
app.get('/super-admin', (req, res) => res.sendFile(path.join(__dirname, 'super-admin.html')));
app.get('/product', (req, res) => res.sendFile(path.join(__dirname, 'product.html')));
app.get('/marketplace', (req, res) => res.sendFile(path.join(__dirname, 'product.html')));

// ===== Public landing-page API (server-side Firestore access with a dedicated least-privilege account) =====
const fbApp = initializeApp({
  apiKey: "AIzaSyBQf6KEsbBXnK9AZ3UnKNZGD4z4uIswAZk",
  authDomain: "gen-lang-client-0832408633.firebaseapp.com",
  projectId: "gen-lang-client-0832408633",
  appId: "1:221362230528:web:607b36af73ba4c76b30fe5"
});
const fbAuth = getAuth(fbApp);
const fdb = getFirestore(fbApp, "ai-studio-impacthubsystem-8d8e446d-b85a-48ae-a555-81773397809d");
let authPromise = null;
async function ensureServerAuth() {
  if (fbAuth.currentUser) return;
  if (!process.env.IH_SERVER_EMAIL || !process.env.IH_SERVER_PASSWORD) throw new Error('server credentials missing');
  if (!authPromise) {
    authPromise = signInWithEmailAndPassword(fbAuth, process.env.IH_SERVER_EMAIL, process.env.IH_SERVER_PASSWORD)
      .finally(() => { authPromise = null; });
  }
  await authPromise;
}

// very small in-memory rate limiter (best effort per instance)
const hits = new Map();
function limited(req, key, max, windowMs) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const k = key + ':' + ip;
  const now = Date.now();
  const arr = (hits.get(k) || []).filter(t => now - t < windowMs);
  arr.push(now);
  hits.set(k, arr);
  if (hits.size > 5000) { for (const [kk, v] of hits) { if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(kk); } }
  return arr.length > max;
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const stripSecrets = (d) => { const o = { ...d }; delete o.paymentProof; return o; };

app.get('/api/teacher-taken', async (req, res) => {
  try {
    if (limited(req, 'taken', 60, 60000)) return res.status(429).json({ error: 'too many requests' });
    const teacherId = str(req.query.teacherId, 100);
    if (!teacherId) return res.status(400).json({ error: 'teacherId required' });
    await ensureServerAuth();
    const [b1, b2] = await Promise.all([
      getDocs(query(collection(fdb, 'booked_classes'), where('teacherId', '==', teacherId))),
      getDocs(query(collection(fdb, 'landing_bookings'), where('teacherId', '==', teacherId)))
    ]);
    const taken = [];
    b1.forEach(d => { const x = d.data(); if (x.status !== 'cancelled') taken.push(`${x.date}_${x.time}`); });
    b2.forEach(d => { const x = d.data(); if (x.status !== 'cancelled' && x.status !== 'rejected') taken.push(`${x.day}_${x.time}`); });
    res.json({ taken });
  } catch (e) {
    console.error('teacher-taken', e && e.message);
    res.status(500).json({ error: 'server error' });
  }
});

app.get('/api/booking-lookup', async (req, res) => {
  try {
    if (limited(req, 'lookup', 20, 60000)) return res.status(429).json({ error: 'too many requests' });
    const phone = str(req.query.phone, 20);
    if (!/^[0-9+ \-]{6,20}$/.test(phone)) return res.status(400).json({ error: 'invalid phone' });
    await ensureServerAuth();
    const [s1, s2, s3] = await Promise.all([
      getDocs(query(collection(fdb, 'landing_bookings'), where('parentPhone', '==', phone))),
      getDocs(query(collection(fdb, 'booked_classes'), where('parentPhone', '==', phone))),
      getDocs(query(collection(fdb, 'live_classes'), where('status', '==', 'active')))
    ]);
    const landing = s1.docs.map(d => ({ id: d.id, ...stripSecrets(d.data()) }));
    const booked = s2.docs.map(d => ({ id: d.id, ...stripSecrets(d.data()) }));
    const mine = [...landing, ...booked];
    const live = s3.docs.map(d => ({ id: d.id, ...d.data() })).filter(lc => mine.some(b =>
      (lc.teacherName && b.teacherName && String(lc.teacherName).trim() === String(b.teacherName).trim()) ||
      (lc.studentName && b.studentName && String(lc.studentName).trim().includes(String(b.studentName).trim()))
    )).map(lc => ({ id: lc.id, teacherName: lc.teacherName || '', studentName: lc.studentName || '', roomUrl: lc.roomUrl || '', status: lc.status || '' }));
    res.json({ landing, booked, live });
  } catch (e) {
    console.error('booking-lookup', e && e.message);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/book', async (req, res) => {
  try {
    if (limited(req, 'book', 5, 10 * 60000)) return res.status(429).json({ error: 'too many requests' });
    const b = req.body || {};
    const doc = {
      teacherId: str(b.teacherId, 100),
      teacherName: str(b.teacherName, 100),
      studentName: str(b.studentName, 100),
      parentName: str(b.parentName, 100),
      parentPhone: str(b.parentPhone, 20),
      day: str(b.day, 40),
      time: str(b.time, 80),
      paymentMethod: str(b.paymentMethod, 40),
      paymentProof: typeof b.paymentProof === 'string' ? b.paymentProof : '',
      price: 120,
      currency: 'EGP',
      status: 'pending',
      createdAt: Date.now()
    };
    if (!doc.teacherId || !doc.studentName || !doc.parentName || !/^[0-9+ \-]{6,20}$/.test(doc.parentPhone) || !doc.day || !doc.time || !doc.paymentMethod) {
      return res.status(400).json({ error: 'missing or invalid fields' });
    }
    if (!doc.paymentProof.startsWith('data:image/') || doc.paymentProof.length > 900000) {
      return res.status(400).json({ error: 'invalid payment proof' });
    }
    await ensureServerAuth();
    const existing = await getDocs(query(collection(fdb, 'landing_bookings'), where('teacherId', '==', doc.teacherId)));
    let clash = false;
    existing.forEach(d => { const x = d.data(); if (x.day === doc.day && x.time === doc.time && x.status !== 'cancelled' && x.status !== 'rejected') clash = true; });
    if (clash) return res.status(409).json({ error: 'slot already booked' });
    const ref = await addDoc(collection(fdb, 'landing_bookings'), doc);
    res.json({ ok: true, id: ref.id });
  } catch (e) {
    console.error('book', e && e.message);
    res.status(500).json({ error: 'server error' });
  }
});

// Route handlers for SPA-like navigation or direct access
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Express server running on http://0.0.0.0:${PORT}`);
});
