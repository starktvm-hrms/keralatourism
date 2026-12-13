// The "Follower growth · last 3 months" card (Facebook, Instagram, Twitter) for email:
// its data from the stored counts, the same layout as the dashboard tab as HTML,
// a PNG of it through Playwright/Chromium when that is installed, and plain-text and HTML email bodies.
'use strict';

const PLATS = ['facebook', 'instagram', 'x'];
const PNAME = { facebook: 'Facebook', instagram: 'Instagram', x: 'Twitter' };
const ICON = {
  facebook: '<path d="M13.5 21v-7h2.4l.4-3h-2.8V9.2c0-.9.3-1.5 1.5-1.5h1.4V5.1c-.3 0-1.1-.1-2.1-.1-2.1 0-3.6 1.3-3.6 3.7V11H8.3v3h2.4v7z" fill="currentColor"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/>',
  x: '<path d="M22 5.8c-.7.3-1.5.5-2.3.6.8-.5 1.5-1.3 1.8-2.2-.8.5-1.6.8-2.6 1-1.5-1.6-4.1-1.7-5.7-.2-1 1-1.5 2.4-1.2 3.8-3.3-.2-6.3-1.7-8.4-4.3-1.1 1.9-.5 4.3 1.3 5.5-.7 0-1.3-.2-1.9-.5 0 2 1.4 3.7 3.3 4.1-.6.2-1.2.2-1.9.1.5 1.7 2.1 2.8 3.8 2.9-1.7 1.3-3.8 1.9-6 1.7 1.9 1.2 4.1 1.8 6.3 1.8 7.6 0 11.9-6.4 11.7-12.2.8-.6 1.5-1.3 2-2.1z" fill="currentColor"/>',
};
const IN = new Intl.NumberFormat('en-IN');
const fmtN = (v) => (v == null ? '—' : IN.format(v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (k) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const addMonths = (k, n) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

// Last recorded count in each month, per platform, for the first own account.
function recentData(accounts, snapshots, count = 3) {
  const acct = accounts.find((a) => a.group === 'own');
  if (!acct) return null;
  const plats = PLATS.map((p) => {
    const m = new Map();
    for (const s of snapshots.filter((x) => x.a === acct.id && x.p === p).sort((x, y) => x.d.localeCompare(y.d))) m.set(s.d.slice(0, 7), s.f);
    return { p, m };
  }).filter((x) => x.m.size);
  const all = [...new Set(plats.flatMap((x) => [...x.m.keys()]))].sort();
  if (!all.length) return null;
  const months = Array.from({ length: count }, (_, i) => addMonths(all[all.length - 1], -i)); // newest first
  const cols = plats.map(({ p, m }) => {
    const keys = [...m.keys()];
    return { p, name: PNAME[p], rows: months.map((k) => {
      const v = m.get(k); let pct = null;
      if (v != null) { const i = keys.indexOf(k); const pv = i > 0 ? m.get(keys[i - 1]) : null; if (pv) pct = ((v - pv) / pv) * 100; }
      return { k, label: monthName(k), v, pct };
    }) };
  });
  const label = `${monthName(months[months.length - 1]).split(' ')[0]} – ${monthName(months[0])}`;
  return { acct: acct.name, months, label, cols };
}

// Same look as the dashboard's "Last 3 months" tab, light theme, self-contained.
const CSS = `
body { margin: 0; background: #fff; font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #222; }
.kt-q2 { width: 1100px; background: #fff; border: 1px solid #e4e1da; border-radius: 8px; overflow: hidden; }
.kt-q2-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 48px; padding: 64px 40px 28px; }
.kt-q2-col { position: relative; display: flex; flex-direction: column; }
.kt-q2-shaft { position: absolute; right: 22px; top: -14px; bottom: 96px; width: 20px; background: #e06666; }
.kt-q2-head { position: absolute; right: 11px; top: -44px; width: 42px; height: 30px; color: #e06666; }
.kt-q2-rows { position: relative; display: flex; flex-direction: column; gap: 18px; padding-right: 20px; }
.kt-q2-row { position: relative; height: 64px; display: flex; align-items: center; }
.kt-q2-pill { position: absolute; left: 30px; right: 0; top: 5px; bottom: 5px; background: #ededed; color: #222; border-radius: 10px; box-shadow: 0 3px 6px rgba(0,0,0,.18); display: flex; align-items: center; padding-left: 112px; font-size: 20px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.kt-q2-chip { position: relative; z-index: 1; width: 112px; height: 64px; background: #000; color: #fff; border-radius: 8px; box-shadow: 0 3px 6px rgba(0,0,0,.35); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-weight: 700; }
.kt-q2-month { font-size: 16px; white-space: nowrap; }
.kt-q2-pct { font-size: 15px; display: flex; align-items: center; gap: 5px; min-height: 1.2em; }
.kt-q2-tri { width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; }
.kt-q2-tri.up { border-bottom: 11px solid #2ecc40; }
.kt-q2-tri.down { border-top: 11px solid #e53935; }
.kt-q2-icon { margin: 30px auto 0; width: 66px; height: 66px; border-radius: 50%; background: #6aa84f; color: #fff; display: flex; align-items: center; justify-content: center; }
.kt-q2-icon svg { width: 36px; height: 36px; }
.kt-q2-banner { background: #6aa84f; color: #fff; padding: 18px 28px 20px; }
.kt-q2-banner .b1 { display: block; text-transform: uppercase; font-size: 26px; font-weight: 500; line-height: 1.1; }
.kt-q2-banner .b2 { display: block; text-transform: uppercase; font-size: 38px; font-weight: 800; line-height: 1.1; }
`;

function cardHtml(d) {
  const cols = d.cols.map((c) => {
    const rows = c.rows.map((r) => {
      const pct = r.pct == null ? (r.v == null ? 'no data' : '') : `<span class="kt-q2-tri ${r.pct < 0 ? 'down' : 'up'}"></span>${Math.abs(r.pct).toFixed(2)}%`;
      return `<div class="kt-q2-row"><div class="kt-q2-pill">${fmtN(r.v)}</div><div class="kt-q2-chip"><span class="kt-q2-month">${esc(r.label)}</span><span class="kt-q2-pct">${pct}</span></div></div>`;
    }).join('');
    return `<div class="kt-q2-col"><div class="kt-q2-shaft"></div><svg class="kt-q2-head" viewBox="0 0 42 30"><path d="M21 0 L42 30 H0 Z" fill="currentColor"/></svg>` +
      `<div class="kt-q2-rows">${rows}</div><span class="kt-q2-icon"><svg viewBox="0 0 24 24">${ICON[c.p]}</svg></span></div>`;
  }).join('');
  return `<div class="kt-q2-cols">${cols}</div><div class="kt-q2-banner"><span class="b1">Follower</span><span class="b2">Growth</span></div>`;
}
const cardPage = (d) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="kt-q2" id="card">${cardHtml(d)}</div></body></html>`;

// PNG of the card; null when Playwright/Chromium is not installed on this server.
async function renderPng(d) {
  let pw;
  try { pw = require('playwright'); } catch (e) { return null; }
  const args = ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'];
  let browser;
  try { browser = await pw.chromium.launch({ args }); } // Playwright's own Chromium
  catch (e1) {
    try { browser = await pw.chromium.launch({ channel: 'chrome', args }); } // Google Chrome installed on the server
    catch (e2) { throw new Error(`Chromium: ${e1.message.split('\n')[0]} / Chrome: ${e2.message.split('\n')[0]}`); }
  }
  try {
    const page = await browser.newPage({ viewport: { width: 1140, height: 800 }, deviceScaleFactor: 2 });
    await page.setContent(cardPage(d), { waitUntil: 'load' });
    return await page.locator('#card').screenshot({ type: 'png' });
  } finally { await browser.close(); }
}

const pctText = (r) => (r.pct == null ? (r.v == null ? 'no data' : '') : `${r.pct < 0 ? '▼' : '▲'} ${Math.abs(r.pct).toFixed(2)}%`);

function cardText(d, intro = '') {
  const lines = [...(intro ? [intro, ''] : []), `${d.acct} — follower growth, ${d.label}`, ''];
  for (const c of d.cols) {
    lines.push(c.name);
    for (const r of c.rows) lines.push(`  ${r.label}: ${fmtN(r.v)} ${pctText(r)}`.trimEnd());
    lines.push('');
  }
  lines.push('Each month shows the last recorded count in that month and its change from the previous month.', 'Sent by the Kerala Tourism social dashboard · https://kt.starkpeople.in');
  return lines.join('\n');
}

function emailHtml(d, cid, intro = '') {
  const th = 'style="text-align:left;padding:6px 10px;border-bottom:2px solid #6aa84f;font-weight:600"';
  const td = 'style="padding:6px 10px;border-bottom:1px solid #e4e1da;white-space:nowrap"';
  const head = `<tr><th ${th}>Month</th>${d.cols.map((c) => `<th ${th}>${esc(c.name)}</th>`).join('')}</tr>`;
  const rows = d.months.map((k, i) => `<tr><td ${td}><b>${esc(monthName(k))}</b></td>${d.cols.map((c) => {
    const r = c.rows[i], color = r.pct == null ? '#888' : r.pct < 0 ? '#c62828' : '#2e7d32';
    return `<td ${td}>${fmtN(r.v)} <span style="color:${color};font-size:13px">${esc(pctText(r))}</span></td>`;
  }).join('')}</tr>`).join('');
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#222;max-width:1100px">
${intro ? `<p style="font-size:15px;line-height:1.5;margin:0 0 16px;white-space:pre-wrap">${esc(intro)}</p>` : ''}
<p style="font-size:16px;margin:0 0 12px"><b>${esc(d.acct)}</b> — follower growth, ${esc(d.label)}</p>
${cid ? `<img src="cid:${cid}" width="1100" alt="Follower growth card" style="display:block;width:100%;max-width:1100px;height:auto;border:0">` : ''}
${cid ? '' : `<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:16px;font-size:14px">${head}${rows}</table>`}
<p style="color:#777;font-size:12px;margin-top:16px">Each month shows the last recorded count in that month and its change from the previous month.<br>Sent by the Kerala Tourism social dashboard · <a href="https://kt.starkpeople.in" style="color:#777">kt.starkpeople.in</a></p>
</div>`;
}

module.exports = { recentData, cardPage, renderPng, cardText, emailHtml };
