// server.js —— 最小 HTTP 服务（Node 内置模块，零第三方依赖）
// 复现游客模式的 3 类公开接口：
//   GET  /api/solar-terms/current  节气 + 当季推荐
//   GET  /api/dishes               菜品库列表
//   POST /api/smart-menu/preview   智能配菜预览（含 fresh_items/pantry_items）
// 另提供静态页面 public/index.html 作为游客体验演示界面。

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { DISHES } = require('./src/data');
const { dishRoleOf, ROLE_LABELS } = require('./src/roles');
const { TERMS, SEASON_LABEL, currentTermOf, seasonOfTerm } = require('./src/solar-terms');
const { generatePreview } = require('./src/menu');
const { buildShoppingGroups, buildShoppingText } = require('./src/shopping');

const PORT = Number(process.env.PORT) || 3000;

// 北京时区「今天」（容器/主机时区可能不同，显式 +8h 后取 UTC 日期）
function beijingToday() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', c => { buf += c; });
    req.on('end', () => {
      try { resolve(buf ? JSON.parse(buf) : {}); }
      catch (_) { resolve({}); }
    });
  });
}

function listDishes(query) {
  const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
  const role = query.role;
  const keyword = query.keyword ? String(query.keyword).toLowerCase() : '';
  let items = DISHES.slice();
  if (role) items = items.filter(d => d.dish_role === role);
  if (keyword) items = items.filter(d => d.name.toLowerCase().includes(keyword));
  const total = items.length;
  const data = items.slice(0, limit).map(d => ({
    id: d.id, dish_id: d.dish_id, name: d.name, method: d.method,
    cuisine: d.cuisine, category: d.category, dish_role: d.dish_role,
    cook_time: d.cook_time, difficulty: d.difficulty,
    ingredients: d.ingredients, fresh_items: d.fresh_items, pantry_items: d.pantry_items,
  }));
  return { data, total, roleLabels: ROLE_LABELS };
}

function currentSolarTerm() {
  const term = currentTermOf(new Date(beijingToday() + 'T00:00:00Z'));
  const season = seasonOfTerm(term);
  const seasonalDishes = DISHES.filter(d => dishRoleOf(d) !== 'dessert')
    .slice(0, 6)
    .map(d => ({ id: d.id, name: d.name, category: d.category, cuisine: d.cuisine }));
  const sorted = [...TERMS].sort((a, b) => a.month - b.month || a.day - b.day);
  const idx = sorted.findIndex(t => t.id === term.id);
  const next = sorted[(idx + 1) % sorted.length];
  return {
    current: term,
    next,
    season: SEASON_LABEL[season],
    seasonalDishes,
    cookingTips: [],
  };
}

function handlePreview(body) {
  const days = body.days || 7;
  const mealTypes = body.mealTypes || ['breakfast', 'lunch', 'dinner'];
  const startDate = body.startDate || beijingToday();
  if (startDate < beijingToday()) {
    return { status: 403, body: { code: 403, message: 'startDate 不得早于今天' } };
  }
  const term = currentTermOf(new Date(startDate + 'T00:00:00Z'));
  const season = seasonOfTerm(term);
  const preview = generatePreview({ days, season, startDate, mealTypes });
  const groups = buildShoppingGroups(preview.menu);
  return {
    status: 200,
    body: { code: 0, data: { ...preview, shoppingGroups: groups, shoppingText: buildShoppingText(groups) } },
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  if (req.method === 'OPTIONS') return sendJson(res, 204, {});

  if (p === '/api/solar-terms/current' && req.method === 'GET') {
    return sendJson(res, 200, currentSolarTerm());
  }

  if (p === '/api/dishes' && req.method === 'GET') {
    return sendJson(res, 200, listDishes(Object.fromEntries(url.searchParams)));
  }

  if (p === '/api/smart-menu/preview' && req.method === 'POST') {
    const body = await readBody(req);
    const result = handlePreview(body);
    return sendJson(res, result.status, result.body);
  }

  if (p === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, dishes: DISHES.length, terms: TERMS.length });
  }

  // 静态资源（演示页面）
  let filePath = p === '/' ? '/index.html' : p;
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(__dirname, 'public', filePath);
  if (full.startsWith(path.join(__dirname, 'public')) && fs.existsSync(full) && fs.statSync(full).isFile()) {
    const ext = path.extname(full);
    const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    return res.end(fs.readFileSync(full));
  }

  return sendJson(res, 404, { code: 404, message: 'not found' });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`餐谋家开放骨架已启动：http://localhost:${PORT}`);
    console.log(`示例菜品 ${DISHES.length} 道，节气 ${TERMS.length} 个`);
  });
}

module.exports = { server, listDishes, currentSolarTerm, handlePreview, beijingToday };
