// test/smoke.test.js —— 零依赖冒烟测试（node --test）
// 验证游客链路的四个核心函数，不涉及网络端口。

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DISHES } = require('../src/data');
const { dishRoleOf } = require('../src/roles');
const { currentTermOf, seasonOfTerm } = require('../src/solar-terms');
const { generatePreview } = require('../src/menu');
const { buildShoppingGroups, buildShoppingText } = require('../src/shopping');
const { listDishes, currentSolarTerm, handlePreview, beijingToday } = require('../server');

test('示例数据：菜品数量与字段完整', () => {
  assert.ok(DISHES.length >= 50, '菜品数应 ≥ 50');
  for (const d of DISHES) {
    assert.ok(d.name && d.category, '菜名/分类非空');
    assert.ok(Array.isArray(d.fresh_items) && Array.isArray(d.pantry_items), '鲜买/常备为数组');
    assert.ok(d.dish_role, '角色已计算');
  }
});

test('角色分类：常见菜归类正确', () => {
  assert.equal(dishRoleOf({ name: '西红柿鸡蛋汤', category: '汤品' }), 'soup');
  assert.equal(dishRoleOf({ name: '红烧肉', category: '畜肉' }), 'meat');
  assert.equal(dishRoleOf({ name: '凉拌黄瓜', category: '凉菜' }), 'veggie');
});

test('节气：当前节气与季节求解', () => {
  const t = currentTermOf(new Date('2026-12-13T00:00:00Z'));
  assert.equal(t.name, '大雪');
  assert.equal(seasonOfTerm(t), 'winter');
});

test('菜品接口：limit 与角色过滤', () => {
  const r = listDishes({ limit: '5' });
  assert.equal(r.data.length, 5);
  assert.ok(r.total >= 50);
  const meats = listDishes({ limit: '100', role: 'meat' });
  assert.ok(meats.data.length > 0);
  assert.ok(meats.data.every(d => d.dish_role === 'meat'));
});

test('节气接口：含应季食材与当季推荐', () => {
  const r = currentSolarTerm();
  assert.ok(r.current && r.current.seasonal_ingredients.length > 0);
  assert.ok(r.seasonalDishes.length > 0);
});

test('配菜预览：7 天结构 + role 槽位 + 采购清单', () => {
  const r = handlePreview({ days: 7, mealTypes: ['breakfast', 'lunch', 'dinner'] });
  assert.equal(r.status, 200);
  const p = r.body.data;
  assert.equal(p.menu.length, 7);
  assert.equal(p.personalized, false);
  assert.equal(p.days, 7);
  assert.ok(p.shoppingGroups.length === 2, '鲜买 + 常备两组');
  assert.ok(p.shoppingText.includes('每日鲜买'));
  for (const day of p.menu) {
    if (day.lunch) assert.ok(day.lunch.every(d => Array.isArray(d.fresh_items)));
  }
});

test('配菜预览：startDate 早于今天被拒', () => {
  const r = handlePreview({ days: 7, startDate: '2000-01-01' });
  assert.equal(r.status, 403);
});

test('采购清单：fresh 按天、pantry 整周聚合', () => {
  const menu = [{
    date: '2026-12-13', dayOfWeek: '周日',
    lunch: [
      { name: '凉拌黄瓜', fresh_items: ['黄瓜'], pantry_items: ['盐', '醋'] },
      { name: '红烧肉', fresh_items: ['五花肉'], pantry_items: ['生抽', '盐'] },
    ],
  }];
  const groups = buildShoppingGroups(menu);
  assert.equal(groups[0].label, '每日鲜买');
  assert.equal(groups[0].sections[0].items.length, 2, '两种鲜买');
  const pantryNames = groups[1].sections[0].items.map(i => i.name);
  assert.ok(pantryNames.includes('盐'));
  assert.equal(pantryNames.filter(n => n === '盐').length, 1, '盐去重');
  const text = buildShoppingText(groups);
  assert.ok(text.includes('每日鲜买') && text.includes('常备材料'));
});

test('北京时间：日期字符串格式', () => {
  assert.match(beijingToday(), /^\d{4}-\d{2}-\d{2}$/);
});
