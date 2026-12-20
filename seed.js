'use strict';
const { nid, run, q, q1, kvGet, kvSet, now } = require('./db');
const { LEVELS, DAY_LABELS } = require('./workouts');

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Photos taken from the trainer's own level PDFs, saved as Public/ex/<level>-d<day>-<n>.jpg
// in the same order as the exercises (day 1..6, exercise 1..n).
function exercisePhotoPath(levelName, dayIdx, itemIdx) {
  return `/ex/${levelName.toLowerCase()}-d${dayIdx + 1}-${itemIdx + 1}.jpg`;
}

// Writes the 6 real training days + Sunday rest day for one level onto an
// existing (already-inserted) workout_plans row, from workouts.js's
// extracted PDF content. Used both for first-time seeding and for
// repairing a plan that still has the old placeholder content.
function writeWorkoutDays(planId, levelName) {
  const level = LEVELS[levelName];
  level.days.forEach((exercises, i) => {
    const did = nid();
    run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', did, planId, i, `${WEEKDAYS[i]} — ${DAY_LABELS[i]}`);
    exercises.forEach((exItem, j) => {
      run(`INSERT INTO workout_items(id,day_id,sort,exercise_name,target,sets,reps,rest_seconds,instructions,form_control,image_url)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        nid(), did, j, exItem.name, exItem.target, level.sets, level.reps, level.rest_seconds, exItem.how, exItem.form, exercisePhotoPath(levelName, i, j));
    });
  });
  run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', nid(), planId, 6, 'Sunday — Rest Day');
}

// Populate the reusable exercise library (section 10 of the platform
// spec) from the same real PDF content, de-duplicated by exercise name.
function seedExerciseLibrary() {
  if (kvGet('exercise_library_seeded_v2', false)) return;
  // v2: rebuild from scratch so a name correction (e.g. removing the
  // temporary "(FLAG: ...)" suffixes used while Mohit reviewed the two
  // duplicate exercises) is reflected, without creating duplicate rows
  // alongside the old-named ones.
  run('DELETE FROM exercises');
  const seen = new Set();
  for (const levelName of Object.keys(LEVELS)) {
    for (const dayExercises of LEVELS[levelName].days) {
      for (const exItem of dayExercises) {
        const key = exItem.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        run(`INSERT INTO exercises(id,name,target,instructions,form_tips,image_url,created_at) VALUES(?,?,?,?,?,?,?)`,
          nid(), exItem.name, exItem.target, exItem.how, exItem.form,
          exercisePhotoPath(levelName, LEVELS[levelName].days.indexOf(dayExercises), dayExercises.indexOf(exItem)), now());
      }
    }
  }
  kvSet('exercise_library_seeded_v2', true);
  console.log('[seed] loaded exercise library from real workout PDFs');
}

// One-time repair: earlier builds seeded generic placeholder exercises
// ("Push-ups", "Bench Press"... with "Maintain controlled form and full
// range of motion." for every single exercise) instead of Mohit's real
// PDF content. This replaces that placeholder content in place — same
// plan id, so any client already assigned to it keeps pointing at the
// same plan, now carrying the real exercises.
function migrateRealWorkoutContent() {
  // v2: also covers the follow-up correction that removed the temporary
  // "(FLAG: ...)" suffix from the two confirmed-duplicate exercise names
  // (Mohit decided to keep the duplicates as the source PDF has them).
  if (kvGet('real_workout_content_migrated_v2', false)) return;
  for (const name of Object.keys(LEVELS)) {
    const plan = q1('SELECT * FROM workout_plans WHERE is_template=1 AND name=?', name);
    if (!plan) continue;
    const days = q('SELECT * FROM workout_days WHERE plan_id=?', plan.id);
    for (const d of days) {
      run('DELETE FROM workout_items WHERE day_id=?', d.id);
      run('DELETE FROM workout_days WHERE id=?', d.id);
    }
    writeWorkoutDays(plan.id, name);
    run('UPDATE workout_plans SET updated_at=? WHERE id=?', now(), plan.id);
  }
  kvSet('real_workout_content_migrated_v2', true);
  console.log('[seed] replaced placeholder workout content with real PDF content');
}

// One-time: attach the PDF photos to workout items that have no photo yet.
// Never overwrites a photo the trainer uploaded himself. Client copies are
// matched through their master template (same day + same position + same name).
function migrateExercisePhotos() {
  if (kvGet('exercise_photos_attached_v1', false)) return;
  let n = 0;
  for (const levelName of Object.keys(LEVELS)) {
    const tpl = q1('SELECT * FROM workout_plans WHERE is_template=1 AND name=?', levelName);
    if (!tpl) continue;
    const plans = [tpl, ...q('SELECT * FROM workout_plans WHERE source_template_id=?', tpl.id)];
    for (const p of plans) {
      for (const d of q('SELECT * FROM workout_days WHERE plan_id=?', p.id)) {
        if (d.day_index > 5) continue;
        const srcDay = LEVELS[levelName].days[d.day_index] || [];
        for (const it of q('SELECT * FROM workout_items WHERE day_id=?', d.id)) {
          const src = srcDay[it.sort];
          if (!src || src.name !== it.exercise_name || it.image_url) continue;
          run('UPDATE workout_items SET image_url=? WHERE id=?', exercisePhotoPath(levelName, d.day_index, it.sort), it.id);
          n++;
        }
      }
    }
  }
  // library: fill photos for exercises that still have none
  for (const levelName of Object.keys(LEVELS)) {
    LEVELS[levelName].days.forEach((exs, di) => exs.forEach((e, ei) => {
      run('UPDATE exercises SET image_url=? WHERE name=? AND (image_url IS NULL OR image_url=\'\')', exercisePhotoPath(levelName, di, ei), e.name);
    }));
  }
  kvSet('exercise_photos_attached_v1', true);
  console.log(`[seed] attached ${n} exercise photos from the PDFs`);
}

function seedIfEmpty() {
  const done = kvGet('seeded', false);
  if (done) return;

  // Membership plans
  const plans = [
    { name: 'Basic', description: 'Workout plan + progress tracking', prices: { '1 Month': 1500, '3 Months': 4000, '6 Months': 7000 } },
    { name: 'Pro', description: 'Workout + diet plan + weekly check-ins', prices: { '1 Month': 2500, '3 Months': 6500, '6 Months': 11500 } },
    { name: 'Premium', description: 'Workout + diet + daily chat support with trainer', prices: { '1 Month': 4000, '3 Months': 10500, '6 Months': 19000 } }
  ];
  for (const p of plans) {
    const pid = nid();
    run('INSERT INTO membership_plans(id,name,description,sort) VALUES(?,?,?,?)', pid, p.name, p.description, 0);
    for (const [label, price] of Object.entries(p.prices)) {
      const days = label.startsWith('1') ? 30 : label.startsWith('3') ? 90 : 180;
      run('INSERT INTO plan_options(id,plan_id,duration_label,duration_days,price) VALUES(?,?,?,?,?)',
        nid(), pid, label, days, price);
    }
  }

  // Workout templates: Basic / Intermediate / Advanced, 6 days each — real
  // content extracted from Mohit's own source PDFs (see workouts.js).
  for (const name of Object.keys(LEVELS)) {
    const wid = nid();
    run('INSERT INTO workout_plans(id,name,is_template,created_at,updated_at) VALUES(?,?,1,?,?)', wid, name, now(), now());
    writeWorkoutDays(wid, name);
  }

  // Diet templates: Vegetarian / Eggetarian / Non-vegetarian, 7 days
  const dietMeals = ['Breakfast', 'Mid-Morning Snack', 'Lunch', 'Evening Snack', 'Dinner'];
  const dietTemplates = {
    Vegetarian: { guideline: 'Daily protein target: ~1.6-2.0 g/kg body weight. Focus on paneer, dals, tofu, soy, and dairy.', sample: ['Poha with peanuts', 'Sprouts salad', 'Dal + roti + sabzi + curd', 'Roasted chana', 'Paneer curry + roti + salad'] },
    Eggetarian: { guideline: 'Daily protein target: ~1.8-2.2 g/kg body weight. Add eggs on top of vegetarian sources.', sample: ['Egg bhurji + toast', 'Boiled eggs + fruit', 'Dal + roti + sabzi + curd', 'Egg whites + nuts', 'Grilled paneer/egg curry + roti'] },
    'Non-vegetarian': { guideline: 'Daily protein target: ~2.0-2.4 g/kg body weight. Chicken/fish as primary protein sources.', sample: ['Egg whites + oats', 'Chicken breast strips', 'Grilled chicken + rice + salad', 'Protein shake', 'Fish/chicken curry + roti + salad'] }
  };
  for (const [name, cfg] of Object.entries(dietTemplates)) {
    const did = nid();
    run('INSERT INTO diet_plans(id,name,is_template) VALUES(?,?,1)', did, name);
    for (let d = 0; d < 7; d++) {
      const dayId = nid();
      const label = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][d];
      run('INSERT INTO diet_days(id,plan_id,day_index,label,guideline) VALUES(?,?,?,?,?)', dayId, did, d, label, cfg.guideline);
      cfg.sample.forEach((item, i) => {
        run('INSERT INTO meals(id,day_id,sort,meal_name,items_text,note) VALUES(?,?,?,?,?,?)',
          nid(), dayId, i, dietMeals[i], item, '');
      });
    }
  }

  kvSet('seeded', true);
  kvSet('trainer_whatsapp', '919915883984');
  kvSet('trainer_upi', 'mohit@upi');
  kvSet('testimonials', []);
  console.log('[seed] loaded membership plans, workout templates, diet templates');
}

// One-time fix-up for databases seeded before workout days had weekday
// labels / a 7th (Sunday) day. Safe to run every boot — it no-ops once done.
function migrateWorkoutDayLabels() {
  if (kvGet('migrated_weekday_labels', false)) return;
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const plans = q('SELECT * FROM workout_plans WHERE is_template=1');
  for (const plan of plans) {
    const days = q('SELECT * FROM workout_days WHERE plan_id=? ORDER BY day_index', plan.id);
    for (const d of days) {
      if (d.day_index <= 5 && !WEEKDAYS.some(w => d.label.startsWith(w))) {
        run('UPDATE workout_days SET label=? WHERE id=?', `${WEEKDAYS[d.day_index]} — ${d.label}`, d.id);
      }
    }
    const hasSunday = days.some(d => d.day_index === 6);
    if (!hasSunday) {
      run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', nid(), plan.id, 6, 'Sunday — Rest Day');
    }
  }
  kvSet('migrated_weekday_labels', true);
  console.log('[seed] migrated workout day labels to weekday + focus');
}

module.exports = { seedIfEmpty, migrateWorkoutDayLabels, migrateRealWorkoutContent, seedExerciseLibrary, migrateExercisePhotos };
