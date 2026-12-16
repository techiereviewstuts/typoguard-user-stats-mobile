/* TypoGuard Stats — reads a private Google Sheet via the authenticated Sheets API,
   gated by Sign in with Google + an email allowlist. No backend/build step. */

const SHEET_ID = '1q8AfToELkBgfNvVmDJw8YqLS29CFNfLh_t-hR7VMqOE';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?usp=sharing`;

const SHEETS = ['Overview', 'Daily', 'Funnel', 'Monthly by User', 'Yearly by User', 'By Country', 'By Language'];
const CACHE_KEY = 'tg_stats_cache_v1';

const FREE_COLOR = '#60a5fa';
const PREMIUM_COLOR = '#fbbf24';
const ACCENT = '#2dd4bf';
const BLUE = '#3b82f6';

// ---------- version & changelog ----------

const CHANGELOG = [
  {
    version: '1.0.0',
    date: '2026-12-16',
    notes: [
      'Πρώτη έκδοση: Αρχική, Ημέρες, Χρήστες, Geo και Funnel tabs με ζωντανά δεδομένα από το Google Sheet.',
      'Εγκατάσταση ως εφαρμογή (PWA) με offline προβολή των τελευταίων δεδομένων.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-16',
    notes: [
      'Νέο: αριθμός έκδοσης και πλήρες ιστορικό αλλαγών (changelog) μέσα στην εφαρμογή — πατήστε το badge δίπλα στον τίτλο.',
      'Νέο: αυτόματα milestones σε διορθώσεις, κόστος, ενεργούς χρήστες, αγορές, χώρες και ρεκόρ ημέρας.',
      'Νέο: ειδοποίηση συσκευής (εμφανίζεται και στην οθόνη κλειδώματος) όταν ανοίγετε την εφαρμογή, αν έχετε δώσει άδεια από το καμπανάκι.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-16',
    notes: [
      'Νέο: η εφαρμογή απαιτεί πλέον Σύνδεση με Google από εγκεκριμένο λογαριασμό πριν δείξει οποιοδήποτε δεδομένο.',
      'Τα δεδομένα διαβάζονται πλέον μέσω της επίσημης, αυθεντικοποιημένης Google Sheets API — όχι από δημόσιο endpoint.',
    ],
  },
];
const CURRENT_VERSION = CHANGELOG[CHANGELOG.length - 1].version;
const VERSION_SEEN_KEY = 'tg_last_seen_version';
const MILESTONE_KEY = 'tg_milestone_state_v1';

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

function changelogHtml() {
  return CHANGELOG.slice()
    .reverse()
    .map(
      (c) =>
        `<div class="changelog-entry"><div class="changelog-ver">v${c.version}<span class="changelog-date">${c.date}</span></div><ul>${c.notes
          .map((n) => `<li>${n}</li>`)
          .join('')}</ul></div>`
    )
    .join('');
}

function checkVersionUpdate() {
  const last = localStorage.getItem(VERSION_SEEN_KEY);
  localStorage.setItem(VERSION_SEEN_KEY, CURRENT_VERSION);
  if (last === null || last === CURRENT_VERSION) return [];
  return CHANGELOG.filter((c) => compareVersions(c.version, last) > 0).map((c) => ({
    icon: '🆕',
    text: `Νέα έκδοση v${c.version}: ${c.notes[0]}`,
  }));
}

// ---------- milestones ----------

const MILESTONE_TRACKERS = [
  {
    id: 'lifetime_corrections',
    label: 'Διορθώσεις (συνολικά)',
    icon: '✍️',
    thresholds: [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000],
    compute: (s) => s.overview.reduce((sum, r) => sum + r.totalCorrections, 0),
    format: fmtInt,
  },
  {
    id: 'lifetime_free_corrections',
    label: 'Διορθώσεις Free (συνολικά)',
    icon: '🆓',
    thresholds: [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000],
    compute: (s) => s.overview.reduce((sum, r) => sum + r.free, 0),
    format: fmtInt,
  },
  {
    id: 'lifetime_premium_corrections',
    label: 'Διορθώσεις Premium (συνολικά)',
    icon: '⭐',
    thresholds: [100, 500, 1000, 2500, 5000, 10000, 25000, 50000],
    compute: (s) => s.overview.reduce((sum, r) => sum + r.premium, 0),
    format: fmtInt,
  },
  {
    id: 'lifetime_cost',
    label: 'Κόστος (συνολικά)',
    icon: '💰',
    thresholds: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500],
    compute: (s) => s.overview.reduce((sum, r) => sum + r.cost, 0),
    format: fmtMoney,
  },
  {
    id: 'peak_active_users',
    label: 'Ενεργοί Χρήστες (ρεκόρ μήνα)',
    icon: '🚀',
    thresholds: [50, 100, 250, 500, 1000, 2500, 5000, 10000],
    compute: (s) => Math.max(0, ...s.overview.map((r) => r.activeUsers)),
    format: fmtInt,
  },
  {
    id: 'lifetime_purchases',
    label: 'Αγορές (συνολικά)',
    icon: '🛒',
    thresholds: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
    compute: (s) => s.funnel.reduce((sum, r) => sum + r.purchased, 0),
    format: fmtInt,
  },
  {
    id: 'countries_reached',
    label: 'Χώρες με χρήστες',
    icon: '🌍',
    thresholds: [5, 10, 25, 50, 75, 100, 150, 195],
    compute: (s) => s.countries.data.filter((c) => c.values.some((v) => v > 0)).length,
    format: fmtInt,
  },
  {
    id: 'best_day_corrections',
    label: 'Ρεκόρ ημέρας (διορθώσεις)',
    icon: '🏆',
    thresholds: [100, 250, 500, 750, 1000, 1500, 2000, 3000],
    compute: (s) => Math.max(0, ...s.daily.map((r) => r.corrections)),
    format: fmtInt,
  },
];

function checkMilestones(state) {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(MILESTONE_KEY) || 'null');
  } catch (e) {
    stored = null;
  }
  const isFirstRun = stored === null;
  const prevValues = stored || {};
  const newValues = {};
  const achievements = [];

  MILESTONE_TRACKERS.forEach((t) => {
    const current = t.compute(state);
    newValues[t.id] = current;
    if (!isFirstRun) {
      const prev = prevValues[t.id] || 0;
      t.thresholds.forEach((th) => {
        if (prev < th && current >= th) {
          achievements.push({ icon: t.icon, text: `${t.label}: ξεπεράσατε τα ${t.format(th)}! 🎉` });
        }
      });
    }
  });

  localStorage.setItem(MILESTONE_KEY, JSON.stringify(newValues));
  return achievements;
}

// ---------- auth (Sign in with Google) ----------

// Not secret: OAuth client IDs are meant to be public in client-side apps.
// What actually protects the data is (a) the Sheet being shared only with
// specific Google accounts, and (b) this allowlist as a second check.
const GOOGLE_CLIENT_ID = '__GOOGLE_CLIENT_ID__';
const ALLOWED_EMAILS = ['__ALLOWED_EMAIL__'];
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/userinfo.email';
const AUTH_TOKEN_KEY = 'tg_auth_token_v1';

let tokenClient = null;
let currentAccessToken = null;

function getStoredToken() {
  try {
    const raw = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj.token || !obj.expiresAt || Date.now() > obj.expiresAt - 60000) return null;
    return obj;
  } catch (e) {
    return null;
  }
}
function storeToken(token, expiresInSec, email) {
  localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify({ token, expiresAt: Date.now() + expiresInSec * 1000, email }));
}
function clearStoredToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

function showAuthGate(message) {
  document.getElementById('auth-gate').classList.remove('hidden');
  document.getElementById('auth-status').textContent = message || '';
}
function hideAuthGate() {
  document.getElementById('auth-gate').classList.add('hidden');
}

async function fetchGoogleEmail(token) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('userinfo failed');
  const info = await res.json();
  return info.email;
}

async function handleAuthCallback(resp) {
  if (resp.error) {
    showAuthGate('Η σύνδεση απέτυχε ή ακυρώθηκε. Δοκιμάστε ξανά.');
    return;
  }
  try {
    const email = await fetchGoogleEmail(resp.access_token);
    if (!ALLOWED_EMAILS.includes(email)) {
      showAuthGate(`Ο λογαριασμός ${email} δεν έχει πρόσβαση σε αυτή την εφαρμογή.`);
      return;
    }
    storeToken(resp.access_token, resp.expires_in, email);
    currentAccessToken = resp.access_token;
    hideAuthGate();
    startApp();
  } catch (e) {
    showAuthGate('Σφάλμα επαλήθευσης λογαριασμού. Δοκιμάστε ξανά.');
  }
}

function ensureTokenClient() {
  if (tokenClient || !window.google || !google.accounts) return tokenClient;
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: SHEETS_SCOPE,
    callback: handleAuthCallback,
  });
  return tokenClient;
}

function handleSignInClick() {
  const client = ensureTokenClient();
  if (!client) {
    showAuthGate('Φόρτωση Google…');
    setTimeout(handleSignInClick, 400);
    return;
  }
  client.requestAccessToken({ prompt: '' });
}

function handleSwitchAccountClick() {
  const client = ensureTokenClient();
  if (!client) return;
  client.requestAccessToken({ prompt: 'select_account' });
}

function tryAutoSignIn() {
  const stored = getStoredToken();
  if (stored) {
    currentAccessToken = stored.token;
    hideAuthGate();
    startApp();
    return;
  }
  showAuthGate();
}

// ---------- fetch & parse (Google Sheets API v4, authenticated) ----------

function num(x) {
  if (x === null || x === undefined || x === '') return 0;
  let s = String(x).trim();
  const isPct = s.endsWith('%');
  if (isPct) s = s.slice(0, -1);
  s = s.replace(/[,$\s]/g, '');
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return isPct ? n / 100 : n;
}

function cellAt(row, i) {
  const v = row[i];
  return v !== undefined && v !== '' ? v : null;
}

// Sheet date columns display like "2026-12" or "2026-8" (no leading zero) or
// "2026-12-16" — normalize to a zero-padded, lexically sortable key.
function dateSortKey(label) {
  return String(label)
    .split('-')
    .map((p) => p.padStart(2, '0'))
    .join('-');
}

function parseOverview(values) {
  return values
    .slice(1)
    .filter((r) => cellAt(r, 0))
    .map((r) => ({
      monthKey: dateSortKey(cellAt(r, 0)),
      monthLabel: cellAt(r, 0),
      totalCorrections: num(cellAt(r, 1)),
      free: num(cellAt(r, 2)),
      premium: num(cellAt(r, 3)),
      activeUsers: num(cellAt(r, 4)),
      activeDays: num(cellAt(r, 5)),
      avgPerUser: num(cellAt(r, 6)),
      inputTokens: num(cellAt(r, 7)),
      outputTokens: num(cellAt(r, 8)),
      cost: num(cellAt(r, 9)),
    }))
    .sort((a, b) => (a.monthKey < b.monthKey ? -1 : 1));
}

function parseFunnel(values) {
  return values
    .slice(1)
    .filter((r) => cellAt(r, 0))
    .map((r) => ({
      monthKey: dateSortKey(cellAt(r, 0)),
      monthLabel: cellAt(r, 0),
      paywallShown: num(cellAt(r, 1)),
      upgradeClicked: num(cellAt(r, 2)),
      checkoutReached: num(cellAt(r, 3)),
      purchased: num(cellAt(r, 4)),
      pctClicked: num(cellAt(r, 5)),
      pctReached: num(cellAt(r, 6)),
      pctPurchased: num(cellAt(r, 7)),
    }))
    .sort((a, b) => (a.monthKey < b.monthKey ? -1 : 1));
}

function parseDaily(values) {
  return values
    .slice(1)
    .filter((r) => cellAt(r, 0))
    .map((r) => ({
      dateKey: dateSortKey(cellAt(r, 0)),
      dateLabel: cellAt(r, 0),
      corrections: num(cellAt(r, 1)),
    }))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1));
}

function parseMonthlyByUser(values) {
  return values
    .slice(1)
    .filter((r) => cellAt(r, 1))
    .map((r) => ({
      monthKey: dateSortKey(cellAt(r, 0)),
      monthLabel: cellAt(r, 0),
      userId: cellAt(r, 1),
      plan: cellAt(r, 2),
      detections: num(cellAt(r, 3)),
      corrections: num(cellAt(r, 4)),
      inputTokens: num(cellAt(r, 5)),
      outputTokens: num(cellAt(r, 6)),
      cost: num(cellAt(r, 7)),
    }));
}

function parseYearlyByUser(values) {
  return values
    .slice(1)
    .filter((r) => cellAt(r, 1))
    .map((r) => ({
      year: cellAt(r, 0),
      userId: cellAt(r, 1),
      plan: cellAt(r, 2),
      freeDetections: num(cellAt(r, 3)),
      premiumDetections: num(cellAt(r, 4)),
      totalDetections: num(cellAt(r, 5)),
      corrections: num(cellAt(r, 6)),
      inputTokens: num(cellAt(r, 7)),
      outputTokens: num(cellAt(r, 8)),
      cost: num(cellAt(r, 9)),
    }));
}

function parseGeoSheet(values) {
  if (!values.length) return { months: [], data: [] };
  const header = values[0];
  const months = header.slice(1);
  const data = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const name = cellAt(row, 0);
    if (!name) continue;
    const vals = months.map((_, i) => num(cellAt(row, i + 1)));
    data.push({ name, values: vals });
  }
  return { months, data };
}

function buildState(raw) {
  return {
    overview: raw['Overview'] ? parseOverview(raw['Overview']) : [],
    daily: raw['Daily'] ? parseDaily(raw['Daily']) : [],
    funnel: raw['Funnel'] ? parseFunnel(raw['Funnel']) : [],
    monthlyByUser: raw['Monthly by User'] ? parseMonthlyByUser(raw['Monthly by User']) : [],
    yearlyByUser: raw['Yearly by User'] ? parseYearlyByUser(raw['Yearly by User']) : [],
    countries: raw['By Country'] ? parseGeoSheet(raw['By Country']) : { months: [], data: [] },
    languages: raw['By Language'] ? parseGeoSheet(raw['By Language']) : { months: [], data: [] },
  };
}

async function loadAll() {
  if (!currentAccessToken) throw new Error('NOT_AUTHENTICATED');
  const ranges = SHEETS.map((s) => `ranges=${encodeURIComponent(s)}`).join('&');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values:batchGet?${ranges}&valueRenderOption=FORMATTED_VALUE`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${currentAccessToken}` }, cache: 'no-store' });
  if (res.status === 401) {
    clearStoredToken();
    currentAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (res.status === 403) throw new Error('AUTH_FORBIDDEN');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const raw = {};
  const errors = [];
  SHEETS.forEach((name, i) => {
    const vr = json.valueRanges && json.valueRanges[i];
    if (vr && vr.values) raw[name] = vr.values;
    else {
      raw[name] = [];
      errors.push(`${name}: άδειο αποτέλεσμα`);
    }
  });
  return { state: buildState(raw), errors };
}

// ---------- cache ----------

function saveCache(state) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ state, ts: Date.now() }));
  } catch (e) {
    /* ignore quota errors */
  }
}
function loadCacheEntry() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// ---------- formatting ----------

function fmtInt(n) {
  return Math.round(n).toLocaleString('el-GR');
}
function fmtMoney(n) {
  const decimals = n < 1 ? 4 : 2;
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function fmtPct(n) {
  return (n * 100).toLocaleString('el-GR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
}
function shortId(id) {
  if (!id) return '—';
  return id.length > 14 ? id.slice(0, 8) + '…' + id.slice(-4) : id;
}
function deltaPct(curr, prev) {
  if (!prev) return null;
  return (curr - prev) / prev;
}

// ---------- chart helpers ----------

const charts = {};
function upsertChart(id, config) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(ctx, config);
}
function baseGrid() {
  return { color: 'rgba(255,255,255,0.06)', drawTicks: false };
}

// ---------- app state ----------

let STATE = null;
let usersPeriod = 'monthly'; // 'monthly' | 'yearly'
let usersPlanFilter = 'all';
let usersSortKey = 'corrections';
let usersVisibleCount = 20;
let geoType = 'country'; // 'country' | 'language'

// ---------- render: overview ----------

function renderOverview() {
  const rows = STATE.overview;
  const wrap = document.getElementById('overview-stats');
  const monthLabelEl = document.getElementById('overview-month-label');
  if (!rows.length) {
    wrap.innerHTML = '<div class="empty-state">Δεν βρέθηκαν δεδομένα.</div>';
    return;
  }
  const latest = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  monthLabelEl.textContent = `Μήνας: ${latest.monthLabel}`;

  const cards = [
    { label: 'Ενεργοί Χρήστες', value: fmtInt(latest.activeUsers), delta: deltaPct(latest.activeUsers, prev && prev.activeUsers) },
    { label: 'Σύνολο Διορθώσεων', value: fmtInt(latest.totalCorrections), delta: deltaPct(latest.totalCorrections, prev && prev.totalCorrections) },
    { label: 'Free Διορθώσεις', value: fmtInt(latest.free), sub: 'πλάνο Free' },
    { label: 'Premium Διορθώσεις', value: fmtInt(latest.premium), sub: 'πλάνο Premium' },
    { label: 'Μ.Ο. / Χρήστη', value: latest.avgPerUser.toLocaleString('el-GR', { maximumFractionDigits: 1 }) },
    { label: 'Κόστος (USD)', value: fmtMoney(latest.cost), delta: deltaPct(latest.cost, prev && prev.cost) },
  ];
  wrap.innerHTML = cards
    .map((c) => {
      let deltaHtml = '';
      if (c.delta != null && Number.isFinite(c.delta)) {
        const cls = c.delta >= 0 ? 'up' : 'down';
        const arrow = c.delta >= 0 ? '▲' : '▼';
        deltaHtml = `<span class="delta ${cls}">${arrow} ${fmtPct(Math.abs(c.delta))}</span>`;
      }
      return `<div class="stat-card"><div class="label">${c.label}</div><div class="value">${c.value}</div>${
        c.sub ? `<div class="sub">${c.sub}</div>` : ''
      }${deltaHtml}</div>`;
    })
    .join('');

  const labels = rows.map((r) => r.monthLabel);

  upsertChart('chart-active-users', {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Ενεργοί Χρήστες',
          data: rows.map((r) => r.activeUsers),
          borderColor: ACCENT,
          backgroundColor: 'rgba(45,212,191,0.15)',
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: ACCENT,
        },
      ],
    },
    options: chartOptions(),
  });

  upsertChart('chart-corrections', {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Free', data: rows.map((r) => r.free), backgroundColor: FREE_COLOR, stack: 's' },
        { label: 'Premium', data: rows.map((r) => r.premium), backgroundColor: PREMIUM_COLOR, stack: 's' },
      ],
    },
    options: chartOptions(true),
  });

  upsertChart('chart-cost', {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Κόστος (USD)',
          data: rows.map((r) => r.cost),
          borderColor: BLUE,
          backgroundColor: 'rgba(59,130,246,0.15)',
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: BLUE,
        },
      ],
    },
    options: chartOptions(),
  });

  const tbody = document.querySelector('#overview-table tbody');
  tbody.innerHTML = rows
    .slice()
    .reverse()
    .map(
      (r) =>
        `<tr><td>${r.monthLabel}</td><td>${fmtInt(r.activeUsers)}</td><td>${fmtInt(r.totalCorrections)}</td><td>${fmtInt(
          r.free
        )}</td><td>${fmtInt(r.premium)}</td><td>${fmtMoney(r.cost)}</td></tr>`
    )
    .join('');
}

function chartOptions(stacked) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: stacked === true, labels: { color: '#93a1bd', boxWidth: 12, font: { size: 11 } } },
      tooltip: { backgroundColor: '#1e2a44', titleColor: '#e8edf7', bodyColor: '#e8edf7', borderColor: '#233047', borderWidth: 1 },
    },
    scales: {
      x: { stacked: !!stacked, ticks: { color: '#93a1bd', font: { size: 10 }, maxRotation: 0, autoSkip: true }, grid: { display: false } },
      y: { stacked: !!stacked, ticks: { color: '#93a1bd', font: { size: 10 } }, grid: baseGrid() },
    },
  };
}

// ---------- render: daily ----------

function renderDaily() {
  const rows = STATE.daily;
  const statsWrap = document.getElementById('daily-stats');
  if (!rows.length) {
    statsWrap.innerHTML = '<div class="empty-state">Δεν βρέθηκαν δεδομένα.</div>';
    return;
  }
  const last = rows[rows.length - 1];
  const last7 = rows.slice(-7);
  const last30 = rows.slice(-30);
  const avg7 = last7.reduce((s, r) => s + r.corrections, 0) / last7.length;
  const total30 = last30.reduce((s, r) => s + r.corrections, 0);

  statsWrap.innerHTML = [
    { label: `Τελευταία ημέρα (${last.dateLabel})`, value: fmtInt(last.corrections) },
    { label: 'Μ.Ο. 7 ημερών', value: fmtInt(avg7) },
    { label: 'Σύνολο 30 ημερών', value: fmtInt(total30), full: true },
  ]
    .map((c) => `<div class="stat-card" style="${c.full ? 'grid-column: span 2;' : ''}"><div class="label">${c.label}</div><div class="value">${c.value}</div></div>`)
    .join('');

  upsertChart('chart-daily', {
    type: 'line',
    data: {
      labels: rows.map((r) => r.dateLabel),
      datasets: [
        {
          label: 'Διορθώσεις',
          data: rows.map((r) => r.corrections),
          borderColor: ACCENT,
          backgroundColor: 'rgba(45,212,191,0.12)',
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
      ],
    },
    options: chartOptions(),
  });

  const tbody = document.querySelector('#daily-table tbody');
  tbody.innerHTML = rows
    .slice()
    .reverse()
    .map((r) => `<tr><td>${r.dateLabel}</td><td>${fmtInt(r.corrections)}</td></tr>`)
    .join('');
}

// ---------- render: users ----------

function getAvailableUserPeriods() {
  if (usersPeriod === 'monthly') {
    const map = new Map();
    STATE.monthlyByUser.forEach((r) => map.set(r.monthKey, r.monthLabel));
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)); // desc
  }
  const set = new Set(STATE.yearlyByUser.map((r) => r.year));
  return [...set].sort((a, b) => b - a).map((y) => [y, String(y)]);
}

function renderUsersControls() {
  const select = document.getElementById('users-period-select');
  const periods = getAvailableUserPeriods();
  const prevVal = select.value;
  select.innerHTML = periods.map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
  if (periods.some(([k]) => String(k) === prevVal)) select.value = prevVal;
}

function renderUsers() {
  renderUsersControls();
  const select = document.getElementById('users-period-select');
  const selected = select.value;
  usersVisibleCount = usersVisibleCount || 20;

  let list;
  let totalLabel;
  if (usersPeriod === 'monthly') {
    list = STATE.monthlyByUser.filter((r) => String(r.monthKey) === String(selected));
    totalLabel = 'χρήστες τον μήνα';
  } else {
    list = STATE.yearlyByUser.filter((r) => String(r.year) === String(selected));
    totalLabel = 'χρήστες το έτος';
  }

  if (usersPlanFilter !== 'all') list = list.filter((r) => r.plan === usersPlanFilter);

  const getMetric = (r, key) => {
    if (key === 'detections') return usersPeriod === 'yearly' ? r.totalDetections : r.detections;
    if (key === 'cost') return r.cost;
    return r.corrections;
  };
  list = list.slice().sort((a, b) => getMetric(b, usersSortKey) - getMetric(a, usersSortKey));

  const statsWrap = document.getElementById('users-stats');
  const freeCount = list.filter((r) => r.plan === 'Free').length;
  const premiumCount = list.filter((r) => r.plan === 'Premium').length;
  const totalCorr = list.reduce((s, r) => s + r.corrections, 0);
  statsWrap.innerHTML = [
    { label: 'Σύνολο', value: fmtInt(list.length), sub: totalLabel },
    { label: 'Free / Premium', value: `${fmtInt(freeCount)} / ${fmtInt(premiumCount)}` },
    { label: 'Σύνολο Διορθώσεων', value: fmtInt(totalCorr), full: true },
  ]
    .map((c) => `<div class="stat-card" style="${c.full ? 'grid-column: span 2;' : ''}"><div class="label">${c.label}</div><div class="value">${c.value}</div>${c.sub ? `<div class="sub">${c.sub}</div>` : ''}</div>`)
    .join('');

  const listEl = document.getElementById('users-list');
  const visible = list.slice(0, usersVisibleCount);
  if (!visible.length) {
    listEl.innerHTML = '<div class="empty-state">Δεν βρέθηκαν χρήστες για αυτά τα φίλτρα.</div>';
  } else {
    listEl.innerHTML = visible
      .map((r) => {
        const detections = usersPeriod === 'yearly' ? r.totalDetections : r.detections;
        return `<div class="user-row">
          <div>
            <div class="uid">${shortId(r.userId)}</div>
            <span class="plan-badge ${r.plan}">${r.plan}</span>
          </div>
          <div class="metrics">
            <div class="m"><b>${fmtInt(detections)}</b><span>Ανιχνεύσεις</span></div>
            <div class="m"><b>${fmtInt(r.corrections)}</b><span>Διορθώσεις</span></div>
            <div class="m"><b>${fmtMoney(r.cost)}</b><span>Κόστος</span></div>
          </div>
        </div>`;
      })
      .join('');
  }
  const loadMoreBtn = document.getElementById('users-load-more');
  loadMoreBtn.classList.toggle('hidden', list.length <= usersVisibleCount);
}

// ---------- render: geo ----------

function renderGeo() {
  const dataset = geoType === 'country' ? STATE.countries : STATE.languages;
  const monthSelect = document.getElementById('geo-month-select');
  const titleEl = document.getElementById('geo-chart-title');
  titleEl.textContent = geoType === 'country' ? 'Top χώρες' : 'Κατανομή γλωσσών';

  const prevVal = monthSelect.value;
  monthSelect.innerHTML = dataset.months.map((m, i) => `<option value="${i}">${m}</option>`).join('');
  if (dataset.months[prevVal] !== undefined) monthSelect.value = prevVal;
  const idx = Number(monthSelect.value) || 0;

  if (!dataset.data.length) {
    document.getElementById('chart-geo').parentElement.innerHTML = '<div class="empty-state">Δεν βρέθηκαν δεδομένα.</div>';
    document.querySelector('#geo-table thead tr').innerHTML = '<th></th><th>Σύνολο</th>';
    document.querySelector('#geo-table tbody').innerHTML = '';
    return;
  }

  const sorted = dataset.data.slice().sort((a, b) => (b.values[idx] || 0) - (a.values[idx] || 0));
  const top = sorted.slice(0, 12).filter((d) => d.values[idx] > 0);

  upsertChart('chart-geo', {
    type: 'bar',
    data: {
      labels: top.map((d) => d.name),
      datasets: [{ label: 'Σύνολο', data: top.map((d) => d.values[idx]), backgroundColor: ACCENT, borderRadius: 4 }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1e2a44', titleColor: '#e8edf7', bodyColor: '#e8edf7' } },
      scales: {
        x: { ticks: { color: '#93a1bd', font: { size: 10 } }, grid: baseGrid() },
        y: { ticks: { color: '#e8edf7', font: { size: 11 } }, grid: { display: false } },
      },
    },
  });

  const head = geoType === 'country' ? 'Χώρα' : 'Γλώσσα';
  document.querySelector('#geo-table thead tr').innerHTML = `<th>${head}</th><th>Σύνολο</th>`;
  document.querySelector('#geo-table tbody').innerHTML = sorted
    .filter((d) => d.values[idx] > 0)
    .map((d) => `<tr><td>${d.name}</td><td>${fmtInt(d.values[idx])}</td></tr>`)
    .join('');
}

// ---------- render: funnel ----------

function renderFunnel() {
  const rows = STATE.funnel;
  const select = document.getElementById('funnel-month-select');
  if (!rows.length) {
    document.getElementById('funnel-stages').innerHTML = '<div class="empty-state">Δεν βρέθηκαν δεδομένα.</div>';
    return;
  }
  const prevVal = select.value;
  const desc = rows.slice().reverse();
  select.innerHTML = desc.map((r) => `<option value="${r.monthKey}">${r.monthLabel}</option>`).join('');
  if (desc.some((r) => String(r.monthKey) === prevVal)) select.value = prevVal;

  const selected = desc.find((r) => String(r.monthKey) === select.value) || desc[0];
  const stages = [
    { label: 'Paywall εμφανίστηκε', value: selected.paywallShown, color: '#475569' },
    { label: 'Upgrade click', value: selected.upgradeClicked, color: FREE_COLOR, conv: selected.pctClicked },
    { label: 'Checkout', value: selected.checkoutReached, color: '#a78bfa', conv: selected.pctReached },
    { label: 'Αγορά', value: selected.purchased, color: ACCENT, conv: selected.pctPurchased },
  ];
  const max = Math.max(1, stages[0].value);
  document.getElementById('funnel-stages').innerHTML = stages
    .map((s) => {
      const widthPct = Math.max(6, (s.value / max) * 100);
      return `<div class="funnel-stage">
        <div class="funnel-label-row"><span>${s.label}</span><span>${fmtInt(s.value)}</span></div>
        <div class="funnel-bar-wrap"><div class="funnel-bar" style="width:${widthPct}%;background:${s.color}">${fmtInt(s.value)}</div></div>
        ${s.conv != null ? `<div class="funnel-conv">μετατροπή: ${fmtPct(s.conv)}</div>` : ''}
      </div>`;
    })
    .join('');

  upsertChart('chart-funnel-trend', {
    type: 'bar',
    data: {
      labels: rows.map((r) => r.monthLabel),
      datasets: [{ label: 'Αγορές', data: rows.map((r) => r.purchased), backgroundColor: ACCENT, borderRadius: 4 }],
    },
    options: chartOptions(),
  });

  document.querySelector('#funnel-table tbody').innerHTML = desc
    .map(
      (r) =>
        `<tr><td>${r.monthLabel}</td><td>${fmtInt(r.paywallShown)}</td><td>${fmtInt(r.upgradeClicked)}</td><td>${fmtInt(
          r.checkoutReached
        )}</td><td>${fmtInt(r.purchased)}</td></tr>`
    )
    .join('');
}

// ---------- render all ----------

function renderAll() {
  if (!STATE) return;
  renderOverview();
  renderDaily();
  renderUsers();
  renderGeo();
  renderFunnel();
}

// ---------- navigation ----------

function setupNav() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`view-${btn.dataset.view}`).classList.add('active');
    });
  });
}

function setupUsersControls() {
  document.querySelectorAll('#users-period-toggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#users-period-toggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      usersPeriod = btn.dataset.period;
      usersVisibleCount = 20;
      document.getElementById('users-period-select').value = '';
      renderUsers();
    });
  });
  document.getElementById('users-period-select').addEventListener('change', () => {
    usersVisibleCount = 20;
    renderUsers();
  });
  document.getElementById('users-sort-select').addEventListener('change', (e) => {
    usersSortKey = e.target.value;
    renderUsers();
  });
  document.querySelectorAll('#users-plan-filter .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#users-plan-filter .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      usersPlanFilter = chip.dataset.plan;
      usersVisibleCount = 20;
      renderUsers();
    });
  });
  document.getElementById('users-load-more').addEventListener('click', () => {
    usersVisibleCount += 20;
    renderUsers();
  });
}

function setupGeoControls() {
  document.querySelectorAll('#geo-type-toggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#geo-type-toggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      geoType = btn.dataset.geo;
      document.getElementById('geo-month-select').value = '';
      renderGeo();
    });
  });
  document.getElementById('geo-month-select').addEventListener('change', renderGeo);
}

function setupFunnelControls() {
  document.getElementById('funnel-month-select').addEventListener('change', renderFunnel);
}

// ---------- toast / offline / refresh ----------

// ---------- bottom sheet ----------

function openSheet(title, html) {
  document.getElementById('sheet-title').textContent = title;
  document.getElementById('sheet-body').innerHTML = html;
  const backdrop = document.getElementById('sheet-backdrop');
  const sheet = document.getElementById('whats-new-sheet');
  backdrop.classList.remove('hidden');
  sheet.classList.remove('hidden');
  requestAnimationFrame(() => {
    backdrop.classList.add('show');
    sheet.classList.add('show');
  });
}
function closeSheet() {
  const backdrop = document.getElementById('sheet-backdrop');
  const sheet = document.getElementById('whats-new-sheet');
  backdrop.classList.remove('show');
  sheet.classList.remove('show');
  setTimeout(() => {
    backdrop.classList.add('hidden');
    sheet.classList.add('hidden');
  }, 280);
}

// ---------- notifications ----------

function achievementsHtml(items) {
  return `<div class="achv-list">${items
    .map((i) => `<div class="achv-item"><span class="achv-icon">${i.icon}</span><span>${i.text}</span></div>`)
    .join('')}</div>`;
}

function updateNotifIcon() {
  const btn = document.getElementById('notif-btn');
  if (!('Notification' in window)) {
    btn.classList.add('hidden');
    return;
  }
  btn.classList.toggle('notif-on', Notification.permission === 'granted');
}

async function handleNotifClick() {
  if (!('Notification' in window)) {
    toast('Οι ειδοποιήσεις δεν υποστηρίζονται σε αυτή τη συσκευή');
    return;
  }
  if (Notification.permission === 'granted') {
    toast('Οι ειδοποιήσεις είναι ήδη ενεργές');
    return;
  }
  if (Notification.permission === 'denied') {
    toast('Έχετε αποκλείσει τις ειδοποιήσεις — ενεργοποιήστε τις από τις ρυθμίσεις του browser');
    return;
  }
  const perm = await Notification.requestPermission();
  updateNotifIcon();
  toast(perm === 'granted' ? 'Οι ειδοποιήσεις ενεργοποιήθηκαν ✅' : 'Οι ειδοποιήσεις απορρίφθηκαν');
}

async function sendSystemNotification(items) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const title = items.length === 1 ? 'TypoGuard Stats' : `TypoGuard Stats — ${items.length} νέα`;
  const body = items.map((i) => `${i.icon} ${i.text}`).join('\n');
  const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'tg-stats-update', renotify: true };
  try {
    const reg = ('serviceWorker' in navigator) ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch (e) {
    console.warn('Αποτυχία ειδοποίησης:', e);
  }
}

function runNotifications(state) {
  const items = [...checkVersionUpdate(), ...checkMilestones(state)];
  if (!items.length) return;
  openSheet(items.length === 1 ? 'Νέα ενημέρωση' : `${items.length} νέες ενημερώσεις`, achievementsHtml(items));
  sendSystemNotification(items);
}

function toast(msg, ms = 2400) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), ms);
}

function updateOfflineBanner() {
  document.getElementById('offline-banner').classList.toggle('hidden', navigator.onLine);
}

function setUpdatedLabel(ts, fromCache) {
  const d = new Date(ts);
  const text = d.toLocaleString('el-GR', { dateStyle: 'short', timeStyle: 'short' });
  document.getElementById('updated-label').textContent = fromCache ? `Ενημέρωση (cache): ${text}` : `Ενημερώθηκε: ${text}`;
}

async function refreshData(manual) {
  const btn = document.getElementById('refresh-btn');
  btn.classList.add('spinning');
  try {
    const { state, errors } = await loadAll();
    STATE = state;
    renderAll();
    saveCache(state);
    setUpdatedLabel(Date.now(), false);
    runNotifications(state);
    if (errors.length) {
      toast(`Μερική ενημέρωση — ${errors.length} σφάλμα/τα`);
      console.warn('Sheet load errors:', errors);
    } else if (manual) {
      toast('Ενημερώθηκε');
    }
  } catch (e) {
    console.error(e);
    if (e.message === 'AUTH_EXPIRED' || e.message === 'NOT_AUTHENTICATED') {
      showAuthGate('Η σύνδεση έληξε — συνδεθείτε ξανά.');
    } else if (e.message === 'AUTH_FORBIDDEN') {
      showAuthGate('Αυτός ο λογαριασμός δεν έχει πρόσβαση στο Google Sheet.');
    } else if (manual) {
      toast('Αποτυχία ανανέωσης — ελέγξτε τη σύνδεση');
    }
  } finally {
    btn.classList.remove('spinning');
  }
}

// ---------- init ----------

function startApp() {
  const cached = loadCacheEntry();
  if (cached && cached.state) {
    STATE = cached.state;
    renderAll();
    setUpdatedLabel(cached.ts, true);
  }
  refreshData(false);
}

function init() {
  document.getElementById('source-link').href = SHEET_URL;
  document.getElementById('version-badge').textContent = `v${CURRENT_VERSION}`;
  document.getElementById('version-badge').addEventListener('click', () => openSheet('Ιστορικό εκδόσεων', changelogHtml()));
  document.getElementById('sheet-close').addEventListener('click', closeSheet);
  document.getElementById('sheet-backdrop').addEventListener('click', closeSheet);
  document.getElementById('notif-btn').addEventListener('click', handleNotifClick);
  document.getElementById('google-signin-btn').addEventListener('click', handleSignInClick);
  document.getElementById('google-switch-btn').addEventListener('click', handleSwitchAccountClick);
  updateNotifIcon();
  setupNav();
  setupUsersControls();
  setupGeoControls();
  setupFunnelControls();
  updateOfflineBanner();
  window.addEventListener('online', updateOfflineBanner);
  window.addEventListener('offline', updateOfflineBanner);
  document.getElementById('refresh-btn').addEventListener('click', () => refreshData(true));

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  tryAutoSignIn();
}

document.addEventListener('DOMContentLoaded', init);
