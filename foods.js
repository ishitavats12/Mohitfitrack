'use strict';
// A small, curated Indian-leaning food database used to generate personalized
// diet plans. Each entry is one realistic meal/dish with approximate macros
// per typical serving. This is deliberately a compact v1 (~60 items) rather
// than a huge database — it's meant to produce varied, sensible plans today,
// with room to grow later (more items can just be appended to these arrays).
//
// Fields:
//   dietType: 'veg' | 'egg' | 'nonveg'  (the food's own category)
//   vegan: true if it contains no dairy/egg/meat (used when client picks Vegan)
//   slot: which meal(s) this fits — 'breakfast' | 'snack' | 'lunch'
//         ('lunch' entries are also used for dinner)
//   cuisine: ['any'] or specific cuisines this dish belongs to
//   tags: lowercase keywords matched against a client's "dislikes" text

const FOODS = [
  // ---------- Breakfast ----------
  { id: 'b1', name: 'Poha with peanuts', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['any'], calories: 250, protein: 6, carbs: 45, fat: 7, tags: ['poha'] },
  { id: 'b2', name: 'Idli with sambar (3 idli)', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['south'], calories: 240, protein: 8, carbs: 45, fat: 3, tags: ['idli', 'sambar'] },
  { id: 'b3', name: 'Besan chilla (2)', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['north'], calories: 220, protein: 10, carbs: 25, fat: 9, tags: ['chilla', 'besan'] },
  { id: 'b4', name: 'Moong dal chilla (2)', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['north'], calories: 200, protein: 12, carbs: 22, fat: 6, tags: ['chilla', 'moong dal'] },
  { id: 'b5', name: 'Vegetable upma', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['south'], calories: 230, protein: 6, carbs: 40, fat: 6, tags: ['upma', 'semolina'] },
  { id: 'b6', name: 'Oats porridge with fruit', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['any'], calories: 260, protein: 8, carbs: 42, fat: 6, tags: ['oats', 'porridge'] },
  { id: 'b7', name: 'Stuffed aloo paratha with curd', dietType: 'veg', vegan: false, slot: 'breakfast', cuisine: ['north', 'punjabi'], calories: 350, protein: 9, carbs: 48, fat: 13, tags: ['paratha', 'aloo', 'potato', 'curd'] },
  { id: 'b8', name: 'Sprouts chaat', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['any'], calories: 180, protein: 10, carbs: 28, fat: 3, tags: ['sprouts'] },
  { id: 'b9', name: 'Dhokla (4 pieces)', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['gujarati'], calories: 210, protein: 8, carbs: 32, fat: 5, tags: ['dhokla'] },
  { id: 'b10', name: 'Peanut butter toast with banana', dietType: 'veg', vegan: true, slot: 'breakfast', cuisine: ['continental'], calories: 320, protein: 10, carbs: 42, fat: 13, tags: ['peanut butter', 'banana', 'toast', 'bread'] },
  { id: 'b11', name: 'Greek yogurt with muesli and berries', dietType: 'veg', vegan: false, slot: 'breakfast', cuisine: ['continental'], calories: 280, protein: 16, carbs: 35, fat: 7, tags: ['yogurt', 'curd', 'muesli', 'berries'] },
  { id: 'b12', name: 'Masala omelette (2 eggs) with toast', dietType: 'egg', vegan: false, slot: 'breakfast', cuisine: ['any'], calories: 330, protein: 20, carbs: 25, fat: 16, tags: ['egg', 'omelette', 'toast', 'bread'] },
  { id: 'b13', name: 'Egg bhurji (2 eggs) with 2 roti', dietType: 'egg', vegan: false, slot: 'breakfast', cuisine: ['north'], calories: 340, protein: 19, carbs: 30, fat: 15, tags: ['egg', 'bhurji', 'roti'] },
  { id: 'b14', name: 'Boiled eggs (3) with fruit', dietType: 'egg', vegan: false, slot: 'breakfast', cuisine: ['any'], calories: 260, protein: 19, carbs: 15, fat: 14, tags: ['egg', 'boiled'] },
  { id: 'b15', name: 'Egg white omelette with oats', dietType: 'egg', vegan: false, slot: 'breakfast', cuisine: ['continental'], calories: 240, protein: 20, carbs: 22, fat: 6, tags: ['egg', 'omelette', 'oats'] },
  { id: 'b16', name: 'Chicken sausage (3) with toast', dietType: 'nonveg', vegan: false, slot: 'breakfast', cuisine: ['continental'], calories: 320, protein: 22, carbs: 22, fat: 16, tags: ['chicken', 'sausage', 'toast'] },
  { id: 'b17', name: 'Grilled chicken breast strips with eggs', dietType: 'nonveg', vegan: false, slot: 'breakfast', cuisine: ['any'], calories: 300, protein: 30, carbs: 5, fat: 14, tags: ['chicken', 'egg'] },

  // ---------- Snacks (mid-morning / evening) ----------
  { id: 's1', name: 'Roasted chana (1 cup)', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 150, protein: 9, carbs: 20, fat: 3, tags: ['chana', 'roasted gram'] },
  { id: 's2', name: 'Mixed fruit bowl', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 120, protein: 2, carbs: 28, fat: 1, tags: ['fruit'] },
  { id: 's3', name: 'Buttermilk (chaas)', dietType: 'veg', vegan: false, slot: 'snack', cuisine: ['any'], calories: 70, protein: 4, carbs: 7, fat: 2, tags: ['buttermilk', 'chaas'] },
  { id: 's4', name: 'Mixed nuts (small handful)', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 180, protein: 6, carbs: 6, fat: 16, tags: ['almonds', 'nuts', 'walnuts'] },
  { id: 's5', name: 'Roasted makhana (1 cup)', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 130, protein: 4, carbs: 22, fat: 3, tags: ['makhana', 'fox nuts'] },
  { id: 's6', name: 'Boiled corn chaat', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 150, protein: 5, carbs: 28, fat: 2, tags: ['corn', 'chaat'] },
  { id: 's7', name: 'Greek yogurt (small cup)', dietType: 'veg', vegan: false, slot: 'snack', cuisine: ['any'], calories: 120, protein: 12, carbs: 8, fat: 4, tags: ['yogurt', 'curd'] },
  { id: 's8', name: 'Paneer tikka (100g)', dietType: 'veg', vegan: false, slot: 'snack', cuisine: ['north'], calories: 220, protein: 14, carbs: 6, fat: 16, tags: ['paneer', 'tikka'] },
  { id: 's9', name: 'Whey protein shake', dietType: 'veg', vegan: false, slot: 'snack', cuisine: ['any'], calories: 130, protein: 24, carbs: 4, fat: 2, tags: ['protein shake', 'whey'] },
  { id: 's10', name: 'Apple with peanut butter', dietType: 'veg', vegan: true, slot: 'snack', cuisine: ['any'], calories: 200, protein: 5, carbs: 25, fat: 10, tags: ['apple', 'peanut butter'] },
  { id: 's11', name: 'Boiled eggs (2)', dietType: 'egg', vegan: false, slot: 'snack', cuisine: ['any'], calories: 160, protein: 13, carbs: 1, fat: 11, tags: ['egg', 'boiled'] },
  { id: 's12', name: 'Grilled chicken strips (80g)', dietType: 'nonveg', vegan: false, slot: 'snack', cuisine: ['any'], calories: 150, protein: 22, carbs: 0, fat: 6, tags: ['chicken'] },

  // ---------- Lunch / Dinner mains ----------
  { id: 'm1', name: 'Dal tadka, 2 roti, mixed sabzi & salad', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['north'], calories: 520, protein: 20, carbs: 75, fat: 14, tags: ['dal', 'roti', 'sabzi'] },
  { id: 'm2', name: 'Rajma, rice & salad', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['north', 'punjabi'], calories: 560, protein: 18, carbs: 90, fat: 10, tags: ['rajma', 'rice'] },
  { id: 'm3', name: 'Chole, 2 roti & salad', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['north', 'punjabi'], calories: 540, protein: 17, carbs: 80, fat: 14, tags: ['chole', 'chickpea', 'roti'] },
  { id: 'm4', name: 'Palak paneer with 2 roti', dietType: 'veg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 530, protein: 22, carbs: 55, fat: 22, tags: ['palak', 'paneer', 'spinach'] },
  { id: 'm5', name: 'Kadhi pakora with rice', dietType: 'veg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 500, protein: 14, carbs: 75, fat: 15, tags: ['kadhi', 'rice'] },
  { id: 'm6', name: 'Lauki sabzi, dal & 2 roti', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['north'], calories: 470, protein: 16, carbs: 70, fat: 10, tags: ['lauki', 'sabzi', 'dal'] },
  { id: 'm7', name: 'Paneer bhurji, 2 roti & salad', dietType: 'veg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 540, protein: 24, carbs: 50, fat: 22, tags: ['paneer', 'bhurji'] },
  { id: 'm8', name: 'Mixed vegetable curry, rice & dal', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['north'], calories: 500, protein: 14, carbs: 85, fat: 10, tags: ['vegetable', 'curry', 'rice'] },
  { id: 'm9', name: 'Sambar, rice, poriyal & papad', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['south'], calories: 480, protein: 14, carbs: 85, fat: 8, tags: ['sambar', 'rice', 'poriyal'] },
  { id: 'm10', name: 'Curd rice with pickle & papad', dietType: 'veg', vegan: false, slot: 'lunch', cuisine: ['south'], calories: 420, protein: 10, carbs: 75, fat: 8, tags: ['curd rice'] },
  { id: 'm11', name: 'Vegetable kurma with rice', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['south'], calories: 490, protein: 12, carbs: 80, fat: 12, tags: ['kurma', 'rice'] },
  { id: 'm12', name: 'Dal dhokli', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['gujarati'], calories: 460, protein: 16, carbs: 75, fat: 9, tags: ['dal dhokli'] },
  { id: 'm13', name: 'Undhiyu with roti', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['gujarati'], calories: 480, protein: 13, carbs: 65, fat: 16, tags: ['undhiyu'] },
  { id: 'm14', name: 'Aloo posto, rice & dal', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['bengali'], calories: 500, protein: 12, carbs: 85, fat: 13, tags: ['aloo posto', 'rice'] },
  { id: 'm15', name: 'Grilled paneer, quinoa & roasted veggies', dietType: 'veg', vegan: false, slot: 'lunch', cuisine: ['continental'], calories: 520, protein: 24, carbs: 55, fat: 18, tags: ['paneer', 'quinoa'] },
  { id: 'm16', name: 'Tofu stir-fry with brown rice', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['continental'], calories: 480, protein: 20, carbs: 60, fat: 14, tags: ['tofu', 'stir-fry'] },
  { id: 'm17', name: 'Chickpea salad bowl, olive oil dressing', dietType: 'veg', vegan: true, slot: 'lunch', cuisine: ['continental'], calories: 450, protein: 16, carbs: 55, fat: 16, tags: ['chickpea', 'salad'] },
  { id: 'm18', name: 'Egg curry, 2 roti & salad', dietType: 'egg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 520, protein: 22, carbs: 55, fat: 18, tags: ['egg', 'curry', 'roti'] },
  { id: 'm19', name: 'Egg fried rice with vegetables', dietType: 'egg', vegan: false, slot: 'lunch', cuisine: ['continental'], calories: 540, protein: 18, carbs: 75, fat: 16, tags: ['egg', 'fried rice'] },
  { id: 'm20', name: 'Egg curry with rice', dietType: 'egg', vegan: false, slot: 'lunch', cuisine: ['south'], calories: 540, protein: 20, carbs: 80, fat: 15, tags: ['egg', 'curry', 'rice'] },
  { id: 'm21', name: 'Chicken curry, 2 roti & salad', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 560, protein: 35, carbs: 50, fat: 20, tags: ['chicken', 'curry', 'roti'] },
  { id: 'm22', name: 'Chicken curry with rice', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['south'], calories: 580, protein: 34, carbs: 70, fat: 18, tags: ['chicken', 'curry', 'rice'] },
  { id: 'm23', name: 'Grilled chicken breast, brown rice & veggies', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['continental'], calories: 520, protein: 40, carbs: 50, fat: 12, tags: ['chicken', 'grilled', 'rice'] },
  { id: 'm24', name: 'Fish curry with rice', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['bengali', 'south'], calories: 500, protein: 32, carbs: 65, fat: 14, tags: ['fish', 'curry', 'rice'] },
  { id: 'm25', name: 'Chicken tikka, roti & salad', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 530, protein: 38, carbs: 40, fat: 18, tags: ['chicken', 'tikka', 'roti'] },
  { id: 'm26', name: 'Butter chicken (small portion) with roti', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['north', 'punjabi'], calories: 600, protein: 32, carbs: 48, fat: 30, tags: ['butter chicken', 'roti'] },
  { id: 'm27', name: 'Mutton curry with roti', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['north'], calories: 600, protein: 34, carbs: 45, fat: 28, tags: ['mutton', 'curry', 'roti'] },
  { id: 'm28', name: 'Grilled fish, quinoa & veggies', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['continental'], calories: 500, protein: 36, carbs: 45, fat: 15, tags: ['fish', 'grilled', 'quinoa'] },
  { id: 'm29', name: 'Chicken stir-fry with brown rice', dietType: 'nonveg', vegan: false, slot: 'lunch', cuisine: ['continental'], calories: 540, protein: 38, carbs: 55, fat: 14, tags: ['chicken', 'stir-fry'] }
];

module.exports = { FOODS };
