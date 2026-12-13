// src/data.js —— 读取示例菜品 CSV，构造游客接口所需的菜品对象
// 把「主要材料」按调料/香头拆成 fresh_items（鲜买）与 pantry_items（常备），
// 这样前端才能像线上游客模式那样聚合出「每日鲜买 / 常备材料」两张清单。

'use strict';

const fs = require('fs');
const path = require('path');
const { dishRoleOf } = require('./roles');

// 调料 / 香头（这些材料不进「鲜买」清单，进「常备」）
const SEASONING = new Set([
  '盐', '糖', '白糖', '冰糖', '红糖', '糖粉', '生抽', '老抽', '酱油', '蚝油', '香油',
  '醋', '香醋', '陈醋', '白醋', '料酒', '番茄酱', '豆瓣酱', '郫县豆瓣', '剁椒', '泡椒',
  '淀粉', '水淀粉', '玉米淀粉', '蒸鱼豉油', '孜然粉', '胡椒粉', '白胡椒粉', '五香粉',
  '八角', '桂皮', '花椒', '花椒油', '干辣椒', '辣椒油', '辣椒粉', '蜂蜜', '酵母',
  '泡打粉', '姜', '生姜', '姜末', '姜蒜', '姜葱', '蒜', '大蒜', '蒜末', '蒜蓉',
  '葱', '大葱', '葱花', '香菜', '香叶', '草果', '料酒', '啤酒', '龙井茶叶', '酒酿',
]);

// 米面主食类（常备）
const STAPLE_MAT = new Set(['面粉', '低筋面粉', '玉米淀粉', '糯米粉', '粉丝', '大米', '米饭', '燕麦']);

function splitMaterials(raw) {
  const items = String(raw || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
  const fresh_items = [];
  const pantry_items = [];
  for (const it of items) {
    if (SEASONING.has(it) || STAPLE_MAT.has(it)) pantry_items.push(it);
    else fresh_items.push(it);
  }
  // 极端情况：全是调料时，至少把最后一个当鲜买展示
  if (fresh_items.length === 0 && items.length) fresh_items.push(items[items.length - 1]);
  return { ingredients: items, fresh_items, pantry_items };
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const rows = [];
  for (const line of lines) {
    // 支持引号包裹且含逗号的字段（主要材料列）
    const cols = [];
    let cur = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { quoted = !quoted; continue; }
      if (ch === ',' && !quoted) { cols.push(cur); cur = ''; continue; }
      cur += ch;
    }
    cols.push(cur);
    rows.push(cols.map(c => c.trim()));
  }
  return rows;
}

function loadDishes() {
  const csvPath = path.join(__dirname, '..', 'data', 'sample-dishes.csv');
  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const header = rows.shift(); // 菜名,分类,做法,适合餐次,主要材料
  const list = [];
  rows.forEach((cols, i) => {
    const [name, category, method, mealTimeRaw, materials] = cols;
    if (!name) return;
    const meal_time = String(mealTimeRaw || '').includes('早餐')
      ? (String(mealTimeRaw).includes('午餐') ? 'breakfast,lunch,dinner' : 'breakfast')
      : 'lunch,dinner';
    const mats = splitMaterials(materials);
    const dish = {
      id: 1001 + i,
      dish_id: `sample_${String(i + 1).padStart(3, '0')}`,
      name, category, method, meal_time,
      cuisine: '家常',
      difficulty: 2,
      cook_time: '20分钟',
      ingredients: mats.ingredients,
      fresh_items: mats.fresh_items,
      pantry_items: mats.pantry_items,
    };
    dish.dish_role = dishRoleOf(dish);
    list.push(dish);
  });
  return list;
}

const DISHES = loadDishes();

module.exports = { DISHES, splitMaterials };
