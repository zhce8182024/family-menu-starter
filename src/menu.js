// src/menu.js —— 智能配菜预览（教学版）
// 对应知识库 algorithms/智能排菜.md：候选池 → 打分排序 → 荤素槽位 → 去重。
// 游客模式口径：personalized=false、不落库、按「全国 + 当季 + 荤素搭配」出菜。
// 这里用最简单可懂的规则实现，生产系统的权重/频次降噪/多人画像都不在公开范围。

'use strict';

const { DISHES } = require('./data');
const { dishRoleOf, isMainMealRole } = require('./roles');
const { SEASON_LABEL } = require('./solar-terms');

// 默认搭配槽位：午餐/晚餐 = 1荤 + 1素；早餐 = 2 道（主食/半荤/甜品优先）
const LUNCH_SLOTS = ['meat', 'veggie'];
const DINNER_SLOTS = ['meat', 'veggie'];
const BREAKFAST_PREFER = ['staple', 'half', 'dessert', 'veggie'];

function toOut(dish) {
  return {
    id: dish.id,
    dish_id: dish.dish_id,
    name: dish.name,
    cuisine: dish.cuisine,
    method: dish.method,
    category: dish.category,
    cook_minutes: 20,
    difficulty: dish.difficulty,
    dish_role: dish.dish_role,
    fresh_items: dish.fresh_items,
    pantry_items: dish.pantry_items,
    ingredients: dish.ingredients,
  };
}

function mealTimeMatch(dish, meal) {
  const m = String(dish.meal_time || 'lunch,dinner');
  return m.split(',').includes(meal);
}

// 确定性伪随机：同一 (seed, 候选) 顺序稳定，便于复现与测试
function seededPick(pool, seed, used) {
  const avail = pool.filter(d => !used.has(d.id));
  if (!avail.length) return pool[Math.floor(Math.abs(seed) % pool.length)] || null;
  const idx = Math.abs(Math.floor(seed * 9301 + 49297)) % avail.length;
  return avail[idx];
}

function poolFor(meal, season) {
  let pool = DISHES.filter(d => mealTimeMatch(d, meal));
  if (meal === 'breakfast') {
    const pref = pool.filter(d => BREAKFAST_PREFER.includes(d.dish_role));
    if (pref.length >= 2) pool = pref;
  }
  return pool;
}

// 为一顿饭按槽位选菜（荤/素各一），避免同一天重复
function pickMeal(meal, dayIndex, season, used) {
  const pool = poolFor(meal, season);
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

// 生成 N 天预览菜单
function generatePreview({ days, season, startDate, mealTypes }) {
  const n = Math.max(1, Math.min(7, Number(days) || 7));
  const meals = Array.isArray(mealTypes) && mealTypes.length ? mealTypes : ['breakfast', 'lunch', 'dinner'];
  const menu = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const date = addDays(startDate, i);
    const day = { date, dayOfWeek: DAY_NAMES[new Date(date + 'T00:00:00Z').getUTCDay()] };
    if (meals.includes('breakfast')) day.breakfast = pickMeal('breakfast', i, season, used);
    if (meals.includes('lunch')) day.lunch = pickMeal('lunch', i, season, used);
    if (meals.includes('dinner')) day.dinner = pickMeal('dinner', i, season, used);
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

module.exports = { generatePreview, toOut };
