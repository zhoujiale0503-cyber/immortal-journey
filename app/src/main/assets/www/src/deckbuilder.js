// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 60 张卡组构筑器（含稀有度上限校验与本地存档）
// ============================================================================

window.GameDeckBuilder = (function () {
  const { CARDS, RARITIES, STARTER_DECK_LIST } = window.GameData;
  const STORAGE_KEY = 'immortal_journey_custom_deck_v1';

  const COLLECTIBLE_IDS = STARTER_DECK_LIST.map(([id]) => id);

  function starterMap() {
    const m = {};
    STARTER_DECK_LIST.forEach(([id, cnt]) => {
      m[id] = cnt;
    });
    return m;
  }

  function loadSavedMap() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return starterMap();
      const parsed = JSON.parse(raw);
      if (isValidDeckMap(parsed)) return parsed;
    } catch (_) {}
    return starterMap();
  }

  function isValidDeckMap(map) {
    if (!map || typeof map !== 'object') return false;
    let total = 0;
    for (const id of COLLECTIBLE_IDS) {
      const n = Number(map[id] || 0);
      const maxLim = RARITIES[CARDS[id].rarity].limit;
      if (!Number.isInteger(n) || n < 0 || n > maxLim) return false;
      total += n;
    }
    return total === 60;
  }

  function getActiveDeckList() {
    const map = loadSavedMap();
    return COLLECTIBLE_IDS.filter((id) => (map[id] || 0) > 0).map((id) => [id, map[id]]);
  }

  // 构筑器交互状态
  let draftMap = loadSavedMap();
  let currentFilter = 'all';
  let statusNote = '';

  function totalCount(map) {
    return COLLECTIBLE_IDS.reduce((s, id) => s + (map[id] || 0), 0);
  }

  function renderBuilderInto(container) {
    const total = totalCount(draftMap);
    const isExact60 = total === 60;

    let unitCnt = 0;
    let buildCnt = 0;
    let spellCnt = 0;
    for (const id of COLLECTIBLE_IDS) {
      const c = draftMap[id] || 0;
      const t = CARDS[id].type;
      if (t === 'unit') unitCnt += c;
      else if (t === 'building') buildCnt += c;
      else if (t === 'spell') spellCnt += c;
    }

    const filters = [
      ['all', '全部卡牌'],
      ['unit', '部队'],
      ['building', '建筑'],
      ['spell', '法术']
    ]
      .map(
        ([k, lbl]) =>
          `<button class="rb-tab ${currentFilter === k ? 'active' : ''}" data-db-filter="${k}">${lbl}</button>`
      )
      .join('');

    const visibleIds = COLLECTIBLE_IDS.filter((id) => currentFilter === 'all' || CARDS[id].type === currentFilter);

    const poolHtml = visibleIds
      .map((id) => {
        const def = CARDS[id];
        const rarity = RARITIES[def.rarity];
        const cnt = draftMap[id] || 0;
        const lim = rarity.limit;
        const costText = `${def.reserves > 0 ? `🪙${def.reserves}` : ''}${def.reserves > 0 && def.mana > 0 ? '+' : ''}${
          def.mana > 0 || def.type === 'spell' ? `💧${def.mana}` : ''
        }`;
        return `
          <div class="db-pool-card" style="border-color:${rarity.color}">
            <div class="db-pool-top">
              <div class="deck-item-thumb db-inspect-btn" data-inspect-id="${id}" style="background-image:url('${def.image || ''}')" title="点击查看大图与简评">
                <span>${def.icon}</span>
              </div>
              <div class="db-pool-meta">
                <div class="db-pool-name">${def.name} <small style="color:${rarity.color}">[${rarity.name}]</small></div>
                <div class="db-pool-sub">${costText || '0费'}${def.type !== 'spell' ? ` · ❤️${def.hp}/⚔️${def.atk}/🎯${def.range}` : ' · 法术'}</div>
              </div>
            </div>
            <div class="db-pool-controls">
              <button class="db-qty-btn" data-dec="${id}" ${cnt <= 0 ? 'disabled' : ''}>－</button>
              <span class="db-qty-num ${cnt === lim ? 'at-max' : ''}">${cnt} / ${lim}</span>
              <button class="db-qty-btn" data-inc="${id}" ${cnt >= lim || total >= 60 ? 'disabled' : ''}>＋</button>
            </div>
          </div>
        `;
      })
      .join('');

    const listRowsHtml = COLLECTIBLE_IDS.filter((id) => (draftMap[id] || 0) > 0)
      .map((id) => {
        const def = CARDS[id];
        const rarity = RARITIES[def.rarity];
        return `
          <div class="db-list-row" data-dec-row="${id}" title="点击减少 1 张">
            <span class="db-row-dot" style="background:${rarity.color}"></span>
            <span class="db-row-name">${def.icon} ${def.name}</span>
            <span class="db-row-cnt">×${draftMap[id]}</span>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="db-layout">
        <div class="db-pool-col">
          <div class="rb-tabs">${filters}</div>
          <div class="db-pool-grid">${poolHtml}</div>
        </div>
        <div class="db-side-col">
          <div class="db-counter-box ${isExact60 ? 'valid-60' : 'invalid-60'}">
            <div class="db-counter-title">当前构筑容量</div>
            <div class="db-counter-val"><strong>${total}</strong> / 60</div>
            <div class="db-breakdown">部队 ${unitCnt} ｜ 建筑 ${buildCnt} ｜ 法术 ${spellCnt}</div>
          </div>
          <div class="db-list-scroll">${listRowsHtml || '<div class="empty-grave">卡组为空，请从左侧添加卡牌</div>'}</div>
          ${statusNote ? `<div class="db-status-note">${statusNote}</div>` : ''}
          <div class="db-actions">
            <button id="db-btn-autofill" class="top-btn" ${isExact60 ? 'disabled' : ''}>⚡ 自动补齐 60 张</button>
            <button id="db-btn-reset" class="top-btn">🔄 恢复官方默认</button>
            <button id="db-btn-save" class="btn btn-primary db-save-btn" ${!isExact60 ? 'disabled' : ''}>💾 保存为出战卡组</button>
          </div>
        </div>
      </div>
    `;

    // 绑定事件
    container.querySelectorAll('[data-db-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.dbFilter;
        renderBuilderInto(container);
      });
    });

    container.querySelectorAll('[data-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.inc;
        const lim = RARITIES[CARDS[id].rarity].limit;
        if ((draftMap[id] || 0) < lim && totalCount(draftMap) < 60) {
          draftMap[id] = (draftMap[id] || 0) + 1;
          statusNote = '';
          renderBuilderInto(container);
        }
      });
    });

    container.querySelectorAll('[data-dec], [data-dec-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.dec || btn.dataset.decRow;
        if ((draftMap[id] || 0) > 0) {
          draftMap[id] -= 1;
          statusNote = '';
          renderBuilderInto(container);
        }
      });
    });

    container.querySelectorAll('[data-inspect-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.inspectId;
        const items = COLLECTIBLE_IDS.map((cid) => ({ def: CARDS[cid], count: draftMap[cid] || 0 }));
        const idx = COLLECTIBLE_IDS.indexOf(id);
        if (window.GameRulebook && window.GameRulebook.openCardDetailModal) {
          window.GameRulebook.openCardDetailModal(items, idx);
        }
      });
    });

    document.getElementById('db-btn-reset').addEventListener('click', () => {
      draftMap = starterMap();
      statusNote = '已重置为 1.0.0 官方满编 60 张卡组（点击保存生效）';
      renderBuilderInto(container);
    });

    document.getElementById('db-btn-autofill').addEventListener('click', () => {
      for (const id of COLLECTIBLE_IDS) {
        if (totalCount(draftMap) >= 60) break;
        const lim = RARITIES[CARDS[id].rarity].limit;
        while ((draftMap[id] || 0) < lim && totalCount(draftMap) < 60) {
          draftMap[id] = (draftMap[id] || 0) + 1;
        }
      }
      statusNote = '已按稀有度上限自动补满至 60 张（点击保存生效）';
      renderBuilderInto(container);
    });

    document.getElementById('db-btn-save').addEventListener('click', () => {
      if (!isValidDeckMap(draftMap)) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draftMap));
        statusNote = '✅ 已保存！下一局人机对战将使用这套 60 张自定义卡组！';
      } catch (_) {
        statusNote = '✅ 本次会话已应用这套 60 张自定义卡组！';
      }
      renderBuilderInto(container);
    });
  }

  return { getActiveDeckList, renderBuilderInto };
})();
