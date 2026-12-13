// src/roles.js —— 菜品角色分类（教学版，纯函数）
// 对应知识库 algorithms/智能排菜.md 的「荤素搭配」概念。
// 生产系统用配料 × 材料库分类推导角色；这里为便于理解，直接按 分类 + 菜名 做简化判定。
// 角色：meat 荤 / half 半荤 / veggie 素 / soup 汤 / staple 主食 / dessert 甜品

'use strict';

const STAPLE_CATEGORIES = new Set(['面食', '米饭', '粥品', '烘焙', '主食']);
const SOUP_CATEGORIES = new Set(['汤品']);
const MEAT_CATEGORIES = new Set(['畜肉', '禽肉', '水产', '海鲜', '荤菜']);
const DESSERT_CATEGORIES = new Set(['甜品', '茶歇', '饮品']);
const VEGGIE_CATEGORIES = new Set(['蔬菜', '凉菜', '豆制品', '素菜', '蛋类']);

// 菜名里的荤料特征（分类标错时的兜底）
const MEAT_NAME_RE = /猪|牛|羊|鸡|鸭|鱼|虾|蟹|肉|排骨|里脊|五花|蹄|翅|胗|肝|牛腩|鱿鱼|花蛤|龙利鱼/;
// 半荤：蛋类 / 肉丝肉片肉末与素同炒
const HALF_NAME_RE = /炒蛋|滑蛋|肉丝|肉片|肉末|木须|西红柿鸡蛋/;

function dishRoleOf(dish) {
  const cat = String((dish && dish.category) || '');
  const name = String((dish && dish.name) || '');
  if (STAPLE_CATEGORIES.has(cat)) return 'staple';
  if (SOUP_CATEGORIES.has(cat) || /汤$/.test(name)) return 'soup';
  if (DESSERT_CATEGORIES.has(cat)) return 'dessert';
  if (MEAT_CATEGORIES.has(cat)) return 'meat';
  if (VEGGIE_CATEGORIES.has(cat)) return 'veggie';
  if (HALF_NAME_RE.test(name)) return 'half';
  if (MEAT_NAME_RE.test(name)) return 'meat';
  return 'veggie';
}

// 正餐槽位角色（主食/甜品不占正餐位）
function isMainMealRole(role) {
  return role === 'meat' || role === 'half' || role === 'veggie' || role === 'soup';
}

const ROLE_LABELS = { meat: '荤', half: '半荤', veggie: '素', soup: '汤', staple: '主食', dessert: '甜品' };

module.exports = { dishRoleOf, isMainMealRole, ROLE_LABELS };
