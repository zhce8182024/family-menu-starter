// public/app.js —— 游客体验演示页的前端逻辑（原生 JS，零框架）
// 完整复现线上游客链路：看节气 → 看菜品库 → 生成配菜预览 → 本地聚合采购清单 → 复制。

const $ = (sel) => document.querySelector(sel);
const ROLE = { meat: '荤', half: '半荤', veggie: '素', soup: '汤', staple: '主食', dessert: '甜品' };

async function api(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function loadSeason() {
  try {
    const data = await api('/api/solar-terms/current');
    const t = data.current;
    $('#season').innerHTML = `
      <div class="season-name">${t.name} <span class="season-badge">${data.season}</span></div>
      <p>${t.description}</p>
      <p class="tip">💡 ${t.health_tip}</p>
      <p><b>应季食材：</b>${(t.seasonal_ingredients || []).join('、')}</p>
      <p><b>当季推荐：</b>${(data.seasonalDishes || []).map(d => d.name).join('、')}</p>
    `;
  } catch (e) {
    $('#season').textContent = '节气加载失败：' + e.message;
  }
}

async function loadDishes() {
  const role = $('#role-filter').value;
  try {
    const data = await api('/api/dishes?limit=40' + (role ? '&role=' + role : ''));
    $('#dishes').innerHTML = data.data.map(d => `
      <div class="dish">
        <div class="dish-name">${d.name}</div>
        <div class="dish-meta">${d.category} · ${d.method} · <span class="role role-${d.dish_role}">${ROLE[d.dish_role] || d.dish_role}</span></div>
        <div class="dish-mat">🥬 ${(d.fresh_items || []).join('、') || '—'}</div>
        <div class="dish-mat pantry">🫙 ${(d.pantry_items || []).join('、') || '—'}</div>
      </div>
    `).join('') || '<p>暂无菜品</p>';
  } catch (e) {
    $('#dishes').textContent = '菜品加载失败：' + e.message;
  }
}

let currentShoppingText = '';

async function genPreview() {
  $('#gen-btn').disabled = true;
  $('#gen-btn').textContent = '生成中…';
  try {
    const data = await api('/api/smart-menu/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: 7, mealTypes: ['breakfast', 'lunch', 'dinner'] }),
    });
    const p = data.data;
    const mealLabel = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐' };
    $('#preview').innerHTML = p.menu.map(day => `
      <div class="day">
        <div class="day-head">${day.date} ${day.dayOfWeek}</div>
        ${['breakfast', 'lunch', 'dinner'].map(m => {
          const dishes = day[m] || [];
          if (!dishes.length) return '';
          return `<div class="meal"><b>${mealLabel[m]}</b> ${dishes.map(d => `<span class="chip">${d.name}</span>`).join('')}</div>`;
        }).join('')}
      </div>
    `).join('');
    currentShoppingText = p.shoppingText || '';
    $('#shopping-text').textContent = currentShoppingText;
    $('#preview-card').hidden = false;
  } catch (e) {
    alert('配菜预览失败：' + e.message);
  } finally {
    $('#gen-btn').disabled = false;
    $('#gen-btn').textContent = '生成 7 天配菜预览';
  }
}

$('#role-filter').addEventListener('change', loadDishes);
$('#gen-btn').addEventListener('click', genPreview);
$('#show-text-btn').addEventListener('click', () => {
  const el = $('#shopping-text');
  el.hidden = !el.hidden;
});
$('#copy-btn').addEventListener('click', async () => {
  if (!currentShoppingText) return;
  try {
    await navigator.clipboard.writeText(currentShoppingText);
    $('#copy-btn').textContent = '✓ 已复制';
    setTimeout(() => { $('#copy-btn').textContent = '复制采购清单'; }, 1500);
  } catch (e) {
    $('#shopping-text').hidden = false;
    alert('浏览器不允许自动复制，请手动选择下方文本复制。');
  }
});

loadSeason();
loadDishes();
