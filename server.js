// server.js —— 最小 HTTP 服务（Node 内置模块，零第三方依赖）
// 一个可自托管的私人家庭菜单工具：节气/菜品/配菜/采购清单 + 自己的菜谱 + 菜单保存。
// ⚠️ 无账号/鉴权，设计给本机或家庭内网自用，不要直接暴露公网。
//
// 接口：
//   GET    /api/solar-terms/current   节气 + 当季推荐
//   GET    /api/dishes                菜品库（示例 + 我的菜）
//   POST   /api/dishes                添加我的菜
//   DELETE /api/dishes/:id            删除我的菜
//   GET    /api/family                家庭设置
//   PUT    /api/family                更新家庭人数
//   POST   /api/smart-menu/preview    智能配菜（含自定义菜，可保存）
//   GET    /api/menus                 已保存菜单列表
//   GET    /api/menus/:id             某份菜单详情
//   DELETE /api/menus/:id             删除菜单
//   GET    /api/health                健康检查

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { DISHES } = require('./src/data');
const { dishRoleOf, ROLE_LABELS } = require('./src/roles');
const { TERMS, SEASON_LABEL, currentTermOf, seasonOfTerm } = require('./src/solar-terms');
const { generatePreview, customToDish } = require('./src/menu');
const { buildShoppingGroups, buildShoppingText } = require('./src/shopping');
const store = require('./src/store');

const PORT = Number(process.env.PORT) || 3000;

function beijingToday() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  });
  res.end(JSON.stringify(body));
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

function dishOut(d) {
  return {
    id: d.id, dish_id: d.dish_id, name: d.name, method: d.method,
    cuisine: d.cuisine, category: d.category, dish_role: d.dish_role,
    cook_time: d.cook_time, difficulty: d.difficulty,
    ingredients: d.ingredients, fresh_items: d.fresh_items, pantry_items: d.pantry_items,
    mine: !!d.mine,
  };
}

function listDishes(query) {
  const limit = Math.max(1, Math.min(500, Number(query.limit) || 50));
  const role = query.role;
  const keyword = query.keyword ? String(query.keyword).toLowerCase() : '';
  const mine = query.mine === '1' || query.mine === 'true';
  const custom = store.listCustomDishes().map(customToDish);
  let items = DISHES.concat(custom);
  if (mine) items = custom;
  if (role) items = items.filter(d => d.dish_role === role);
  if (keyword) items = items.filter(d => d.name.toLowerCase().includes(keyword));
  return {
    data: items.slice(0, limit).map(dishOut),
    total: items.length,
    roleLabels: ROLE_LABELS,
  };
}

function currentSolarTerm() {
  const term = currentTermOf(new Date(beijingToday() + 'T00:00:00Z'));
  const season = seasonOfTerm(term);
  const seasonalDishes = DISHES.filter(d => dishRoleOf(d) !== 'dessert')
    .slice(0, 6)
    .map(d => ({ id: d.id, name: d.name, category: d.category, cuisine: d.cuisine }));
  const sorted = [...TERMS].sort((a, b) => a.month - b.month || a.day - b.day);
  const idx = sorted.findIndex(t => t.id === term.id);
  const next = sorted[sorted.length - 1] === term ? sorted[0] : sorted[idx + 1];
  return { current: term, next, season: SEASON_LABEL[season], seasonalDishes, cookingTips: [] };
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
  const preview = generatePreview({
    days, season, startDate, mealTypes,
    customDishes: store.listCustomDishes(),
  });
  const groups = buildShoppingGroups(preview.menu);
  let saved = null;
  if (body.save) {
    saved = store.saveMenu({
      name: body.name || '我的菜单',
      startDate, days: preview.days, menu: preview.menu,
      shoppingText: buildShoppingText(groups),
    });
  }
  return {
    status: 200,
    body: { code: 0, data: { ...preview, shoppingGroups: groups, shoppingText: buildShoppingText(groups), saved } },
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  const method = req.method;

  if (method === 'OPTIONS') return sendJson(res, 204, {});

  if (p === '/api/solar-terms/current' && method === 'GET') {
    return sendJson(res, 200, currentSolarTerm());
  }

  if (p === '/api/dishes' && method === 'GET') {
    return sendJson(res, 200, listDishes(Object.fromEntries(url.searchParams)));
  }

  if (p === '/api/dishes' && method === 'POST') {
    const body = await readBody(req);
    try {
      const rec = store.addCustomDish(body);
      return sendJson(res, 201, { code: 0, data: rec });
    } catch (e) {
      return sendJson(res, 400, { code: 400, message: e.message });
    }
  }

  let m;
  if ((m = p.match(/^\/api\/dishes\/([^/]+)$/)) && method === 'DELETE') {
    const ok = store.deleteCustomDish(decodeURIComponent(m[1]));
    return sendJson(res, ok ? 200 : 404, { code: ok ? 0 : 404, deleted: ok });
  }

  if (p === '/api/family' && method === 'GET') {
    return sendJson(res, 200, store.getFamily());
  }

  if (p === '/api/family' && method === 'PUT') {
    return sendJson(res, 200, store.setFamily(await readBody(req)));
  }

  if (p === '/api/smart-menu/preview' && method === 'POST') {
    const result = handlePreview(await readBody(req));
    return sendJson(res, result.status, result.body);
  }

  if (p === '/api/menus' && method === 'GET') {
    return sendJson(res, 200, { data: store.listSavedMenus() });
  }

  if ((m = p.match(/^\/api\/menus\/([^/]+)$/))) {
    const id = decodeURIComponent(m[1]);
    if (method === 'GET') {
      const menu = store.getSavedMenu(id);
      return sendJson(res, menu ? 200 : 404, menu || { code: 404 });
    }
    if (method === 'DELETE') {
      const ok = store.deleteSavedMenu(id);
      return sendJson(res, ok ? 200 : 404, { code: ok ? 0 : 404, deleted: ok });
    }
  }

  if (p === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, dishes: DISHES.length, custom: store.listCustomDishes().length, terms: TERMS.length, storeFile: store.STORE_FILE });
  }

  // 静态资源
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
    console.log(`餐谋家 · 私人菜单工具已启动：http://localhost:${PORT}`);
    console.log(`内置示例菜 ${DISHES.length} 道，节气 ${TERMS.length} 个，数据文件 ${store.STORE_FILE}`);
  });
}

module.exports = { server, listDishes, currentSolarTerm, handlePreview, beijingToday, store };
