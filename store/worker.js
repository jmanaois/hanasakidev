// Cloudflare Worker for the store. Static files are served from public/ by the assets
// binding; only /api/* runs this code (see run_worker_first in wrangler.jsonc).
import { items, regions } from './items.js';
import { notifyNewRequest } from './notify.js';

const STATUSES = ['pending', 'contacted', 'paid', 'shipped', 'cancelled'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTACT_METHODS = ['email', 'discord', 'twitter', 'instagram'];

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

// End of the closing day in Pacific time (fixed -08:00, so up to an hour late during DST).
const closesAt = item => item.closes ? Date.parse(`${item.closes}T23:59:59-08:00`) : Infinity;

async function counts(db) {
  const { results } = await db.prepare(
    "SELECT item_id, SUM(quantity) AS units, COUNT(*) AS requests FROM requests WHERE status != 'cancelled' GROUP BY item_id",
  ).all();
  return Object.fromEntries(results.map(row => [row.item_id, row]));
}

function itemState(item, tally, now = Date.now()) {
  const units = tally?.units ?? 0;
  // `reserved` counts units already claimed outside the site; they come off stock like requests do.
  const taken = units + (item.reserved ?? 0);
  let open = item.status === 'open' && now <= closesAt(item);
  if (item.stock != null && taken >= item.stock) open = false;
  return { units, open, remaining: item.stock != null ? Math.max(0, item.stock - taken) : null };
}

async function listItems(env) {
  const tally = await counts(env.DB);
  return json({
    regions,
    items: items.filter(item => item.status !== 'hidden').map(item => {
      const { units, open, remaining } = itemState(item, tally[item.id]);
      return {
        id: item.id, name: item.name, description: item.description, artist: item.artist ?? null, note: item.note ?? null, price: item.price,
        image: item.image ?? null, photos: item.photos ?? [], stage: item.stage ?? null, eta: item.eta ?? null, target: item.target ?? null, stock: item.stock ?? null,
        maxPerOrder: item.maxPerOrder ?? 5, options: item.options ?? [], closes: item.closes ?? null,
        units, remaining, open,
      };
    }),
  });
}

const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

async function createRequest(request, env, ctx) {
  if (env.REQUEST_LIMITER) {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.REQUEST_LIMITER.limit({ key: ip });
    if (!success) return json({ error: 'too many requests — please wait a minute and try again.' }, 429);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid request.' }, 400); }
  // Honeypot: a hidden field people never fill in.
  if (clean(body.website, 200)) return json({ ok: true });

  const item = items.find(entry => entry.id === body.itemId && entry.status !== 'hidden');
  if (!item) return json({ error: 'that item is not available.' }, 404);

  const name = clean(body.name, 80);
  const email = clean(body.email, 254).toLowerCase();
  const region = clean(body.region, 40);
  const option = clean(body.option, 80);
  const note = clean(body.note, 500);
  const contactMethod = clean(body.contactMethod, 20);
  const contactHandle = clean(body.contactHandle, 100).replace(/^@+/, '');
  const quantity = Number(body.quantity);
  const maxPerOrder = item.maxPerOrder ?? 5;

  if (!name) return json({ error: 'please add your name.' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'please add a valid email address.' }, 400);
  if (!CONTACT_METHODS.includes(contactMethod)) return json({ error: 'please choose how to contact you.' }, 400);
  if (contactMethod !== 'email' && !contactHandle) return json({ error: `please add your ${contactMethod} username.` }, 400);
  if (!regions.includes(region)) return json({ error: 'please choose where you are.' }, 400);
  if (item.options?.length && !item.options.includes(option)) return json({ error: 'please choose an option.' }, 400);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxPerOrder) {
    return json({ error: `quantity must be between 1 and ${maxPerOrder}.` }, 400);
  }

  const tally = await counts(env.DB);
  const state = itemState(item, tally[item.id]);
  if (!state.open) return json({ error: 'requests for this item are closed.' }, 409);
  if (state.remaining != null && quantity > state.remaining) {
    return json({ error: `only ${state.remaining} left to request.` }, 409);
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM requests WHERE item_id = ? AND email = ? AND status != 'cancelled'",
  ).bind(item.id, email).first();
  if (existing) return json({ error: 'you already have a request for this item. email me if you want to change it.' }, 409);

  await env.DB.prepare(
    'INSERT INTO requests (item_id, option, quantity, name, email, contact_method, contact_handle, region, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(item.id, option || null, quantity, name, email, contactMethod, contactMethod === 'email' ? null : contactHandle, region, note || null).run();
  // Email the owner in the background; a failed email never fails the request.
  const remaining = state.remaining != null ? state.remaining - quantity : null;
  ctx.waitUntil(notifyNewRequest(env, item, { option, quantity, name, email, contactMethod, contactHandle, region, note, remaining })
    .catch(error => console.error('request notification failed', error)));
  return json({ ok: true }, 201);
}

// Constant-time comparison of the bearer token against the ADMIN_TOKEN secret.
async function authorized(request, env) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_TOKEN || !token) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([token, env.ADMIN_TOKEN].map(value => crypto.subtle.digest('SHA-256', encoder.encode(value))));
  return crypto.subtle.timingSafeEqual(a, b);
}

async function listRequests(env) {
  const { results } = await env.DB.prepare('SELECT * FROM requests ORDER BY created_at DESC, id DESC').all();
  return json({ statuses: STATUSES, items: items.map(({ id, name }) => ({ id, name })), requests: results });
}

async function updateRequest(request, env, id) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid request.' }, 400); }
  if (!STATUSES.includes(body.status)) return json({ error: 'unknown status.' }, 400);
  const result = await env.DB.prepare('UPDATE requests SET status = ? WHERE id = ?').bind(body.status, id).run();
  if (!result.meta.changes) return json({ error: 'request not found.' }, 404);
  return json({ ok: true });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/api/items' && request.method === 'GET') return await listItems(env);
      if (pathname === '/api/requests' && request.method === 'POST') return await createRequest(request, env, ctx);
      if (pathname.startsWith('/api/admin/')) {
        if (!(await authorized(request, env))) return json({ error: 'not authorized.' }, 401);
        if (pathname === '/api/admin/requests' && request.method === 'GET') return await listRequests(env);
        const match = /^\/api\/admin\/requests\/(\d+)$/.exec(pathname);
        if (match && request.method === 'PATCH') return await updateRequest(request, env, Number(match[1]));
      }
      if (pathname.startsWith('/api/')) return json({ error: 'not found.' }, 404);
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return json({ error: 'something went wrong. please try again later.' }, 500);
    }
  },
};
