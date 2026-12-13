// src/shopping.js —— 采购清单聚合（教学版，前端口径的 JS 实现）
// 线上游客模式「一键复制采购清单」没有独立接口：前端遍历 preview.menu，
// 把每道菜的 fresh_items 聚合为「每日鲜买」、pantry_items 聚合为「常备材料（整周）」。
// 这里给出同样逻辑，既可被前端脚本复用，也可在 Node 里单测。

'use strict';

function collectNames(dish, key) {
  const arr = Array.isArray(dish[key]) ? dish[key] : [];
  return arr.map(x => (typeof x === 'string' ? x : (x && (x.name || x.material_name)))).filter(Boolean);
}

function buildShoppingGroups(menu) {
  const weeklyPantry = new Map(); // name -> Set(菜品名)
  const sections = (menu || []).map(day => {
    const fresh = new Map();
    for (const meal of [day.breakfast, day.lunch, day.dinner]) {
      for (const dish of meal || []) {
        for (const name of collectNames(dish, 'fresh_items')) {
          if (!fresh.has(name)) fresh.set(name, new Set());
          fresh.get(name).add(dish.name);
        }
        for (const name of collectNames(dish, 'pantry_items')) {
          if (!weeklyPantry.has(name)) weeklyPantry.set(name, new Set());
          weeklyPantry.get(name).add(dish.name);
        }
      }
    }
    return {
      title: `${day.date} ${day.dayOfWeek}`,
      items: [...fresh.entries()].map(([name, dishes]) => ({
        name, unit: '', quantity: '', dishes: [...dishes],
      })),
    };
  });

  return [
    {
      key: 'fresh', label: '每日鲜买', icon: '🥬',
      sections,
    },
    {
      key: 'pantry', label: '常备材料（整周）', icon: '🫙',
      sections: [{
        title: '整周常备',
        items: [...weeklyPantry.entries()].map(([name, dishes]) => ({
          name, unit: '', quantity: '', dishes: [...dishes],
        })),
      }],
    },
  ];
}

function buildShoppingText(groups) {
  const lines = [];
  for (const g of groups) {
    lines.push(`【${g.label}】`);
    for (const sec of g.sections) {
      if (sec.items.length === 0) continue;
      lines.push(`— ${sec.title}`);
      for (const it of sec.items) {
        lines.push(`· ${it.name}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

module.exports = { buildShoppingGroups, buildShoppingText };
