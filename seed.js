'use strict';
const { nid, run, q, q1, kvGet, kvSet } = require('./db');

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

  // Workout templates: Basic / Intermediate / Advanced, 6 days each
  const workoutTemplates = {
    Basic: [
      ['Chest & Triceps', ['Push-ups', 'Bench Press', 'Tricep Dips', 'Cable Pushdown']],
      ['Back & Biceps', ['Pull-ups', 'Lat Pulldown', 'Barbell Curl', 'Seated Row']],
      ['Legs', ['Squats', 'Lunges', 'Leg Press', 'Calf Raise']],
      ['Shoulders', ['Shoulder Press', 'Lateral Raise', 'Front Raise', 'Shrugs']],
      ['Core & Cardio', ['Plank', 'Crunches', 'Mountain Climbers', 'Treadmill 15 min']],
      ['Full Body', ['Deadlift', 'Push-ups', 'Squats', 'Plank']]
    ],
    Intermediate: [
      ['Chest & Triceps', ['Barbell Bench Press', 'Incline Dumbbell Press', 'Dips', 'Skull Crushers', 'Cable Fly']],
      ['Back & Biceps', ['Deadlift', 'Barbell Row', 'Lat Pulldown', 'Barbell Curl', 'Hammer Curl']],
      ['Legs', ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Walking Lunges', 'Calf Raise']],
      ['Shoulders', ['Overhead Press', 'Arnold Press', 'Lateral Raise', 'Rear Delt Fly', 'Shrugs']],
      ['Core & Cardio', ['Hanging Leg Raise', 'Cable Crunch', 'Russian Twist', 'Plank', 'HIIT 20 min']],
      ['Full Body / Power', ['Power Clean', 'Front Squat', 'Push Press', 'Pull-ups', 'Farmer Carry']]
    ],
    Advanced: [
      ['Chest & Triceps', ['Barbell Bench Press', 'Incline Barbell Press', 'Weighted Dips', 'Close-Grip Bench', 'Cable Fly', 'Overhead Tricep Ext']],
      ['Back & Biceps', ['Weighted Pull-ups', 'Deadlift', 'T-Bar Row', 'Barbell Curl', 'Preacher Curl', 'Face Pulls']],
      ['Legs', ['Back Squat', 'Front Squat', 'Romanian Deadlift', 'Bulgarian Split Squat', 'Leg Extension', 'Calf Raise']],
      ['Shoulders', ['Standing Barbell Press', 'Arnold Press', 'Cable Lateral Raise', 'Rear Delt Fly', 'Upright Row', 'Shrugs']],
      ['Core & Cardio', ['Weighted Plank', 'Hanging Leg Raise', 'Ab Wheel Rollout', 'Cable Woodchopper', 'Sprints', 'HIIT 25 min']],
      ['Full Body / Power', ['Clean & Jerk', 'Snatch', 'Front Squat', 'Weighted Pull-ups', 'Push Press', 'Sled Push']]
    ]
  };

  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  for (const [name, days] of Object.entries(workoutTemplates)) {
    const wid = nid();
    run('INSERT INTO workout_plans(id,name,is_template) VALUES(?,?,1)', wid, name);
    days.forEach(([label, exercises], i) => {
      const did = nid();
      run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', did, wid, i, `${WEEKDAYS[i]} — ${label}`);
      exercises.forEach((ex, j) => {
        run('INSERT INTO workout_items(id,day_id,sort,exercise_name,target,sets,reps,rest_seconds,instructions) VALUES(?,?,?,?,?,?,?,?,?)',
          nid(), did, j, ex, 'Muscle group focus', 4, '10-12', 60, 'Maintain controlled form and full range of motion.');
      });
    });
    // 7th day: Sunday rest day
    const restId = nid();
    run('INSERT INTO workout_days(id,plan_id,day_index,label) VALUES(?,?,?,?)', restId, wid, 6, 'Sunday — Rest Day');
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

module.exports = { seedIfEmpty, migrateWorkoutDayLabels };
