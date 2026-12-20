'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { nid, now, q, q1, run, kvGet, kvSet, DATA_DIR } = require('./db');
const { seedIfEmpty, migrateWorkoutDayLabels, migrateRealWorkoutContent, seedExerciseLibrary, migrateExercisePhotos } = require('./seed');
const { sendWhatsApp, waLink } = require('./notify');
const { calcTargets, generateDietPlan } = require('./nutrition');

seedIfEmpty();
migrateWorkoutDayLabels();
migrateRealWorkoutContent();
seedExerciseLibrary(); migrateExercisePhotos();

const PORT = process.env.PORT || 10000;
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1';
// Accept either "public" or "Public" as the folder name — GitHub's mobile web
// upload flow sometimes capitalizes it, and Linux filesystems are case-sensitive.
let PUBLIC_DIR = path.join(__dirname, 'public');
if (!fs.existsSync(PUBLIC_DIR)) {
  const capitalized = path.join(__dirname, 'Public');
  if (fs.existsSync(capitalized)) PUBLIC_DIR = capitalized;
}

// ---------- helpers ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(pw, stored) {
  const [, salt, hash] = stored.split('$');
  const check = crypto.scryptSync(pw, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(check));
}
function calcBMI(heightCm, weightKg) {
  const h = heightCm / 100;
  return Math.round((weightKg / (h * h)) * 10) / 10;
}
function bmiCat(bmi) {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}
function today() { return new Date().toISOString().slice(0, 10); }
function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const rateBuckets = new Map();
function limited(key, max, windowMs) {
  const t = Date.now();
  const arr = (rateBuckets.get(key) || []).filter(ts => t - ts < windowMs);
  arr.push(t);
  rateBuckets.set(key, arr);
  return arr.length > max;
}

function parseCookies(req) {
  const h = req.headers.cookie || '';
  const out = {};
  h.split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function setCookie(res, name, value, days) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Strict'];
  if (COOKIE_SECURE) parts.push('Secure');
  if (days === 0) parts.push('Max-Age=0');
  else parts.push(`Max-Age=${days * 86400}`);
  res.setHeader('Set-Cookie', parts.join('; '));
}
function secHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'");
}
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}
function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > maxBytes) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

function currentUser(req) {
  const cookies = parseCookies(req);
  const sid = cookies.sid;
  if (!sid) return null;
  const sess = q1('SELECT * FROM sessions WHERE id=?', sid);
  if (!sess || sess.expires_at < now()) return null;
  const user = q1('SELECT * FROM users WHERE id=?', sess.user_id);
  return user || null;
}
function csrfOk(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  return req.headers['x-requested-with'] === 'mft';
}

// ---------- route table ----------
const routes = [];
function route(method, pattern, role, handler) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, m => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
  routes.push({ method, rx, keys, role, handler });
}
function match(method, urlPath) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.rx.exec(urlPath);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]));
      return { r, params };
    }
  }
  return null;
}

// ---------- public state ----------
function publicState() {
  const plans = q('SELECT * FROM membership_plans ORDER BY sort').map(p => ({
    ...p,
    options: q('SELECT * FROM plan_options WHERE plan_id=? ORDER BY duration_days', p.id)
  }));
  const approved = q(`SELECT rating, text, goal, coaching_experience, display_name, created_at
                      FROM reviews WHERE status='APPROVED' ORDER BY created_at DESC LIMIT 24`);
  const overallRating = approved.length ? Math.round((approved.reduce((s, r) => s + r.rating, 0) / approved.length) * 10) / 10 : null;
  return {
    plans,
    reviews: approved,
    overallRating,
    reviewCount: approved.length,
    siteImages: q('SELECT id, slot, caption FROM site_images ORDER BY sort, created_at'),
    trainerWhatsapp: kvGet('trainer_whatsapp', '919915883984')
  };
}

route('GET', '/api/public', null, (req, res) => json(res, 200, publicState()));

route('POST', '/api/requests', null, async (req, res) => {
  if (limited('req:' + (req.socket.remoteAddress || ''), 10, 60_000)) return json(res, 429, { error: 'rate_limited' });
  const b = await readBody(req, 20_000);
  if (!b.name || !b.mobile || !b.plan_id || !b.plan_option_id) return json(res, 400, { error: 'missing_fields' });
  const id = nid();
  run(`INSERT INTO subscription_requests
    (id,name,mobile,email,age,gender,height_cm,weight_kg,goal,diet_type,medical_notes,allergies,
     target_weight_kg,activity_level,cuisine,dislikes,meals_per_day,cooking_pref,budget,
     plan_id,plan_option_id,status,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PENDING',?)`,
    id, b.name, b.mobile, b.email || null, b.age || null, b.gender || null,
    b.height_cm || null, b.weight_kg || null, b.goal || null, b.diet_type || null,
    b.medical_notes || null, b.allergies || null,
    b.target_weight_kg || null, b.activity_level || null, b.cuisine || null, b.dislikes || null,
    b.meals_per_day || null, b.cooking_pref || null, b.budget || null,
    b.plan_id, b.plan_option_id, now());

  const plan = q1('SELECT * FROM membership_plans WHERE id=?', b.plan_id);
  const opt = q1('SELECT * FROM plan_options WHERE id=?', b.plan_option_id);
  const trainerWa = kvGet('trainer_whatsapp', '919915883984');
  const text = `New MOHITFITRACK subscription request:\nName: ${b.name}\nMobile: ${b.mobile}\nPlan: ${plan ? plan.name : ''} (${opt ? opt.duration_label : ''})\nGoal: ${b.goal || '-'}\nPlease contact the client to arrange manual payment.`;
  const result = await sendWhatsApp(trainerWa, text);
  const link = waLink(trainerWa, text);
  json(res, 200, { id, status: 'PENDING', whatsapp: { ...result, link } });
});

// ---------- auth ----------
route('POST', '/api/auth/login', null, async (req, res) => {
  if (limited('login:' + (req.socket.remoteAddress || ''), 8, 60_000)) return json(res, 429, { error: 'rate_limited' });
  const b = await readBody(req, 2_000);
  const user = q1('SELECT * FROM users WHERE mobile=?', String(b.mobile || '').trim());
  if (!user || !verifyPassword(String(b.password || ''), user.password_hash)) return json(res, 401, { error: 'invalid_credentials' });
  const sid = nid();
  run('INSERT INTO sessions(id,user_id,created_at,expires_at) VALUES(?,?,?,?)', sid, user.id, now(), now() + 30 * 86400_000);
  setCookie(res, 'sid', sid, 30);
  json(res, 200, { role: user.role, name: user.name });
});
route('POST', '/api/auth/logout', null, (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.sid) run('DELETE FROM sessions WHERE id=?', cookies.sid);
  setCookie(res, 'sid', '', 0);
  json(res, 200, { ok: true });
});

function clientRow(userId) { return q1('SELECT * FROM clients WHERE user_id=?', userId); }

function fullState(user) {
  if (user.role === 'trainer') {
    const requests = q('SELECT * FROM subscription_requests ORDER BY created_at DESC');
    const clients = q(`SELECT c.*, u.name, u.mobile FROM clients c JOIN users u ON u.id=c.user_id ORDER BY c.created_at DESC`);
    const workoutTemplates = q('SELECT * FROM workout_plans WHERE is_template=1');
    const dietTemplates = q('SELECT * FROM diet_plans WHERE is_template=1');
    const sessions = q(`SELECT s.*, u.name AS client_name FROM coaching_sessions s
                         JOIN clients c ON c.id=s.client_id JOIN users u ON u.id=c.user_id
                         ORDER BY s.created_at DESC`);
    const reviews = q('SELECT * FROM reviews ORDER BY created_at DESC');
    return { role: 'trainer', name: user.name, requests, clients, workoutTemplates, dietTemplates, sessions, reviews, settings: { trainerWhatsapp: kvGet('trainer_whatsapp'), trainerUpi: kvGet('trainer_upi') } };
  }
  const c = clientRow(user.id);
  let workout = null, diet = null, bmiHistory = [], sessions = [], reviews = [];
  if (c) {
    bmiHistory = q('SELECT * FROM bmi_records WHERE client_id=? ORDER BY date', c.id);
    sessions = q('SELECT * FROM coaching_sessions WHERE client_id=? ORDER BY created_at DESC', c.id);
    reviews = q('SELECT * FROM reviews WHERE client_id=? ORDER BY created_at DESC', c.id);
    if (c.workout_plan_id) {
      const days = q('SELECT * FROM workout_days WHERE plan_id=? ORDER BY day_index', c.workout_plan_id);
      workout = days.map(d => ({ ...d, items: q('SELECT * FROM workout_items WHERE day_id=? ORDER BY sort', d.id) }));
    }
    if (c.diet_plan_id) {
      const days = q('SELECT * FROM diet_days WHERE plan_id=? ORDER BY day_index', c.diet_plan_id);
      diet = days.map(d => ({ ...d, meals: q('SELECT * FROM meals WHERE day_id=? ORDER BY sort', d.id) }));
    }
  }
  return { role: 'client', name: user.name, client: c, workout, diet, bmiHistory, sessions, reviews };
}

route('GET', '/api/state', 'any', (req, res, ctx) => json(res, 200, fullState(ctx.user)));

// ---------- client actions ----------
route('POST', '/api/me/weight', 'client', async (req, res, ctx) => {
  const b = await readBody(req, 2_000);
  const c = clientRow(ctx.user.id);
  if (!c) return json(res, 400, { error: 'no_client_profile' });
  const height = b.height_cm || c.height_cm;
  const weight = Number(b.weight_kg);
  if (!height || !weight) return json(res, 400, { error: 'missing_measurements' });
  const bmi = calcBMI(height, weight);
  run('INSERT INTO bmi_records(id,client_id,date,height_cm,weight_kg,bmi,category) VALUES(?,?,?,?,?,?,?)',
    nid(), c.id, today(), height, weight, bmi, bmiCat(bmi));
  if (b.height_cm) run('UPDATE clients SET height_cm=? WHERE id=?', height, c.id);
  json(res, 200, { bmi, category: bmiCat(bmi) });
});

// ---------- 1-on-1 coaching sessions (online or in-person) ----------
route('POST', '/api/me/sessions', 'client', async (req, res, ctx) => {
  if (limited('session:' + ctx.user.id, 10, 3_600_000)) return json(res, 429, { error: 'rate_limited' });
  const c = clientRow(ctx.user.id);
  if (!c) return json(res, 400, { error: 'no_client_profile' });
  const b = await readBody(req, 2_000);
  const type = b.type === 'in_person' ? 'in_person' : 'online';
  if (!b.date || !b.time) return json(res, 400, { error: 'missing_fields' });
  const id = nid();
  run(`INSERT INTO coaching_sessions(id,client_id,type,requested_date,requested_time,duration_minutes,status,client_note,created_at,updated_at)
       VALUES(?,?,?,?,?,?, 'REQUESTED',?,?,?)`,
    id, c.id, type, String(b.date).slice(0, 10), String(b.time).slice(0, 5), Number(b.duration_minutes) || 45,
    String(b.note || '').slice(0, 400), now(), now());

  const trainerWa = kvGet('trainer_whatsapp', '919915883984');
  const text = `New 1-on-1 session request (${type === 'online' ? 'Online' : 'In-person'}):\nClient: ${ctx.user.name}\nRequested: ${b.date} at ${b.time}\n${b.note ? 'Note: ' + b.note : ''}\nConfirm or decline from your trainer dashboard.`;
  const result = await sendWhatsApp(trainerWa, text);
  const link = waLink(trainerWa, text);
  json(res, 200, { id, status: 'REQUESTED', whatsapp: { ...result, link } });
});

// ---------- reviews (genuine clients only, moderated before going public) ----------
route('POST', '/api/me/reviews', 'client', async (req, res, ctx) => {
  const c = clientRow(ctx.user.id);
  if (!c) return json(res, 400, { error: 'no_client_profile' });
  const b = await readBody(req, 2_000);
  const rating = Number(b.rating);
  if (!rating || rating < 1 || rating > 5) return json(res, 400, { error: 'bad_rating' });
  const existing = q1('SELECT * FROM reviews WHERE client_id=?', c.id);
  const fields = {
    rating, text: String(b.text || '').slice(0, 800), goal: String(b.goal || c.goal || '').slice(0, 80),
    coaching_experience: String(b.coaching_experience || '').slice(0, 400), display_name: ctx.user.name
  };
  if (existing) {
    // Editing a review re-queues it for moderation rather than letting an
    // edited review stay published under the old approval.
    run(`UPDATE reviews SET rating=?,text=?,goal=?,coaching_experience=?,display_name=?,status='PENDING',updated_at=? WHERE id=?`,
      fields.rating, fields.text, fields.goal, fields.coaching_experience, fields.display_name, now(), existing.id);
    return json(res, 200, { id: existing.id, status: 'PENDING' });
  }
  const id = nid();
  run(`INSERT INTO reviews(id,client_id,rating,text,goal,coaching_experience,display_name,status,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?, 'PENDING',?,?)`,
    id, c.id, fields.rating, fields.text, fields.goal, fields.coaching_experience, fields.display_name, now(), now());
  json(res, 200, { id, status: 'PENDING' });
});

route('POST', '/api/t/reviews/:id/moderate', 'trainer', async (req, res, ctx, params) => {
  const review = q1('SELECT * FROM reviews WHERE id=?', params.id);
  if (!review) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 500);
  if (!['APPROVED', 'REJECTED', 'PENDING'].includes(b.status)) return json(res, 400, { error: 'bad_status' });
  run('UPDATE reviews SET status=?, updated_at=? WHERE id=?', b.status, now(), review.id);
  json(res, 200, { ok: true });
});

route('POST', '/api/t/sessions/:id/respond', 'trainer', async (req, res, ctx, params) => {
  const sess = q1('SELECT * FROM coaching_sessions WHERE id=?', params.id);
  if (!sess) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 2_000);
  const allowed = ['CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED'];
  if (!allowed.includes(b.status)) return json(res, 400, { error: 'bad_status' });
  run(`UPDATE coaching_sessions SET status=?, confirmed_date=?, confirmed_time=?, location_or_link=?, trainer_note=?, updated_at=? WHERE id=?`,
    b.status, b.confirmed_date || sess.requested_date, b.confirmed_time || sess.requested_time,
    b.location_or_link || null, b.trainer_note || null, now(), sess.id);
  json(res, 200, { ok: true });
});

// ---------- BMI calculator (public, stateless) ----------
route('POST', '/api/bmi', null, async (req, res) => {
  const b = await readBody(req, 1_000);
  const h = Number(b.height_cm), w = Number(b.weight_kg);
  if (!h || !w) return json(res, 400, { error: 'missing' });
  const bmi = calcBMI(h, w);
  json(res, 200, { bmi, category: bmiCat(bmi) });
});

// ---------- trainer actions ----------
route('POST', '/api/t/requests/:id/status', 'trainer', async (req, res, ctx, params) => {
  const b = await readBody(req, 500);
  const allowed = ['PENDING', 'CONTACTED', 'PAYMENT_PENDING', 'PAYMENT_RECEIVED', 'ACTIVE', 'DECLINED'];
  if (!allowed.includes(b.status)) return json(res, 400, { error: 'bad_status' });
  run('UPDATE subscription_requests SET status=? WHERE id=?', b.status, params.id);
  json(res, 200, { ok: true });
});

// Builds a brand-new personalized diet plan (diet_plans/diet_days/meals rows,
// is_template=0) from a subscription request's assessment answers, using the
// calorie/macro calculator + rule-based generator in nutrition.js. Returns
// the new plan's id plus the computed daily targets.
function createPersonalizedDietPlan(reqRow) {
  const targets = calcTargets({
    age: reqRow.age, gender: reqRow.gender, height_cm: reqRow.height_cm,
    weight_kg: reqRow.weight_kg, activity_level: reqRow.activity_level, goal: reqRow.goal
  });
  const days = generateDietPlan({
    food_pref: reqRow.diet_type, cuisine: reqRow.cuisine,
    dislikes: reqRow.dislikes, allergies: reqRow.allergies, meals_per_day: reqRow.meals_per_day
  });
  const planId = nid();
  run('INSERT INTO diet_plans(id,name,is_template) VALUES(?,?,0)', planId, `${reqRow.name}'s Personalized Plan`);
  for (const d of days) {
    const dayId = nid();
    const guideline = `Daily target: ~${targets.calories} kcal · ${targets.protein_g}g protein · ${targets.carbs_g}g carbs · ${targets.fat_g}g fat`;
    run(`INSERT INTO diet_days(id,plan_id,day_index,label,guideline,calories_target,protein_target,carbs_target,fat_target)
      VALUES(?,?,?,?,?,?,?,?,?)`,
      dayId, planId, d.day_index, d.label, guideline, targets.calories, targets.protein_g, targets.carbs_g, targets.fat_g);
    d.meals.forEach((m, i) => {
      run(`INSERT INTO meals(id,day_id,sort,meal_name,items_text,note,calories,protein_g,carbs_g,fat_g)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        nid(), dayId, i, m.meal_name, m.items_text, m.note, m.calories, m.protein_g, m.carbs_g, m.fat_g);
    });
  }
  return { planId, targets };
}

route('POST', '/api/t/requests/:id/activate', 'trainer', async (req, res, ctx, params) => {
  const reqRow = q1('SELECT * FROM subscription_requests WHERE id=?', params.id);
  if (!reqRow) return json(res, 404, { error: 'not_found' });
  const opt = q1('SELECT * FROM plan_options WHERE id=?', reqRow.plan_option_id);
  if (!opt) return json(res, 400, { error: 'no_plan_option' });

  let user = q1('SELECT * FROM users WHERE mobile=?', reqRow.mobile);
  let tempPassword = null;
  if (!user) {
    tempPassword = crypto.randomBytes(4).toString('hex');
    const uid = nid();
    run('INSERT INTO users(id,mobile,password_hash,role,name,email,created_at) VALUES(?,?,?,?,?,?,?)',
      uid, reqRow.mobile, hashPassword(tempPassword), 'client', reqRow.name, reqRow.email, now());
    user = q1('SELECT * FROM users WHERE id=?', uid);
  }
  let client = clientRow(user.id);
  const start = today();
  const end = addDays(start, opt.duration_days);
  const { planId: dietPlanId, targets } = createPersonalizedDietPlan(reqRow);
  if (!client) {
    const cid = nid();
    run(`INSERT INTO clients(id,user_id,height_cm,weight_kg,goal,diet_type,membership_status,plan_id,plan_option_id,
      start_date,end_date,notes,allergies,target_weight_kg,activity_level,cuisine,dislikes,meals_per_day,cooking_pref,budget,
      diet_plan_id,calorie_target,protein_target,carbs_target,fat_target,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      cid, user.id, reqRow.height_cm, reqRow.weight_kg, reqRow.goal, reqRow.diet_type, 'ACTIVE', reqRow.plan_id, reqRow.plan_option_id,
      start, end, reqRow.medical_notes, reqRow.allergies, reqRow.target_weight_kg, reqRow.activity_level, reqRow.cuisine,
      reqRow.dislikes, reqRow.meals_per_day, reqRow.cooking_pref, reqRow.budget,
      dietPlanId, targets.calories, targets.protein_g, targets.carbs_g, targets.fat_g, now());
  } else {
    run(`UPDATE clients SET membership_status=?, plan_id=?, plan_option_id=?, start_date=?, end_date=?, notes=?, allergies=?,
      height_cm=?, weight_kg=?, target_weight_kg=?, activity_level=?, cuisine=?, dislikes=?, meals_per_day=?, cooking_pref=?, budget=?,
      diet_plan_id=?, calorie_target=?, protein_target=?, carbs_target=?, fat_target=? WHERE id=?`,
      'ACTIVE', reqRow.plan_id, reqRow.plan_option_id, start, end, reqRow.medical_notes, reqRow.allergies,
      reqRow.height_cm, reqRow.weight_kg, reqRow.target_weight_kg, reqRow.activity_level, reqRow.cuisine,
      reqRow.dislikes, reqRow.meals_per_day, reqRow.cooking_pref, reqRow.budget,
      dietPlanId, targets.calories, targets.protein_g, targets.carbs_g, targets.fat_g, client.id);
  }
  run('UPDATE subscription_requests SET status=?, client_id=? WHERE id=?', 'ACTIVE', clientRow(user.id).id, params.id);
  json(res, 200, { ok: true, mobile: user.mobile, tempPassword });
});

// Copy a plan so a client always owns an independent version: editing it never
// touches the master template, and other clients still get the original.
function copyWorkoutPlan(src, clientId, name) {
  const newId = nid();
  run('INSERT INTO workout_plans(id,name,is_template,client_id,source_template_id,created_at,updated_at) VALUES(?,?,0,?,?,?,?)',
    newId, name || `${src.name} — Copy`, clientId || null, src.is_template ? src.id : src.source_template_id, now(), now());
  for (const d of q('SELECT * FROM workout_days WHERE plan_id=? ORDER BY day_index', src.id)) {
    const newDayId = nid();
    run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', newDayId, newId, d.day_index, d.label);
    for (const it of q('SELECT * FROM workout_items WHERE day_id=? ORDER BY sort', d.id)) {
      run(`INSERT INTO workout_items(id,day_id,sort,exercise_name,target,sets,reps,rest_seconds,instructions,form_control,image_url,video_url)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
        nid(), newDayId, it.sort, it.exercise_name, it.target, it.sets, it.reps, it.rest_seconds, it.instructions, it.form_control, it.image_url, it.video_url);
    }
  }
  return newId;
}
function copyDietPlan(src, clientId, name) {
  const newId = nid();
  run('INSERT INTO diet_plans(id,name,is_template,client_id,source_template_id) VALUES(?,?,0,?,?)',
    newId, name || `${src.name} — Copy`, clientId || null, src.is_template ? src.id : src.source_template_id);
  for (const d of q('SELECT * FROM diet_days WHERE plan_id=? ORDER BY day_index', src.id)) {
    const newDayId = nid();
    run(`INSERT INTO diet_days(id,plan_id,day_index,label,guideline,calories_target,protein_target,carbs_target,fat_target)
         VALUES(?,?,?,?,?,?,?,?,?)`, newDayId, newId, d.day_index, d.label, d.guideline, d.calories_target, d.protein_target, d.carbs_target, d.fat_target);
    for (const m of q('SELECT * FROM meals WHERE day_id=? ORDER BY sort', d.id)) {
      run(`INSERT INTO meals(id,day_id,sort,meal_name,items_text,note,calories,protein_g,carbs_g,fat_g,image_url)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)`, nid(), newDayId, m.sort, m.meal_name, m.items_text, m.note, m.calories, m.protein_g, m.carbs_g, m.fat_g, m.image_url);
    }
  }
  return newId;
}

route('POST', '/api/t/clients/:id/assign', 'trainer', async (req, res, ctx, params) => {
  const b = await readBody(req, 500);
  const sets = [];
  const vals = [];
  const cl = q1('SELECT * FROM clients WHERE id=?', params.id);
  if (!cl) return json(res, 404, { error: 'not_found' });
  if (b.workout_plan_id) {
    const p = q1('SELECT * FROM workout_plans WHERE id=?', b.workout_plan_id);
    if (!p) return json(res, 404, { error: 'not_found' });
    sets.push('workout_plan_id=?'); vals.push(p.is_template ? copyWorkoutPlan(p, cl.id, `${p.name} — ${cl.id.slice(0, 4)}`) : p.id);
  }
  if (b.diet_plan_id) {
    const p = q1('SELECT * FROM diet_plans WHERE id=?', b.diet_plan_id);
    if (!p) return json(res, 404, { error: 'not_found' });
    sets.push('diet_plan_id=?'); vals.push(p.is_template ? copyDietPlan(p, cl.id, `${p.name} — ${cl.id.slice(0, 4)}`) : p.id);
  }
  if (!sets.length) return json(res, 400, { error: 'nothing_to_assign' });
  vals.push(params.id);
  run(`UPDATE clients SET ${sets.join(',')} WHERE id=?`, ...vals);
  json(res, 200, { ok: true });
});

route('POST', '/api/t/settings', 'trainer', async (req, res) => {
  const b = await readBody(req, 2_000);
  if (b.trainerWhatsapp) kvSet('trainer_whatsapp', b.trainerWhatsapp);
  if (b.trainerUpi) kvSet('trainer_upi', b.trainerUpi);
  json(res, 200, { ok: true });
});

route('GET', '/api/t/plans/workout/:id', 'trainer', (req, res, ctx, params) => {
  const plan = q1('SELECT * FROM workout_plans WHERE id=?', params.id);
  if (!plan) return json(res, 404, { error: 'not_found' });
  const days = q('SELECT * FROM workout_days WHERE plan_id=? ORDER BY day_index', plan.id);
  const full = days.map(d => ({ ...d, items: q('SELECT * FROM workout_items WHERE day_id=? ORDER BY sort', d.id) }));
  json(res, 200, { plan, days: full });
});

// Replace a single day's exercises in one atomic write (the trainer edits
// the whole day's list client-side, then saves it as a unit). History in
// workout_completions is untouched — it stores its own name/sets/reps
// snapshot at completion time, not a live FK to these rows, so editing or
// removing an exercise here never rewrites past activity.
route('POST', '/api/t/plans/workout/:planId/days/:dayId/items', 'trainer', async (req, res, ctx, params) => {
  const day = q1('SELECT * FROM workout_days WHERE id=? AND plan_id=?', params.dayId, params.planId);
  if (!day) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 6_000_000);
  const items = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
  const okVideo = v => (typeof v === 'string' && VIDEO_URL_RX.test(v) && videoFileExists(v)) ? v : null;
  const okImg = v => (typeof v === 'string' && (/^\/ex\/[a-z0-9-]+\.jpg$/.test(v) || (/^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length <= 400_000))) ? v : null;
  for (const it of items) {
    if (!it || !String(it.exercise_name || '').trim()) return json(res, 400, { error: 'exercise_name_required' });
  }
  run('DELETE FROM workout_items WHERE day_id=?', day.id);
  items.forEach((it, i) => {
    run(`INSERT INTO workout_items(id,day_id,sort,exercise_name,target,sets,reps,rest_seconds,instructions,form_control,image_url,video_url)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      nid(), day.id, i,
      String(it.exercise_name).slice(0, 120), String(it.target || '').slice(0, 200),
      Number(it.sets) || null, String(it.reps || '').slice(0, 30), Number(it.rest_seconds) || null,
      String(it.instructions || '').slice(0, 600), String(it.form_control || '').slice(0, 400),
      okImg(it.image_url), okVideo(it.video_url));
  });
  run('UPDATE workout_plans SET updated_at=? WHERE id=?', now(), params.planId);
  json(res, 200, { ok: true });
});

// Duplicate a master template into an independent, trainer-owned copy
// (optionally tied to one client) — editing the copy never touches the
// master, and other clients assigned the master still get the original.
route('POST', '/api/t/plans/workout/:id/duplicate', 'trainer', async (req, res, ctx, params) => {
  const src = q1('SELECT * FROM workout_plans WHERE id=?', params.id);
  if (!src) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 2_000);
  const newId = copyWorkoutPlan(src, b.client_id, b.name ? String(b.name).slice(0, 120) : null);
  if (b.client_id) run('UPDATE clients SET workout_plan_id=? WHERE id=?', newId, b.client_id);
  json(res, 200, { id: newId });
});

route('GET', '/api/t/plans/diet/:id', 'trainer', (req, res, ctx, params) => {
  const plan = q1('SELECT * FROM diet_plans WHERE id=?', params.id);
  if (!plan) return json(res, 404, { error: 'not_found' });
  const days = q('SELECT * FROM diet_days WHERE plan_id=? ORDER BY day_index', plan.id);
  const full = days.map(d => ({ ...d, meals: q('SELECT * FROM meals WHERE day_id=? ORDER BY sort', d.id) }));
  json(res, 200, { plan, days: full });
});

route('POST', '/api/t/plans/diet/:id/duplicate', 'trainer', async (req, res, ctx, params) => {
  const src = q1('SELECT * FROM diet_plans WHERE id=?', params.id);
  if (!src) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 2_000);
  const newId = copyDietPlan(src, b.client_id, b.name ? String(b.name).slice(0, 120) : null);
  if (b.client_id) run('UPDATE clients SET diet_plan_id=? WHERE id=?', newId, b.client_id);
  json(res, 200, { id: newId });
});

// Replace a diet day's meals in one save (the trainer edits the whole day in
// the browser, then saves it as a unit). Each meal may carry its own photo.
route('POST', '/api/t/plans/diet/:planId/days/:dayId/meals', 'trainer', async (req, res, ctx, params) => {
  const day = q1('SELECT * FROM diet_days WHERE id=? AND plan_id=?', params.dayId, params.planId);
  if (!day) return json(res, 404, { error: 'not_found' });
  const b = await readBody(req, 2_500_000);
  const meals = Array.isArray(b.meals) ? b.meals.slice(0, 10) : [];
  const num = v => (v === '' || v == null || isNaN(Number(v))) ? null : Math.round(Number(v));
  for (const m of meals) {
    if (!m || !String(m.meal_name || '').trim() || !String(m.items_text || '').trim()) return json(res, 400, { error: 'meal_name_and_items_required' });
    if (m.image_url && (!/^data:image\/(jpeg|png|webp);base64,/.test(m.image_url) || m.image_url.length > 250_000)) return json(res, 400, { error: 'bad_image' });
  }
  run('DELETE FROM meals WHERE day_id=?', day.id);
  meals.forEach((m, i) => {
    run(`INSERT INTO meals(id,day_id,sort,meal_name,items_text,note,calories,protein_g,carbs_g,fat_g,image_url)
         VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      nid(), day.id, i, String(m.meal_name).slice(0, 80), String(m.items_text).slice(0, 600), String(m.note || '').slice(0, 300),
      num(m.calories), num(m.protein_g), num(m.carbs_g), num(m.fat_g), m.image_url || null);
  });
  if (typeof b.guideline === 'string') run('UPDATE diet_days SET guideline=? WHERE id=?', b.guideline.slice(0, 400), day.id);
  json(res, 200, { ok: true });
});

// ---------- homepage photos ----------
route('POST', '/api/t/site-images', 'trainer', async (req, res) => {
  const b = await readBody(req, 1_300_000);
  const slot = b.slot;
  if (!['hero', 'trainer', 'gallery'].includes(slot)) return json(res, 400, { error: 'bad_slot' });
  const image = String(b.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image)) return json(res, 400, { error: 'bad_image' });
  if (image.length > 900_000) return json(res, 400, { error: 'image_too_large' });
  if (slot === 'gallery') {
    if (q1("SELECT COUNT(*) AS n FROM site_images WHERE slot='gallery'").n >= 8) return json(res, 400, { error: 'gallery_full' });
  } else {
    run('DELETE FROM site_images WHERE slot=?', slot);
  }
  const id = nid();
  run('INSERT INTO site_images(id,slot,image_url,caption,sort,created_at) VALUES(?,?,?,?,?,?)',
    id, slot, image, String(b.caption || '').slice(0, 120), now(), now());
  json(res, 200, { id });
});
route('POST', '/api/t/site-images/:id/delete', 'trainer', async (req, res, ctx, params) => {
  run('DELETE FROM site_images WHERE id=?', params.id);
  json(res, 200, { ok: true });
});

// ---------- exercise videos ----------
// Videos are too big to keep inside SQLite, so they are stored as files next to
// the database (DATA_DIR/videos) and streamed back with Range support so they
// play and scrub properly on iPhone/iPad Safari.
const VIDEO_DIR = path.join(DATA_DIR, 'videos');
fs.mkdirSync(VIDEO_DIR, { recursive: true });
const VIDEO_URL_RX = /^\/media\/video\/[A-Za-z0-9_-]+\.(mp4|mov|webm)$/;
const VIDEO_MAX = 40 * 1024 * 1024;
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
const VIDEO_MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
function videoFileExists(url) { return fs.existsSync(path.join(VIDEO_DIR, path.basename(url))); }
function dropVideoIfUnused(url) {
  if (!url || !VIDEO_URL_RX.test(url)) return;
  const used = q1('SELECT (SELECT COUNT(*) FROM workout_items WHERE video_url=?) + (SELECT COUNT(*) FROM exercises WHERE video_url=?) AS n', url, url).n;
  if (!used) fs.unlink(path.join(VIDEO_DIR, path.basename(url)), () => {});
}
route('POST', '/api/t/videos', 'trainer', (req, res) => {
  const ext = VIDEO_TYPES[String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()];
  if (!ext) return json(res, 400, { error: 'bad_video_type' });
  const len = Number(req.headers['content-length'] || 0);
  if (len > VIDEO_MAX) return json(res, 413, { error: 'video_too_large' });
  const file = nid().replace(/[^A-Za-z0-9_-]/g, 'x') + '.' + ext;
  const full = path.join(VIDEO_DIR, file);
  const out = fs.createWriteStream(full);
  let size = 0, head = null, failed = false;
  const fail = (code, err) => { if (failed) return; failed = true; out.destroy(); fs.unlink(full, () => {}); req.unpipe(); json(res, code, { error: err }); };
  req.on('data', c => {
    if (failed) return;
    size += c.length;
    if (!head) head = c;
    if (size > VIDEO_MAX) return fail(413, 'video_too_large');
  });
  req.on('error', () => fail(400, 'upload_failed'));
  req.pipe(out);
  out.on('finish', () => {
    if (failed) return;
    const h = head || Buffer.alloc(0);
    const okMagic = ext === 'webm' ? (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) : h.slice(4, 8).toString('latin1') === 'ftyp';
    if (!size || !okMagic) { fs.unlink(full, () => {}); return json(res, 400, { error: 'not_a_video' }); }
    json(res, 200, { url: '/media/video/' + file });
  });
});
route('POST', '/api/t/exercises/:id/video', 'trainer', async (req, res, ctx, params) => {
  const b = await readBody(req, 2_000);
  const exRow = q1('SELECT * FROM exercises WHERE id=?', params.id);
  if (!exRow) return json(res, 404, { error: 'not_found' });
  const url = b.video_url ? String(b.video_url) : null;
  if (url && (!VIDEO_URL_RX.test(url) || !videoFileExists(url))) return json(res, 400, { error: 'bad_video' });
  const old = exRow.video_url;
  run('UPDATE exercises SET video_url=? WHERE id=?', url, exRow.id);
  run('UPDATE workout_items SET video_url=? WHERE exercise_name=?', url, exRow.name);
  if (old && old !== url) dropVideoIfUnused(old);
  json(res, 200, { ok: true });
});

// ---------- exercise library (photos can be uploaded here now, content
// built in; the full create/edit workout builder is still to come) ----------
route('GET', '/api/t/exercises', 'trainer', (req, res) => {
  json(res, 200, { exercises: q('SELECT * FROM exercises ORDER BY name') });
});

route('POST', '/api/t/exercises/:id/photo', 'trainer', async (req, res, ctx, params) => {
  // Images are accepted as a data: URL (client resizes to a small JPEG
  // before sending) and stored inline — the CSP's "img-src 'self' data:"
  // already allows this, so no separate upload/static-file plumbing is
  // needed. 400KB covers a resized photo comfortably with headroom.
  const b = await readBody(req, 600_000);
  const image = String(b.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image)) return json(res, 400, { error: 'bad_image' });
  if (image.length > 400_000) return json(res, 400, { error: 'image_too_large' });
  const exRow = q1('SELECT * FROM exercises WHERE id=?', params.id);
  if (!exRow) return json(res, 404, { error: 'not_found' });
  run('UPDATE exercises SET image_url=? WHERE id=?', image, exRow.id);
  // Propagate to every workout_items row for this exercise name, so
  // assigned plans and client views pick up the photo immediately too.
  run('UPDATE workout_items SET image_url=? WHERE exercise_name=?', image, exRow.name);
  json(res, 200, { ok: true });
});

// ---------- static file serving ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon'
};
function serveStatic(req, res, urlPath) {
  let rel = urlPath === '/' ? '/index.html' : urlPath;
  const full = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!full.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(full, (err, data) => {
    if (err) {
      // SPA fallback for unknown non-API paths
      if (!urlPath.startsWith('/api/')) {
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, d2) => {
          if (e2) { res.writeHead(404); res.end('Not found'); return; }
          secHeaders(res);
          res.writeHead(200, { 'Content-Type': MIME['.html'] });
          res.end(d2);
        });
      }
      res.writeHead(404); return res.end('Not found');
    }
    secHeaders(res);
    const hdr = { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' };
    if (urlPath.startsWith('/ex/')) hdr['Cache-Control'] = 'public, max-age=2592000';
    res.writeHead(200, hdr);
    res.end(data);
  });
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    const urlPath = u.pathname;

    const vid = /^\/media\/video\/([A-Za-z0-9_-]+\.(mp4|mov|webm))$/.exec(urlPath);
    if (vid && req.method === 'GET') {
      const full = path.join(VIDEO_DIR, vid[1]);
      let st; try { st = fs.statSync(full); } catch { res.writeHead(404); return res.end('Not found'); }
      const type = VIDEO_MIME[vid[2]];
      const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' };
      const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (rg) {
        let start = rg[1] === '' ? Math.max(0, st.size - Number(rg[2])) : Number(rg[1]);
        let end = rg[1] === '' || rg[2] === '' ? st.size - 1 : Math.min(Number(rg[2]), st.size - 1);
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        return fs.createReadStream(full, { start, end }).pipe(res);
      }
      res.writeHead(200, { ...base, 'Content-Length': st.size });
      return fs.createReadStream(full).pipe(res);
    }

    const media = /^\/media\/site\/([A-Za-z0-9_-]+)$/.exec(urlPath);
    if (media && req.method === 'GET') {
      const row = q1('SELECT image_url FROM site_images WHERE id=?', media[1]);
      const mm = row && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(row.image_url);
      if (!mm) { res.writeHead(404); return res.end('Not found'); }
      const buf = Buffer.from(mm[2], 'base64');
      res.writeHead(200, { 'Content-Type': mm[1], 'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
      return res.end(buf);
    }

    if (urlPath.startsWith('/api/')) {
      const m = match(req.method, urlPath);
      if (!m) return json(res, 404, { error: 'no_route' });
      if (!csrfOk(req)) return json(res, 403, { error: 'csrf' });
      const user = currentUser(req);
      if (m.r.role === 'trainer' && (!user || user.role !== 'trainer')) return json(res, 401, { error: 'unauthorized' });
      if (m.r.role === 'client' && (!user || user.role !== 'client')) return json(res, 401, { error: 'unauthorized' });
      if (m.r.role === 'any' && !user) return json(res, 401, { error: 'unauthorized' });
      return m.r.handler(req, res, { user }, m.params);
    }
    serveStatic(req, res, urlPath);
  } catch (e) {
    console.error(e);
    json(res, 500, { error: 'server_error' });
  }
});

// bootstrap trainer account
(function bootstrapTrainer() {
  const mobile = '9915883984';
  const existing = q1('SELECT * FROM users WHERE mobile=?', mobile);
  if (existing) return;
  const pw = process.env.TRAINER_PASSWORD || crypto.randomBytes(5).toString('hex');
  run('INSERT INTO users(id,mobile,password_hash,role,name,created_at) VALUES(?,?,?,?,?,?)',
    nid(), mobile, hashPassword(pw), 'trainer', 'Mohit', now());
  console.log('====================================================');
  console.log('Trainer account created');
  console.log('Mobile:', mobile);
  if (!process.env.TRAINER_PASSWORD) console.log('Password (auto-generated, save this):', pw);
  else console.log('Password: set via TRAINER_PASSWORD env var');
  console.log('====================================================');
})();

server.listen(PORT, () => console.log(`MOHITFITRACK running on http://localhost:${PORT}`));
