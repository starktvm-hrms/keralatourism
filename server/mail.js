// Sends mail over SMTP with TLS (Gmail: smtp.gmail.com port 465, app password) using only Node's own modules.
// Settings come from the environment: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM.
'use strict';
const tls = require('node:tls');
const crypto = require('node:crypto');

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const wrap76 = (b) => b.replace(/.{1,76}/g, '$&\r\n');
const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const addr = (s) => { const m = String(s).match(/<([^>]+)>/); return (m ? m[1] : String(s)).trim(); };

function configured() { return !!(process.env.SMTP_USER && process.env.SMTP_PASS); }

// MIME: multipart/related( multipart/alternative(text, html), inline images )
function buildMessage({ from, to, subject, text, html, inline = [] }) {
  const R = 'R' + crypto.randomBytes(8).toString('hex'), A = 'A' + crypto.randomBytes(8).toString('hex');
  const headers = [
    `From: ${from}`, `To: ${to.join(', ')}`, `Subject: ${encodeHeader(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@kt-dashboard>`, 'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${R}"`, '', '',
  ].join('\r\n');
  let body = `--${R}\r\nContent-Type: multipart/alternative; boundary="${A}"\r\n\r\n`;
  body += `--${A}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(text))}\r\n`;
  body += `--${A}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(html))}\r\n--${A}--\r\n`;
  for (const f of inline) {
    body += `--${R}\r\nContent-Type: ${f.type}; name="${f.name}"\r\nContent-Transfer-Encoding: base64\r\nContent-ID: <${f.cid}>\r\n` +
      `Content-Disposition: inline; filename="${f.name}"\r\n\r\n${wrap76(f.data.toString('base64'))}\r\n`;
  }
  return headers + body + `--${R}--\r\n`;
}

function smtp({ host, port, user, pass, insecure }, { from, to, message }) {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host, port, servername: host, rejectUnauthorized: !insecure });
    let buf = '', waiting = null, done = false;
    const fail = (e) => { if (done) return; done = true; try { sock.destroy(); } catch (x) {} reject(e instanceof Error ? e : new Error(String(e))); };
    sock.setTimeout(45000, () => fail('The mail server did not answer in time'));
    sock.on('error', (e) => fail(e.code === 'ENOTFOUND' ? `Mail server ${host} not found` : e.message));
    sock.on('data', (d) => {
      buf += d.toString('utf8');
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (/^\d{3}([ ]|$)/.test(line) && waiting) { const w = waiting; waiting = null; w(line); }
      }
    });
    const read = () => new Promise((r) => { waiting = r; });
    const cmd = async (c, ok, label) => {
      if (c != null) sock.write(c + '\r\n');
      const l = await read();
      if (!ok.includes(Number(l.slice(0, 3)))) throw new Error(`${label || c || 'Connection'}: ${l.replace(/^\d{3}[- ]/, '')}`);
      return l;
    };
    (async () => {
      await cmd(null, [220]);
      await cmd('EHLO kt-dashboard', [250]);
      await cmd('AUTH LOGIN', [334]);
      await cmd(b64(user), [334], 'Sign-in (address)');
      await cmd(b64(pass), [235], 'Sign-in');
      await cmd(`MAIL FROM:<${addr(from)}>`, [250]);
      for (const t of to) await cmd(`RCPT TO:<${addr(t)}>`, [250, 251], `Recipient ${t}`);
      await cmd('DATA', [354]);
      await cmd(message.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..') + '\r\n.', [250], 'Sending the message');
      sock.write('QUIT\r\n'); sock.end(); done = true; resolve();
    })().catch(fail);
  });
}

async function send({ to, subject, text, html, inline }) {
  if (!configured()) throw new Error('Email is not set up on the server (SMTP_USER and SMTP_PASS)');
  const user = process.env.SMTP_USER, from = process.env.MAIL_FROM || user;
  const message = buildMessage({ from, to, subject, text, html, inline });
  await smtp({
    host: process.env.SMTP_HOST || 'smtp.gmail.com', port: Number(process.env.SMTP_PORT || 465),
    user, pass: process.env.SMTP_PASS.replace(/\s+/g, ''), // Google shows app passwords with spaces; they are not part of it
    insecure: process.env.SMTP_TLS_INSECURE === '1', // local tests only
  }, { from, to, message });
}

module.exports = { configured, send, buildMessage };
