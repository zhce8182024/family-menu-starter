// test/store.test.js —— 持久化层测试（零依赖）
// 用临时 DATA_DIR，避免污染真实 data/user-store.json。
// 注意：store.js 在 require 时读取 DATA_DIR，因此必须先设环境变量再 require。

'use strict';
const test = require('node:test');
const { after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fma-store-test-'));
process.env.DATA_DIR = tmpDir;
const store = require('../src/store');

test('空存储：初始值正确', () => {
  const s = store.readStore();
  assert.equal(s.version, 1);
  assert.deepEqual(s.customDishes, []);
  assert.equal(s.family.members, 2);
  assert.deepEqual(s.savedMenus, []);
});

test('自定义菜：增 / 查 / 删', () => {
  const rec = store.addCustomDish({
    name: '测试红烧鱼', category: '水产', method: '红烧',
    meal_time: ['lunch', 'dinner'], materials: ['鱼', '生抽', '姜'],
  });
  assert.ok(rec.id.startsWith('custom_'));
  assert.equal(rec.name, '测试红烧鱼');
  const list = store.listCustomDishes();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, '测试红烧鱼');

  assert.equal(store.deleteCustomDish(rec.id), true);
  assert.equal(store.deleteCustomDish(rec.id), false, '重复删除返回 false');
  assert.equal(store.listCustomDishes().length, 0);
});

test('空菜名被拒绝', () => {
  assert.throws(() => store.addCustomDish({ name: '  ' }), /菜名不能为空/);
});

test('家庭设置：合法值写入，越界值忽略', () => {
  assert.equal(store.setFamily({ members: 5 }).members, 5);
  assert.equal(store.getFamily().members, 5);
  store.setFamily({ members: 999 }); // 越界
  assert.equal(store.getFamily().members, 5, '越界值应被忽略');
});

test('菜单保存：增 / 列表 / 详情 / 删', () => {
  const saved = store.saveMenu({ name: '本周', startDate: '2026-12-13', days: 7, menu: [{ date: '2026-12-13' }], shoppingText: '测试清单' });
  assert.ok(saved.id.startsWith('menu_'));
  const list = store.listSavedMenus();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, '本周');
  const detail = store.getSavedMenu(saved.id);
  assert.equal(detail.shoppingText, '测试清单');
  assert.equal(store.deleteSavedMenu(saved.id), true);
  assert.equal(store.listSavedMenus().length, 0);
});

test('落盘：文件确实写到 DATA_DIR', () => {
  store.addCustomDish({ name: '落盘验证', materials: ['蛋'] });
  assert.ok(fs.existsSync(store.STORE_FILE), 'store 文件应存在');
  const raw = JSON.parse(fs.readFileSync(store.STORE_FILE, 'utf8'));
  assert.ok(raw.customDishes.some(d => d.name === '落盘验证'));
});

after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
