/**
 * WordCrew API worker.
 *
 * The game itself is a static PWA, so this worker only owns the paid path:
 * quoting a price, minting an order + VietQR, receiving Sepay's bank webhook and
 * handing back a licence key the client can verify. Orders and licences live in D1.
 */

import {
  buildQrUrl,
  extractOrderCode,
  generateLicenseKey,
  generateOrderCode,
  normalizeLicenseKey,
  safeEqual,
} from './sepay';
import { extractBearerToken, verifyFirebaseIdToken, type FirebaseUser } from './firebase';
import { handleExamApi } from './exams';

export interface Env {
  /** Static build output — every non-/api route is served straight from here. */
  ASSETS: Fetcher;
  DB: D1Database;
  /** Shared secret configured on the Sepay webhook; blank disables the check (local dev only). */
  SEPAY_WEBHOOK_API_KEY?: string;
  /** Bank short code understood by qr.sepay.vn (e.g. MBBank, Vietcombank, TPBank). */
  SEPAY_BANK_NAME?: string;
  SEPAY_BANK_ACCOUNT?: string;
  /** Price in VND. Kept in config so pricing can change without rebuilding the app. */
  PRICE_VND?: string;
  /**
   * Master switch for selling. Only the exact value `"true"` opens checkout; a missing
   * or blank var keeps it closed, so a forgotten config can never start charging again.
   */
  BILLING_ENABLED?: string;
  /** Public site URL, used to sanity-check the webhook origin when present. */
  PUBLIC_ORIGIN?: string;
  /**
   * Teacher access code that unlocks the full game on a classroom machine without an
   * account. Kept as a Worker secret so the master code never ships in the JS bundle.
   */
  ACCESS_CODE?: string;
  /**
   * Firebase project id used to validate ID tokens (`aud`/`iss`) on the paid path.
   * Blank disables the check — local dev only, production must set it.
   */
  FIREBASE_PROJECT_ID?: string;
  /**
   * Comma-separated Firebase emails allowed into the admin endpoints (revenue overview,
   * granting and revoking access). Blank closes the admin surface entirely.
   */
  ADMIN_EMAILS?: string;
  /**
   * Workers AI. Used only by the speech fallback for devices without the Web Speech
   * API, so a Chrome/Edge/Safari session never touches it.
   */
  AI: Ai;
  /**
   * Kokoro text-to-speech endpoint on the VPS (`.../v1/audio/speech`). The browser
   * cannot call it directly: the page is HTTPS and the host is plain HTTP.
   */
  KOKORO_TTS_URL?: string;
  /**
   * Exam Mixer storage. Parsed papers and mix history are JSON objects; the original
   * .docx a teacher imported is kept beside its paper. See worker/exams.ts.
   */
  EXAMS: R2Bucket;
}

const DEFAULT_PRICE_VND = 199000;
const ORDER_TTL_MS = 30 * 60 * 1000;
const ORDERS_PER_IP_PER_HOUR = 5;
/** Speech fallback: `whisper-large-v3-turbo` at $0.00051 per audio minute. */
const ASR_MODEL = '@cf/openai/whisper-large-v3-turbo';
/**
 * Cap on an uploaded clip. The recorder sends mono Opus at 32 kbit/s and stops on
 * silence, so an honest answer is a few kB and even a full six-second clip is about
 * 24 kB; anything near this is a hand-crafted request rather than a player talking.
 */
const MAX_CLIP_BYTES = 128_000;
/**
 * Speech quota, so the account cannot be used as a free Whisper proxy. The route needs
 * no account (Solo has none), so the meter is per IP and per UTC day: a player talks
 * for a few seconds per word and never approaches these, while a script running the
 * fallback in a loop is stopped long before it can spend real money.
 */
const ASR_PER_IP_PER_MINUTE = 30;
const ASR_PER_IP_PER_DAY = 1_000;
/** Whole-app ceiling: roughly 130 audio minutes a day, about $2 a month if it is ever hit. */
const ASR_PER_DAY = 4_000;
const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Pronunciation playback. Kokoro on the VPS speaks one word or phrase per request, in
 * the same "Heart" voice the WiseSpeak app uses.
 *   - `TTS_VOICE` is the id the Kokoro API takes (the `kokoro:` prefix is a client-side
 *     convention and is stripped before it reaches the VPS).
 *   - The endpoint default matches `KOKORO_TTS_URL` in wrangler.jsonc, so a deploy that
 *     forgot the var still speaks instead of failing.
 *   - Clips are cached in the Worker's Cache API for a month: a class checks the same
 *     deck every week, and the VPS should synthesise each word once.
 */
const TTS_VOICE = 'af_heart';
const DEFAULT_KOKORO_TTS_URL = 'http://160.191.89.103:8880/v1/audio/speech';
const MAX_TTS_CHARS = 120;
const TTS_CACHE_SECONDS = 60 * 60 * 24 * 30;
const PRODUCT = {
  id: 'pro',
  name: 'WordCrew Full Version',
  blurb: 'Hell Mode, all 5 extra word packs, 60 words / 10 minutes and custom sounds.',
} as const;

/**
 * The price list.
 *
 * `product_id` on an order is always the product above — what a buyer owns never
 * changes — while `plan` records which term they paid for. `pro` is the original
 * one-off licence: it stays the default so a client that sends no plan still checks
 * out, and it is treated as lifetime, which is the grandfathering promise.
 *
 * Prices live here rather than in wrangler config: a change is a deploy either way,
 * and one table is easier to keep consistent than six environment variables.
 */
interface BillingPlan {
  id: string;
  name: string;
  /** Days of access; `null` means forever. */
  days: number | null;
  /** Teacher seats included in the plan. */
  seats: number;
  amount: number;
}

const PLANS: Record<string, BillingPlan> = {
  pro: { id: 'pro', name: 'Full Version (one-off)', days: null, seats: 1, amount: DEFAULT_PRICE_VND },
  month: { id: 'month', name: 'Pro Teacher · 1 month', days: 31, seats: 1, amount: 129000 },
  year: { id: 'year', name: 'Pro Teacher · 1 year', days: 365, seats: 1, amount: 990000 },
  lifetime: { id: 'lifetime', name: 'Pro Teacher · lifetime', days: null, seats: 1, amount: 2490000 },
  school10: { id: 'school10', name: 'School · 10 teachers · 1 year', days: 365, seats: 10, amount: 3900000 },
  school30: { id: 'school30', name: 'School · 30 teachers · 1 year', days: 365, seats: 30, amount: 9900000 },
};
const DEFAULT_PLAN_ID = 'pro';
/** Unknown ids fall back to the legacy plan, so an old row can still be fulfilled. */
const planOrDefault = (id: string): BillingPlan => PLANS[id] ?? PLANS[DEFAULT_PLAN_ID];

/**
 * Bounds for a hand-written grant, in days. Anything outside this range is refused, so a
 * typo cannot mint a de-facto lifetime licence; `null` is still the explicit lifetime term.
 */
const MAX_GRANT_DAYS = 3650;

/**
 * Display names for everything we sell, keyed by the `product_id` stored on orders.
 * The portal's Account tab lists a customer's purchases against these, so adding a game
 * later is one line here plus its own catalogue entry.
 */
const PRODUCT_LABELS: Record<string, string> = {
  [PRODUCT.id]: PRODUCT.name,
};
const productLabel = (id: string): string => PRODUCT_LABELS[id] || id;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

/**
 * A failed request carries two fields: `error` for people reading logs or a raw API
 * response, and `code` for the portal. The portal translates the code into the reader's
 * language, so a Vietnamese checkout never shows an English sentence.
 */
const fail = (code: string, message: string, status: number): Response =>
  json({ error: message, code }, status);

const readJson = async (request: Request): Promise<Record<string, unknown>> => {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

const priceVnd = (env: Env): number => {
  const parsed = Number(env.PRICE_VND);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : DEFAULT_PRICE_VND;
};

/**
 * The amount to charge for a plan. Only the legacy one-off price stays configurable
 * (somebody may already have `PRICE_VND` set); the subscription table is code.
 */
const planAmount = (plan: BillingPlan, env: Env): number =>
  plan.id === DEFAULT_PLAN_ID ? priceVnd(env) : plan.amount;

const transferDescription = (orderCode: string): string => `WordCrew ${orderCode}`;

/**
 * Whether checkout may mint new orders. Deliberately opt-in: only `"true"` opens it,
 * so deleting or typo-ing the var closes sales instead of silently reopening them.
 */
const isBillingOpen = (env: Env): boolean =>
  String(env.BILLING_ENABLED ?? '').trim().toLowerCase() === 'true';

const getPricing = (env: Env): Response =>
  json({
    currency: 'VND',
    // `products` keeps the original single-offer shape the buy dialog reads; `plans`
    // is the full table the plan picker will render.
    products: [{ ...PRODUCT, amount: planAmount(PLANS[DEFAULT_PLAN_ID], env) }],
    plans: Object.values(PLANS).map((plan) => ({
      id: plan.id,
      name: plan.name,
      days: plan.days,
      seats: plan.seats,
      amount: planAmount(plan, env),
    })),
    bank: {
      name: String(env.SEPAY_BANK_NAME || '').trim(),
      accountNumber: String(env.SEPAY_BANK_ACCOUNT || '').trim(),
    },
  });

/**
 * When a purchase stops unlocking, stacked on top of whatever the buyer already owns so
 * an early renewal never burns days they have already paid for.
 *
 * A lifetime purchase returns `null` (never expires). Dated plans add to the latest
 * expiry the account already has on this product, or to `now` when that has lapsed.
 */
const accessUntilFor = async (
  db: D1Database,
  plan: BillingPlan,
  buyer: { uid: string | null; email: string },
  now: number,
): Promise<number | null> => {
  if (plan.days === null) return null;

  const statement = buyer.email
    ? db
        .prepare(
          `SELECT MAX(access_until) AS until
             FROM orders
            WHERE status = 'paid' AND product_id = ? AND access_until IS NOT NULL
              AND (user_id = ? OR LOWER(user_email) = ?)`,
        )
        .bind(PRODUCT.id, buyer.uid, buyer.email)
    : db
        .prepare(
          `SELECT MAX(access_until) AS until
             FROM orders
            WHERE status = 'paid' AND product_id = ? AND access_until IS NOT NULL AND user_id = ?`,
        )
        .bind(PRODUCT.id, buyer.uid);

  const row = await statement.first<{ until: number | null }>();
  const base = Math.max(now, row?.until ?? 0);
  return base + plan.days * DAY_MS;
};

/**
 * Mints a pending order and the VietQR the buyer scans. The order code is quoted in
 * the transfer memo, which is how the webhook later recognises the payment.
 */
const createOrder = async (request: Request, env: Env): Promise<Response> => {
  const body = await readJson(request);
  const requestedId = String(body.productId || PRODUCT.id);
  if (requestedId !== PRODUCT.id) return fail('unknownProduct', 'Unknown product', 400);

  const requestedPlan = String(body.plan || DEFAULT_PLAN_ID);
  const plan = PLANS[requestedPlan];
  if (!plan) return fail('unknownPlan', 'Unknown plan', 400);

  // Checkout is gated behind sign-in: the order is bound to a *verified* Firebase
  // account so the customer record (email/uid) survives for later campaigns. The game
  // itself needs no account — only the paid path does.
  let buyer: FirebaseUser | null = null;
  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (projectId) {
    const token = extractBearerToken(request);
    if (!token) return fail('signInRequired', 'Please sign in before checking out.', 401);
    buyer = await verifyFirebaseIdToken(token, projectId);
    if (!buyer) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);
  }

  const bankName = String(env.SEPAY_BANK_NAME || '').trim();
  const accountNumber = String(env.SEPAY_BANK_ACCOUNT || '').trim();
  if (!bankName || !accountNumber) {
    return fail('paymentsNotConfigured', 'Payments are not configured yet', 503);
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  if (clientIp) {
    const since = Date.now() - 60 * 60 * 1000;
    const recent = await env.DB.prepare(
      'SELECT COUNT(*) AS total FROM orders WHERE client_ip = ? AND created_at > ?',
    )
      .bind(clientIp, since)
      .first<{ total: number }>();
    if ((recent?.total ?? 0) >= ORDERS_PER_IP_PER_HOUR) {
      return fail('tooManyOrders', 'Too many orders from this device. Please try again later.', 429);
    }
  }

  const amount = planAmount(plan, env);
  const now = Date.now();
  const code = generateOrderCode();
  const expiresAt = now + ORDER_TTL_MS;

  await env.DB.prepare(
    `INSERT INTO orders (code, product_id, amount, status, created_at, expires_at, plan, seats, client_ip, user_id, user_email)
     VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      code,
      PRODUCT.id,
      amount,
      now,
      expiresAt,
      plan.id,
      plan.seats,
      clientIp,
      buyer?.uid ?? null,
      buyer?.email ?? null,
    )
    .run();

  return json({
    code,
    amount,
    productName: PRODUCT.name,
    plan: plan.id,
    bank: { name: bankName, accountNumber },
    transferDescription: transferDescription(code),
    qrUrl: buildQrUrl({
      accountNumber,
      bankName,
      amount,
      description: transferDescription(code),
    }),
    expiresAt,
  });
};

/**
 * Polled by the buy dialog; the licence key is only exposed once the order is paid.
 *
 * The order code is not a secret — it is printed in the QR memo and typed into banking
 * apps — so the licence is released only to the account that placed the order. Any
 * other caller (or an anonymous one) gets the same 404 an unknown code returns, which
 * stops codes from being probed for live licences.
 */
const getOrder = async (request: Request, code: string, env: Env): Promise<Response> => {
  let uid: string | null = null;
  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (projectId) {
    const token = extractBearerToken(request);
    if (!token) return fail('signInRequired', 'Please sign in.', 401);
    const user = await verifyFirebaseIdToken(token, projectId);
    if (!user) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);
    uid = user.uid;
  }

  const row = await env.DB.prepare(
    'SELECT code, amount, status, license_key, expires_at, user_id FROM orders WHERE code = ?',
  )
    .bind(code)
    .first<{
      code: string;
      amount: number;
      status: string;
      license_key: string | null;
      expires_at: number;
      user_id: string | null;
    }>();

  if (!row) return fail('orderNotFound', 'Order not found', 404);
  if (uid && row.user_id !== uid) return fail('orderNotFound', 'Order not found', 404);

  let status = row.status;
  if (status === 'pending' && Date.now() > row.expires_at) {
    status = 'expired';
    await env.DB.prepare("UPDATE orders SET status = 'expired' WHERE code = ? AND status = 'pending'")
      .bind(code)
      .run();
  }

  return json({
    code: row.code,
    amount: row.amount,
    status,
    licenseKey: status === 'paid' ? row.license_key : null,
  });
};

/**
 * The signed-in account's own orders, newest first.
 *
 * This is what lets a buyer recover a transfer code they closed the QR on, and see
 * whether a payment has been matched yet. Scoped to the verified ID token exactly like
 * the entitlement lookup, so one account can never read another's orders.
 */
const listOrders = async (request: Request, env: Env): Promise<Response> => {
  const token = extractBearerToken(request);
  if (!token) return fail('signInRequired', 'Please sign in.', 401);

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) return json({ orders: [] });

  const user = await verifyFirebaseIdToken(token, projectId);
  if (!user) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);

  const email = user.emailVerified && user.email ? user.email.trim().toLowerCase() : '';
  const statement = email
    ? env.DB.prepare(
        `SELECT code, product_id, amount, status, license_key, created_at, expires_at, paid_at
           FROM orders
          WHERE user_id = ? OR LOWER(user_email) = ?
          ORDER BY created_at DESC
          LIMIT 20`,
      ).bind(user.uid, email)
    : env.DB.prepare(
        `SELECT code, product_id, amount, status, license_key, created_at, expires_at, paid_at
           FROM orders
          WHERE user_id = ?
          ORDER BY created_at DESC
          LIMIT 20`,
      ).bind(user.uid);

  const { results } = await statement.all<{
    code: string;
    product_id: string;
    amount: number;
    status: string;
    license_key: string | null;
    created_at: number;
    expires_at: number;
    paid_at: number | null;
  }>();

  const now = Date.now();
  return json({
    orders: (results ?? []).map((row) => {
      // The stored status only flips to `expired` when someone polls the order, so the
      // list derives it here for a truthful read without writing on every request.
      const status =
        row.status === 'pending' && now > row.expires_at ? 'expired' : row.status;
      return {
        code: row.code,
        productId: row.product_id,
        productName: productLabel(row.product_id),
        amount: row.amount,
        status,
        licenseKey: status === 'paid' ? row.license_key : null,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        paidAt: row.paid_at,
      };
    }),
  });
};

/**
 * One product as the entitlement lookup reports it. `accessUntil` is the end of the
 * paid window and `null` means lifetime; `active` is derived server-side so the client
 * never has to agree on a clock to know whether the licence still counts.
 */
interface EntitlementRow {
  productId: string;
  plan: string;
  licenseKey: string;
  paidAt: number | null;
  accessUntil: number | null;
  active: boolean;
}

/**
 * Whether `candidate` should headline a product over `current`: a live window beats an
 * expired one, and then the later end date wins (a lifetime licence is infinite).
 */
const outranks = (candidate: EntitlementRow, current: EntitlementRow): boolean => {
  if (candidate.active !== current.active) return candidate.active;
  const end = (entry: EntitlementRow): number =>
    entry.accessUntil === null ? Number.POSITIVE_INFINITY : entry.accessUntil;
  return end(candidate) > end(current);
};

/**
 * What a signed-in account already owns. The Full Version belongs to the *account*,
 * not the browser, so a customer who switches device just signs in and gets it back.
 * The account is resolved from the verified ID token — never from anything the client
 * sends about itself.
 */
const getEntitlement = async (request: Request, env: Env): Promise<Response> => {
  const token = extractBearerToken(request);
  if (!token) return fail('signInRequired', 'Please sign in.', 401);

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) return json({ entitled: false });

  const user = await verifyFirebaseIdToken(token, projectId);
  if (!user) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);

  // One entry per product the account owns; a repeat buyer keeps the newest licence.
  // Orders are matched on uid, or on a *verified* email so an admin can hand a licence
  // to someone before they ever sign in.
  const email = user.emailVerified && user.email ? user.email.trim().toLowerCase() : '';
  const statement = email
    ? env.DB.prepare(
        `SELECT product_id, license_key, paid_at, plan, access_until
           FROM orders
          WHERE status = 'paid' AND license_key IS NOT NULL
            AND (user_id = ? OR LOWER(user_email) = ?)
          ORDER BY paid_at DESC`,
      ).bind(user.uid, email)
    : env.DB.prepare(
        `SELECT product_id, license_key, paid_at, plan, access_until
           FROM orders
          WHERE user_id = ? AND status = 'paid' AND license_key IS NOT NULL
          ORDER BY paid_at DESC`,
      ).bind(user.uid);

  const { results } = await statement.all<{
    product_id: string;
    license_key: string;
    paid_at: number | null;
    plan: string;
    access_until: number | null;
  }>();

  const now = Date.now();
  // One entry per product: an expired month must never shadow a live year, so the
  // window with the latest end wins (a lifetime licence, `null`, always wins).
  const best = new Map<string, EntitlementRow>();
  for (const row of results ?? []) {
    const entry: EntitlementRow = {
      productId: row.product_id,
      plan: row.plan || DEFAULT_PLAN_ID,
      licenseKey: row.license_key,
      paidAt: row.paid_at,
      accessUntil: row.access_until,
      active: row.access_until === null || row.access_until > now,
    };
    const current = best.get(entry.productId);
    if (!current || outranks(entry, current)) best.set(entry.productId, entry);
  }

  const entitlements = [...best.values()].map((entry) => ({
    productId: entry.productId,
    name: productLabel(entry.productId),
    plan: entry.plan,
    licenseKey: entry.licenseKey,
    paidAt: entry.paidAt,
    accessUntil: entry.accessUntil,
    active: entry.active,
  }));

  return json({
    entitled: entitlements.some((entry) => entry.active),
    entitlements,
  });
};

/**
 * Teacher access code check. The code used to live in the client bundle, where anyone
 * could read it; it is now compared here against a Worker secret instead.
 */
const verifyAccessCode = async (request: Request, env: Env): Promise<Response> => {
  const body = await readJson(request);
  const provided = String(body.code || '').trim().toLowerCase();
  const expected = String(env.ACCESS_CODE || '').trim().toLowerCase();
  if (!expected) return json({ valid: false });
  return json({ valid: Boolean(provided) && safeEqual(provided, expected) });
};

const extractApiKey = (request: Request): string => {
  const authorization = request.headers.get('Authorization') || '';
  const fromHeader = authorization.match(/^(?:apikey|bearer|api-key)\s+(.+)$/i);
  if (fromHeader?.[1]) return fromHeader[1].trim();
  return (request.headers.get('x-api-key') || '').trim();
};

/**
 * Owner-only surface. The allow-list is a secret, so a non-admin cannot even discover
 * these routes: they are answered with the same 404 an unknown path returns.
 */
const requireAdmin = async (request: Request, env: Env): Promise<FirebaseUser | Response> => {
  const allowList = String(env.ADMIN_EMAILS || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowList.length === 0) return fail('notFound', 'Not found', 404);

  const token = extractBearerToken(request);
  if (!token) return fail('signInRequired', 'Please sign in.', 401);

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) return fail('signInNotConfigured', 'Sign-in is not configured.', 503);

  const user = await verifyFirebaseIdToken(token, projectId);
  if (!user) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);

  const email = String(user.email || '').trim().toLowerCase();
  if (!email || !allowList.includes(email)) return fail('notFound', 'Not found', 404);

  return user;
};

/** Revenue, order counts and the most recent orders for the admin overview. */
const getAdminOverview = async (request: Request, env: Env): Promise<Response> => {
  const denied = await requireAdmin(request, env);
  if (denied instanceof Response) return denied;

  const totals = await env.DB.prepare(
    `SELECT
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN status = 'paid' AND amount > 0 THEN 1 ELSE 0 END), 0) AS paid_count,
        COALESCE(SUM(CASE WHEN status = 'paid' AND amount = 0 THEN 1 ELSE 0 END), 0) AS granted_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count
       FROM orders`,
  ).first<{ revenue: number; paid_count: number; granted_count: number; pending_count: number }>();

  const { results } = await env.DB.prepare(
    `SELECT code, product_id, amount, status, license_key, access_until, user_email, created_at, paid_at
       FROM orders
      ORDER BY created_at DESC
      LIMIT 100`,
  ).all<{
    code: string;
    product_id: string;
    amount: number;
    status: string;
    license_key: string | null;
    access_until: number | null;
    user_email: string | null;
    created_at: number;
    paid_at: number | null;
  }>();

  return json({
    stats: {
      revenue: totals?.revenue ?? 0,
      paidCount: totals?.paid_count ?? 0,
      grantedCount: totals?.granted_count ?? 0,
      pendingCount: totals?.pending_count ?? 0,
    },
    orders: (results ?? []).map((row) => ({
      code: row.code,
      productId: row.product_id,
      productName: productLabel(row.product_id),
      amount: row.amount,
      status: row.status,
      licenseKey: row.license_key,
      accessUntil: row.access_until,
      email: row.user_email,
      createdAt: row.created_at,
      paidAt: row.paid_at,
    })),
  });
};

/**
 * Who owns a paid product, for the admin's account management tab. The directory of
 * accounts (names, presence) lives in Firestore; this route only answers the money
 * question from D1's paid orders, and the dashboard joins the two.
 */
const getAdminAccounts = async (request: Request, env: Env): Promise<Response> => {
  const denied = await requireAdmin(request, env);
  if (denied instanceof Response) return denied;

  const { results } = await env.DB.prepare(
    // `license_key` rides along with MAX() — SQLite takes the bare column from the row
    // that owns the maximum, which is the newest licence for this account/product.
    `SELECT user_id, LOWER(user_email) AS email, product_id, license_key, access_until,
            MAX(COALESCE(paid_at, created_at)) AS paid_at
       FROM orders
      WHERE status = 'paid' AND license_key IS NOT NULL
      GROUP BY user_id, LOWER(user_email), product_id
      ORDER BY paid_at DESC`,
  ).all<{
    user_id: string | null;
    email: string | null;
    product_id: string;
    license_key: string | null;
    access_until: number | null;
    paid_at: number | null;
  }>();

  return json({
    accounts: (results ?? []).map((row) => ({
      uid: row.user_id,
      email: row.email,
      productId: row.product_id,
      productName: productLabel(row.product_id),
      licenseKey: row.license_key,
      accessUntil: row.access_until,
      paidAt: row.paid_at,
    })),
  });
};

/**
 * Hands a product to an account without a bank transfer — the mechanism behind gift
 * licences and support fixes. The order is written already paid, so it flows through
 * the exact same entitlement lookup as a real purchase. `days` is 1–3650; leaving it out
 * (or null) keeps the explicit lifetime grant.
 */
const grantAccess = async (request: Request, env: Env): Promise<Response> => {
  const denied = await requireAdmin(request, env);
  if (denied instanceof Response) return denied;

  const body = await readJson(request);
  const email = String(body.email || '').trim().toLowerCase();
  const productId = String(body.productId || PRODUCT.id);
  const rawDays = body.days;
  const days = rawDays === undefined || rawDays === null ? null : Number(rawDays);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return fail('invalidEmail', 'Enter a valid email address.', 400);
  }
  if (productId !== PRODUCT.id) return fail('unknownProduct', 'Unknown product', 400);
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > MAX_GRANT_DAYS)) {
    return fail('unknownTerm', 'Grant term must be 1–3650 days, or null for lifetime.', 400);
  }

  const plan: BillingPlan =
    days === null
      ? PLANS[DEFAULT_PLAN_ID]
      : { id: `grant${days}`, name: `Admin grant · ${days} days`, days, seats: 1, amount: 0 };

  const now = Date.now();
  // Only a *live* grant blocks a second one: an expired month must not stop support
  // from issuing a fresh year to the same teacher.
  const existing = await env.DB.prepare(
    `SELECT code FROM orders
      WHERE LOWER(user_email) = ? AND product_id = ? AND status = 'paid'
        AND (access_until IS NULL OR access_until > ?)
      LIMIT 1`,
  )
    .bind(email, productId, now)
    .first<{ code: string }>();
  if (existing) return fail('emailOwnsProduct', 'That email already owns this product.', 409);

  const code = generateOrderCode();
  const licenseKey = generateLicenseKey();
  const accessUntil = await accessUntilFor(env.DB, plan, { uid: null, email }, now);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO orders (code, product_id, amount, status, license_key, paid_at, created_at, expires_at, plan, seats, access_until, user_email, webhook_received)
       VALUES (?, ?, 0, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    ).bind(code, productId, licenseKey, now, now, now, plan.id, plan.seats, accessUntil, email),
    env.DB.prepare(
      'INSERT OR IGNORE INTO licenses (key, product_id, order_code, created_at) VALUES (?, ?, ?, ?)',
    ).bind(licenseKey, productId, code, now),
  ]);

  return json({ ok: true, code, email, productId, plan: plan.id, licenseKey, accessUntil });
};

/**
 * Takes a licence back: the licence row is flagged revoked (typed keys stop working)
 * and its order stops counting as paid (the account loses auto-unlock on sign-in).
 */
const revokeAccess = async (request: Request, env: Env): Promise<Response> => {
  const denied = await requireAdmin(request, env);
  if (denied instanceof Response) return denied;

  const body = await readJson(request);
  const key = normalizeLicenseKey(String(body.licenseKey || ''));
  if (!key) return fail('invalidLicenceKey', 'That does not look like a licence key.', 400);

  const [licenseResult, orderResult] = await env.DB.batch([
    env.DB.prepare('UPDATE licenses SET revoked = 1 WHERE key = ?').bind(key),
    env.DB.prepare("UPDATE orders SET status = 'revoked' WHERE license_key = ?").bind(key),
  ]);

  if (!(licenseResult?.meta.changes ?? 0) && !(orderResult?.meta.changes ?? 0)) {
    return fail('licenceNotFound', 'Licence key not found.', 404);
  }
  return json({ ok: true });
};

/**
 * The manual safety net for a transfer the Sepay webhook never delivered: the admin
 * checks the bank statement, then marks the order paid here and its licence is issued on
 * the spot. It writes exactly what the webhook would, so the buyer's next entitlement
 * lookup (and any device they sign in on) picks the purchase up normally.
 */
const reconcileOrder = async (request: Request, env: Env): Promise<Response> => {
  const denied = await requireAdmin(request, env);
  if (denied instanceof Response) return denied;

  const body = await readJson(request);
  const code = String(body.code || '').trim().toUpperCase();
  if (!/^WC[A-Z0-9]{7}$/.test(code)) return fail('unknownOrderCode', 'Unknown order code.', 400);

  const order = await env.DB.prepare(
    'SELECT code, product_id, status, license_key, plan, user_id, user_email FROM orders WHERE code = ?',
  )
    .bind(code)
    .first<{
      code: string;
      product_id: string;
      status: string;
      license_key: string | null;
      plan: string | null;
      user_id: string | null;
      user_email: string | null;
    }>();

  if (!order) return fail('orderNotFound', 'Order not found.', 404);
  // Idempotent: re-running on an already paid order hands the same key back, so the admin
  // cannot mint a second licence by clicking twice.
  if (order.status === 'paid') {
    return json({ ok: true, code, status: 'paid', licenseKey: order.license_key, alreadyPaid: true });
  }
  if (order.status === 'revoked') return fail('orderRevoked', 'That order was revoked.', 409);

  const licenseKey = generateLicenseKey();
  const now = Date.now();
  const plan = planOrDefault(order.plan ?? DEFAULT_PLAN_ID);
  const accessUntil = await accessUntilFor(
    env.DB,
    plan,
    { uid: order.user_id, email: (order.user_email ?? '').toLowerCase() },
    now,
  );
  const updated = await env.DB.prepare(
    `UPDATE orders
        SET status = 'paid', license_key = ?, paid_at = ?, access_until = ?, webhook_received = 1
      WHERE code = ? AND status IN ('pending', 'expired')`,
  )
    .bind(licenseKey, now, accessUntil, code)
    .run();
  if (!updated.meta.changes) return fail('orderUpdateFailed', 'Could not update that order.', 409);

  await env.DB.prepare(
    'INSERT OR IGNORE INTO licenses (key, product_id, order_code, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(licenseKey, order.product_id, code, now)
    .run();

  return json({ ok: true, code, status: 'paid', licenseKey, accessUntil });
};

/**
 * Sepay's "money in" bank webhook. Matches the transfer memo back to an order,
 * then fulfils it exactly once: a second delivery finds the order already paid.
 */
const handleSepayWebhook = async (request: Request, env: Env): Promise<Response> => {
  const expectedKey = String(env.SEPAY_WEBHOOK_API_KEY || '').trim();
  if (expectedKey) {
    const provided = extractApiKey(request);
    if (!provided || !safeEqual(provided, expectedKey)) {
      return fail('unauthorized', 'Unauthorized', 401);
    }
  }

  const root = await readJson(request);
  const payload =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root;

  const transferType = String(
    payload.transferType ?? payload.transfer_type ?? payload.transfer_type_text ?? '',
  ).toLowerCase();
  if (transferType && transferType !== 'in') {
    return json({ success: true, ignored: 'not_incoming' });
  }

  const amount = Number(
    payload.transferAmount ?? payload.transfer_amount ?? payload.amount_in ?? payload.amountIn,
  );
  const code = extractOrderCode(
    payload.code as string,
    payload.payment_code as string,
    payload.content as string,
    payload.transaction_content as string,
    payload.description as string,
    payload.remark as string,
  );
  if (!code) return json({ success: true, ignored: 'no_order_code' });

  const order = await env.DB.prepare(
    'SELECT code, amount, product_id, status, plan, user_id, user_email FROM orders WHERE code = ?',
  )
    .bind(code)
    .first<{
      code: string;
      amount: number;
      product_id: string;
      status: string;
      plan: string | null;
      user_id: string | null;
      user_email: string | null;
    }>();

  // Unrelated transfers (and codes from other products) are acknowledged so Sepay
  // stops retrying, but never fulfilled.
  if (!order) return json({ success: true, ignored: 'unknown_order' });
  if (order.status === 'paid') return json({ success: true, message: 'Already processed' });
  if (!Number.isFinite(amount) || amount < order.amount) {
    return json({ success: true, ignored: 'amount_too_low', expected: order.amount });
  }

  const licenseKey = generateLicenseKey();
  const sepayTxId = payload.id == null ? null : String(payload.id);
  const now = Date.now();
  const plan = planOrDefault(order.plan ?? DEFAULT_PLAN_ID);
  const accessUntil = await accessUntilFor(
    env.DB,
    plan,
    { uid: order.user_id, email: (order.user_email ?? '').toLowerCase() },
    now,
  );

  // Accepts `pending` as well as `expired`: the order TTL is only a UI hint, and a
  // transfer that lands after it must still be fulfilled — otherwise the money arrives
  // and the licence never does. `revoked` is deliberately left out, and the guard makes
  // fulfilment idempotent: whichever delivery wins the UPDATE owns the licence key,
  // everyone else reports it as done.
  const updated = await env.DB.prepare(
    `UPDATE orders
        SET status = 'paid', license_key = ?, sepay_tx_id = ?, paid_at = ?, access_until = ?, webhook_received = 1
      WHERE code = ? AND status IN ('pending', 'expired')`,
  )
    .bind(licenseKey, sepayTxId, now, accessUntil, code)
    .run();

  if (!updated.meta.changes) return json({ success: true, message: 'Already processed' });

  await env.DB.prepare(
    'INSERT OR IGNORE INTO licenses (key, product_id, order_code, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(licenseKey, order.product_id, code, now)
    .run();

  return json({ success: true, message: 'Webhook processed' });
};

/** Called by the app when a licence key is typed in. */
const verifyLicense = async (request: Request, env: Env): Promise<Response> => {
  const body = await readJson(request);
  const key = normalizeLicenseKey(String(body.key || ''));
  if (!key) return json({ valid: false, error: 'That does not look like a licence key.', code: 'invalidLicenceKey' }, 400);

  const row = await env.DB.prepare(
    `SELECT l.product_id, o.plan, o.access_until
       FROM licenses l
       LEFT JOIN orders o ON o.code = l.order_code
      WHERE l.key = ? AND l.revoked = 0`,
  )
    .bind(key)
    .first<{ product_id: string; plan: string | null; access_until: number | null }>();

  if (!row) return json({ valid: false, error: 'Licence key not found.', code: 'licenceNotFound' }, 404);

  const accessUntil = row.access_until ?? null;
  const plan = planOrDefault(row.plan ?? DEFAULT_PLAN_ID).id;
  // An expired subscription stops unlocking, but the key keeps reporting when it ran
  // out so the dialog can say so instead of "not found".
  if (accessUntil !== null && accessUntil <= Date.now()) {
    return json(
      {
        valid: false,
        productId: row.product_id,
        plan,
        accessUntil,
        error: 'That licence has expired.',
        code: 'licenceExpired',
      },
      410,
    );
  }

  return json({ valid: true, productId: row.product_id, plan, accessUntil });
};

/** Base64 is what the Whisper binding takes, and Workers has no streaming encoder. */
const toBase64 = (bytes: Uint8Array): string => {
  const CHUNK = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

/**
 * Books one speech call against the per-IP and whole-app quotas. Returns the refusal
 * response when a ceiling is reached, or null once the call has been counted.
 *
 * The counters are rows in `asr_calls` rather than an in-memory counter: isolates are
 * short-lived and spread across colos, so only the database sees the whole picture.
 * The insert also prunes rows older than two days, which is longer than either window.
 */
const reserveAsrCall = async (request: Request, env: Env): Promise<Response | null> => {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const now = Date.now();
  const today = new Date(now);
  const dayStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());

  try {
    const counts = await env.DB.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN client_ip = ? AND created_at > ? THEN 1 ELSE 0 END), 0) AS ip_minute,
         COALESCE(SUM(CASE WHEN client_ip = ? AND created_at > ? THEN 1 ELSE 0 END), 0) AS ip_day,
         COUNT(*) AS day
       FROM asr_calls
       WHERE created_at > ?`,
    )
      .bind(ip, now - 60_000, ip, dayStart, dayStart)
      .first<{ ip_minute: number; ip_day: number; day: number }>();

    if ((counts?.ip_minute ?? 0) >= ASR_PER_IP_PER_MINUTE) {
      return fail('voiceRateLimited', 'Too many voice answers in a row. Wait a minute or type the word.', 429);
    }
    if ((counts?.ip_day ?? 0) >= ASR_PER_IP_PER_DAY) {
      return fail('voiceDailyLimit', 'Voice answers from this device are finished for today. Type the word instead.', 429);
    }
    if ((counts?.day ?? 0) >= ASR_PER_DAY) {
      return fail('voiceCapacity', 'Voice answers are at capacity today. Type the word instead.', 503);
    }

    await env.DB.batch([
      env.DB.prepare('INSERT INTO asr_calls (client_ip, created_at) VALUES (?, ?)').bind(ip, now),
      env.DB.prepare('DELETE FROM asr_calls WHERE created_at < ?').bind(dayStart - DAY_MS),
    ]);
    return null;
  } catch (error) {
    // A database that has not had schema.sql applied yet must not take the mic away
    // from the browsers that have no other way to answer: let the call through and
    // leave the byte cap as the only guard until the migration runs.
    console.error('asr quota check failed', error);
    return null;
  }
};

/**
 * Speech-to-text for devices with no Web Speech API — Firefox and older Android
 * WebViews, where the mic used to be dead. Chrome, Edge and Safari answer inside the
 * browser and never call this, so the free Workers AI daily allocation (10,000 Neurons,
 * roughly 215 audio minutes) normally covers every request.
 *
 * Solo needs no account, so this route is open. Three things keep it from becoming a
 * free Whisper proxy: the client sends a short, silence-trimmed clip; the clip is
 * capped by size here; and every accepted call is metered per IP and per day.
 */
const transcribeClip = async (request: Request, env: Env): Promise<Response> => {
  const declared = Number(request.headers.get('content-length') || '0');
  if (declared > MAX_CLIP_BYTES) return fail('clipTooLong', 'Clip too long', 413);

  const buffer = await request.arrayBuffer();
  if (!buffer.byteLength) return fail('noAudio', 'No audio received', 400);
  if (buffer.byteLength > MAX_CLIP_BYTES) return fail('clipTooLong', 'Clip too long', 413);

  const refused = await reserveAsrCall(request, env);
  if (refused) return refused;

  try {
    const result = await env.AI.run(ASR_MODEL, {
      audio: toBase64(new Uint8Array(buffer)),
      language: 'en',
      task: 'transcribe',
    });
    return json({ transcript: String(result?.text || '').trim() });
  } catch {
    return fail('transcriptionFailed', 'Could not transcribe that clip.', 502);
  }
};

/** Hex digest, used as the pronunciation cache key. */
const digestKey = async (value: string): Promise<string> => {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-1', bytes);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

/**
 * Pronunciation proxy: the client posts `{ text }`, the VPS answers with an MP3.
 *
 * This route exists because the page is served over HTTPS and the Kokoro host is plain
 * HTTP — a browser would block the clip as mixed content. Kokoro costs nothing per call
 * (it is our own box), so there is no quota here; the text cap keeps a single request
 * to a word or short phrase, and the Cache API makes a repeated deck free.
 */
const synthesizeSpeech = async (request: Request, env: Env): Promise<Response> => {
  const body = await readJson(request);
  const text = String(body.text ?? '').trim().slice(0, MAX_TTS_CHARS);
  if (!text) return fail('noText', 'Text is required', 400);

  // Kokoro clips a bare word's final consonant ("busi" for "busy") — a full stop makes
  // it read the word as a word.
  const input = /[.!?]$/.test(text) ? text : `${text}.`;
  const cache = caches.default;
  const cacheKey = new Request(
    `https://tts-cache.wordcrew.internal/${await digestKey(`${TTS_VOICE}::${input}`)}`,
  );

  try {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  } catch {
    // A cache miss we cannot serve from is not a failure — synthesise instead.
  }

  let upstream: Response;
  try {
    upstream = await fetch(env.KOKORO_TTS_URL?.trim() || DEFAULT_KOKORO_TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'kokoro',
        input,
        voice: TTS_VOICE,
        response_format: 'mp3',
      }),
    });
  } catch {
    return fail('ttsUnreachable', 'The voice service is offline.', 502);
  }
  if (!upstream.ok) return fail('ttsFailed', 'The voice service refused that word.', 502);

  const audio = await upstream.arrayBuffer();
  if (!audio.byteLength) return fail('ttsEmpty', 'The voice service returned no audio.', 502);

  const response = new Response(audio, {
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': `public, max-age=${TTS_CACHE_SECONDS}`,
    },
  });
  try {
    await cache.put(cacheKey, response.clone());
  } catch {
    // Not caching costs a repeat request later; it must not fail the reply.
  }
  return response;
};

/** One report carries at most this many words; a pasted deck is far smaller. */
const GLOSS_REPORT_MAX = 60;
/** Plain single words and the short phrases a textbook list usually holds. */
const GLOSS_REPORT_WORD = /^[a-z][a-z' -]{0,39}$/;

/**
 * Collects the words a teacher pasted that had no Vietnamese gloss.
 *
 * The gloss map ships inside the bundle, so the only way to learn which words are still
 * missing in the wild is to be told. Reports are anonymous, capped and write-only: they
 * rank what `scripts/generate-glosses.mjs` should cover next. A failure is logged and
 * swallowed — the deck is already on the teacher's device either way.
 */
const reportMissingGlosses = async (request: Request, env: Env): Promise<Response> => {
  const body = await readJson(request);
  const raw = Array.isArray(body.words) ? body.words : [];
  const words = [
    ...new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().toLowerCase().replace(/\s+/g, ' '))
        .filter((item) => GLOSS_REPORT_WORD.test(item)),
    ),
  ].slice(0, GLOSS_REPORT_MAX);

  if (words.length === 0) return fail('noWords', 'No words to report.', 400);

  const now = Date.now();
  try {
    await env.DB.batch(
      words.map((word) =>
        env.DB.prepare(
          `INSERT INTO missing_glosses (word, hits, first_seen, last_seen)
             VALUES (?, 1, ?, ?)
           ON CONFLICT(word) DO UPDATE SET hits = hits + 1, last_seen = excluded.last_seen`,
        ).bind(word, now, now),
      ),
    );
  } catch (error) {
    console.error('missing gloss report failed', error);
  }
  return json({ ok: true });
};

const handleApi = async (request: Request, env: Env, url: URL): Promise<Response> => {
  const { pathname } = url;
  const method = request.method.toUpperCase();

  // Closing sales blocks *new* orders only. The Sepay webhook and the licence routes
  // stay live on purpose: a transfer already in flight is still recorded, and anyone
  // who paid before the switch keeps their access. Reopening is a config change.
  if (pathname === '/api/orders' && method === 'POST' && !isBillingOpen(env)) {
    return fail('paymentsNotConfigured', 'Payments are not configured yet', 503);
  }

  if (pathname === '/api/pricing' && method === 'GET') return getPricing(env);
  if (pathname === '/api/asr' && method === 'POST') return transcribeClip(request, env);
  if (pathname === '/api/tts' && method === 'POST') return synthesizeSpeech(request, env);
  if (pathname === '/api/glosses/missing' && method === 'POST') return reportMissingGlosses(request, env);
  if (pathname === '/api/orders' && method === 'POST') return createOrder(request, env);
  if (pathname === '/api/orders' && method === 'GET') return listOrders(request, env);
  if (pathname === '/api/licenses/verify' && method === 'POST') return verifyLicense(request, env);
  if (pathname === '/api/entitlements' && method === 'GET') return getEntitlement(request, env);
  if (pathname === '/api/access-code/verify' && method === 'POST') return verifyAccessCode(request, env);
  if (pathname === '/api/sepay/webhook' && method === 'POST') return handleSepayWebhook(request, env);
  if (pathname === '/api/admin/overview' && method === 'GET') return getAdminOverview(request, env);
  if (pathname === '/api/admin/accounts' && method === 'GET') return getAdminAccounts(request, env);
  if (pathname === '/api/admin/grant' && method === 'POST') return grantAccess(request, env);
  if (pathname === '/api/admin/revoke' && method === 'POST') return revokeAccess(request, env);
  if (pathname === '/api/admin/reconcile' && method === 'POST') return reconcileOrder(request, env);

  const orderMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9]+)$/);
  if (orderMatch && method === 'GET') return getOrder(request, orderMatch[1].toUpperCase(), env);

  // The Exam Mixer owns its own prefix; every one of its routes needs a signed-in
  // teacher, checked inside that module.
  if (pathname.startsWith('/api/exams/')) {
    const examResponse = await handleExamApi(request, env, url);
    if (examResponse) return examResponse;
  }

  return fail('notFound', 'Not found', 404);
};

/**
 * Where Firebase hosts the sign-in helper pages this worker mirrors.
 *
 * The helper (`/__/auth/*`) and the project-config probe (`/__/firebase/init.json`) are
 * normally loaded from `<project>.firebaseapp.com`, and the popup/redirect hand-back keeps
 * its state in storage on that origin. Browsers now partition third-party storage (Safari
 * 16.1+, Chrome M115+), so a helper on `firebaseapp.com` cannot hand a session back to an
 * app on another domain: the redirect returns, storage looks empty, and the player lands
 * on the home page signed out. `VITE_FIREBASE_AUTH_DOMAIN=self` (see services/firebase.ts)
 * points the SDK at our own origin instead, and this passthrough is what makes that real.
 */
const firebaseAuthOrigin = (env: Env): string =>
  `https://${env.FIREBASE_PROJECT_ID || 'wordcrew'}.firebaseapp.com`;

/**
 * Forwards a sign-in helper request to Firebase unchanged — same path, query, method and
 * body — so the helper behaves exactly as if it were hosted here, only now first-party.
 *
 * The upstream response is returned as-is on purpose: the flow is a chain of redirects
 * the *browser* must follow (Google's consent screen, then back to `/__/auth/handler`),
 * and turning any of them into a second hop would break it.
 */
const proxyFirebaseAuth = async (request: Request, url: URL, env: Env): Promise<Response> => {
  const upstream = new URL(url.pathname + url.search, firebaseAuthOrigin(env));
  const headers = new Headers(request.headers);
  // The Host header describes this worker; the upstream origin comes from the URL.
  headers.delete('host');
  const method = request.method.toUpperCase();
  const response = await fetch(upstream.toString(), {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    // Sign-in helpers, proxied so the Firebase hand-back stays on this origin.
    if (url.pathname.startsWith('/__/auth/') || url.pathname.startsWith('/__/firebase/')) {
      return proxyFirebaseAuth(request, url, env);
    }
    // Only /api/* is routed here (see `run_worker_first` in wrangler.jsonc); every
    // other request is served directly from static assets.
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
