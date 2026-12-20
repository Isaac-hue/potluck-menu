import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const HOST_EMAIL = 'isaacboakye075@gmail.com';

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Generous per-IP sliding window so a full living room on the same house Wi-Fi never gets throttled
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_ORDERS = 120;
const ipHits = new Map();

function checkOrderRateLimit(ip) {
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_ORDERS) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 500) {
    for (const [key, list] of ipHits.entries()) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) {
        ipHits.delete(key);
      }
    }
  }
  return true;
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hashesMatch(rawToken, storedHex) {
  if (typeof rawToken !== 'string' || typeof storedHex !== 'string') return false;
  if (storedHex.length !== 64 || !/^[a-f0-9]{64}$/.test(storedHex)) return false;
  const computed = Buffer.from(sha256Hex(rawToken), 'hex');
  const expected = Buffer.from(storedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function toPublicOrder(id, data) {
  return {
    id,
    guestName: data.guestName,
    items: data.items,
    note: data.note || '',
    status: data.status,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

async function verifyBearerToken(req, res) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  const idToken = header.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch (err) {
    console.error('ID token verification failed:', err?.message || err);
    res.status(401).json({ error: 'Invalid or expired sign-in session. Please sign in again.' });
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/host/status', async (req, res) => {
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;
  const isHost = decoded.email === HOST_EMAIL && decoded.email_verified === true;
  if (!isHost) {
    return res.json({ isHost: false });
  }
  try {
    const partyRef = adminDb.collection('partyConfig').doc('main');
    const partySnap = await partyRef.get();
    if (!partySnap.exists) {
      await partyRef.set({
        kitchenOpen: true,
        pausedMessage: 'Kitchen is taking a quick breather — ordering opens soon!',
        updatedAt: new Date().toISOString(),
      });
    }
    return res.json({ isHost: true });
  } catch (err) {
    console.error('Failed to verify host status:', err);
    return res.status(500).json({ error: 'Could not initialize host settings right now.' });
  }
});

app.post('/api/orders', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkOrderRateLimit(clientIp)) {
    return res.status(429).json({ error: 'Too many orders right now — please wait a few seconds.' });
  }

  const rawGuestName = typeof req.body?.guestName === 'string' ? req.body.guestName.trim() : '';
  const rawNote = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!rawGuestName || rawGuestName.length > 60) {
    return res.status(400).json({ error: 'Please enter your name (1 to 60 characters).' });
  }
  if (rawNote.length > 240) {
    return res.status(400).json({ error: 'Kitchen note must be 240 characters or fewer.' });
  }
  if (rawItems.length === 0 || rawItems.length > 20) {
    return res.status(400).json({ error: 'Add between 1 and 20 dishes to your plate.' });
  }

  const mergedQuantities = new Map();
  for (const entry of rawItems) {
    const dishId = typeof entry?.dishId === 'string' ? entry.dishId.trim() : '';
    const qty = Number(entry?.quantity);
    if (!dishId || dishId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(dishId)) {
      return res.status(400).json({ error: 'One of the selected dishes is invalid.' });
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      return res.status(400).json({ error: 'Dish quantities must be whole numbers between 1 and 10.' });
    }
    const nextQty = (mergedQuantities.get(dishId) || 0) + qty;
    if (nextQty > 10) {
      return res.status(400).json({ error: 'Maximum 10 servings per dish on one plate.' });
    }
    mergedQuantities.set(dishId, nextQty);
  }

  try {
    const partySnap = await adminDb.collection('partyConfig').doc('main').get();
    if (partySnap.exists) {
      const party = partySnap.data();
      if (party?.kitchenOpen === false) {
        return res.status(409).json({
          error: party.pausedMessage || 'The kitchen is paused right now — check back shortly!',
        });
      }
    }

    const dishIds = Array.from(mergedQuantities.keys());
    const dishRefs = dishIds.map((id) => adminDb.collection('dishes').doc(id));
    const dishSnaps = await adminDb.getAll(...dishRefs);

    const validatedItems = [];
    for (const snap of dishSnaps) {
      if (!snap.exists) {
        return res.status(409).json({
          error: 'One of the dishes on your plate is no longer on the menu. Please refresh your plate.',
        });
      }
      const dish = snap.data();
      if (dish?.status === 'out') {
        return res.status(409).json({
          error: `"${dish.name}" just ran out! Remove it from your plate and try again.`,
        });
      }
      validatedItems.push({
        dishId: snap.id,
        dishName: String(dish.name || 'Dish').slice(0, 80),
        quantity: mergedQuantities.get(snap.id),
      });
    }

    const guestToken = crypto.randomBytes(32).toString('hex');
    const clientTokenHash = sha256Hex(guestToken);
    const now = new Date().toISOString();

    const orderDoc = {
      guestName: rawGuestName,
      items: validatedItems,
      note: rawNote,
      status: 'queued',
      clientTokenHash,
      createdAt: now,
      updatedAt: now,
    };

    const ref = await adminDb.collection('orders').add(orderDoc);
    return res.status(201).json({
      order: toPublicOrder(ref.id, orderDoc),
      token: guestToken,
    });
  } catch (err) {
    console.error('Failed to create order:', err);
    return res.status(500).json({ error: 'Could not send your plate right now. Please try again.' });
  }
});

app.post('/api/orders/track', async (req, res) => {
  const receipts = Array.isArray(req.body?.receipts) ? req.body.receipts : [];
  if (receipts.length === 0) {
    return res.json({ orders: [] });
  }
  if (receipts.length > 30) {
    return res.status(400).json({ error: 'Too many receipts requested.' });
  }

  const validReceipts = [];
  for (const r of receipts) {
    const orderId = typeof r?.orderId === 'string' ? r.orderId.trim() : '';
    const token = typeof r?.token === 'string' ? r.token.trim() : '';
    if (orderId && orderId.length <= 80 && /^[a-zA-Z0-9_-]+$/.test(orderId) && token.length === 64) {
      validReceipts.push({ orderId, token });
    }
  }
  if (validReceipts.length === 0) {
    return res.json({ orders: [] });
  }

  try {
    const refs = validReceipts.map((r) => adminDb.collection('orders').doc(r.orderId));
    const snaps = await adminDb.getAll(...refs);
    const orders = [];
    for (let i = 0; i < snaps.length; i++) {
      const snap = snaps[i];
      if (!snap.exists) continue;
      const data = snap.data();
      if (hashesMatch(validReceipts[i].token, data?.clientTokenHash)) {
        orders.push(toPublicOrder(snap.id, data));
      }
    }
    orders.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return res.json({ orders });
  } catch (err) {
    console.error('Failed to track orders:', err);
    return res.status(500).json({ error: 'Could not refresh plate statuses.' });
  }
});

app.post('/api/orders/:orderId/cancel', async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId.trim() : '';
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

  if (!orderId || orderId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(orderId) || token.length !== 64) {
    return res.status(400).json({ error: 'Invalid order cancellation request.' });
  }

  try {
    const orderRef = adminDb.collection('orders').doc(orderId);
    const now = new Date().toISOString();

    const result = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) {
        return { status: 404, body: { error: 'Plate order not found.' } };
      }
      const data = snap.data();
      if (!hashesMatch(token, data?.clientTokenHash)) {
        return { status: 403, body: { error: 'You do not have permission to cancel this plate.' } };
      }
      if (data.status !== 'queued') {
        return {
          status: 409,
          body: { error: `This plate is already ${data.status} and can no longer be cancelled.` },
        };
      }
      tx.update(orderRef, { status: 'cancelled', updatedAt: now });
      return {
        status: 200,
        body: { ok: true, order: toPublicOrder(snap.id, { ...data, status: 'cancelled', updatedAt: now }) },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error('Failed to cancel order:', err);
    return res.status(500).json({ error: 'Could not cancel plate order.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(path.join(distDir, 'index.html'));
  }
  return res.status(404).json({ error: 'Not found' });
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Potluck Menu server listening on http://localhost:${port}`);
});
