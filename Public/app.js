(function(){
'use strict';
const el = document.getElementById('app');
let PUB = null, STATE = null, ROLE = null;

async function api(path, opts) {
  opts = opts || {};
  const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
  if (opts.method && opts.method !== 'GET') headers['X-Requested-With'] = 'mft';
  const r = await fetch(path, Object.assign({ credentials: 'include' }, opts, { headers, body: opts.body ? JSON.stringify(opts.body) : undefined }));
  if (r.status === 401) { ROLE = null; STATE = null; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'request_failed'), { status: r.status, body: j });
  return j;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

async function boot() {
  PUB = await api('/api/public');
  try { STATE = await api('/api/state'); ROLE = STATE.role; } catch { ROLE = null; }
  render();
}

function render() {
  if (!ROLE) return renderPublic();
  if (ROLE === 'trainer') return renderTrainer();
  return renderClient();
}

// Decorative macro-ring SVG for the hero — illustrates the real
// calorie/macro-target feature. Static demo numbers, not live data.
function macroRingSvg() {
  const r = 70, c = 2 * Math.PI * r;
  // protein 30% / carbs 45% / fat 25%, stacked as stroke-dasharray arcs
  const protein = c * 0.30, carbs = c * 0.45, fat = c * 0.25;
  return `
  <svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="Sample daily macro split">
    <circle cx="110" cy="110" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="18"/>
    <circle cx="110" cy="110" r="${r}" fill="none" stroke="#E2922A" stroke-width="18"
      stroke-dasharray="${protein} ${c - protein}" stroke-linecap="round"
      transform="rotate(-90 110 110)"/>
    <circle cx="110" cy="110" r="${r}" fill="none" stroke="#7FA887" stroke-width="18"
      stroke-dasharray="${carbs} ${c - carbs}" stroke-dashoffset="${-protein}" stroke-linecap="round"
      transform="rotate(-90 110 110)"/>
    <circle cx="110" cy="110" r="${r}" fill="none" stroke="#D9D4C4" stroke-width="18"
      stroke-dasharray="${fat} ${c - fat}" stroke-dashoffset="${-(protein + carbs)}" stroke-linecap="round"
      transform="rotate(-90 110 110)"/>
    <text x="110" y="104" text-anchor="middle" font-family="Oswald,sans-serif" font-size="30" font-weight="600" fill="#F6F2E7">1,840</text>
    <text x="110" y="126" text-anchor="middle" font-family="Work Sans,sans-serif" font-size="12" fill="#B9B29E">kcal / day</text>
  </svg>`;
}

const FEATURE_ICONS = {
  thali: '<path d="M21 12a9 9 0 11-9-9" stroke-width="1.6" stroke-linecap="round"/><path d="M12 3v9l6 3" stroke-width="1.6" stroke-linecap="round"/>',
  target: '<circle cx="12" cy="12" r="8" stroke-width="1.6"/><circle cx="12" cy="12" r="4" stroke-width="1.6"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5z" stroke-width="1.6" stroke-linejoin="round"/>',
  rupee: '<path d="M6 4h10M6 9h10M6 4c4 0 6 1.6 6 4s-2 4-6 4h-1l8 7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2" stroke-width="1.6"/><path d="M3 9h18M8 3v4M16 3v4" stroke-width="1.6" stroke-linecap="round"/><circle cx="8.5" cy="14" r="1" fill="currentColor"/><circle cx="12" cy="14" r="1" fill="currentColor"/><circle cx="15.5" cy="14" r="1" fill="currentColor"/>'
};

// Original line-icon set for the goal-selection cards — simple stroke
// glyphs, not copied from any brand or icon library.
const GOAL_ICONS = {
  weightLoss: '<path d="M4 17l5-6 4 4 7-9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 6h5v5" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  muscle: '<rect x="2" y="10" width="3" height="4" rx="1" stroke-width="1.5"/><rect x="19" y="10" width="3" height="4" rx="1" stroke-width="1.5"/><rect x="6" y="8.5" width="2.2" height="7" rx="1" stroke-width="1.5"/><rect x="15.8" y="8.5" width="2.2" height="7" rx="1" stroke-width="1.5"/><line x1="8.2" y1="12" x2="15.8" y2="12" stroke-width="1.5"/>',
  strength: '<line x1="2" y1="12" x2="22" y2="12" stroke-width="1.6" stroke-linecap="round"/><rect x="4" y="8" width="3" height="8" rx="1" stroke-width="1.6"/><rect x="17" y="8" width="3" height="8" rx="1" stroke-width="1.6"/>',
  conditioning: '<path d="M2 13h4l2-7 4 14 2-7h8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  beginner: '<path d="M12 21V11" stroke-width="1.6" stroke-linecap="round"/><path d="M12 11C12 7 9 5 5 5c0 4 2 7 7 6z" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 11c0-4 3-6 7-6 0 4-2 7-7 6z" stroke-width="1.4" stroke-linejoin="round"/>'
};

function featureCard(iconKey, title, body) {
  return `<div class="card feature">
    <div class="icon"><svg viewBox="0 0 24 24">${FEATURE_ICONS[iconKey]}</svg></div>
    <div><h3>${title}</h3><p>${body}</p></div>
  </div>`;
}

function goalCard(iconKey, title, body) {
  return `<div class="card goal-card" data-act="scrollPlans">
    <div class="goal-icon"><svg viewBox="0 0 24 24">${GOAL_ICONS[iconKey]}</svg></div>
    <h3>${title}</h3>
    <p>${body}</p>
  </div>`;
}

function starString(rating) {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function backBtn(act, label) {
  return `<button class="btn btn-ghost modal-back" data-act="${act}">← ${label || 'Back'}</button>`;
}
const VIDEO_MAX_MB = 40;
async function uploadVideoFile(file) {
  if (!file) throw new Error('No file chosen.');
  if (file.size > VIDEO_MAX_MB * 1024 * 1024) throw new Error(`Video is over ${VIDEO_MAX_MB} MB — trim it to a short clip (under about 30 seconds) and try again.`);
  const r = await fetch('/api/t/videos', { method: 'POST', credentials: 'include',
    headers: { 'Content-Type': file.type || 'video/mp4', 'X-Requested-With': 'mft' }, body: file });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = { bad_video_type: 'Use an MP4, MOV or WebM video.', video_too_large: `Video is over ${VIDEO_MAX_MB} MB — trim it and try again.`, not_a_video: 'That file is not a valid video.' }[j.error];
    throw new Error(msg || 'Video upload failed.');
  }
  return j.url;
}
function videoTag(src, poster, cls) {
  return src ? `<video class="${cls || 'ex-video'}" controls playsinline preload="metadata" ${poster ? `poster="${escAttr(poster)}"` : ''} src="${escAttr(src)}"></video>` : '';
}

// Phone/iPad Back button & swipe-back: a modal counts as a "page", so Back
// closes it instead of leaving the whole app.
let MODAL_PUSHED = false;
function modalIsOpen() { const m = document.getElementById('modalRoot'); return !!(m && m.children.length); }
new MutationObserver(() => {
  const open = modalIsOpen();
  if (open && !MODAL_PUSHED) { MODAL_PUSHED = true; history.pushState({ modal: 1 }, ''); }
  else if (!open && MODAL_PUSHED) { MODAL_PUSHED = false; history.back(); }
}).observe(document.body, { childList: true, subtree: true });
window.addEventListener('popstate', () => {
  if (MODAL_PUSHED) { MODAL_PUSHED = false; const m = document.getElementById('modalRoot'); if (m) m.innerHTML = ''; }
});

function siteImg(slot) { return ((PUB && PUB.siteImages) || []).find(i => i.slot === slot) || null; }
function siteImgs(slot) { return ((PUB && PUB.siteImages) || []).filter(i => i.slot === slot); }
function escAttr(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

function renderPublic() {
  const heroPhoto = siteImg('hero'), trainerPhoto = siteImg('trainer'), gallery = siteImgs('gallery');
  const plans = PUB.plans || [];
  const popularId = plans.length > 1 ? plans[1].id : (plans[0] ? plans[0].id : null);
  el.innerHTML = `
  <nav><span class="brand"><span class="dot"></span>MOHITFITRACK</span>
    <span><button class="btn btn-ghost" data-act="showLogin">Client / Trainer Login</button></span>
  </nav>
  <div class="hero">
    <div class="hero-inner">
      <div>
        <h1>Train like it's <span class="accent">built for you</span>.</h1>
        <p class="lead">A plan that starts from your numbers and your kitchen — real calorie and macro targets, and a diet built from Indian food you'll actually cook, not a generic template.</p>
        <div class="hero-ctas">
          <button class="btn btn-primary" data-act="scrollPlans">See Plans</button>
          <button class="btn btn-outline" data-act="scrollBmi">Check my BMI</button>
        </div>
      </div>
      <div class="hero-visual${heroPhoto ? ' has-photo' : ''}">
        ${heroPhoto ? `<img class="hero-photo" src="/media/site/${heroPhoto.id}" alt="${escAttr(heroPhoto.caption || 'Training with Mohit')}">` : ''}
        <div class="${heroPhoto ? 'ring-overlay' : ''}">${macroRingSvg()}</div>
        <span class="cap">Sample output — your targets are calculated from your own height, weight, activity level and goal.</span>
      </div>
    </div>
  </div>
  <div class="section container">
    <h2>What are you working towards?</h2>
    <p class="sub">Pick what fits — it shapes the plan the assessment below builds for you.</p>
    <div class="grid goal-grid">
      ${goalCard('weightLoss', 'Weight Loss', 'Structured training and nutrition guidance for sustainable progress.')}
      ${goalCard('muscle', 'Muscle Building', 'Personalized training and nutrition designed around muscle development.')}
      ${goalCard('strength', 'Strength', 'Structured progressive training that builds real strength over time.')}
      ${goalCard('conditioning', 'Fitness & Conditioning', 'Improve fitness, endurance and everyday movement.')}
      ${goalCard('beginner', 'Beginner Fitness', 'A structured starting point if you\'re new to training.')}
    </div>
  </div>
  ${gallery.length ? `<div class="section container" id="gallery">
    <h2>Inside the training</h2>
    <div class="gallery-grid">
      ${gallery.map(g => `<figure class="gallery-item"><img loading="lazy" src="/media/site/${g.id}" alt="${escAttr(g.caption || 'Training photo')}">${g.caption ? `<figcaption>${escAttr(g.caption)}</figcaption>` : ''}</figure>`).join('')}
    </div>
  </div>` : ''}
  <div class="section container how-it-works">
    <h2>How MohitFitRack works</h2>
    <p class="sub">Your plan isn't a PDF you get once — it keeps evolving with you.</p>
    <div class="steps-row">
      <div class="step"><span class="step-num">1</span><h3>Tell us your goals</h3><p>Goal, experience, training frequency, diet preference and what equipment you have.</p></div>
      <div class="step"><span class="step-num">2</span><h3>Get your plan</h3><p>Mohit builds your personalized workout and nutrition plan around it.</p></div>
      <div class="step"><span class="step-num">3</span><h3>Train & track</h3><p>Follow your plan, log workouts and weight, mark exercises complete.</p></div>
      <div class="step"><span class="step-num">4</span><h3>Adjust & improve</h3><p>Mohit updates your plan as you progress — it's never a one-time file.</p></div>
    </div>
  </div>
  <div class="section container">
    <h2>Why train here</h2>
    <p class="sub">Every plan is generated for the person, not copy-pasted from a template.</p>
    <div class="grid">
      ${featureCard('thali', 'Indian food, not a template', 'Breakfast, lunch and dinner built from North and South Indian, Punjabi, Gujarati and Bengali dishes you recognise — matched to your diet type and what you dislike.')}
      ${featureCard('target', 'Real calorie & macro targets', 'Your plan starts from your height, weight, activity level and goal, using a standard metabolic formula — not a one-size-fits-all number.')}
      ${featureCard('calendar', '1-on-1 sessions, online or in-person', 'Book time directly with Mohit — a video call or an in-person session — and he confirms the time and details.')}
      ${featureCard('chat', 'Coaching over WhatsApp', 'Questions, check-ins and form corrections happen where you already are, not buried in an app you forget to open.')}
      ${featureCard('rupee', 'Simple UPI payment', 'Pay by UPI, submit your details, and your trainer activates your plan directly — no payment gateway, no hidden fees.')}
    </div>
  </div>
  <div class="section container" id="plans">
    <h2>Membership Plans</h2>
    <p class="sub">Pick a plan and build yours — the assessment takes about two minutes.</p>
    <div class="grid">
      ${plans.map(p => `
        <div class="card">
          ${p.id === popularId ? '<span class="plan-badge">Most Popular</span><br>' : ''}
          <h3>${p.name}</h3>
          <p style="color:var(--mist)">${p.description || ''}</p>
          ${p.options.map(o => `<div class="plan-price">₹${o.price} <span style="font-size:13px;color:var(--mist)">/ ${o.duration_label}</span></div>`).join('')}
          <button class="btn btn-primary" data-act="request" data-plan="${p.id}" data-option="${p.options[0] ? p.options[0].id : ''}">Build My Plan</button>
        </div>`).join('')}
    </div>
  </div>
  <div class="section container" id="bmi">
    <h2>BMI Calculator</h2>
    <p class="sub">A quick starting point — your real targets come from the full assessment above.</p>
    <div class="card" style="max-width:420px">
      <div class="row">
        <div><label>Height (cm)</label><input id="bmiH" type="number" placeholder="170"></div>
        <div><label>Weight (kg)</label><input id="bmiW" type="number" placeholder="70"></div>
      </div>
      <button class="btn btn-ghost" data-act="calcBmi">Calculate BMI</button>
      <div id="bmiResult" style="margin-top:12px"></div>
    </div>
  </div>
  <div class="section container">
    <h2>About your trainer</h2>
    <div class="about">
      ${trainerPhoto ? `<img class="avatar-photo" src="/media/site/${trainerPhoto.id}" alt="Mohit">` : '<div class="avatar">M</div>'}
      <div>
        <h3 style="font-size:19px;margin-bottom:2px">Mohit</h3>
        <p>Mohit coaches everyday clients — not just athletes — through fat loss, muscle gain and general fitness, with a focus on plans people can actually stick to in day-to-day Indian life. Diet plans are built around familiar regional food rather than asking clients to switch to foods they don't eat, and progress is tracked and adjusted through regular check-ins rather than handed over once and forgotten.</p>
      </div>
    </div>
  </div>
  <div class="section container" id="testimonials">
    <h2>What clients say</h2>
    ${PUB.overallRating ? `<p class="sub" style="margin-bottom:18px"><span style="color:var(--saffron);font-size:18px;letter-spacing:1px">${starString(Math.round(PUB.overallRating))}</span> ${PUB.overallRating} overall · ${PUB.reviewCount} review${PUB.reviewCount === 1 ? '' : 's'}</p>` : `<p class="sub">Genuine reviews from real clients — approved by Mohit, never written for the site.</p>`}
    <div class="grid">
      ${(PUB.reviews || []).map(r => `<div class="card">
        <span style="color:var(--saffron);font-size:14px;letter-spacing:1px">${starString(r.rating)}</span>
        ${r.text ? `<p style="margin:8px 0">"${r.text}"</p>` : ''}
        <b style="font-size:13.5px">— ${r.display_name}</b>${r.goal ? `<span style="color:var(--mist);font-size:12.5px"> · ${r.goal}</span>` : ''}
      </div>`).join('') || '<p style="color:var(--mist)">No reviews yet — be among the first to build a plan.</p>'}
    </div>
  </div>
  <footer class="site-footer">MOHITFITRACK · Personalized coaching, built around you</footer>
  <div id="modalRoot"></div>
  `;
}

// ---------- Build My Plan: 3-step assessment ----------
let RF_STATE = {}, RF_STEP = 1, RF_PLAN = null, RF_OPTION = null;

function requestFormModal(planId, optionId) {
  RF_STATE = {}; RF_STEP = 1; RF_PLAN = planId; RF_OPTION = optionId;
  renderRequestStep();
}

function captureStep() {
  document.querySelectorAll('#rfForm [id]').forEach(elm => { RF_STATE[elm.id] = elm.value.trim(); });
}

function rfWrap(stepLabel, bodyHtml, navHtml) {
  const plan = PUB.plans.find(p => p.id === RF_PLAN);
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:480px;width:92%;max-height:85vh;overflow:auto">
      <h3>Build My Plan — ${plan ? plan.name : ''}</h3>
      <p style="color:var(--mist);font-size:13px;margin-top:-6px">${stepLabel}</p>
      <form id="rfForm">${bodyHtml}</form>
      <div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end">${navHtml}</div>
    </div>
  </div>`;
}

function rfVal(id, fallback) { return RF_STATE[id] !== undefined ? RF_STATE[id] : (fallback || ''); }
function rfOpt(value, label, currentId) {
  return `<option value="${value}" ${rfVal(currentId) === value ? 'selected' : ''}>${label}</option>`;
}

function renderRequestStep() {
  if (RF_STEP === 1) {
    rfWrap('Step 1 of 3 — About You', `
      <label>Full name</label><input id="rf_name" value="${rfVal('rf_name')}">
      <label>Mobile number (with country code)</label><input id="rf_mobile" placeholder="9198XXXXXXXX" value="${rfVal('rf_mobile')}">
      <label>Email (optional)</label><input id="rf_email" value="${rfVal('rf_email')}">
      <div class="row">
        <div><label>Age</label><input id="rf_age" type="number" value="${rfVal('rf_age')}"></div>
        <div><label>Gender</label><select id="rf_gender">${['Male','Female','Other'].map(g=>rfOpt(g,g,'rf_gender')).join('')}</select></div>
      </div>
      <div class="row">
        <div><label>Height (cm)</label><input id="rf_height" type="number" value="${rfVal('rf_height')}"></div>
        <div><label>Weight (kg)</label><input id="rf_weight" type="number" value="${rfVal('rf_weight')}"></div>
      </div>`,
      `<button type="button" class="btn btn-primary" data-act="rfNext">Next</button>`);
  } else if (RF_STEP === 2) {
    rfWrap('Step 2 of 3 — Your Goal', `
      <label>Fitness goal</label><select id="rf_goal">${[
        'Weight Loss','Fat Loss','Muscle Gain','Gain Weight','Body Recomposition','Strength','General Fitness'
      ].map(g=>rfOpt(g,g,'rf_goal')).join('')}</select>
      <label>Target weight (kg, optional)</label><input id="rf_target_weight" type="number" value="${rfVal('rf_target_weight')}">
      <label>Activity level</label><select id="rf_activity">
        ${rfOpt('sedentary','Sedentary (little/no exercise)','rf_activity')}
        ${rfOpt('light','Lightly active (1-3 days/week)','rf_activity')}
        ${rfOpt('moderate','Moderately active (3-5 days/week)','rf_activity')}
        ${rfOpt('active','Active (6-7 days/week)','rf_activity')}
        ${rfOpt('very_active','Very active (physical job + training)','rf_activity')}
      </select>`,
      `<button type="button" class="btn btn-ghost" data-act="rfBack">Back</button>
       <button type="button" class="btn btn-primary" data-act="rfNext">Next</button>`);
  } else {
    rfWrap('Step 3 of 3 — Food & Lifestyle', `
      <label>Food preference</label><select id="rf_diet">${['Vegetarian','Eggetarian','Non-vegetarian','Vegan'].map(g=>rfOpt(g,g,'rf_diet')).join('')}</select>
      <label>Cuisine preference</label><select id="rf_cuisine">${[
        ['mixed','Mixed / No preference'],['north','North Indian'],['south','South Indian'],
        ['punjabi','Punjabi'],['gujarati','Gujarati'],['bengali','Bengali'],['continental','Continental']
      ].map(([v,l])=>rfOpt(v,l,'rf_cuisine')).join('')}</select>
      <label>Foods you don't like (optional)</label><textarea id="rf_dislikes" rows="2" placeholder="e.g. broccoli, mushroom">${rfVal('rf_dislikes')}</textarea>
      <div class="row">
        <div><label>Meals per day</label><select id="rf_meals_per_day">${[2,3,4,5].map(n=>rfOpt(String(n),String(n),'rf_meals_per_day')).join('')}</select></div>
        <div><label>Budget</label><select id="rf_budget">${['Budget','Moderate','Premium'].map(g=>rfOpt(g,g,'rf_budget')).join('')}</select></div>
      </div>
      <label>Cooking availability</label><select id="rf_cooking">${[
        'I cook daily','I can cook once a day','I meal prep','I mostly eat outside'
      ].map(g=>rfOpt(g,g,'rf_cooking')).join('')}</select>
      <label>Injuries / medical conditions (optional)</label><textarea id="rf_med" rows="2" placeholder="e.g. knee injury, back pain, asthma">${rfVal('rf_med')}</textarea>
      <label>Food allergies (optional)</label><textarea id="rf_allergies" rows="2" placeholder="e.g. peanuts, lactose intolerant">${rfVal('rf_allergies')}</textarea>`,
      `<button type="button" class="btn btn-ghost" data-act="rfBack">Back</button>
       <button type="button" class="btn btn-primary" data-act="rfSubmit">Send Request</button>`);
  }
}

async function submitRequest() {
  captureStep();
  const b = {
    name: RF_STATE.rf_name, mobile: RF_STATE.rf_mobile, email: RF_STATE.rf_email,
    age: Number(RF_STATE.rf_age) || null, gender: RF_STATE.rf_gender,
    height_cm: Number(RF_STATE.rf_height) || null, weight_kg: Number(RF_STATE.rf_weight) || null,
    goal: RF_STATE.rf_goal, target_weight_kg: Number(RF_STATE.rf_target_weight) || null, activity_level: RF_STATE.rf_activity,
    diet_type: RF_STATE.rf_diet, cuisine: RF_STATE.rf_cuisine, dislikes: RF_STATE.rf_dislikes,
    meals_per_day: Number(RF_STATE.rf_meals_per_day) || null, cooking_pref: RF_STATE.rf_cooking, budget: RF_STATE.rf_budget,
    medical_notes: RF_STATE.rf_med, allergies: RF_STATE.rf_allergies,
    plan_id: RF_PLAN, plan_option_id: RF_OPTION
  };
  if (!b.name || !b.mobile) { RF_STEP = 1; renderRequestStep(); return toast('Name and mobile are required.'); }
  const r = await api('/api/requests', { method: 'POST', body: b });
  document.getElementById('modalRoot').innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40">
      <div class="card" style="max-width:420px;width:92%;text-align:center">
        <h3>Request Received</h3>
        <p>Thanks ${b.name.split(' ')[0]}! Your personalized plan request has been recorded.</p>
        ${r.whatsapp.delivered
          ? `<p>We've notified your trainer automatically.</p>`
          : `<p>Tap below to notify your trainer on WhatsApp so we can arrange manual payment.</p>
             <a class="btn btn-primary" href="${r.whatsapp.link}" target="_blank" rel="noopener">Open WhatsApp</a>`}
        <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
      </div>
    </div>`;
}

function v(id) { return document.getElementById(id).value.trim(); }

function loginModal() {
  document.getElementById('modalRoot') || (document.body.insertAdjacentHTML('beforeend', '<div id="modalRoot"></div>'));
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:360px;width:92%">
      <h3>Login</h3>
      <label>Mobile number</label><input id="lg_mobile">
      <label>Password</label><input id="lg_pw" type="password">
      <button class="btn btn-primary" data-act="doLogin">Log in</button>
    </div>
  </div>`;
}

async function doLogin() {
  try {
    await api('/api/auth/login', { method: 'POST', body: { mobile: v('lg_mobile'), password: v('lg_pw') } });
    STATE = await api('/api/state'); ROLE = STATE.role;
    render();
  } catch { toast('Invalid mobile or password.'); }
}

async function logout() { await api('/api/auth/logout', { method: 'POST' }); ROLE = null; STATE = null; render(); }

function renderClient() {
  const c = STATE.client;
  el.innerHTML = `
  <nav><span class="brand">MOHITFITRACK</span><button class="btn btn-ghost" data-act="logout">Log out</button></nav>
  <div class="container">
    <h2>Welcome, ${STATE.name}</h2>
    ${!c || c.membership_status !== 'ACTIVE' ? `<div class="card">Your membership isn't active yet. Please contact your trainer to complete payment.</div>` : `
    <div class="grid">
      <div class="card"><b>Membership</b><br>${c.start_date} → ${c.end_date}<br><span class="badge badge-active">ACTIVE</span></div>
      <div class="card">
        <b>Log today's weight</b>
        <label>Weight (kg)</label><input id="wLog" type="number">
        <button class="btn btn-ghost" data-act="logWeight">Save & recalc BMI</button>
        <div id="wResult"></div>
      </div>
      ${c.calorie_target ? `<div class="card"><b>Your Daily Targets</b><br>
        ${c.calorie_target} kcal · ${c.protein_target}g protein · ${c.carbs_target}g carbs · ${c.fat_target}g fat</div>` : ''}
    </div>
    <h3 style="margin-top:24px">Today's Workout</h3>
    ${renderTodayWorkout(STATE.workout)}
    <h3 style="margin-top:24px">Today's Diet</h3>
    ${renderTodayDiet(STATE.diet)}
    <h3 style="margin-top:24px">BMI History</h3>
    ${renderBmiHistory(STATE.bmiHistory)}

    <h3 style="margin-top:24px">1-on-1 Sessions</h3>
    <div class="grid">
      <div class="card">
        <b>Request a session</b>
        <label>Type</label>
        <select id="sessType"><option value="online">Online (video call)</option><option value="in_person">In-person</option></select>
        <div class="row">
          <div><label>Date</label><input id="sessDate" type="date"></div>
          <div><label>Time</label><input id="sessTime" type="time"></div>
        </div>
        <label>Note (optional)</label>
        <textarea id="sessNote" rows="2" placeholder="Anything your trainer should know"></textarea>
        <button class="btn btn-primary" data-act="requestSession">Request Session</button>
      </div>
      <div class="card">
        <b>Your sessions</b>
        ${(STATE.sessions || []).length ? STATE.sessions.map(s => `
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
            <span class="badge badge-${s.status === 'CONFIRMED' ? 'active' : s.status === 'DECLINED' || s.status === 'CANCELLED' ? 'declined' : 'pending'}">${s.status}</span>
            <span style="font-size:13px"> · ${s.type === 'online' ? 'Online' : 'In-person'} · Requested ${s.requested_date} ${s.requested_time}</span>
            ${s.status === 'CONFIRMED' ? `<div style="font-size:13px;margin-top:4px">Confirmed: <b>${s.confirmed_date} ${s.confirmed_time}</b>${s.location_or_link ? `<br>${s.type === 'online' ? 'Link' : 'Location'}: ${s.location_or_link}` : ''}</div>` : ''}
          </div>`).join('') : '<p style="color:var(--mist)">No sessions requested yet.</p>'}
      </div>
    </div>

    <h3 style="margin-top:24px">Leave a Review</h3>
    <div class="card" style="max-width:480px">
      ${STATE.reviews && STATE.reviews[0] ? `<p style="color:var(--mist);font-size:13px">Your review is <b>${STATE.reviews[0].status}</b>. Submitting again replaces it and sends it back for review.</p>` : ''}
      <label>Rating</label>
      <select id="revRating">${[5,4,3,2,1].map(n => `<option value="${n}">${'★'.repeat(n)}${'☆'.repeat(5-n)}</option>`).join('')}</select>
      <label>Your experience (optional)</label>
      <textarea id="revText" rows="3" placeholder="What was your coaching experience like?">${STATE.reviews && STATE.reviews[0] ? STATE.reviews[0].text || '' : ''}</textarea>
      <button class="btn btn-primary" data-act="submitReview">Submit Review</button>
    </div>
    `}
  </div>`;
}

function dayIndexToday() { return (new Date().getDay() + 6) % 7; } // Monday=0

function exPhoto(src, cls) {
  return src ? `<img class="${cls || 'ex-photo'}" loading="lazy" src="${escAttr(src)}" alt="">` : '';
}

function renderTodayWorkout(workout) {
  if (!workout || !workout.length) return `<p style="color:var(--mist)">No workout plan assigned yet.</p>`;
  const day = workout[dayIndexToday() % workout.length];
  if (!day.items.length) return `<div class="card"><b>${day.label}</b><p style="color:var(--mist)">Rest day — recover well.</p></div>`;
  return `<div class="card"><b>${day.label}</b>
    <div class="ex-list">
    ${day.items.map((i, n) => `<div class="ex-row">
      ${exPhoto(i.image_url)}
      <div class="ex-body">
        <div class="ex-title"><span class="ex-n">${n + 1}</span> ${i.exercise_name}</div>
        <div class="ex-meta">${i.sets} × ${i.reps} · Rest ${i.rest_seconds || 0}s${i.target ? ' · ' + i.target : ''}</div>
        ${i.instructions ? `<p class="ex-how">${i.instructions}</p>` : ''}
        ${i.form_control ? `<p class="ex-form"><b>Form:</b> ${i.form_control}</p>` : ''}
        ${videoTag(i.video_url, i.image_url)}
      </div></div>`).join('')}
    </div></div>`;
}
function mealMacros(m) {
  if (m.calories == null) return '<span style="color:var(--mist)">—</span>';
  return `${m.calories} kcal · ${m.protein_g}g P · ${m.carbs_g}g C · ${m.fat_g}g F`;
}
function renderTodayDiet(diet) {
  if (!diet || !diet.length) return `<p style="color:var(--mist)">No diet plan assigned yet.</p>`;
  const day = diet[dayIndexToday() % diet.length];
  return `<div class="card"><b>${day.label}</b><p style="color:var(--mist);font-size:13px">${day.guideline || ''}</p>
    <div class="ex-list">
    ${day.meals.map(m => `<div class="ex-row">
      ${exPhoto(m.image_url, 'ex-photo meal-photo')}
      <div class="ex-body">
        <div class="ex-title">${m.meal_name}</div>
        <p class="ex-how">${m.items_text}</p>
        <div class="ex-meta">${mealMacros(m)}</div>
        ${m.note ? `<p class="ex-form">${m.note}</p>` : ''}
      </div></div>`).join('')}
    </div></div>`;
}
function renderBmiHistory(hist) {
  if (!hist || !hist.length) return `<p style="color:var(--mist)">No BMI records yet.</p>`;
  return `<table><tr><th>Date</th><th>Weight</th><th>BMI</th><th>Category</th></tr>
    ${hist.map(r => `<tr><td>${r.date}</td><td>${r.weight_kg}kg</td><td>${r.bmi}</td><td>${r.category}</td></tr>`).join('')}
    </table>`;
}

function renderTrainer() {
  el.innerHTML = `
  <nav><span class="brand">MOHITFITRACK · Trainer</span><button class="btn btn-ghost" data-act="logout">Log out</button></nav>
  <div class="container">
    <h2>Subscription Requests</h2>
    <table><tr><th>Name</th><th>Mobile</th><th>Status</th><th>Action</th></tr>
    ${STATE.requests.map(r => `<tr>
      <td>${r.name}</td><td>${r.mobile}</td>
      <td><span class="badge badge-${r.status === 'ACTIVE' ? 'active' : r.status === 'DECLINED' ? 'declined' : 'pending'}">${r.status}</span></td>
      <td>
        <button class="btn btn-ghost" data-act="viewRequest" data-req="${r.id}">Details</button>
        ${r.status !== 'ACTIVE' && r.status !== 'DECLINED' ? `
        <select data-req="${r.id}" data-act="setStatus">
          <option value="">Set status…</option>
          <option value="CONTACTED">Contacted</option>
          <option value="PAYMENT_PENDING">Payment Pending</option>
          <option value="PAYMENT_RECEIVED">Payment Received</option>
          <option value="DECLINED">Declined</option>
        </select>
        <button class="btn btn-ghost" data-act="activate" data-req="${r.id}">Confirm Payment & Activate</button>` : ''}
      </td>
    </tr>`).join('')}
    </table>

    <h2 style="margin-top:28px">Clients</h2>
    <table><tr><th>Name</th><th>Mobile</th><th>Status</th><th>Ends</th><th>Details</th><th>Assign</th></tr>
    ${STATE.clients.map(c => `<tr>
      <td>${c.name}</td><td>${c.mobile}</td><td>${c.membership_status}</td><td>${c.end_date || ''}</td>
      <td><button class="btn btn-ghost" data-act="viewClient" data-client="${c.id}">Details</button></td>
      <td>
        <select data-client="${c.id}" data-kind="workout_plan_id" data-act="assign">
          <option value="">Workout…</option>
          ${STATE.workoutTemplates.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}
        </select>
        <select data-client="${c.id}" data-kind="diet_plan_id" data-act="assign">
          <option value="">Diet…</option>
          ${STATE.dietTemplates.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
        </select>
      </td>
    </tr>`).join('')}
    </table>

    <h2 style="margin-top:28px">Workout Plans</h2>
    <div class="grid">
      ${STATE.workoutTemplates.map(w => `
        <div class="card">
          <h3>${w.name}</h3>
          <button class="btn btn-ghost" data-act="viewPlan" data-kind="workout" data-id="${w.id}">View</button>
        </div>`).join('') || '<p style="color:var(--mist)">No workout plans yet.</p>'}
    </div>
    <div style="margin-top:14px"><button class="btn btn-ghost" data-act="openExerciseLibrary">Exercise Library — upload photos</button></div>

    <h2 style="margin-top:28px">Homepage Photos</h2>
    <div class="card"><p style="color:var(--mist);font-size:13.5px;margin-top:0">Add your own photos to the public front page: a main photo at the top, your portrait in the About section, and a gallery of up to 8 training photos.</p>
      <button class="btn btn-ghost" data-act="openSitePhotos">Manage homepage photos</button></div>

    <h2 style="margin-top:28px">Diet Plans</h2>
    <div class="grid">
      ${STATE.dietTemplates.map(d => `
        <div class="card">
          <h3>${d.name}</h3>
          <button class="btn btn-ghost" data-act="viewPlan" data-kind="diet" data-id="${d.id}">View</button>
        </div>`).join('') || '<p style="color:var(--mist)">No diet plans yet.</p>'}
    </div>

    <h2 style="margin-top:28px">1-on-1 Session Requests</h2>
    <table><tr><th>Client</th><th>Type</th><th>Requested</th><th>Status</th><th>Action</th></tr>
    ${(STATE.sessions || []).map(s => `<tr>
      <td>${s.client_name}</td><td>${s.type === 'online' ? 'Online' : 'In-person'}</td>
      <td>${s.requested_date} ${s.requested_time}</td>
      <td><span class="badge badge-${s.status === 'CONFIRMED' ? 'active' : s.status === 'DECLINED' || s.status === 'CANCELLED' ? 'declined' : 'pending'}">${s.status}</span></td>
      <td>${s.status === 'REQUESTED' ? `<button class="btn btn-ghost" data-act="confirmSession" data-id="${s.id}" data-date="${s.requested_date}" data-time="${s.requested_time}" data-type="${s.type}">Confirm</button>
        <button class="btn btn-ghost" data-act="declineSession" data-id="${s.id}">Decline</button>` : s.status === 'CONFIRMED' ? `<button class="btn btn-ghost" data-act="completeSession" data-id="${s.id}">Mark Completed</button>` : ''}</td>
    </tr>`).join('') || '<tr><td colspan="5" style="color:var(--mist)">No session requests yet.</td></tr>'}
    </table>

    <h2 style="margin-top:28px">Reviews</h2>
    <table><tr><th>Client</th><th>Rating</th><th>Review</th><th>Status</th><th>Action</th></tr>
    ${(STATE.reviews || []).map(r => `<tr>
      <td>${r.display_name}</td><td>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</td>
      <td style="max-width:260px;font-size:13px">${r.text || ''}</td>
      <td><span class="badge badge-${r.status === 'APPROVED' ? 'active' : r.status === 'REJECTED' ? 'declined' : 'pending'}">${r.status}</span></td>
      <td>${r.status !== 'APPROVED' ? `<button class="btn btn-ghost" data-act="moderateReview" data-id="${r.id}" data-status="APPROVED">Approve</button>` : ''}
          ${r.status !== 'REJECTED' ? `<button class="btn btn-ghost" data-act="moderateReview" data-id="${r.id}" data-status="REJECTED">Reject</button>` : ''}</td>
    </tr>`).join('') || '<tr><td colspan="5" style="color:var(--mist)">No reviews yet.</td></tr>'}
    </table>
  </div>
  <div id="modalRoot"></div>`;
}

function detailRow(label, value) {
  return `<p><b>${label}:</b> ${value && String(value).trim() ? value : '<span style="color:var(--mist)">—</span>'}</p>`;
}

function viewRequestModal(id) {
  const r = STATE.requests.find(x => x.id === id);
  if (!r) return;
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:480px;width:94%;max-height:85vh;overflow:auto">
      ${backBtn('closeAllModals', 'Back')}
      <h3>${r.name}</h3>
      ${detailRow('Mobile', r.mobile)}
      ${detailRow('Email', r.email)}
      ${detailRow('Age', r.age)}
      ${detailRow('Gender', r.gender)}
      ${detailRow('Height (cm)', r.height_cm)}
      ${detailRow('Weight (kg)', r.weight_kg)}
      ${detailRow('Goal', r.goal)}
      ${detailRow('Diet type', r.diet_type)}
      ${detailRow('Target weight (kg)', r.target_weight_kg)}
      ${detailRow('Activity level', r.activity_level)}
      ${detailRow('Cuisine preference', r.cuisine)}
      ${detailRow('Foods disliked', r.dislikes)}
      ${detailRow('Meals per day', r.meals_per_day)}
      ${detailRow('Cooking availability', r.cooking_pref)}
      ${detailRow('Budget', r.budget)}
      ${detailRow('Injuries / medical conditions', r.medical_notes)}
      ${detailRow('Food allergies', r.allergies)}
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

function viewClientModal(id) {
  const c = STATE.clients.find(x => x.id === id);
  if (!c) return;
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:480px;width:94%;max-height:85vh;overflow:auto">
      ${backBtn('closeAllModals', 'Back')}
      <h3>${c.name}</h3>
      ${detailRow('Mobile', c.mobile)}
      ${detailRow('Membership', c.membership_status)}
      ${detailRow('Started', c.start_date)}
      ${detailRow('Ends', c.end_date)}
      ${detailRow('Height (cm)', c.height_cm)}
      ${detailRow('Weight (kg)', c.weight_kg)}
      ${detailRow('Goal', c.goal)}
      ${detailRow('Target weight (kg)', c.target_weight_kg)}
      ${detailRow('Diet type', c.diet_type)}
      ${detailRow('Activity level', c.activity_level)}
      ${detailRow('Cuisine preference', c.cuisine)}
      ${detailRow('Foods disliked', c.dislikes)}
      ${detailRow('Meals per day', c.meals_per_day)}
      ${detailRow('Cooking availability', c.cooking_pref)}
      ${detailRow('Budget', c.budget)}
      ${detailRow('Daily targets', c.calorie_target ? `${c.calorie_target} kcal · ${c.protein_target}g P · ${c.carbs_target}g C · ${c.fat_target}g F` : '')}
      ${detailRow('Injuries / medical conditions', c.notes)}
      ${detailRow('Food allergies', c.allergies)}
      ${c.workout_plan_id || c.diet_plan_id ? `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        ${c.workout_plan_id ? `<button class="btn btn-ghost" data-act="viewPlan" data-from="${c.id}" data-kind="workout" data-id="${c.workout_plan_id}">View / edit workout plan</button>` : ''}
        ${c.diet_plan_id ? `<button class="btn btn-ghost" data-act="viewPlan" data-from="${c.id}" data-kind="diet" data-id="${c.diet_plan_id}">View / edit diet plan</button>` : ''}
      </div>` : ''}
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

let VP_KIND = null, VP_ID = null, VP_FROM = null;

async function viewPlanModal(kind, id) {
  VP_KIND = kind; VP_ID = id;
  const r = await api(`/api/t/plans/${kind}/${id}`);
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:620px;width:94%;max-height:85vh;overflow:auto">
      ${VP_FROM ? backBtn('planBack', 'Back to client') : backBtn('closeAllModals', 'Back')}
      <h3>${r.plan.name}</h3>
      ${r.plan.is_template ? `
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select id="dupClient" style="width:auto;margin:0"><option value="">Duplicate for client…</option>
          ${(STATE.clients || []).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
        </select>
        <button class="btn btn-ghost" data-act="duplicatePlan" data-kind="${kind}" data-id="${r.plan.id}">Duplicate &amp; Assign</button>
      </div>` : ''}
      ${r.days.map(d => kind === 'workout' ? `
        <div style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <b>${d.label}</b>
            <button class="btn btn-ghost" data-act="editWorkoutDay" data-plan="${r.plan.id}" data-day="${d.id}" data-label="${d.label.replace(/"/g, '&quot;')}">Edit</button>
          </div>
          <table><tr><th></th><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th></tr>
          ${d.items.map(i => `<tr><td>${i.image_url ? `<img src="${escAttr(i.image_url)}" class="ex-thumb" alt="">` : ''}</td><td>${i.exercise_name}${i.video_url ? ' <span title="Has video" style="color:var(--saffron)">▶</span>' : ''}</td><td>${i.sets}</td><td>${i.reps}</td><td>${i.rest_seconds || ''}s</td></tr>`).join('') || '<tr><td colspan="5" style="color:var(--mist)">No exercises added.</td></tr>'}
          </table>
        </div>` : `
        <div style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <b>${d.label}</b>
            <button class="btn btn-ghost" data-act="editDietDay" data-plan="${r.plan.id}" data-day="${d.id}">Edit</button>
          </div>
          ${d.guideline ? `<p style="color:var(--mist);font-size:13px">${d.guideline}</p>` : ''}
          <table><tr><th></th><th>Meal</th><th>Items</th><th>Macros</th></tr>
          ${d.meals.map(m => `<tr><td>${m.image_url ? `<img src="${escAttr(m.image_url)}" class="ex-thumb" alt="">` : ''}</td><td>${m.meal_name}</td><td>${m.items_text}</td><td style="font-size:12px">${mealMacros(m)}</td></tr>`).join('') || '<tr><td colspan="4" style="color:var(--mist)">No meals added.</td></tr>'}
          </table>
        </div>`).join('') || '<p style="color:var(--mist);margin-top:12px">This plan has no days set up yet.</p>'}
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

// ---------- Edit a workout day's exercises ----------
let WD_STATE = [], WD_PLAN_ID = null, WD_DAY_ID = null, WD_LABEL = '';

function blankExercise() {
  return { exercise_name: '', target: '', sets: 3, reps: '10', rest_seconds: 60, instructions: '', form_control: '', image_url: null, video_url: null };
}

function editWorkoutDayModal(planId, dayId, label, items) {
  WD_PLAN_ID = planId; WD_DAY_ID = dayId; WD_LABEL = label;
  WD_STATE = items.map(i => ({ ...i }));
  renderEditWorkoutDay();
}

function wdCapture() {
  document.querySelectorAll('[data-wd]').forEach(elm => {
    const i = Number(elm.dataset.i), field = elm.dataset.wd;
    if (WD_STATE[i]) WD_STATE[i][field] = elm.value;
  });
}

function renderEditWorkoutDay() {
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40">
    <div class="card" style="max-width:680px;width:96%;max-height:88vh;overflow:auto">
      ${backBtn('wdCancel', 'Back to plan')}
      <h3>Edit — ${WD_LABEL}</h3>
      ${WD_STATE.map((it, i) => `
        <div class="card" style="margin-top:10px;padding:12px">
          <div class="row">
            <div><label>Exercise name</label><input data-wd="exercise_name" data-i="${i}" value="${(it.exercise_name || '').replace(/"/g, '&quot;')}"></div>
            <div><label>Target muscles</label><input data-wd="target" data-i="${i}" value="${(it.target || '').replace(/"/g, '&quot;')}"></div>
          </div>
          <div class="row">
            <div><label>Sets</label><input type="number" data-wd="sets" data-i="${i}" value="${it.sets || ''}"></div>
            <div><label>Reps</label><input data-wd="reps" data-i="${i}" value="${it.reps || ''}"></div>
            <div><label>Rest (sec)</label><input type="number" data-wd="rest_seconds" data-i="${i}" value="${it.rest_seconds || ''}"></div>
          </div>
          <label>How to perform</label><textarea data-wd="instructions" data-i="${i}" rows="2">${it.instructions || ''}</textarea>
          <label>Form / control</label><textarea data-wd="form_control" data-i="${i}" rows="2">${it.form_control || ''}</textarea>
          <div class="photo-edit">
            ${it.image_url ? `<img class="ex-thumb-lg" src="${escAttr(it.image_url)}" alt="">` : '<div class="ex-thumb-lg ph">No photo</div>'}
            <label class="btn btn-ghost" style="cursor:pointer;font-size:13px;padding:8px 12px">${it.image_url ? 'Replace photo' : 'Add photo'}
              <input type="file" accept="image/*" data-act="wdPhoto" data-i="${i}" style="display:none"></label>
            ${it.image_url ? `<button class="btn btn-ghost" style="font-size:13px;padding:8px 12px" data-act="wdPhotoRemove" data-i="${i}">Remove photo</button>` : ''}
          </div>
          <div class="photo-edit">
            ${it.video_url ? `<video class="ex-video-sm" controls playsinline preload="metadata" src="${escAttr(it.video_url)}"></video>` : '<div class="ex-thumb-lg ph">No video</div>'}
            <label class="btn btn-ghost" style="cursor:pointer;font-size:13px;padding:8px 12px">${it.video_url ? 'Replace video' : 'Add video'}
              <input type="file" accept="video/*" data-act="wdVideo" data-i="${i}" style="display:none"></label>
            ${it.video_url ? `<button class="btn btn-ghost" style="font-size:13px;padding:8px 12px" data-act="wdVideoRemove" data-i="${i}">Remove video</button>` : ''}
          </div>
          <div style="margin-top:6px;display:flex;gap:6px">
            <button class="btn btn-ghost" data-act="wdMoveUp" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑ Move up</button>
            <button class="btn btn-ghost" data-act="wdMoveDown" data-i="${i}" ${i === WD_STATE.length - 1 ? 'disabled' : ''}>↓ Move down</button>
            <button class="btn btn-ghost" data-act="wdRemove" data-i="${i}">Remove</button>
          </div>
        </div>`).join('') || '<p style="color:var(--mist);margin-top:10px">No exercises yet — add one below.</p>'}
      <div style="margin-top:12px"><button class="btn btn-ghost" data-act="wdAdd">+ Add Exercise</button></div>
      <div style="margin-top:14px;display:flex;gap:8px">
        <button class="btn btn-primary" data-act="wdSave">Save Changes</button>
        <button class="btn btn-ghost" data-act="wdCancel">Cancel</button>
      </div>
    </div>
  </div>`;
}

// ---------- Exercise library: upload a photo per exercise ----------
// Resized client-side to a small JPEG (max 480px, quality ~0.72) before
// sending as a data: URL, so each photo stays well under the server's
// 400KB cap and the SQLite row stays small.
function resizeImageForUpload(file, maxDim, quality) {
  maxDim = maxDim || 480; quality = quality || 0.72;
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      img.onerror = () => reject(new Error('image_decode_failed'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function exerciseLibraryModal() {
  const r = await api('/api/t/exercises');
  const exercises = r.exercises;
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:720px;width:94%;max-height:85vh;overflow:auto">
      ${backBtn('closeAllModals', 'Back')}
      <h3>Exercise Library</h3>
      <p style="color:var(--mist);font-size:13px;margin-top:-6px">Add a photo or a short video (up to 40 MB) for any exercise — it appears everywhere that exercise is used across all plans.</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        ${exercises.map(ex => `
          <div class="card" style="padding:12px">
            ${ex.image_url ? `<img src="${ex.image_url}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;margin-bottom:8px">` : `<div style="width:100%;aspect-ratio:1;border-radius:8px;background:var(--border);display:flex;align-items:center;justify-content:center;color:var(--mist);font-size:12px;margin-bottom:8px">No photo</div>`}
            <b style="font-size:13.5px">${ex.name}</b>
            <p style="font-size:12px;color:var(--mist);margin:2px 0 8px">${ex.target || ''}</p>
            <label class="btn btn-ghost" style="font-size:12px;padding:8px 12px;display:inline-block;cursor:pointer">
              ${ex.image_url ? 'Replace photo' : 'Upload photo'}
              <input type="file" accept="image/*" data-act="uploadExercisePhoto" data-ex="${ex.id}" style="display:none">
            </label>
            <label class="btn btn-ghost" style="font-size:12px;padding:8px 12px;display:inline-block;cursor:pointer;margin-top:6px">
              ${ex.video_url ? '▶ Replace video' : 'Add video'}
              <input type="file" accept="video/*" data-act="uploadExerciseVideo" data-ex="${ex.id}" style="display:none">
            </label>
            ${ex.video_url ? `<button class="btn btn-ghost" style="font-size:12px;padding:8px 12px;margin-top:6px" data-act="removeExerciseVideo" data-ex="${ex.id}">Remove video</button>` : ''}
          </div>`).join('')}
      </div>
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

// ---------- Edit a diet day's meals (with photos) ----------
let DD_STATE = [], DD_PLAN_ID = null, DD_DAY_ID = null, DD_LABEL = '', DD_GUIDE = '';

function blankMeal() {
  return { meal_name: '', items_text: '', note: '', calories: '', protein_g: '', carbs_g: '', fat_g: '', image_url: null };
}
function ddCapture() {
  document.querySelectorAll('[data-dd]').forEach(elm => {
    const i = Number(elm.dataset.i), f = elm.dataset.dd;
    if (f === 'guideline') DD_GUIDE = elm.value;
    else if (DD_STATE[i]) DD_STATE[i][f] = elm.value;
  });
}
function renderEditDietDay() {
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40">
    <div class="card" style="max-width:680px;width:96%;max-height:88vh;overflow:auto">
      ${backBtn('ddCancel', 'Back to plan')}
      <h3>Edit — ${DD_LABEL}</h3>
      <label>Day guideline (shown to the client)</label>
      <textarea data-dd="guideline" rows="2">${DD_GUIDE || ''}</textarea>
      ${DD_STATE.map((m, i) => `
        <div class="card" style="margin-top:10px;padding:12px">
          <label>Meal name</label><input data-dd="meal_name" data-i="${i}" value="${escAttr(m.meal_name)}" placeholder="e.g. Breakfast">
          <label>What to eat</label><textarea data-dd="items_text" data-i="${i}" rows="2">${m.items_text || ''}</textarea>
          <label>Note (optional)</label><input data-dd="note" data-i="${i}" value="${escAttr(m.note)}">
          <div class="row">
            <div><label>kcal</label><input type="number" data-dd="calories" data-i="${i}" value="${m.calories == null ? '' : m.calories}"></div>
            <div><label>Protein g</label><input type="number" data-dd="protein_g" data-i="${i}" value="${m.protein_g == null ? '' : m.protein_g}"></div>
            <div><label>Carbs g</label><input type="number" data-dd="carbs_g" data-i="${i}" value="${m.carbs_g == null ? '' : m.carbs_g}"></div>
            <div><label>Fat g</label><input type="number" data-dd="fat_g" data-i="${i}" value="${m.fat_g == null ? '' : m.fat_g}"></div>
          </div>
          <div class="photo-edit">
            ${m.image_url ? `<img class="ex-thumb-lg" src="${escAttr(m.image_url)}" alt="">` : '<div class="ex-thumb-lg ph">No photo</div>'}
            <label class="btn btn-ghost" style="cursor:pointer;font-size:13px;padding:8px 12px">${m.image_url ? 'Replace photo' : 'Add meal photo'}
              <input type="file" accept="image/*" data-act="ddPhoto" data-i="${i}" style="display:none"></label>
            ${m.image_url ? `<button class="btn btn-ghost" style="font-size:13px;padding:8px 12px" data-act="ddPhotoRemove" data-i="${i}">Remove photo</button>` : ''}
          </div>
          <div style="margin-top:6px;display:flex;gap:6px">
            <button class="btn btn-ghost" data-act="ddMoveUp" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑ Move up</button>
            <button class="btn btn-ghost" data-act="ddMoveDown" data-i="${i}" ${i === DD_STATE.length - 1 ? 'disabled' : ''}>↓ Move down</button>
            <button class="btn btn-ghost" data-act="ddRemove" data-i="${i}">Remove</button>
          </div>
        </div>`).join('') || '<p style="color:var(--mist);margin-top:10px">No meals yet — add one below.</p>'}
      <div style="margin-top:12px"><button class="btn btn-ghost" data-act="ddAdd">+ Add Meal</button></div>
      <div style="margin-top:14px;display:flex;gap:8px">
        <button class="btn btn-primary" data-act="ddSave">Save Changes</button>
        <button class="btn btn-ghost" data-act="ddCancel">Cancel</button>
      </div>
    </div>
  </div>`;
}

// ---------- Homepage photos ----------
async function sitePhotosModal() {
  PUB = await api('/api/public');
  const hero = siteImg('hero'), trainer = siteImg('trainer'), gallery = siteImgs('gallery');
  const slot = (title, hint, img, slotName) => `
    <div class="card" style="margin-top:10px;padding:12px">
      <b>${title}</b><p style="color:var(--mist);font-size:12.5px;margin:2px 0 8px">${hint}</p>
      ${img ? `<img src="/media/site/${img.id}" class="site-prev" alt="">` : '<div class="site-prev ph">No photo yet</div>'}
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
        <label class="btn btn-ghost" style="cursor:pointer;font-size:13px;padding:8px 12px">${img ? 'Replace' : 'Upload'}
          <input type="file" accept="image/*" data-act="sitePhotoUpload" data-slot="${slotName}" style="display:none"></label>
        ${img ? `<button class="btn btn-ghost" style="font-size:13px;padding:8px 12px" data-act="sitePhotoDelete" data-id="${img.id}">Remove</button>` : ''}
      </div>
    </div>`;
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:640px;width:94%;max-height:88vh;overflow:auto">
      ${backBtn('closeAllModals', 'Back')}
      <h3>Homepage Photos</h3>
      ${slot('Main photo (top of the page)', 'A strong photo of you training or coaching. Wide or portrait both work.', hero, 'hero')}
      ${slot('Your portrait (About section)', 'A clear photo of you.', trainer, 'trainer')}
      <div class="card" style="margin-top:10px;padding:12px">
        <b>Gallery (${gallery.length}/8)</b>
        <p style="color:var(--mist);font-size:12.5px;margin:2px 0 8px">Training, gym or client-session photos. Only upload photos you have the right to show.</p>
        <div class="gallery-edit">
          ${gallery.map(g => `<div><img src="/media/site/${g.id}" class="site-prev" alt=""><button class="btn btn-ghost" style="font-size:12px;padding:6px 10px;margin-top:4px" data-act="sitePhotoDelete" data-id="${g.id}">Remove</button></div>`).join('')}
        </div>
        ${gallery.length < 8 ? `<label class="btn btn-ghost" style="cursor:pointer;font-size:13px;padding:8px 12px;margin-top:8px;display:inline-block">+ Add gallery photo
          <input type="file" accept="image/*" data-act="sitePhotoUpload" data-slot="gallery" style="display:none"></label>` : ''}
      </div>
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

function confirmSessionModal(id, date, time, type) {
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:420px;width:92%">
      <h3>Confirm Session</h3>
      <div class="row">
        <div><label>Date</label><input id="confDate" type="date" value="${date}"></div>
        <div><label>Time</label><input id="confTime" type="time" value="${time}"></div>
      </div>
      <label>${type === 'online' ? 'Video call link' : 'Location / address'}</label>
      <input id="confLocation" placeholder="${type === 'online' ? 'https://meet.google.com/...' : 'Address or landmark'}">
      <div style="margin-top:12px;display:flex;gap:8px">
        <button class="btn btn-primary" data-act="doConfirmSession" data-id="${id}">Confirm Session</button>
        <button class="btn btn-ghost" data-act="closeModal">Cancel</button>
      </div>
    </div>
  </div>`;
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  try {
    if (act === 'showLogin') loginModal();
    else if (act === 'doLogin') await doLogin();
    else if (act === 'closeModal') { if (e.target === t) document.getElementById('modalRoot').innerHTML = ''; }
    else if (act === 'scrollPlans') document.getElementById('plans').scrollIntoView({ behavior: 'smooth' });
    else if (act === 'scrollBmi') document.getElementById('bmi').scrollIntoView({ behavior: 'smooth' });
    else if (act === 'request') requestFormModal(t.dataset.plan, t.dataset.option);
    else if (act === 'rfNext') { captureStep(); RF_STEP++; renderRequestStep(); }
    else if (act === 'rfBack') { captureStep(); RF_STEP--; renderRequestStep(); }
    else if (act === 'rfSubmit') await submitRequest();
    else if (act === 'calcBmi') {
      const h = Number(document.getElementById('bmiH').value), w = Number(document.getElementById('bmiW').value);
      if (!h || !w) return toast('Enter height and weight.');
      const r = await api('/api/bmi', { method: 'POST', body: { height_cm: h, weight_kg: w } });
      const pct = Math.min(100, Math.max(0, ((r.bmi - 15) / (35 - 15)) * 100));
      document.getElementById('bmiResult').innerHTML = `<b>BMI: ${r.bmi}</b> — ${r.category}<div class="gauge"><div style="width:${pct}%"></div></div>`;
    }
    else if (act === 'logout') await logout();
    else if (act === 'logWeight') {
      const w = Number(document.getElementById('wLog').value);
      if (!w) return toast('Enter weight.');
      const r = await api('/api/me/weight', { method: 'POST', body: { weight_kg: w } });
      document.getElementById('wResult').innerHTML = `New BMI: <b>${r.bmi}</b> (${r.category})`;
      STATE = await api('/api/state'); render();
    }
    else if (act === 'activate') {
      const r = await api(`/api/t/requests/${t.dataset.req}/activate`, { method: 'POST' });
      toast(r.tempPassword ? `Client activated. Temp password: ${r.tempPassword} (share via WhatsApp)` : 'Client activated.');
      STATE = await api('/api/state'); render();
    }
    else if (act === 'viewPlan') { VP_FROM = t.dataset.from || null; await viewPlanModal(t.dataset.kind, t.dataset.id); }
    else if (act === 'planBack') { const cid = VP_FROM; VP_FROM = null; viewClientModal(cid); }
    else if (act === 'closeAllModals') document.getElementById('modalRoot').innerHTML = '';
    else if (act === 'viewRequest') viewRequestModal(t.dataset.req);
    else if (act === 'viewClient') viewClientModal(t.dataset.client);
    else if (act === 'openExerciseLibrary') await exerciseLibraryModal();
    else if (act === 'editWorkoutDay') {
      const r = await api(`/api/t/plans/workout/${t.dataset.plan}`);
      const day = r.days.find(d => d.id === t.dataset.day);
      editWorkoutDayModal(t.dataset.plan, t.dataset.day, t.dataset.label, day ? day.items : []);
    }
    else if (act === 'wdMoveUp') { wdCapture(); const i = Number(t.dataset.i); [WD_STATE[i - 1], WD_STATE[i]] = [WD_STATE[i], WD_STATE[i - 1]]; renderEditWorkoutDay(); }
    else if (act === 'wdMoveDown') { wdCapture(); const i = Number(t.dataset.i); [WD_STATE[i + 1], WD_STATE[i]] = [WD_STATE[i], WD_STATE[i + 1]]; renderEditWorkoutDay(); }
    else if (act === 'wdRemove') { wdCapture(); WD_STATE.splice(Number(t.dataset.i), 1); renderEditWorkoutDay(); }
    else if (act === 'wdAdd') { wdCapture(); WD_STATE.push(blankExercise()); renderEditWorkoutDay(); }
    else if (act === 'wdCancel') await viewPlanModal(VP_KIND, VP_ID);
    else if (act === 'wdSave') {
      wdCapture();
      if (WD_STATE.some(it => !String(it.exercise_name || '').trim())) return toast('Every exercise needs a name — remove any blank rows.');
      await api(`/api/t/plans/workout/${WD_PLAN_ID}/days/${WD_DAY_ID}/items`, { method: 'POST', body: { items: WD_STATE } });
      toast('Saved.');
      await viewPlanModal(VP_KIND, VP_ID);
    }
    else if (act === 'requestSession') {
      const date = document.getElementById('sessDate').value, time = document.getElementById('sessTime').value;
      if (!date || !time) return toast('Pick a date and time.');
      await api('/api/me/sessions', { method: 'POST', body: {
        type: document.getElementById('sessType').value, date, time,
        note: document.getElementById('sessNote').value
      } });
      toast('Session requested — your trainer will confirm it.');
      STATE = await api('/api/state'); render();
    }
    else if (act === 'submitReview') {
      await api('/api/me/reviews', { method: 'POST', body: {
        rating: Number(document.getElementById('revRating').value),
        text: document.getElementById('revText').value
      } });
      toast('Review submitted — it will appear once your trainer approves it.');
      STATE = await api('/api/state'); render();
    }
    else if (act === 'confirmSession') confirmSessionModal(t.dataset.id, t.dataset.date, t.dataset.time, t.dataset.type);
    else if (act === 'doConfirmSession') {
      await api(`/api/t/sessions/${t.dataset.id}/respond`, { method: 'POST', body: {
        status: 'CONFIRMED',
        confirmed_date: document.getElementById('confDate').value,
        confirmed_time: document.getElementById('confTime').value,
        location_or_link: document.getElementById('confLocation').value
      } });
      toast('Session confirmed.');
      document.getElementById('modalRoot').innerHTML = '';
      STATE = await api('/api/state'); render();
    }
    else if (act === 'declineSession') {
      await api(`/api/t/sessions/${t.dataset.id}/respond`, { method: 'POST', body: { status: 'DECLINED' } });
      STATE = await api('/api/state'); render();
    }
    else if (act === 'completeSession') {
      await api(`/api/t/sessions/${t.dataset.id}/respond`, { method: 'POST', body: { status: 'COMPLETED' } });
      STATE = await api('/api/state'); render();
    }
    else if (act === 'moderateReview') {
      await api(`/api/t/reviews/${t.dataset.id}/moderate`, { method: 'POST', body: { status: t.dataset.status } });
      STATE = await api('/api/state'); render();
    }
    else if (act === 'wdVideoRemove') { wdCapture(); WD_STATE[Number(t.dataset.i)].video_url = null; renderEditWorkoutDay(); }
    else if (act === 'removeExerciseVideo') {
      await api(`/api/t/exercises/${t.dataset.ex}/video`, { method: 'POST', body: { video_url: null } });
      toast('Video removed.'); await exerciseLibraryModal();
    }
    else if (act === 'wdPhotoRemove') { wdCapture(); WD_STATE[Number(t.dataset.i)].image_url = null; renderEditWorkoutDay(); }
    else if (act === 'openSitePhotos') await sitePhotosModal();
    else if (act === 'sitePhotoDelete') {
      await api(`/api/t/site-images/${t.dataset.id}/delete`, { method: 'POST' });
      await sitePhotosModal();
    }
    else if (act === 'editDietDay') {
      const r = await api(`/api/t/plans/diet/${t.dataset.plan}`);
      const day = r.days.find(d => d.id === t.dataset.day);
      DD_PLAN_ID = t.dataset.plan; DD_DAY_ID = t.dataset.day; DD_LABEL = day ? day.label : ''; DD_GUIDE = day ? (day.guideline || '') : '';
      DD_STATE = day ? day.meals.map(m => ({ ...m })) : [];
      renderEditDietDay();
    }
    else if (act === 'ddMoveUp') { ddCapture(); const i = Number(t.dataset.i); [DD_STATE[i - 1], DD_STATE[i]] = [DD_STATE[i], DD_STATE[i - 1]]; renderEditDietDay(); }
    else if (act === 'ddMoveDown') { ddCapture(); const i = Number(t.dataset.i); [DD_STATE[i + 1], DD_STATE[i]] = [DD_STATE[i], DD_STATE[i + 1]]; renderEditDietDay(); }
    else if (act === 'ddRemove') { ddCapture(); DD_STATE.splice(Number(t.dataset.i), 1); renderEditDietDay(); }
    else if (act === 'ddAdd') { ddCapture(); DD_STATE.push(blankMeal()); renderEditDietDay(); }
    else if (act === 'ddPhotoRemove') { ddCapture(); DD_STATE[Number(t.dataset.i)].image_url = null; renderEditDietDay(); }
    else if (act === 'ddCancel') await viewPlanModal(VP_KIND, VP_ID);
    else if (act === 'ddSave') {
      ddCapture();
      if (DD_STATE.some(m => !String(m.meal_name || '').trim() || !String(m.items_text || '').trim())) return toast('Every meal needs a name and what to eat — remove blank rows.');
      await api(`/api/t/plans/diet/${DD_PLAN_ID}/days/${DD_DAY_ID}/meals`, { method: 'POST', body: { meals: DD_STATE, guideline: DD_GUIDE } });
      toast('Saved.');
      await viewPlanModal(VP_KIND, VP_ID);
    }
    else if (act === 'duplicatePlan') {
      const sel = document.getElementById('dupClient');
      const clientId = sel ? sel.value : '';
      const r = await api(`/api/t/plans/${t.dataset.kind || 'workout'}/${t.dataset.id}/duplicate`, { method: 'POST', body: clientId ? { client_id: clientId } : {} });
      toast(clientId ? 'Duplicated and assigned to the client.' : 'Duplicated.');
      if (clientId) { STATE = await api('/api/state'); render(); }
    }
  } catch (err) { toast(err.message || 'Something went wrong.'); }
});
document.addEventListener('change', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  try {
    if (t.dataset.act === 'setStatus' && t.value) {
      await api(`/api/t/requests/${t.dataset.req}/status`, { method: 'POST', body: { status: t.value } });
      STATE = await api('/api/state'); render();
    }
    if (t.dataset.act === 'assign' && t.value) {
      await api(`/api/t/clients/${t.dataset.client}/assign`, { method: 'POST', body: { [t.dataset.kind]: t.value } });
      toast('Assigned.');
    }
    if (t.dataset.act === 'wdVideo' && t.files && t.files[0]) {
      wdCapture(); toast('Uploading video… this can take a minute.');
      const url = await uploadVideoFile(t.files[0]);
      WD_STATE[Number(t.dataset.i)].video_url = url;
      toast('Video added — remember to Save Changes.');
      renderEditWorkoutDay();
    }
    if (t.dataset.act === 'uploadExerciseVideo' && t.files && t.files[0]) {
      toast('Uploading video… this can take a minute.');
      const url = await uploadVideoFile(t.files[0]);
      await api(`/api/t/exercises/${t.dataset.ex}/video`, { method: 'POST', body: { video_url: url } });
      toast('Video added.');
      await exerciseLibraryModal();
    }
    if (t.dataset.act === 'wdPhoto' && t.files && t.files[0]) {
      wdCapture(); toast('Adding photo…');
      WD_STATE[Number(t.dataset.i)].image_url = await resizeImageForUpload(t.files[0], 640, 0.75);
      renderEditWorkoutDay();
    }
    if (t.dataset.act === 'ddPhoto' && t.files && t.files[0]) {
      ddCapture(); toast('Adding photo…');
      DD_STATE[Number(t.dataset.i)].image_url = await resizeImageForUpload(t.files[0], 640, 0.7);
      renderEditDietDay();
    }
    if (t.dataset.act === 'sitePhotoUpload' && t.files && t.files[0]) {
      toast('Uploading photo…');
      const slot = t.dataset.slot;
      const dataUrl = await resizeImageForUpload(t.files[0], slot === 'trainer' ? 700 : 1280, 0.78);
      await api('/api/t/site-images', { method: 'POST', body: { slot, image: dataUrl } });
      toast('Photo added.');
      await sitePhotosModal();
    }
    if (t.dataset.act === 'uploadExercisePhoto' && t.files && t.files[0]) {
      toast('Uploading photo…');
      const dataUrl = await resizeImageForUpload(t.files[0]);
      await api(`/api/t/exercises/${t.dataset.ex}/photo`, { method: 'POST', body: { image: dataUrl } });
      toast('Photo uploaded.');
      await exerciseLibraryModal();
    }
  } catch (err) { toast(err.message || 'Something went wrong.'); }
});

boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
