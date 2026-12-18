// src/menu.js —— 智能配菜（教学版）
// 对应知识库 algorithms/智能排菜.md：候选池 → 荤素槽位 → 去重。
// 候选池 = 内置示例菜 + 用户自己的菜（从 store 读）。这是「工具级」与「游客演示」的唯一差别。
// 生产系统的权重排序 / 近 N 天频次降噪 / 多人画像不在公开范围。

'use strict';

const { DISHES, splitMaterials } = require('./data');
const { dishRoleOf, isMainMealRole } = require('./roles');
const { SEASON_LABEL } = require('./solar-terms');

const LUNCH_SLOTS = ['meat', 'veggie'];
const DINNER_SLOTS = ['meat', 'veggie'];
const BREAKFAST_PREFER = ['staple', 'half', 'dessert', 'veggie'];

function toOut(dish) {
  return {
    id: dish.id,
    dish_id: dish.dish_id,
    name: dish.name,
    cuisine: dish.cuisine || '家常',
    method: dish.method,
    category: dish.category,
    cook_minutes: dish.cook_minutes || 20,
    difficulty: dish.difficulty || 2,
    dish_role: dish.dish_role,
    fresh_items: dish.fresh_items,
    pantry_items: dish.pantry_items,
    ingredients: dish.ingredients,
    mine: !!dish.mine,
  };
}

// 把用户自定义菜（materials 字符串数组）转成与示例菜同构的对象
function customToDish(rec) {
  const mats = splitMaterials((rec.materials || []).join(','));
  const dish = {
    id: rec.id,
    dish_id: rec.id,
    name: rec.name,
    category: rec.category,
    method: rec.method,
    meal_time: rec.meal_time,
    cuisine: '我家',
    difficulty: 2,
    cook_time: '20分钟',
    ingredients: mats.ingredients,
    fresh_items: mats.fresh_items,
    pantry_items: mats.pantry_items,
    mine: true,
  };
  dish.dish_role = dishRoleOf(dish);
  return dish;
}

function mealTimeMatch(dish, meal) {
  return String(dish.meal_time || 'lunch,dinner').split(',').includes(meal);
}

// 确定性伪随机：同一 (seed, 候选顺序) 结果稳定，便于复现与测试
function seededPick(pool, seed, used) {
  const avail = pool.filter(d => !used.has(d.id));
  if (!avail.length) return pool[Math.floor(Math.abs(seed) % pool.length)] || null;
  const idx = Math.abs(Math.floor(seed * 9301 + 49297)) % avail.length;
  return avail[idx];
}

function makePool(all, meal) {
  let pool = all.filter(d => mealTimeMatch(d, meal));
  if (meal === 'breakfast') {
    const pref = pool.filter(d => BREAKFAST_PREFER.includes(d.dish_role));
    if (pref.length >= 2) pool = pref;
  }
  return pool;
}

function pickMeal(pool, meal, dayIndex, used) {
  const slots = meal === 'breakfast' ? ['staple', 'half'] : (meal === 'lunch' ? LUNCH_SLOTS : DINNER_SLOTS);
  const picked = [];
  let seed = dayIndex * 13 + (meal === 'breakfast' ? 1 : meal === 'lunch' ? 2 : 3);
  for (const role of slots) {
    let cand = pool.filter(d => d.dish_role === role);
    if (!cand.length) cand = pool.filter(d => isMainMealRole(d.dish_role));
    if (!cand.length) cand = pool;
    const d = seededPick(cand, seed, used);
    if (d) { picked.push(d); used.add(d.id); }
    seed += 7;
  }
  return picked.map(toOut);
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const DAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// 生成 N 天菜单。customDishes 为可选的用户自定义菜记录数组。
function generatePreview({ days, season, startDate, mealTypes, customDishes }) {
  const n = Math.max(1, Math.min(7, Number(days) || 7));
  const meals = Array.isArray(mealTypes) && mealTypes.length ? mealTypes : ['breakfast', 'lunch', 'dinner'];
  const all = DISHES.concat((customDishes || []).map(customToDish));
  const pools = {
    breakfast: makePool(all, 'breakfast'),
    lunch: makePool(all, 'lunch'),
    dinner: makePool(all, 'dinner'),
  };
  const menu = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const date = addDays(startDate, i);
    const day = { date, dayOfWeek: DAY_NAMES[new Date(date + 'T00:00:00Z').getUTCDay()] };
    if (meals.includes('breakfast')) day.breakfast = pickMeal(pools.breakfast, 'breakfast', i, used);
    if (meals.includes('lunch')) day.lunch = pickMeal(pools.lunch, 'lunch', i, used);
    if (meals.includes('dinner')) day.dinner = pickMeal(pools.dinner, 'dinner', i, used);
    menu.push(day);
  }
  return {
    preview: true,
    personalized: false,
    season: SEASON_LABEL[season] || season,
    startDate,
    endDate: addDays(startDate, n - 1),
    days: n,
    menu,
  };
}

module.exports = { generatePreview, toOut, customToDish };
