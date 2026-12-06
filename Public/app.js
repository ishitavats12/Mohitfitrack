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
  rupee: '<path d="M6 4h10M6 9h10M6 4c4 0 6 1.6 6 4s-2 4-6 4h-1l8 7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
};

function featureCard(iconKey, title, body) {
  return `<div class="card feature">
    <div class="icon"><svg viewBox="0 0 24 24">${FEATURE_ICONS[iconKey]}</svg></div>
    <div><h3>${title}</h3><p>${body}</p></div>
  </div>`;
}

function renderPublic() {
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
      <div class="hero-visual">
        ${macroRingSvg()}
        <span class="cap">Sample output — your targets are calculated from your own height, weight, activity level and goal.</span>
      </div>
    </div>
  </div>
  <div class="section container">
    <h2>Why train here</h2>
    <p class="sub">Every plan is generated for the person, not copy-pasted from a template.</p>
    <div class="grid">
      ${featureCard('thali', 'Indian food, not a template', 'Breakfast, lunch and dinner built from North and South Indian, Punjabi, Gujarati and Bengali dishes you recognise — matched to your diet type and what you dislike.')}
      ${featureCard('target', 'Real calorie & macro targets', 'Your plan starts from your height, weight, activity level and goal, using a standard metabolic formula — not a one-size-fits-all number.')}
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
      <div class="avatar">M</div>
      <div>
        <h3 style="font-size:19px;margin-bottom:2px">Mohit</h3>
        <p>Mohit coaches everyday clients — not just athletes — through fat loss, muscle gain and general fitness, with a focus on plans people can actually stick to in day-to-day Indian life. Diet plans are built around familiar regional food rather than asking clients to switch to foods they don't eat, and progress is tracked and adjusted through regular check-ins rather than handed over once and forgotten.</p>
      </div>
    </div>
  </div>
  <div class="section container" id="testimonials">
    <h2>What clients say</h2>
    <div class="grid">
      ${(PUB.testimonials || []).map(t => `<div class="card">"${t.text}"<br><b>— ${t.name}</b></div>`).join('') || '<p style="color:var(--mist)">No testimonials yet — be among the first to build a plan.</p>'}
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
    `}
  </div>`;
}

function dayIndexToday() { return (new Date().getDay() + 6) % 7; } // Monday=0

function renderTodayWorkout(workout) {
  if (!workout || !workout.length) return `<p style="color:var(--mist)">No workout plan assigned yet.</p>`;
  const day = workout[dayIndexToday() % workout.length];
  return `<div class="card"><b>${day.label}</b>
    <table><tr><th></th><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th></tr>
    ${day.items.map(i => `<tr><td>${i.image_url ? `<img src="${i.image_url}" style="width:32px;height:32px;object-fit:cover;border-radius:6px">` : ''}</td><td>${i.exercise_name}</td><td>${i.sets}</td><td>${i.reps}</td><td>${i.rest_seconds}s</td></tr>`).join('')}
    </table></div>`;
}
function mealMacros(m) {
  if (m.calories == null) return '<span style="color:var(--mist)">—</span>';
  return `${m.calories} kcal · ${m.protein_g}g P · ${m.carbs_g}g C · ${m.fat_g}g F`;
}
function renderTodayDiet(diet) {
  if (!diet || !diet.length) return `<p style="color:var(--mist)">No diet plan assigned yet.</p>`;
  const day = diet[dayIndexToday() % diet.length];
  return `<div class="card"><b>${day.label}</b><p style="color:var(--mist);font-size:13px">${day.guideline || ''}</p>
    <table><tr><th>Meal</th><th>Items</th><th>Macros</th></tr>
    ${day.meals.map(m => `<tr><td>${m.meal_name}</td><td>${m.items_text}</td><td style="font-size:12px">${mealMacros(m)}</td></tr>`).join('')}
    </table></div>`;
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

    <h2 style="margin-top:28px">Diet Plans</h2>
    <div class="grid">
      ${STATE.dietTemplates.map(d => `
        <div class="card">
          <h3>${d.name}</h3>
          <button class="btn btn-ghost" data-act="viewPlan" data-kind="diet" data-id="${d.id}">View</button>
        </div>`).join('') || '<p style="color:var(--mist)">No diet plans yet.</p>'}
    </div>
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
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

async function viewPlanModal(kind, id) {
  const r = await api(`/api/t/plans/${kind}/${id}`);
  document.getElementById('modalRoot').innerHTML = `
  <div style="position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:40" data-act="closeModal">
    <div class="card" style="max-width:620px;width:94%;max-height:85vh;overflow:auto">
      <h3>${r.plan.name}</h3>
      ${r.days.map(d => kind === 'workout' ? `
        <div style="margin-top:16px">
          <b>${d.label}</b>
          <table><tr><th></th><th>Exercise</th><th>Sets</th><th>Reps</th><th>Rest</th></tr>
          ${d.items.map(i => `<tr><td>${i.image_url ? `<img src="${i.image_url}" style="width:36px;height:36px;object-fit:cover;border-radius:6px">` : ''}</td><td>${i.exercise_name}</td><td>${i.sets}</td><td>${i.reps}</td><td>${i.rest_seconds || ''}s</td></tr>`).join('') || '<tr><td colspan="5" style="color:var(--mist)">No exercises added.</td></tr>'}
          </table>
        </div>` : `
        <div style="margin-top:16px">
          <b>${d.label}</b>
          ${d.guideline ? `<p style="color:var(--mist);font-size:13px">${d.guideline}</p>` : ''}
          <table><tr><th>Meal</th><th>Items</th><th>Macros</th></tr>
          ${d.meals.map(m => `<tr><td>${m.meal_name}</td><td>${m.items_text}</td><td style="font-size:12px">${mealMacros(m)}</td></tr>`).join('') || '<tr><td colspan="3" style="color:var(--mist)">No meals added.</td></tr>'}
          </table>
        </div>`).join('') || '<p style="color:var(--mist);margin-top:12px">This plan has no days set up yet.</p>'}
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
    </div>
  </div>`;
}

// ---------- Exercise library: upload a photo per exercise ----------
// Resized client-side to a small JPEG (max 480px, quality ~0.72) before
// sending as a data: URL, so each photo stays well under the server's
// 400KB cap and the SQLite row stays small.
function resizeImageForUpload(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      img.onerror = () => reject(new Error('image_decode_failed'));
      img.onload = () => {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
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
      <h3>Exercise Library</h3>
      <p style="color:var(--mist);font-size:13px;margin-top:-6px">Upload a photo for any exercise — it appears everywhere that exercise is used across all plans.</p>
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
          </div>`).join('')}
      </div>
      <div style="margin-top:14px"><button class="btn btn-ghost" data-act="closeModal">Close</button></div>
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
    else if (act === 'viewPlan') await viewPlanModal(t.dataset.kind, t.dataset.id);
    else if (act === 'viewRequest') viewRequestModal(t.dataset.req);
    else if (act === 'viewClient') viewClientModal(t.dataset.client);
    else if (act === 'openExerciseLibrary') await exerciseLibraryModal();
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
