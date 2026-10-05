'use strict';
// Calorie/macro calculator + rule-based personalized diet generator.
//
// This is a deterministic algorithm, not an AI model — there's no LLM wired
// into this app. It uses the standard Mifflin-St Jeor formula for calories
// and picks real dishes from foods.js to approximately hit the daily targets,
// respecting diet type, cuisine preference and disliked foods. It won't hit
// macros to the gram (that needs a much bigger food database + a proper
// optimizer), but it produces a varied, sensible, genuinely personalized
// 7-day plan today.

const { FOODS } = require('./foods');

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function calcTargets({ age, gender, height_cm, weight_kg, activity_level, goal }) {
  age = Number(age) || 30;
  height_cm = Number(height_cm) || 165;
  weight_kg = Number(weight_kg) || 65;
  const isMale = String(gender || '').toLowerCase().startsWith('m');

  let bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + (isMale ? 5 : -161);
  const mult = ACTIVITY_MULTIPLIERS[activity_level] || ACTIVITY_MULTIPLIERS.moderate;
  const tdee = bmr * mult;

  let calories, proteinPerKg = 1.8;
  const g = String(goal || '').toLowerCase();
  if (g.includes('fat loss') || g.includes('weight loss')) {
    calories = tdee - 500;
    proteinPerKg = 2.0;
  } else if (g.includes('muscle gain') || g.includes('gain weight')) {
    calories = tdee + 300;
    proteinPerKg = 1.8;
  } else if (g.includes('recomposition')) {
    calories = tdee - 200;
    proteinPerKg = 2.0;
  } else {
    // Strength, General Fitness, or anything unrecognized: maintenance.
    calories = tdee;
    proteinPerKg = 1.8;
  }

  const floor = isMale ? 1500 : 1200;
  calories = Math.max(floor, Math.round(calories / 10) * 10);

  const protein_g = Math.round(weight_kg * proteinPerKg);
  const fat_g = Math.round((calories * 0.25) / 9);
  const carbs_g = Math.max(50, Math.round((calories - protein_g * 4 - fat_g * 9) / 4));

  return { calories, protein_g, carbs_g, fat_g };
}

function allowedDietTypes(foodPref) {
  const p = String(foodPref || '').toLowerCase();
  if (p.includes('vegan')) return { types: ['veg'], veganOnly: true };
  if (p.includes('egg')) return { types: ['veg', 'egg'], veganOnly: false };
  if (p.includes('non')) return { types: ['veg', 'egg', 'nonveg'], veganOnly: false };
  return { types: ['veg'], veganOnly: false }; // plain "Vegetarian" or unset
}

function dislikeTokens(dislikes) {
  return String(dislikes || '')
    .toLowerCase()
    .split(/[,\n]/)
    .map(s => s.trim())
    .filter(Boolean);
}

function matchesDislikes(food, tokens) {
  if (!tokens.length) return false;
  const haystack = (food.name + ' ' + food.tags.join(' ')).toLowerCase();
  return tokens.some(t => {
    if (haystack.includes(t)) return true;
    // Naive singular/plural fold so "peanuts" also catches "peanut butter".
    const singular = t.endsWith('s') ? t.slice(0, -1) : t;
    return singular !== t && haystack.includes(singular);
  });
}

function poolFor(slot, foodPref, cuisine, dislikes, allergies) {
  const { types, veganOnly } = allowedDietTypes(foodPref);
  const dislikeToks = dislikeTokens(dislikes);
  const allergyToks = dislikeTokens(allergies);
  const cuisineNorm = String(cuisine || '').toLowerCase();

  let pool = FOODS.filter(f => f.slot === slot && types.includes(f.dietType) && (!veganOnly || f.vegan));
  // Allergies are a hard exclusion with NO fallback — an allergen must never
  // reappear even if that leaves cuisine/dislike filters with nothing to work
  // with. Apply it first and keep it applied through every relaxation below.
  pool = pool.filter(f => !matchesDislikes(f, allergyToks));
  const safePool = pool; // snapshot: allergy-safe, before cuisine/dislike narrowing

  if (cuisineNorm && cuisineNorm !== 'mixed' && cuisineNorm !== 'any') {
    const withCuisine = pool.filter(f => f.cuisine.includes('any') || f.cuisine.includes(cuisineNorm));
    if (withCuisine.length) pool = withCuisine;
  }
  const withoutDislikes = pool.filter(f => !matchesDislikes(f, dislikeToks));
  if (withoutDislikes.length) return withoutDislikes;
  // Relax cuisine/dislikes (never allergies) rather than return nothing.
  const safeWithoutDislikes = safePool.filter(f => !matchesDislikes(f, dislikeToks));
  return safeWithoutDislikes.length ? safeWithoutDislikes : safePool;
}

function slotsForMealsPerDay(n) {
  switch (Number(n)) {
    case 2: return [['lunch', 'Lunch'], ['lunch', 'Dinner']];
    case 4: return [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Evening Snack'], ['lunch', 'Dinner']];
    case 5: return [['breakfast', 'Breakfast'], ['snack', 'Mid-Morning Snack'], ['lunch', 'Lunch'], ['snack', 'Evening Snack'], ['lunch', 'Dinner']];
    default: return [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['lunch', 'Dinner']]; // 3 (default)
  }
}

function generateDietPlan(assessment) {
  const { food_pref, cuisine, dislikes, allergies, meals_per_day } = assessment;
  const slots = slotsForMealsPerDay(meals_per_day);
  // Pre-compute a filtered, stably-ordered pool per distinct poolKey so the
  // same filtering isn't repeated 7x per slot.
  const poolCache = new Map();
  function getPool(poolKey) {
    if (!poolCache.has(poolKey)) poolCache.set(poolKey, poolFor(poolKey, food_pref, cuisine, dislikes, allergies));
    return poolCache.get(poolKey);
  }

  const days = [];
  for (let d = 0; d < 7; d++) {
    const meals = slots.map(([poolKey, mealName], slotIdx) => {
      const pool = getPool(poolKey);
      const item = pool[(d + slotIdx * 3) % pool.length];
      return {
        meal_name: mealName,
        items_text: item.name,
        note: '',
        calories: item.calories, protein_g: item.protein, carbs_g: item.carbs, fat_g: item.fat
      };
    });
    days.push({ day_index: d, label: WEEKDAYS[d], meals });
  }
  return days;
}

module.exports = { calcTargets, generateDietPlan, ACTIVITY_MULTIPLIERS };
