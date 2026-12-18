// public/app.js —— 私人菜单工具前端（原生 JS，零框架）
// 节气 / 我的菜谱 CRUD / 家庭设置 / 排菜 / 保存菜单 / 复制采购清单。

const $ = (s) => document.querySelector(s);
const ROLE = { meat: '荤', half: '半荤', veggie: '素', soup: '汤', staple: '主食', dessert: '甜品' };

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || ('HTTP ' + res.status));
  return data;
}

// —— 标签页切换 ——
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tabpane').forEach(p => p.hidden = true);
    btn.classList.add('active');
    $('#pane-' + btn.dataset.tab).hidden = false;
  });
});

// —— 节气 ——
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
  } catch (e) { $('#season').textContent = '节气加载失败：' + e.message; }
}

// —— 家庭设置 ——
async function loadFamily() {
  try {
    const f = await api('/api/family');
    $('#members').value = f.members || 2;
  } catch (e) {}
}
$('#save-family').addEventListener('click', async () => {
  try {
    const f = await api('/api/family', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ members: Number($('#members').value) }),
    });
    $('#family-msg').textContent = '✓ 已保存（' + f.members + ' 人）';
  } catch (e) { $('#family-msg').textContent = '保存失败：' + e.message; }
});

// —— 我的菜谱 ——
async function loadMyDishes() {
  try {
    const data = await api('/api/dishes?mine=1&limit=200');
    $('#my-dishes').innerHTML = data.data.map(d => `
      <div class="dish mine">
        <div class="dish-name">${d.name} <span class="role role-${d.dish_role}">${ROLE[d.dish_role] || d.dish_role}</span></div>
        <div class="dish-meta">${d.category} · ${d.method}</div>
        <div class="dish-mat">🥬 ${(d.fresh_items || []).join('、') || '—'}</div>
        <button class="del-dish" data-id="${d.id}">删除</button>
      </div>
    `).join('') || '<p class="hint">还没有自己的菜，添加一个吧。</p>';
    document.querySelectorAll('.del-dish').forEach(b => {
      b.addEventListener('click', async () => {
        try {
          await api('/api/dishes/' + encodeURIComponent(b.dataset.id), { method: 'DELETE' });
          loadMyDishes(); loadDishes();
        } catch (e) { alert('删除失败：' + e.message); }
      });
    });
  } catch (e) { $('#my-dishes').textContent = '加载失败：' + e.message; }
}

$('#add-dish-btn').addEventListener('click', async () => {
  const name = $('#d-name').value.trim();
  const materials = $('#d-materials').value.split(/[,，]/).map(s => s.trim()).filter(Boolean);
  if (!name) { $('#add-msg').textContent = '请填菜名'; return; }
  try {
    await api('/api/dishes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name, category: $('#d-category').value, method: $('#d-method').value,
        meal_time: $('#d-meals').value.split(','), materials,
      }),
    });
    $('#d-name').value = ''; $('#d-materials').value = '';
    $('#add-msg').textContent = '✓ 已添加';
    loadMyDishes(); loadDishes();
  } catch (e) { $('#add-msg').textContent = '添加失败：' + e.message; }
});

// —— 菜品库 ——
async function loadDishes() {
  const role = $('#role-filter').value;
  try {
    const data = await api('/api/dishes?limit=200' + (role ? '&role=' + role : ''));
    $('#dishes').innerHTML = data.data.map(d => `
      <div class="dish${d.mine ? ' mine' : ''}">
        <div class="dish-name">${d.name}${d.mine ? ' <span class="mine-tag">我的</span>' : ''}</div>
        <div class="dish-meta">${d.category} · ${d.method} · <span class="role role-${d.dish_role}">${ROLE[d.dish_role] || d.dish_role}</span></div>
        <div class="dish-mat">🥬 ${(d.fresh_items || []).join('、') || '—'}</div>
      </div>
    `).join('') || '<p class="hint">暂无菜品</p>';
  } catch (e) { $('#dishes').textContent = '加载失败：' + e.message; }
}
$('#role-filter').addEventListener('change', loadDishes);

// —— 配菜 ——
let currentPreview = null;
async function genPreview() {
  $('#gen-btn').disabled = true;
  $('#gen-btn').textContent = '生成中…';
  try {
    const data = await api('/api/smart-menu/preview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: 7, mealTypes: ['breakfast', 'lunch', 'dinner'] }),
    });
    currentPreview = data.data;
    const mealLabel = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐' };
    $('#preview').innerHTML = currentPreview.menu.map(day => `
      <div class="day">
        <div class="day-head">${day.date} ${day.dayOfWeek}</div>
        ${['breakfast', 'lunch', 'dinner'].map(mk => {
          const dishes = day[mk] || [];
          if (!dishes.length) return '';
          return `<div class="meal"><b>${mealLabel[mk]}</b> ${dishes.map(d => `<span class="chip${d.mine ? ' chip-mine' : ''}">${d.name}</span>`).join('')}</div>`;
        }).join('')}
      </div>
    `).join('');
    $('#shopping-text').textContent = currentPreview.shoppingText || '';
    $('#preview-card').hidden = false;
  } catch (e) { alert('生成失败：' + e.message); }
  finally { $('#gen-btn').disabled = false; $('#gen-btn').textContent = '生成 7 天菜单'; }
}
$('#gen-btn').addEventListener('click', genPreview);

$('#save-menu-btn').addEventListener('click', async () => {
  if (!currentPreview) { alert('请先生成菜单'); return; }
  try {
    await api('/api/smart-menu/preview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: 7, mealTypes: ['breakfast', 'lunch', 'dinner'], save: true, name: $('#menu-name').value.trim() || '我的菜单' }),
    });
    $('#save-menu-btn').textContent = '✓ 已保存';
    setTimeout(() => $('#save-menu-btn').textContent = '保存菜单', 1500);
    loadSaved();
  } catch (e) { alert('保存失败：' + e.message); }
});

$('#show-text-btn').addEventListener('click', () => { $('#shopping-text').hidden = !$('#shopping-text').hidden; });
$('#copy-btn').addEventListener('click', async () => {
  const text = $('#shopping-text').textContent;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    $('#copy-btn').textContent = '✓ 已复制';
    setTimeout(() => $('#copy-btn').textContent = '复制采购清单', 1500);
  } catch (e) { $('#shopping-text').hidden = false; alert('浏览器不允许自动复制，请手动选择文本复制。'); }
});

// —— 已保存菜单 ——
async function loadSaved() {
  try {
    const data = await api('/api/menus');
    $('#saved-menus').innerHTML = data.data.map(m => `
      <div class="saved-item">
        <span><b>${m.name}</b> · ${m.startDate} 起 ${m.days} 天 · ${new Date(m.createdAt).toLocaleString()}</span>
        <button class="del-menu" data-id="${m.id}">删除</button>
      </div>
    `).join('') || '<p class="hint">还没有保存的菜单。</p>';
    document.querySelectorAll('.del-menu').forEach(b => {
      b.addEventListener('click', async () => {
        try { await api('/api/menus/' + encodeURIComponent(b.dataset.id), { method: 'DELETE' }); loadSaved(); }
        catch (e) { alert('删除失败：' + e.message); }
      });
    });
  } catch (e) { $('#saved-menus').textContent = '加载失败：' + e.message; }
}

loadSeason();
loadFamily();
loadMyDishes();
loadDishes();
loadSaved();
