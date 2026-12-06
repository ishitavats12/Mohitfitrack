'use strict';
// Real workout content extracted from the trainer's own source PDFs:
//   BASIC_WORKOUT_PLAN_FINAL.pdf, INTERMEDIATE_WORKOUT_PLAN_IMAGES_FIXED.pdf,
//   ADVANCED_WORKOUT_PLAN_IMAGES_FIXED.pdf, cross-checked against the
//   combined "Premium 6-Day Workout Guide, 126 Exercises" PDF.
//
// Nothing here is invented: every exercise name, target, instruction, form
// cue, sets/reps and rest period is copied verbatim from those PDFs.
//
// NOTE — the ADVANCED plan's source PDF itself repeats two exercises
// (Day 4 #5/#7 are both "Ab Wheel Rollout"; Day 6 #5/#8 are both
// "Toes-to-Bar"). Flagged to Mohit; he confirmed: keep the duplicates as
// they are in the source PDF.

const SETS = { basic: { sets: 3, reps: '15', rest_seconds: 60 }, intermediate: { sets: 4, reps: '12', rest_seconds: 75 }, advanced: { sets: 5, reps: '10', rest_seconds: 90 } };

function ex(name, target, how, form) {
  return { name, target, how, form };
}

const DAY_LABELS = ['Chest + Triceps', 'Back + Biceps', 'Quads + Hamstrings + Calves', 'Shoulders + Abs & Core', 'Glutes + Legs', 'Full Body + Core'];

const BASIC_DAYS = [
  [
    ex('Chest Press Machine', 'Chest, Triceps', 'Sit tall, set the handles at chest height, press forward, then return slowly.', 'Keep your back on the pad and control the weight.'),
    ex('Incline Push-Up', 'Upper Chest, Triceps, Shoulders', 'Place hands on a bench, keep your body straight, lower your chest and push away.', 'Brace your core; avoid dropping your hips.'),
    ex('Cable Chest Fly', 'Chest', 'Stand between cables, bring the handles together in front of your chest, then open under control.', 'Use a soft elbow bend; do not swing.'),
    ex('Rope Triceps Pushdown', 'Triceps', 'Keep elbows by your sides and press the rope down until your arms are straight.', 'Move only at the elbows; control the return.'),
    ex('Overhead Dumbbell Triceps', 'Triceps', 'Hold one dumbbell overhead, lower it behind your head, then extend your arms.', 'Keep elbows pointing forward and close.'),
    ex('Bench Dips', 'Triceps, Chest', 'Place hands on a stable bench, lower your body by bending elbows, then press up.', 'Keep shoulders down and avoid excessive depth.')
  ],
  [
    ex('Lat Pulldown', 'Lats, Upper Back, Biceps', 'Pull the bar toward the upper chest while keeping your torso tall, then slowly release.', 'Do not swing; drive elbows down.'),
    ex('Seated Cable Row', 'Middle Back, Lats, Biceps', 'Pull the handle toward your waist, squeeze the back, then extend the arms slowly.', 'Keep chest lifted and avoid rounding.'),
    ex('Assisted Pull-Up', 'Lats, Biceps', 'Use the assistance machine to pull your chest toward the bar, then lower under control.', 'Keep your body stable and avoid kicking.'),
    ex('Straight-Arm Pulldown', 'Lats', 'With nearly straight arms, pull the bar from shoulder height toward your thighs.', 'Keep ribs down and arms controlled.'),
    ex('Dumbbell Biceps Curl', 'Biceps', 'Curl the dumbbells without moving the upper arms, then lower slowly.', 'Avoid swinging your torso.'),
    ex('Hammer Curl', 'Biceps, Forearms', 'Curl dumbbells with palms facing each other, then lower under control.', 'Keep wrists neutral and elbows close.')
  ],
  [
    ex('Bodyweight Squat', 'Quadriceps, Glutes', 'Sit the hips back and down, keep the chest tall, then drive through the feet to stand.', 'Keep knees tracking over the toes.'),
    ex('Leg Press', 'Quadriceps, Glutes', 'Lower the sled with control, then press through the mid-foot to return.', 'Keep your lower back supported and do not lock the knees hard.'),
    ex('Leg Extension', 'Quadriceps', 'Extend the knees to lift the pad, squeeze the quads, then lower slowly.', 'Keep hips against the seat.'),
    ex('Seated Leg Curl', 'Hamstrings', 'Curl the pad down by bending the knees, squeeze the hamstrings, then return slowly.', 'Keep hips firmly against the seat.'),
    ex('Glute Bridge', 'Glutes, Hamstrings', 'Lie on your back, drive hips upward, squeeze the glutes, then lower.', 'Avoid arching the lower back.'),
    ex('Standing Calf Raise', 'Calves', 'Rise onto the balls of your feet, pause at the top, then lower with a stretch.', 'Use full ankle range without bouncing.')
  ],
  [
    ex('Seated Dumbbell Shoulder Press', 'Shoulders, Triceps', 'Press dumbbells overhead from a supported seated position, then lower slowly.', 'Keep ribs down and wrists stacked.'),
    ex('Dumbbell Side Raise', 'Side Shoulders', 'Raise the dumbbells outward to about shoulder height, then lower under control.', 'Use light weight and avoid shrugging.'),
    ex('Front Raise', 'Front Shoulders', 'Lift the dumbbells forward to shoulder height, then lower slowly.', 'Keep the torso still.'),
    ex('Rear Shoulder Fly', 'Rear Shoulders', 'Hinge slightly and open the arms outward, squeezing the rear shoulders.', 'Keep a soft elbow bend and avoid swinging.'),
    ex('Plank', 'Core, Abs', 'Brace the core and hold a straight line from shoulders to heels.', 'Do not let the hips sag or rise.'),
    ex('Dead Bug', 'Core, Abs', 'Lie on your back and alternate extending opposite arm and leg while keeping the core braced.', 'Keep the lower back gently pressed down.')
  ],
  [
    ex('Glute Bridge', 'Glutes, Hamstrings', 'Drive the hips upward from the floor, squeeze the glutes, then lower slowly.', 'Keep ribs down and avoid overextending the back.'),
    ex('Goblet Squat', 'Quadriceps, Glutes', 'Hold one dumbbell at the chest, squat down, then stand by driving through the feet.', 'Keep chest tall and knees aligned.'),
    ex('Step-Up', 'Glutes, Quadriceps', 'Step onto a stable platform and drive through the working leg to stand.', 'Avoid pushing strongly from the trailing leg.'),
    ex('Reverse Lunge', 'Glutes, Quadriceps', 'Step backward, lower into a lunge, then drive through the front foot to return.', 'Keep the front knee stable.'),
    ex('Seated Leg Curl', 'Hamstrings', 'Curl the pad toward the body and return slowly through a full range.', 'Keep hips and back supported.'),
    ex('Single-Leg Calf Raise', 'Calves', 'Rise onto one foot, pause, then lower slowly.', 'Hold support for balance and use full range.')
  ],
  [
    ex('Bodyweight Squat', 'Legs, Glutes', 'Squat down with control and stand by driving through the feet.', 'Keep the chest tall and knees tracking.'),
    ex('Push-Up', 'Chest, Triceps, Shoulders', 'Lower the body as one unit, then press the floor away.', 'Brace the core and keep elbows controlled.'),
    ex('Dumbbell Row', 'Back, Biceps', 'Support the body and pull the dumbbell toward the hip, then lower slowly.', 'Keep the torso stable.'),
    ex('Dumbbell Shoulder Press', 'Shoulders, Triceps', 'Press dumbbells overhead and lower them under control.', 'Keep ribs down and avoid excessive arching.'),
    ex('Mountain Climbers', 'Core, Shoulders, Legs', 'From a high plank, drive alternating knees toward the chest at a controlled pace.', 'Keep shoulders over hands and hips stable.'),
    ex('Russian Twists', 'Abs, Obliques', 'Sit with a braced core and rotate the torso side to side.', 'Rotate the trunk rather than swinging the arms.')
  ]
];

const INTERMEDIATE_DAYS = [
  [
    ex('Barbell Bench Press', 'Chest, Triceps, Front Shoulders', 'Lie on the bench, lower the bar to the chest with control, then press it upward.', 'Keep feet planted and wrists stacked over elbows.'),
    ex('Incline Dumbbell Press', 'Upper Chest, Triceps, Front Shoulders', 'Press dumbbells from an incline bench, lowering them beside the upper chest.', 'Keep shoulder blades retracted and use a controlled range.'),
    ex('Dumbbell Chest Fly', 'Chest', 'With a slight elbow bend, lower dumbbells outward, then squeeze them back together.', 'Do not overstretch; keep tension on the chest.'),
    ex('Close-Grip Bench Press', 'Triceps, Chest', 'Use a narrower grip, lower the bar toward the lower chest and press up.', 'Keep elbows controlled and wrists neutral.'),
    ex('Skull Crushers', 'Triceps', 'Lower the bar toward the forehead/behind the head by bending the elbows, then extend.', 'Keep upper arms mostly still.'),
    ex('Cable Triceps Extension', 'Triceps', 'Grip the cable attachment, extend the elbows fully, then return slowly.', 'Keep elbows tucked and avoid leaning into the movement.'),
    ex('Pec Deck Fly', 'Chest', 'Sit with your back supported, place your arms on the pads, bring them together, then return.', 'Keep shoulders down and avoid bouncing.')
  ],
  [
    ex('Pull-Up', 'Lats, Biceps, Upper Back', 'Pull your body upward until your chin clears the bar, then lower with control.', 'Start from a controlled hang; avoid kipping.'),
    ex('Barbell Row', 'Upper Back, Lats, Biceps', 'Hinge forward, pull the bar toward your lower ribs, then lower it slowly.', 'Keep spine neutral and brace your core.'),
    ex('One-Arm Dumbbell Row', 'Lats, Upper Back, Biceps', 'Support yourself on a bench and pull one dumbbell toward your hip.', 'Keep the torso stable; do not rotate.'),
    ex('Face Pull', 'Rear Shoulders, Upper Back', 'Pull the rope toward your face with elbows high, then return slowly.', 'Keep shoulders down and squeeze the upper back.'),
    ex('Barbell Biceps Curl', 'Biceps', 'Curl the bar while keeping upper arms near your sides, then lower slowly.', 'Avoid leaning backward.'),
    ex('Incline Dumbbell Curl', 'Biceps', 'Lie on an incline bench and curl the dumbbells from a hanging position.', 'Keep shoulders back and use a full controlled range.'),
    ex('Chin-Up', 'Lats, Biceps, Upper Back', 'Use an underhand grip. Brace your core, pull your chest toward the bar, then lower slowly.', 'Avoid swinging; start each rep from a controlled hang.')
  ],
  [
    ex('Barbell Squat', 'Quadriceps, Glutes', 'Brace, squat down under control, then drive up through the feet.', 'Keep the bar balanced and knees tracking with toes.'),
    ex('Romanian Deadlift', 'Hamstrings, Glutes', 'Hinge at the hips with a soft knee bend, lower the weight along the legs, then stand tall.', 'Keep the spine neutral and feel the hamstring stretch.'),
    ex('Walking Lunge', 'Quadriceps, Glutes', 'Step forward, lower into a lunge, then push through the front foot into the next step.', 'Keep the front knee aligned with the foot.'),
    ex('Lying Leg Curl', 'Hamstrings', 'Curl the pad toward the glutes, squeeze, then lower slowly.', 'Keep hips down and avoid lifting them.'),
    ex('Leg Press', 'Quadriceps, Glutes', 'Lower the sled to a comfortable depth and press back without locking the knees.', 'Keep the pelvis stable throughout.'),
    ex('Seated Calf Raise', 'Calves', 'Lift the heels against the pad, pause at the top, then lower fully.', 'Use slow, full-range repetitions.'),
    ex('Sissy Squat', 'Quadriceps, Glutes', 'Hold a stable support if needed. Bend the knees through a comfortable range, then drive back up.', 'Keep knees tracking with toes and use controlled depth.')
  ],
  [
    ex('Dumbbell Shoulder Press', 'Shoulders, Triceps', 'Press dumbbells overhead while seated or standing, then lower under control.', 'Avoid excessive back arching.'),
    ex('Arnold Press', 'Front & Side Shoulders', 'Start palms facing you, rotate as you press overhead, then reverse slowly.', 'Keep the motion smooth and controlled.'),
    ex('Cable Side Raise', 'Side Shoulders', 'Raise one cable handle outward to shoulder height, then lower slowly.', 'Keep the shoulder down and avoid momentum.'),
    ex('Rear Delt Fly', 'Rear Shoulders', 'Open the arms out from a hinged position to target the rear delts.', 'Keep the neck relaxed and movement controlled.'),
    ex('Hanging Leg Raise', 'Lower Abs, Hip Flexors', 'Hang from a bar and raise straight or slightly bent legs, then lower without swinging.', 'Control the descent and keep the pelvis stable.'),
    ex('Cable Crunch', 'Abs', 'Kneel at the cable station and curl the ribcage toward the pelvis, then return.', 'Move through the abs rather than pulling with the arms.'),
    ex('Cable Woodchopper', 'Obliques, Core, Shoulders', 'Set the cable high. Rotate diagonally across the body, then return slowly while keeping the core braced.', 'Rotate through the trunk rather than yanking with the arms.')
  ],
  [
    ex('Barbell Hip Thrust', 'Glutes, Hamstrings', 'Drive the bar upward by extending the hips, squeeze at the top, then lower.', 'Keep chin slightly tucked and ribs controlled.'),
    ex('Bulgarian Split Squat', 'Glutes, Quadriceps', 'With the rear foot elevated, lower the front leg and drive upward.', 'Keep the front knee tracking over the foot.'),
    ex('Cable Glute Kickback', 'Glutes', 'Drive one leg backward against the cable, squeeze the glute, then return slowly.', 'Keep the pelvis square and avoid arching.'),
    ex('Walking Lunge', 'Quadriceps, Glutes', 'Alternate forward lunges while maintaining a steady walking rhythm.', 'Use controlled steps and stable knees.'),
    ex('Seated Leg Curl', 'Hamstrings', 'Curl the pad down, pause, then return slowly.', 'Keep the hips anchored.'),
    ex('Single-Leg Calf Raise', 'Calves', 'Raise and lower one heel through a full range with control.', 'Avoid bouncing.'),
    ex('Cable Pull-Through', 'Glutes, Hamstrings', 'Face away from the low cable. Hinge the hips back, then drive the hips forward and squeeze the glutes.', 'Keep a neutral spine and let the hips — not the lower back — drive the movement.')
  ],
  [
    ex('Dumbbell Thruster', 'Legs, Shoulders, Triceps', 'Squat with dumbbells at the shoulders, then use the leg drive to press overhead.', 'Keep the movement fluid and core braced.'),
    ex('Kettlebell Swing', 'Glutes, Hamstrings, Core', 'Hinge the hips and swing the kettlebell forward using hip power.', 'Do not squat the swing; keep the spine neutral.'),
    ex('Push-Up', 'Chest, Triceps, Shoulders', 'Lower and press the body as one unit through a full controlled range.', 'Keep the core tight and elbows controlled.'),
    ex('Dumbbell Row', 'Back, Biceps', 'Pull the dumbbell toward the hip from a stable hinged position.', 'Avoid twisting the torso.'),
    ex('Mountain Climbers', 'Core, Shoulders, Legs', 'Alternate driving knees forward while maintaining a strong plank.', 'Keep the hips from bouncing.'),
    ex('Russian Twists', 'Abs, Obliques', 'Rotate the torso side to side while keeping the abdomen braced.', 'Move smoothly; avoid using momentum.'),
    ex('Burpees', 'Full Body, Cardio, Core', 'Squat down, place hands on the floor, jump or step the feet back, return to the squat, then stand or jump tall.', 'Land softly and keep the core braced.')
  ]
];

const ADVANCED_DAYS = [
  [
    ex('Incline Barbell Press', 'Upper Chest, Triceps, Front Shoulders', 'Press the bar from an incline bench, lowering it to the upper chest and driving upward.', 'Keep shoulder blades set and avoid bouncing the bar.'),
    ex('Weighted Dips', 'Chest, Triceps', 'Lower between parallel bars with added weight, then press back to the top.', 'Keep the movement smooth and shoulders controlled.'),
    ex('Decline Dumbbell Press', 'Lower Chest, Triceps', 'Press dumbbells on a decline bench, lowering beside the lower chest and pressing up.', 'Maintain a stable shoulder position.'),
    ex('Weighted Push-Up', 'Chest, Triceps, Shoulders', 'Perform a strict push-up with a secure weight plate/vest while maintaining a straight body.', 'Do not let the added load break your body line.'),
    ex('EZ-Bar Skull Crusher', 'Triceps', 'Lower the EZ-bar by bending the elbows and extend it back to the starting position.', 'Keep elbows fixed and movement controlled.'),
    ex('Single-Arm Overhead Cable Triceps', 'Triceps', 'Hold one cable handle overhead, bend the elbow, then extend fully.', 'Keep the upper arm stable and avoid twisting.'),
    ex('Cable Crossover', 'Chest', 'Set the cables around chest height. Bring both handles together in a controlled arc.', 'Keep a soft elbow bend and avoid momentum.'),
    ex('JM Press', 'Triceps, Chest', 'Lower the bar toward the upper chest with elbows angled forward, then extend the arms.', 'Use a manageable load and keep the movement controlled.')
  ],
  [
    ex('Weighted Pull-Up', 'Lats, Biceps, Upper Back', 'Perform a strict pull-up with added load, then lower under control.', 'Keep the load stable and avoid swinging.'),
    ex('Pendlay Row', 'Upper Back, Lats', 'From a hinged position, pull the bar explosively to the torso from the floor each rep.', 'Reset the bar and maintain a neutral spine.'),
    ex('T-Bar Row', 'Middle Back, Lats, Biceps', 'Brace your torso and pull the T-bar toward the chest/upper abdomen.', 'Keep your back stable and avoid jerking.'),
    ex('Chest-Supported Row', 'Upper & Middle Back', 'Lie against the pad and pull the handles toward your torso, then lower slowly.', 'Keep chest supported and shoulders controlled.'),
    ex('Preacher Curl', 'Biceps', 'Rest the upper arms on the preacher pad and curl the weight smoothly.', 'Do not lift the elbows from the pad.'),
    ex('Hammer Curl Drop Set', 'Biceps, Forearms', 'Perform hammer curls, reduce the weight immediately, and continue with strict reps.', 'Keep technique strict as fatigue rises.'),
    ex('Concentration Curl', 'Biceps', 'Brace your upper arm against your inner thigh. Curl toward the shoulder, then lower slowly.', 'Keep the upper arm still.'),
    ex('Spider Curl', 'Biceps', 'Lie chest-down on an incline bench with arms hanging. Curl upward, then lower with control.', 'Do not let the shoulders take over.')
  ],
  [
    ex('Front Squat', 'Quadriceps, Core', 'Hold the bar at the front rack, squat with an upright torso, then drive upward.', 'Brace strongly and keep elbows high.'),
    ex('Bulgarian Split Squat', 'Quadriceps, Glutes', 'Place the rear foot on a bench, lower the front leg, then drive up.', 'Keep the front foot planted and torso controlled.'),
    ex('Barbell Romanian Deadlift', 'Hamstrings, Glutes', 'Hinge deeply while keeping the bar close to the legs, then extend the hips.', 'Do not round the lower back.'),
    ex('Nordic Hamstring Curl', 'Hamstrings', 'Kneel with ankles secured and slowly lower your body forward, using the hamstrings to resist.', 'Lower only as far as you can control.'),
    ex('Hack Squat', 'Quadriceps, Glutes', 'Lower the sled into a deep squat and press back through the feet.', 'Keep the back against the pad and knees aligned.'),
    ex('Heavy Standing Calf Raise', 'Calves', 'Use a heavy load to raise the heels, pause, then lower through a full range.', 'Do not bounce at the bottom.'),
    ex('Donkey Calf Raise', 'Calves', 'Hinge forward while supported. Raise the heels high, then lower slowly.', 'Pause at the top and avoid bouncing.'),
    ex('Single-Leg Leg Press', 'Quadriceps, Glutes', 'Place one foot on the platform. Lower the sled with control, then press through the whole foot.', 'Keep the knee aligned with the toes.')
  ],
  [
    ex('Barbell Overhead Press', 'Shoulders, Triceps, Core', 'Press the bar from shoulder level overhead while bracing the entire body.', 'Keep the bar path vertical and avoid leaning back.'),
    ex('Push Press', 'Shoulders, Triceps, Legs', 'Use a controlled leg drive to help press the bar overhead, then lower it safely.', 'Keep the core braced and finish with locked-out arms.'),
    ex('Leaning Cable Side Raise', 'Side Shoulders', 'Lean slightly away from the cable and raise the arm out to the side.', 'Keep tension constant and avoid shrugging.'),
    ex('Heavy Face Pull', 'Rear Shoulders, Upper Back', 'Pull a heavy rope toward the face with elbows high, then return under control.', 'Do not sacrifice shoulder position for load.'),
    ex('Ab Wheel Rollout', 'Abs, Core', 'From a kneeling position, roll the wheel forward while bracing, then pull it back.', 'Stop before the lower back arches.'),
    ex('Hanging Windshield Wiper', 'Abs, Obliques, Core', 'Hang from a bar and rotate the legs side to side with control.', 'Avoid swinging and keep the shoulders active.'),
    ex('Ab Wheel Rollout', 'Abs, Core', 'Kneel with the wheel under your shoulders. Roll forward while bracing, then pull back without arching.', 'Stop before your lower back loses position.'),
    ex('Dragon Flag', 'Abs, Core', 'Brace your upper body. Lift the hips and legs together, then lower as one controlled unit.', 'Keep the body rigid and avoid dropping the legs.')
  ],
  [
    ex('Heavy Barbell Hip Thrust', 'Glutes, Hamstrings', 'Use a heavy barbell and drive the hips to full extension, then lower under control.', 'Brace hard and keep the pelvis controlled.'),
    ex('Deficit Bulgarian Split Squat', 'Glutes, Quadriceps', 'Stand on a small platform with the front foot, lower deeply, then drive up.', 'Use only a deficit you can control safely.'),
    ex('Barbell Reverse Lunge', 'Glutes, Quadriceps', 'Step back with a barbell on your shoulders, lower, then drive forward to standing.', 'Keep the torso stable and front foot planted.'),
    ex('Good Morning', 'Hamstrings, Glutes, Lower Back', 'With the bar secured on your upper back, hinge forward, then extend the hips to stand.', 'Keep the spine neutral and use a controlled range.'),
    ex('Nordic Hamstring Curl', 'Hamstrings', 'Resist the forward lowering phase with the hamstrings, then assist the return as needed.', 'Prioritize slow, controlled lowering.'),
    ex('Single-Leg Romanian Deadlift', 'Hamstrings, Glutes, Core', 'Balance on one leg and hinge at the hip while the other leg extends back, then return.', 'Keep hips square and spine neutral.'),
    ex('Cable Donkey Kick', 'Glutes', 'Use an ankle strap and drive one leg backward/upward without twisting the pelvis.', 'Squeeze the glute and control the return.'),
    ex('Curtsy Lunge', 'Glutes, Quadriceps', 'Step one leg diagonally behind the other. Lower under control, then push through the front foot.', 'Keep the front knee tracking over the foot.')
  ],
  [
    ex('Barbell Thruster', 'Legs, Shoulders, Triceps', 'Squat with the bar at the shoulders and drive directly into an overhead press.', 'Use a stable bar path and strong core.'),
    ex('Kettlebell Clean & Press', 'Full Body, Shoulders, Core', 'Clean the kettlebell to the rack position and press it overhead, then return smoothly.', 'Keep the wrist neutral and movement controlled.'),
    ex('Burpee Pull-Up', 'Full Body, Back, Chest', 'Perform a burpee, jump to the bar, complete a pull-up, then repeat.', 'Land softly and keep reps controlled.'),
    ex('Renegade Row', 'Back, Biceps, Core', 'From a plank holding dumbbells, row one weight at a time while resisting rotation.', 'Keep feet stable and hips square.'),
    ex('Toes-to-Bar', 'Abs, Hip Flexors, Core', 'Hang from a bar and raise the toes to the bar, then lower under control.', 'Avoid excessive swinging.'),
    ex('Turkish Get-Up', 'Full Body, Core, Shoulders', 'Move from lying to standing while keeping the kettlebell overhead, then reverse the sequence.', 'Move slowly and keep the shoulder packed.'),
    ex('Man Makers', 'Full Body, Shoulders, Core', 'With dumbbells, perform plank rows, bring the feet forward, then clean and press overhead.', 'Use a load that allows clean transitions.'),
    ex('Toes-to-Bar', 'Abs, Hip Flexors, Core', 'Hang from a bar, brace the core, raise the legs until the toes reach the bar, then lower under control.', 'Avoid excessive swinging.')
  ]
];

const LEVELS = {
  Basic: { days: BASIC_DAYS, ...SETS.basic },
  Intermediate: { days: INTERMEDIATE_DAYS, ...SETS.intermediate },
  Advanced: { days: ADVANCED_DAYS, ...SETS.advanced }
};

module.exports = { LEVELS, DAY_LABELS };
