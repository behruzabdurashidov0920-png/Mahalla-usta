"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const ESTIMATES = {
  Santexnika: 180000,
  "Elektr ishlari": 240000,
  Duradgorlik: 420000,
  "Bo'yash va suvoq": 800000,
  "Plitka va kafel": 1200000,
  Konditsioner: 300000,
};

const SEED_ORDERS = [];

const SEED_MASTERS = [
  { name: "Aziz Karimov", spec: "Santexnik", district: "Chilonzor", rating: 0, jobs: 0, status: "inactive", plan: "standart", latitude: 41.2832, longitude: 69.2031 },
  { name: "Dilnoza Yusupova", spec: "Bo'yoqchi", district: "Yunusobod", rating: 0, jobs: 0, status: "inactive", plan: "standart", latitude: 41.3617, longitude: 69.2871 },
  { name: "Sardor Toshmatov", spec: "Elektrik", district: "Mirzo Ulug'bek", rating: 0, jobs: 0, status: "inactive", plan: "standart", latitude: 41.3251, longitude: 69.3342 },
  { name: "Rustam Qodirov", spec: "Duradgor", district: "Sergeli", rating: 0, jobs: 0, status: "inactive", plan: "standart", latitude: 41.2208, longitude: 69.2168 },
  { name: "Bekzod Umarov", spec: "Konditsioner ustasi", district: "Yakkasaroy", rating: 0, jobs: 0, status: "inactive", plan: "standart", latitude: 41.2857, longitude: 69.2596 },
];

/* Xaritada "jonli" ko'rinadigan demo ustalar uchun vaqt oynasi */
const LIVE_WINDOW_MS = 15 * 60 * 1000;

const SEED_CLIENTS = [];

const PLANS = {
  standart: { monthly: 0, yearly: 0, commission: 12 },
  pro: { monthly: 99000, yearly: 79000, commission: 8 },
  biznes: { monthly: 249000, yearly: 199000, commission: 5 },
  clientfree: { monthly: 0, yearly: 0, commission: 0 },
  clientpro: { monthly: 29000, yearly: 23000, commission: 0 },
  clientfamily: { monthly: 49000, yearly: 39000, commission: 0 },
};

const PAYMENT_PROVIDERS = ["payme", "click", "uzum", "card"];
const CLIENT_PLANS = ["clientfree", "clientpro", "clientfamily"];
const ADMIN_ID = "u1";

const SEED_SUBSCRIPTIONS = [];

const SEED_STATS = {
  ordersTotal: 0,
  ordersToday: 0,
  newToday: 0,
  progressToday: 0,
  doneToday: 0,
  canceledToday: 0,
  ordersGrowth: 0,
  mastersActive: 0,
  mastersFree: 0,
  mastersGrowth: 0,
  clientsTotal: 0,
  clientsGrowth: 0,
  newClientsToday: 0,
  revenue: 0,
  revenueGrowth: 0,
  repeatRate: 0,
  proSubscribers: 0,
  proGrowth: 0,
  bizSubscribers: 0,
  planMrr: 0,
  planConversion: 0,
};

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function buildUser({ id, name, email, phone, password, role, district }) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {
    id,
    name,
    email,
    phone,
    role: role || "Administrator",
    district: district || "Chilonzor",
    notifySms: true,
    notifyPush: true,
    shareLocation: false,
    locationLat: null,
    locationLng: null,
    locationUpdatedAt: null,
    createdAt: new Date().toISOString(),
    salt,
    passwordHash: hashPassword(password, salt),
  };
}

const DEMO_PROFILE = {
  id: "c1",
  name: "Aziz Karimov",
  email: "usta@mahallausta.uz",
  phone: "998905550102",
  role: "Usta",
  district: "Chilonzor",
  password: "usta123",
};

function createSeed() {
  return {
    secret: crypto.randomBytes(32).toString("hex"),
    nextOrder: 1049,
    nextSubscription: 242,
    nextPayment: 1,
    nextNotification: 1,
    users: [
      buildUser({
        id: "u1",
        name: process.env.ADMIN_NAME || "Bekzod Admin",
        email: (process.env.ADMIN_EMAIL || "admin@mahallausta.uz").toLowerCase(),
        phone: (process.env.ADMIN_PHONE || "998901234567").replace(/\D/g, ""),
        password: process.env.ADMIN_PASSWORD || "admin123",
      }),
      buildUser(DEMO_PROFILE),
    ],
    orders: SEED_ORDERS,
    masters: SEED_MASTERS,
    clients: SEED_CLIENTS,
    subscriptions: SEED_SUBSCRIPTIONS,
    payments: [],
    notifications: [],
    stats: SEED_STATS,
    applications: [],
    seededAt: new Date().toISOString(),
  };
}

/* Keeps an existing db.json usable after new fields are added. */
function migrate(data) {
  if (!Array.isArray(data.subscriptions)) data.subscriptions = SEED_SUBSCRIPTIONS.slice();
  if (typeof data.nextSubscription !== "number") data.nextSubscription = 242;
  if (!Array.isArray(data.payments)) data.payments = [];
  if (typeof data.nextPayment !== "number") data.nextPayment = data.payments.length + 1;
  if (!Array.isArray(data.notifications)) data.notifications = [];
  if (typeof data.nextNotification !== "number") data.nextNotification = data.notifications.length + 1;
  for (const notification of data.notifications) {
    if (typeof notification.read !== "boolean") notification.read = false;
  }

  const seededMasters = new Map(SEED_MASTERS.map((master) => [master.name, master]));
  for (const master of data.masters) {
    const seed = seededMasters.get(master.name);
    if (!PLANS[master.plan]) master.plan = seed ? seed.plan : "standart";
    if (!Number.isFinite(master.latitude) && seed) master.latitude = seed.latitude;
    if (!Number.isFinite(master.longitude) && seed) master.longitude = seed.longitude;
  }

  for (const [key, value] of Object.entries(SEED_STATS)) {
    if (typeof data.stats[key] !== "number") data.stats[key] = value;
  }

  data.users.forEach((user, index) => {
    if (!user.id) user.id = user.role === "Usta" ? DEMO_PROFILE.id : `u${index + 1}`;
    if (typeof user.district !== "string") user.district = DEMO_PROFILE.district;
    if (typeof user.notifySms !== "boolean") user.notifySms = true;
    if (typeof user.notifyPush !== "boolean") user.notifyPush = true;
    if (typeof user.shareLocation !== "boolean") user.shareLocation = false;
    if (!Number.isFinite(user.locationLat)) user.locationLat = null;
    if (!Number.isFinite(user.locationLng)) user.locationLng = null;
    if (typeof user.locationUpdatedAt !== "string") user.locationUpdatedAt = null;
  });

  if (!data.users.some((user) => user.id === DEMO_PROFILE.id)) {
    data.users.push(buildUser(DEMO_PROFILE));
  }

  return data;
}

let db = null;

function load() {
  if (db) return db;

  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    } catch (error) {
      console.error("db.json o'qib bo'lmadi, yangi baza yaratiladi:", error.message);
      db = null;
    }
  }

  if (!db) {
    db = createSeed();
  } else {
    migrate(db);
  }

  save();
  return db;
}

function save() {
  if (!db) return;
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function findUser(login) {
  const value = String(login || "").trim().toLowerCase();
  const digits = value.replace(/\D/g, "");
  return (
    db.users.find(
      (user) => user.email === value || (digits.length > 0 && user.phone === digits)
    ) || null
  );
}

function nextUserId() {
  let max = 0;
  for (const user of db.users) {
    const m = String(user.id || "").match(/^u(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `u${max + 1}`;
}

function registerUser({ name, email, phone, password, district }) {
  const cleanName = cleanText(name, 60);
  const cleanEmail = cleanText(email, 80).toLowerCase();
  let cleanPhone = String(phone || "").replace(/\D/g, "");
  if (cleanPhone.length === 9) cleanPhone = "998" + cleanPhone;
  const cleanDistrict = cleanText(district, 40) || "Chilonzor";
  const cleanPassword = String(password || "");

  if (cleanName.length < 3) return { error: "invalid_name" };
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(cleanEmail)) return { error: "invalid_email" };
  if (cleanPhone.length !== 12 || !cleanPhone.startsWith("998")) return { error: "invalid_phone" };
  if (cleanPassword.length < 6) return { error: "weak_password" };
  if (isTaken("email", cleanEmail, "")) return { error: "email_taken" };
  if (isTaken("phone", cleanPhone, "")) return { error: "phone_taken" };

  const user = buildUser({
    id: nextUserId(),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    password: cleanPassword,
    role: "Mijoz",
    district: cleanDistrict,
  });

  db.users.push(user);

  const now = new Date().toISOString();
  addAdminNotification({
    type: "user_registered",
    text: `Yangi foydalanuvchi ro'yxatdan o'tdi: ${user.name}`,
    userId: user.id,
    userName: user.name,
    createdAt: now,
  });

  return { user };
}

function verifyPassword(user, password) {
  if (!user || typeof password !== "string") return false;
  const attempt = Buffer.from(hashPassword(password, user.salt), "hex");
  const expected = Buffer.from(user.passwordHash, "hex");
  return (
    attempt.length === expected.length && crypto.timingSafeEqual(attempt, expected)
  );
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    district: user.district,
    notifySms: user.notifySms,
    notifyPush: user.notifyPush,
    shareLocation: user.shareLocation,
    since: user.createdAt || db.seededAt || null,
    lastLoginAt: user.lastLoginAt || null,
  };
}

function roundCoord(value) {
  return Math.round(value * 1000) / 1000;
}

/* Demo ustalar sekin "jonli" harakatlanadi: nuqta ~100 m atrofida tebranadi,
   updatedAt esa har so'rovda yangilanadi. Shu tufayli xarita bo'sh qolmaydi. */
function demoMasterLocations() {
  const now = Date.now();
  const masters = Array.isArray(db.masters) ? db.masters : [];

  return masters
    .filter(
      (master) =>
        master &&
        Number.isFinite(master.latitude) &&
        Number.isFinite(master.longitude)
    )
    .map((master, index) => {
      const phase = index * 1.7;
      return {
        id: `demo-${index + 1}`,
        name: master.name,
        district: master.district,
        spec: master.spec || "",
        rating: Number.isFinite(master.rating) ? master.rating : null,
        latitude: roundCoord(master.latitude + Math.sin(now / 90000 + phase) * 0.0012),
        longitude: roundCoord(master.longitude + Math.cos(now / 110000 + phase) * 0.0012),
        updatedAt: new Date(now - index * 40000).toISOString(),
        demo: true,
      };
    });
}

function shareableMasterLocations() {
  const freshnessLimit = Date.now() - LIVE_WINDOW_MS;

  const live = db.users
    .filter((user) => {
      const updatedAt = Date.parse(user.locationUpdatedAt || "");
      return (
        user.role === "Usta" &&
        user.shareLocation === true &&
        Number.isFinite(user.locationLat) &&
        Number.isFinite(user.locationLng) &&
        Number.isFinite(updatedAt) &&
        updatedAt >= freshnessLimit
      );
    })
    .map((user) => ({
      id: user.id,
      name: user.name,
      district: user.district,
      spec: "",
      rating: null,
      latitude: user.locationLat,
      longitude: user.locationLng,
      updatedAt: user.locationUpdatedAt,
      demo: false,
    }));

  const liveNames = new Set(live.map((item) => item.name.toLowerCase()));
  const demo = demoMasterLocations().filter(
    (item) => !liveNames.has(item.name.toLowerCase())
  );

  return [...live, ...demo].slice(0, 50);
}

function updateMasterLocation(user, { share, latitude, longitude }) {
  if (!user || user.role !== "Usta") return { error: "master_only" };

  if (!share) {
    user.shareLocation = false;
    user.locationLat = null;
    user.locationLng = null;
    user.locationUpdatedAt = null;
  } else {
    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return { error: "invalid_location" };
    }

    user.shareLocation = true;
    user.locationLat = Math.round(latitude * 1000) / 1000;
    user.locationLng = Math.round(longitude * 1000) / 1000;
    user.locationUpdatedAt = new Date().toISOString();
  }

  save();
  return { user: publicUser(user) };
}

const digitsOf = (value) => String(value || "").replace(/\D/g, "");

const PERIOD_MS = { monthly: 30 * 24 * 60 * 60 * 1000, yearly: 365 * 24 * 60 * 60 * 1000 };

function getProfile(user) {
  const phone = digitsOf(user.phone);

  const orders = db.orders.filter(
    (order) =>
      order.master === user.name ||
      order.client === user.name ||
      (phone && digitsOf(order.phone) === phone)
  );

  const subscription = db.subscriptions.find((sub) => sub.name === user.name) || null;

  const master = db.masters.find((item) => item.name === user.name) || null;
  const client = db.clients.find((item) => item.name === user.name) || null;

  const planId =
    (subscription && subscription.status !== "canceled" ? subscription.plan : "") ||
    (master ? master.plan : "") ||
    "standart";
  const plan = PLANS[planId] || PLANS.standart;

  const billing = subscription ? subscription.billing : "monthly";
  const startedAt = subscription
    ? new Date(subscription.createdAt || subscription.date || Date.now())
    : new Date();
  const renewsAt = new Date(startedAt.getTime() + PERIOD_MS[billing]).toISOString();

  const counts = { new: 0, progress: 0, done: 0, canceled: 0, spent: 0 };
  orders.forEach((order) => {
    if (counts[order.status] !== undefined) counts[order.status] += 1;
    if (order.status === "done") counts.spent += order.amount || 0;
  });

  return {
    plan: {
      id: planId,
      billing,
      price: subscription ? subscription.price : plan[billing],
      monthly: plan.monthly,
      yearly: plan.yearly,
      commission: plan.commission,
      renewsAt,
      subscriptionId: subscription ? subscription.id : null,
      status: subscription ? subscription.status : "none",
    },
    plans: PLANS,
    orders,
    counts: { total: orders.length, ...counts },
    lifetime: client ? client.orders : orders.length,
    master: master
      ? {
          spec: master.spec,
          district: master.district,
          rating: master.rating,
          jobs: master.jobs,
          status: master.status,
        }
      : null,
    client: client ? { last: client.last, status: client.status } : null,
    since: user.createdAt || db.seededAt || null,
  };
}

function isTaken(field, value, userId) {
  return db.users.some((user) => user.id !== userId && user[field] === value);
}

function updateProfile(user, changes) {
  if (changes.email && changes.email !== user.email) {
    if (isTaken("email", changes.email, user.id)) return { error: "email_taken" };
    user.email = changes.email;
  }

  if (changes.phone && changes.phone !== user.phone) {
    if (isTaken("phone", changes.phone, user.id)) return { error: "phone_taken" };
    user.phone = changes.phone;
  }

  if (changes.name) user.name = changes.name;
  if (changes.district) user.district = changes.district;
  if (typeof changes.notifySms === "boolean") user.notifySms = changes.notifySms;
  if (typeof changes.notifyPush === "boolean") user.notifyPush = changes.notifyPush;

  save();
  return { user: publicUser(user), profile: getProfile(user) };
}

function touchLogin(user) {
  user.lastLoginAt = new Date().toISOString();
  save();
}

function changePassword(user, currentPassword, nextPassword) {
  if (!verifyPassword(user, currentPassword)) return { error: "wrong_password" };
  if (typeof nextPassword !== "string" || nextPassword.length < 6) return { error: "weak_password" };

  const salt = crypto.randomBytes(16).toString("hex");
  user.salt = salt;
  user.passwordHash = hashPassword(nextPassword, salt);
  save();

  return { ok: true };
}

function createToken(user, maxAgeMs) {
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, exp: Date.now() + maxAgeMs })
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", db.secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function verifyToken(token) {
  if (typeof token !== "string") return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = crypto
    .createHmac("sha256", db.secret)
    .update(payload)
    .digest("base64url");
  const received = Buffer.from(signature);
  const check = Buffer.from(expected);

  if (received.length !== check.length || !crypto.timingSafeEqual(received, check)) {
    return null;
  }

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch (error) {
    return null;
  }

  if (!data || typeof data.exp !== "number" || data.exp < Date.now()) return null;
  return db.users.find((user) => user.id === data.sub) || null;
}

function clock(now) {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(now)
    .replace(/\//g, ".");

  return { time, date };
}

function normalizeCoord(value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(num) || num < min || num > max) return NaN;
  return Math.round(num * 1000000) / 1000000;
}

function addRequest({
  kind,
  name,
  phone,
  service,
  district,
  master,
  plan,
  billing,
  address,
  latitude,
  longitude,
  note,
}) {
  const now = new Date();
  const { time, date } = clock(now);
  const safeAddress = cleanText(address, 180);
  const safeNote = cleanText(note, 500);
  const lat = normalizeCoord(latitude, -90, 90);
  const lng = normalizeCoord(longitude, -180, 180);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return { error: "invalid_location" };
  // Ikkala koordinata birga bo'lishi kerak yoki ikkalasi ham bo'sh
  if ((lat === null) !== (lng === null)) return { error: "invalid_location" };

  if (kind === "master") {
    db.applications.push({
      id: `APP-${db.applications.length + 1}`,
      name,
      phone,
      service,
      district,
      address: safeAddress,
      latitude: lat,
      longitude: lng,
      createdAt: now.toISOString(),
    });
    save();
    return { kind: "master" };
  }

  if (kind === "subscription") {
    const price = PLANS[plan][billing];
    const subscription = {
      id: `SUB-${db.nextSubscription++}`,
      name,
      phone,
      plan,
      billing,
      price,
      district,
      address: safeAddress,
      status: "active",
      time,
      date,
      createdAt: now.toISOString(),
    };

    db.subscriptions.unshift(subscription);
    if (!CLIENT_PLANS.includes(plan)) {
      db.stats[plan === "biznes" ? "bizSubscribers" : "proSubscribers"] += 1;
    }
    db.stats.planMrr += price;
    save();
    return { kind: "subscription", subscription };
  }

  const order = {
    id: `MU-${db.nextOrder++}`,
    client: name,
    phone,
    district,
    address: safeAddress,
    latitude: lat,
    longitude: lng,
    note: safeNote,
    service,
    master: master || "Biriktirilmagan",
    amount: ESTIMATES[service] || 0,
    status: "new",
    time,
    createdAt: now.toISOString(),
  };

  db.orders.unshift(order);
  db.stats.ordersTotal += 1;
  db.stats.ordersToday += 1;
  db.stats.newToday += 1;

  const digits = phone.replace(/\D/g, "");
  const client = db.clients.find((item) => item.phone.replace(/\D/g, "") === digits);

  if (client) {
    client.orders += 1;
    client.last = date;
    client.status = "active";
  } else {
    db.clients.unshift({ name, phone, orders: 1, last: date, status: "active" });
    db.stats.clientsTotal += 1;
  }

  save();
  return { kind: "request", order };
}

function addPayment({ plan, billing, provider, phone, cardLast4, holder, user }) {
  const planDef = PLANS[plan];
  if (!planDef) return { error: "invalid_plan" };

  const cycle = billing === "yearly" ? "yearly" : "monthly";
  const amount = planDef[cycle];
  if (!Number.isFinite(amount) || amount <= 0) return { error: "invalid_plan" };

  const method = PAYMENT_PROVIDERS.includes(provider) ? provider : "payme";

  const digits = String(phone || "").replace(/\D/g, "");
  let safePhone = "";
  if (digits.length === 9) safePhone = "998" + digits;
  else if (digits.length === 12 && digits.startsWith("998")) safePhone = digits;

  const last4 = String(cardLast4 || "").replace(/\D/g, "").slice(-4);

  if (method === "card") {
    if (last4.length !== 4) return { error: "invalid_card" };
  } else if (!safePhone) {
    return { error: "invalid_phone" };
  }

  const now = new Date();
  const { time, date } = clock(now);

  const payment = {
    id: `PAY-${db.nextPayment++}`,
    plan,
    billing: cycle,
    provider: method,
    amount,
    currency: "UZS",
    phone: safePhone,
    cardLast4: last4,
    holder: cleanText(holder, 40),
    status: "demo",
    userId: user ? user.id : null,
    userName: user ? user.name : "",
    time,
    date,
    createdAt: now.toISOString(),
  };

  db.payments.unshift(payment);

  let subscription = null;
  if (user) {
    subscription =
      db.subscriptions.find((sub) => sub.userId === user.id) ||
      db.subscriptions.find((sub) => sub.name === user.name) ||
      null;

    if (subscription) {
      subscription.plan = plan;
      subscription.billing = cycle;
      subscription.price = amount;
      subscription.status = "active";
      subscription.userId = user.id;
      subscription.updatedAt = now.toISOString();
    } else {
      subscription = {
        id: `SUB-${db.nextSubscription++}`,
        userId: user.id,
        name: user.name,
        phone: safePhone || user.phone,
        plan,
        billing: cycle,
        price: amount,
        district: user.district,
        address: "",
        status: "active",
        time,
        date,
        createdAt: now.toISOString(),
      };
      db.subscriptions.unshift(subscription);
    }

    if (!CLIENT_PLANS.includes(plan)) {
      db.stats[plan === "biznes" ? "bizSubscribers" : "proSubscribers"] += 1;
    }
    db.stats.planMrr += amount;
  }

  save();
  return { payment, subscription };
}

function addAdminNotification({ text, userId, userName, createdAt }) {
  const record = {
    id: `NTF-${db.nextNotification++}`,
    type: "user_registered",
    text,
    userId: userId || null,
    userName: userName || "",
    read: false,
    createdAt: createdAt || new Date().toISOString(),
  };
  db.notifications.unshift(record);
  save();
  return record;
}

function unreadNotificationCount() {
  return db.notifications.filter((item) => !item.read).length;
}

function listNotifications(limit = 50) {
  return db.notifications.slice(0, limit);
}

function markNotificationsRead(id) {
  let updated = 0;
  for (const notification of db.notifications) {
    if (id && notification.id !== id) continue;
    if (!notification.read) {
      notification.read = true;
      updated += 1;
    }
  }
  if (updated > 0) save();
  return { updated, unread: unreadNotificationCount() };
}

function listUsers() {
  return db.users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    district: user.district,
    since: user.createdAt || null,
    lastLoginAt: user.lastLoginAt || null,
  }));
}

/* Admin panel uchun haqiqiy ma'lumotlardan hisoblangan ko'rsatkichlar.
   Demo/seed raqamlar ishlatilmaydi. */
function adminStats() {
  const dayKey = new Date().toISOString().slice(0, 10);
  const isToday = (item) => String(item.createdAt || "").slice(0, 10) === dayKey;
  const orders = Array.isArray(db.orders) ? db.orders : [];
  const masters = Array.isArray(db.masters) ? db.masters : [];
  const payments = Array.isArray(db.payments) ? db.payments : [];
  const subscriptions = Array.isArray(db.subscriptions) ? db.subscriptions : [];
  const clients = db.users.filter((user) => user.role === "Mijoz");
  const activeMasters = masters.filter((master) => master.status !== "inactive").length;
  const activeSubs = subscriptions.filter((sub) => sub.status === "active");
  const monthlyValue = (sub) =>
    Number(sub.price || 0) / (sub.billing === "yearly" ? 12 : 1);

  return {
    ordersTotal: orders.length,
    ordersToday: orders.filter(isToday).length,
    newToday: orders.filter((order) => order.status === "new").length,
    progressToday: orders.filter((order) => order.status === "progress").length,
    doneToday: orders.filter((order) => order.status === "done").length,
    canceledToday: orders.filter((order) => order.status === "canceled").length,
    ordersGrowth: 0,
    mastersActive: activeMasters,
    mastersFree: masters.length - activeMasters,
    mastersGrowth: 0,
    clientsTotal: clients.length,
    clientsGrowth: 0,
    newClientsToday: clients.filter(isToday).length,
    revenue: payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0),
    revenueGrowth: 0,
    repeatRate: 0,
    proSubscribers: activeSubs.filter((sub) => sub.plan === "pro").length,
    proGrowth: 0,
    bizSubscribers: activeSubs.filter((sub) => sub.plan === "biznes").length,
    planMrr: Math.round(activeSubs.reduce((sum, sub) => sum + monthlyValue(sub), 0)),
    planConversion: 0,
  };
}

function cleanText(value, max) {
  return String(value == null ? "" : value)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function publicStats() {
  const masters = Array.isArray(db.masters) ? db.masters.length : 0;
  const activeMasters = Array.isArray(db.masters)
    ? db.masters.filter((m) => m && m.status !== "inactive").length
    : 0;
  const ordersCompleted = Array.isArray(db.orders)
    ? db.orders.filter((o) => o && o.status === "done").length
    : 0;
  const ordersTotal = Array.isArray(db.orders) ? db.orders.length : 0;
  const districts = Array.isArray(db.masters)
    ? new Set(db.masters.map((m) => m && m.district).filter(Boolean)).size
    : 0;
  return {
    masters: 0,
    activeMasters: 0,
    ordersCompleted: 0,
    ordersTotal: 0,
    services: 0,
    districts: 0,
    launchStage: true,
  };
}

module.exports = {
  load,
  findUser,
  registerUser,
  verifyPassword,
  publicUser,
  createToken,
  verifyToken,
  addRequest,
  addPayment,
  addAdminNotification,
  listNotifications,
  unreadNotificationCount,
  markNotificationsRead,
  listUsers,
  adminStats,
  registerUser,
  getProfile,
  updateProfile,
  shareableMasterLocations,
  updateMasterLocation,
  changePassword,
  touchLogin,
  publicStats,
  PLANS,
  ESTIMATES,
};
