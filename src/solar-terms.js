// src/solar-terms.js —— 节气数据（教学版，24 节气的静态表）
// 复现游客首页「今日节气 / 应季食材 / 当季推荐」所需的最小数据集。
// 生产系统节气表 + 当季菜品来自 DB；这里用静态表 + 简单映射，零依赖。

'use strict';

// 24 节气：[名称, 月, 日, 季节, 应季食材]
const TERMS = [
  ['立春', 2, 4, 'spring', ['春笋', '韭菜', '菠菜', '荠菜']],
  ['雨水', 2, 19, 'spring', ['荠菜', '春笋', '豌豆苗']],
  ['惊蛰', 3, 5, 'spring', ['春笋', '莴笋', '菠菜']],
  ['春分', 3, 20, 'spring', ['荠菜', '香椿', '豌豆']],
  ['清明', 4, 4, 'spring', ['香椿', '春笋', '蚕豆']],
  ['谷雨', 4, 20, 'spring', ['香椿', '蚕豆', '苋菜']],
  ['立夏', 5, 5, 'summer', ['豌豆', '蚕豆', '黄瓜']],
  ['小满', 5, 21, 'summer', ['黄瓜', '番茄', '豌豆']],
  ['芒种', 6, 5, 'summer', ['青梅', '黄瓜', '番茄']],
  ['夏至', 6, 21, 'summer', ['黄瓜', '番茄', '茄子', '绿豆']],
  ['小暑', 7, 7, 'summer', ['黄瓜', '番茄', '茄子', '绿豆']],
  ['大暑', 7, 22, 'summer', ['绿豆', '冬瓜', '苦瓜']],
  ['立秋', 8, 7, 'autumn', ['莲藕', '山药', '银耳']],
  ['处暑', 8, 23, 'autumn', ['莲藕', '山药', '南瓜']],
  ['白露', 9, 7, 'autumn', ['银耳', '莲子', '南瓜']],
  ['秋分', 9, 22, 'autumn', ['栗子', '南瓜', '莲藕']],
  ['寒露', 10, 8, 'autumn', ['栗子', '山药', '莲藕']],
  ['霜降', 10, 23, 'autumn', ['栗子', '柿子', '萝卜']],
  ['立冬', 11, 7, 'winter', ['萝卜', '白菜', '山药']],
  ['小雪', 11, 22, 'winter', ['白菜', '萝卜', '羊肉']],
  ['大雪', 12, 7, 'winter', ['萝卜', '羊肉', '山药']],
  ['冬至', 12, 21, 'winter', ['羊肉', '萝卜', '饺子']],
  ['小寒', 1, 5, 'winter', ['羊肉', '萝卜', '白菜']],
  ['大寒', 1, 20, 'winter', ['羊肉', '山药', '白菜']],
].map(([name, month, day, season, seasonal_ingredients], i) => ({
  id: i + 1,
  name, month, day, season, seasonal_ingredients,
  sort_order: i + 1,
  description: `${name}时节，顺应节气调整饮食。`,
  health_tip: `${season}季饮食小贴士：多食当季食材，清淡均衡。`,
}));

const SEASON_LABEL = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };

// 按某个日期求「当前节气」：取该日期之前最近的一个节气（跨年回绕到大寒/冬至）
function currentTermOf(date) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const sorted = [...TERMS].sort((a, b) => a.month - b.month || a.day - b.day);
  let current = sorted[sorted.length - 1];
  for (const t of sorted) {
    if (m > t.month || (m === t.month && d >= t.day)) current = t;
  }
  return current;
}

function seasonOfTerm(term) {
  return term ? term.season : 'autumn';
}

module.exports = { TERMS, SEASON_LABEL, currentTermOf, seasonOfTerm };
