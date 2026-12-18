// src/store.js —— 轻量持久化（零依赖，JSON 文件）
// 让这个骨架从「只读演示」变成「能自己用的工具」：用户菜品、家庭设置、保存的菜单都落盘。
// 数据目录可用环境变量 DATA_DIR 覆盖（Docker 部署时挂载出来即可持久化）。
// ⚠️ 本工具没有账号/鉴权，设计给本机或家庭内网自用；不要直接暴露到公网。

'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'user-store.json');

function emptyStore() {
  return { version: 1, customDishes: [], family: { members: 2 }, savedMenus: [] };
}

function readStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return emptyStore();
    const raw = fs.readFileSync(STORE_FILE, 'utf8').replace(/^\uFEFF/, '');
    const data = JSON.parse(raw);
    const base = emptyStore();
    return {
      version: data.version || base.version,
      customDishes: Array.isArray(data.customDishes) ? data.customDishes : [],
      family: Object.assign({}, base.family, data.family || {}),
      savedMenus: Array.isArray(data.savedMenus) ? data.savedMenus : [],
    };
  } catch (_) {
    return emptyStore();
  }
}

function writeStore(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_FILE); // 原子替换，避免写到一半损坏
  return data;
}

// —— 自定义菜品 ——
function listCustomDishes() {
  return readStore().customDishes;
}

function addCustomDish(dish) {
  const store = readStore();
  const id = 'custom_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const record = {
    id,
    name: String(dish.name || '').trim(),
    category: String(dish.category || '家常').trim(),
    method: String(dish.method || '炒').trim(),
    meal_time: Array.isArray(dish.meal_time) ? dish.meal_time.join(',') : String(dish.meal_time || 'lunch,dinner'),
    materials: Array.isArray(dish.materials) ? dish.materials.map(s => String(s).trim()).filter(Boolean) : [],
    createdAt: new Date().toISOString(),
  };
  if (!record.name) throw new Error('菜名不能为空');
  store.customDishes.push(record);
  writeStore(store);
  return record;
}

function deleteCustomDish(id) {
  const store = readStore();
  const before = store.customDishes.length;
  store.customDishes = store.customDishes.filter(d => d.id !== id);
  if (store.customDishes.length === before) return false;
  writeStore(store);
  return true;
}

// —— 家庭设置 ——
function getFamily() {
  return readStore().family;
}

function setFamily(patch) {
  const store = readStore();
  const members = Number(patch && patch.members);
  if (Number.isFinite(members) && members >= 1 && members <= 20) {
    store.family.members = Math.floor(members);
  }
  writeStore(store);
  return store.family;
}

// —— 保存的菜单 ——
function listSavedMenus() {
  return readStore().savedMenus.map(m => ({ id: m.id, name: m.name, startDate: m.startDate, days: m.days, createdAt: m.createdAt }));
}

function saveMenu(payload) {
  const store = readStore();
  const record = {
    id: 'menu_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: String(payload.name || '我的菜单').trim(),
    startDate: String(payload.startDate || ''),
    days: Number(payload.days) || 7,
    menu: payload.menu || [],
    shoppingText: String(payload.shoppingText || ''),
    createdAt: new Date().toISOString(),
  };
  store.savedMenus.unshift(record);
  if (store.savedMenus.length > 50) store.savedMenus = store.savedMenus.slice(0, 50); // 保留最近 50 份
  writeStore(store);
  return { id: record.id, name: record.name, createdAt: record.createdAt };
}

function getSavedMenu(id) {
  return readStore().savedMenus.find(m => m.id === id) || null;
}

function deleteSavedMenu(id) {
  const store = readStore();
  const before = store.savedMenus.length;
  store.savedMenus = store.savedMenus.filter(m => m.id !== id);
  if (store.savedMenus.length === before) return false;
  writeStore(store);
  return true;
}

module.exports = {
  STORE_FILE, DATA_DIR, readStore, writeStore,
  listCustomDishes, addCustomDish, deleteCustomDish,
  getFamily, setFamily,
  listSavedMenus, saveMenu, getSavedMenu, deleteSavedMenu,
};
