import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import express from 'express';
import DysmsSdk, * as DysmsApi from '@alicloud/dysmsapi20170525';
import * as OpenApiModule from '@alicloud/openapi-client';
import CredentialSdk from '@alicloud/credentials';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = resolve(projectRoot, process.env.AUTH_DB_PATH || 'data/mi-chao-auth.sqlite');
mkdirSync(dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    verified_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS otp_codes (
    phone TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('register', 'login')),
    code_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (phone, purpose)
  );
  CREATE TABLE IF NOT EXISTS rate_limits (
    key_hash TEXT PRIMARY KEY,
    window_started_at INTEGER NOT NULL,
    request_count INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS otp_expiry_idx ON otp_codes(expires_at);
`);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
app.use(express.json({ limit: '8kb', type: 'application/json' }));
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) {
        return res.status(403).json({ message: '请求来源无效。' });
      }
    } catch {
      return res.status(403).json({ message: '请求来源无效。' });
    }
  }
  if (req.get('sec-fetch-site') === 'cross-site') {
    return res.status(403).json({ message: '请求来源无效。' });
  }
  next();
});

const statements = {
  userByPhone: db.prepare('SELECT id, phone, created_at, verified_at FROM users WHERE phone = ?'),
  userById: db.prepare('SELECT id, phone, created_at, verified_at FROM users WHERE id = ?'),
  insertUser: db.prepare('INSERT INTO users (phone, created_at, verified_at) VALUES (?, ?, ?)'),
  otpByKey: db.prepare('SELECT code_hash, created_at, expires_at, attempts FROM otp_codes WHERE phone = ? AND purpose = ?'),
  insertOtp: db.prepare(`
    INSERT INTO otp_codes (phone, purpose, code_hash, created_at, expires_at, attempts)
    VALUES (?, ?, ?, ?, ?, 0)
    ON CONFLICT(phone, purpose) DO UPDATE SET
      code_hash = excluded.code_hash,
      created_at = excluded.created_at,
      expires_at = excluded.expires_at,
      attempts = 0
  `),
  updateOtpAttempts: db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ? AND purpose = ?'),
  deleteOtp: db.prepare('DELETE FROM otp_codes WHERE phone = ? AND purpose = ?'),
  rateLimitByKey: db.prepare('SELECT window_started_at, request_count FROM rate_limits WHERE key_hash = ?'),
  insertRateLimit: db.prepare(`
    INSERT INTO rate_limits (key_hash, window_started_at, request_count) VALUES (?, ?, 1)
    ON CONFLICT(key_hash) DO UPDATE SET window_started_at = excluded.window_started_at, request_count = 1
  `),
  incrementRateLimit: db.prepare('UPDATE rate_limits SET request_count = request_count + 1 WHERE key_hash = ?'),
  insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
  userForSession: db.prepare(`
    SELECT users.id, users.phone, users.created_at, users.verified_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
};

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PHONE_PATTERN = /^1[3-9]\d{9}$/;

function smsConfigured() {
  return Boolean(
    process.env.ALIBABA_CLOUD_ACCESS_KEY_ID &&
      process.env.ALIBABA_CLOUD_ACCESS_KEY_SECRET &&
      process.env.ALIYUN_SMS_SIGN_NAME &&
      process.env.ALIYUN_SMS_TEMPLATE_CODE &&
      process.env.AUTH_OTP_SECRET?.length >= 32,
  );
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function secretDigest(value) {
  return createHmac('sha256', process.env.AUTH_OTP_SECRET).update(value).digest('hex');
}

function maskPhone(phone) {
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

function cookieToken(req) {
  const header = req.get('cookie') || '';
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === 'mc_session') return decodeURIComponent(rest.join('='));
  }
  return '';
}

function writeSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `mc_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure}`,
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `mc_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function publicUser(user) {
  return {
    phone: maskPhone(user.phone),
    createdAt: user.created_at,
  };
}

function rateAllowed(key, maxRequests, windowMs, now) {
  const keyHash = secretDigest(key);
  const row = statements.rateLimitByKey.get(keyHash);
  return !row || now - row.window_started_at >= windowMs || row.request_count < maxRequests;
}

function consumeRate(key, windowMs, now) {
  const keyHash = secretDigest(key);
  const row = statements.rateLimitByKey.get(keyHash);
  if (!row || now - row.window_started_at >= windowMs) {
    statements.insertRateLimit.run(keyHash, now);
  } else {
    statements.incrementRateLimit.run(keyHash);
  }
}

let smsClient;
function getSmsClient() {
  if (!smsClient) {
    // These Alibaba packages are CommonJS and expose their classes under `default`.
    const credential = new CredentialSdk.default();
    const config = new OpenApiModule.Config({
      credential,
      endpoint: 'dysmsapi.aliyuncs.com',
      regionId: 'cn-hangzhou',
    });
    smsClient = new DysmsSdk.default(config);
  }
  return smsClient;
}

async function sendAliyunCode(phone, code) {
  const request = new DysmsApi.SendSmsRequest({
    phoneNumbers: phone,
    signName: process.env.ALIYUN_SMS_SIGN_NAME,
    templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE,
    templateParam: JSON.stringify({ code }),
  });
  const response = await getSmsClient().sendSms(request);
  const body = response?.body ?? response;
  const resultCode = body?.code ?? body?.Code;
  if (resultCode !== 'OK') {
    const error = new Error('Alibaba Cloud SMS rejected the request');
    error.providerCode = resultCode || 'UNKNOWN';
    throw error;
  }
}

function createOtp(phone, purpose, code, now) {
  statements.insertOtp.run(
    phone,
    purpose,
    secretDigest(`${phone}:${purpose}:${code}`),
    now,
    now + OTP_TTL_MS,
  );
}

function verifyOtp(phone, purpose, code, now) {
  const row = statements.otpByKey.get(phone, purpose);
  if (!row || row.expires_at <= now || row.attempts >= 5) {
    statements.deleteOtp.run(phone, purpose);
    return false;
  }
  const expected = Buffer.from(row.code_hash, 'hex');
  const actual = Buffer.from(secretDigest(`${phone}:${purpose}:${code}`), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    statements.updateOtpAttempts.run(phone, purpose);
    return false;
  }
  statements.deleteOtp.run(phone, purpose);
  return true;
}

function createSession(userId, now) {
  const token = randomBytes(32).toString('base64url');
  statements.insertSession.run(digest(token), userId, now + SESSION_TTL_MS);
  return token;
}

function cleanExpired(now) {
  db.prepare('DELETE FROM otp_codes WHERE expires_at <= ?').run(now);
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  db.prepare('DELETE FROM rate_limits WHERE window_started_at < ?').run(now - 24 * 60 * 60 * 1000);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, smsConfigured: smsConfigured() });
});

app.get('/api/auth/session', (req, res) => {
  const token = cookieToken(req);
  if (!token) return res.json({ user: null });
  const user = statements.userForSession.get(digest(token), Date.now());
  if (!user) {
    clearSessionCookie(res);
    return res.json({ user: null });
  }
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/send-code', async (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const purpose = req.body?.purpose;
  if (!PHONE_PATTERN.test(phone)) return res.status(400).json({ message: '请输入有效的中国大陆手机号。' });
  if (purpose !== 'register' && purpose !== 'login') {
    return res.status(400).json({ message: '验证码用途无效。' });
  }
  if (!smsConfigured()) {
    return res.status(503).json({ message: '手机号服务尚未配置，请稍后再试。' });
  }

  const now = Date.now();
  cleanExpired(now);
  const existingUser = statements.userByPhone.get(phone);
  if (purpose === 'register' && existingUser) {
    return res.status(409).json({ message: '该手机号已注册，请切换到登录。' });
  }
  const phoneHash = secretDigest(`phone:${phone}`);
  const ipHash = secretDigest(`ip:${req.ip}`);
  const cooldownKey = `cooldown:${purpose}:${phoneHash}`;
  const phoneKey = `phone:${phoneHash}`;
  const ipKey = `ip:${ipHash}`;
  const dayMs = 24 * 60 * 60 * 1000;
  const rateOk = db.transaction(() => {
    if (
      !rateAllowed(cooldownKey, 1, OTP_COOLDOWN_MS, now) ||
      !rateAllowed(phoneKey, 5, dayMs, now) ||
      !rateAllowed(ipKey, 20, dayMs, now)
    ) return false;
    consumeRate(cooldownKey, OTP_COOLDOWN_MS, now);
    consumeRate(phoneKey, dayMs, now);
    consumeRate(ipKey, dayMs, now);
    return true;
  })();
  if (!rateOk) return res.status(429).json({ message: '今日验证码请求次数已达上限。' });

  // Avoid sending login codes to unknown numbers while returning a non-enumerating response.
  if (purpose === 'login' && !existingUser) {
    return res.json({ message: '如该手机号已注册，验证码会发送到手机。' });
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  createOtp(phone, purpose, code, now);
  try {
    await sendAliyunCode(phone, code);
    res.json({ message: '验证码已发送，5 分钟内有效。' });
  } catch (error) {
    statements.deleteOtp.run(phone, purpose);
    console.error('[sms] send failed:', error?.providerCode || error?.name || 'unknown');
    res.status(502).json({ message: '短信发送失败，请检查短信配置后重试。' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!PHONE_PATTERN.test(phone)) return res.status(400).json({ message: '请输入有效的中国大陆手机号。' });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: '请输入 6 位短信验证码。' });

  const now = Date.now();
  const result = db.transaction(() => {
    if (statements.userByPhone.get(phone)) return { error: '该手机号已注册，请直接登录。', status: 409 };
    if (!verifyOtp(phone, 'register', code, now)) {
      return { error: '验证码无效或已过期，请重新获取。', status: 400 };
    }
    const userId = Number(statements.insertUser.run(phone, now, now).lastInsertRowid);
    return { userId, token: createSession(userId, now) };
  })();
  if (result.error) return res.status(result.status).json({ message: result.error });
  const user = statements.userById.get(result.userId);
  writeSessionCookie(res, result.token);
  res.status(201).json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!PHONE_PATTERN.test(phone) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: '请输入手机号和 6 位验证码。' });
  }
  const now = Date.now();
  const result = db.transaction(() => {
    const user = statements.userByPhone.get(phone);
    if (!user || !verifyOtp(phone, 'login', code, now)) {
      return { error: '手机号或验证码无效，请重试。' };
    }
    return { userId: user.id, token: createSession(user.id, now) };
  })();
  if (result.error) return res.status(401).json({ message: result.error });
  const user = statements.userById.get(result.userId);
  writeSessionCookie(res, result.token);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = cookieToken(req);
  if (token) statements.deleteSession.run(digest(token));
  clearSessionCookie(res);
  res.status(204).end();
});

app.use('/api', (_req, res) => res.status(404).json({ message: '未找到接口。' }));
app.use((error, req, res, next) => {
  if (!req.path.startsWith('/api/')) return next(error);
  const status = Number.isInteger(error?.status) ? error.status : 500;
  res.status(status).json({
    message: status === 400 ? '请求内容无效，请检查后重试。' : '注册服务暂不可用，请稍后重试。',
  });
});

const distDirectory = resolve(projectRoot, 'dist');
const indexPath = resolve(distDirectory, 'index.html');
if (existsSync(distDirectory)) {
  app.use(express.static(distDirectory, { index: false, maxAge: '1y', immutable: true }));
}
app.get(/.*/, (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ message: '未找到接口。' });
  if (!existsSync(indexPath)) {
    return res.status(503).send('前端尚未构建。开发环境请运行 npm run dev。');
  }
  res.sendFile(indexPath);
});

const defaultPort = process.env.NODE_ENV === 'production' ? 3000 : 3001;
const port = Number(process.env.PORT || defaultPort);
const host = process.env.HOST || '0.0.0.0';
const server = app.listen(port, host, () => {
  console.log(`觅巢 API 已启动：http://${host}:${port} (短信配置：${smsConfigured() ? '已就绪' : '待配置'})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
