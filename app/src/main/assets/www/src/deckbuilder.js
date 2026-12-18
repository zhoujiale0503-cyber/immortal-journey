// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 5 槽位卡组构筑器 + 卡组代码分享与导入
// 支持：每个指挥官账号独立 5 套 60 张卡组槽位、重命名、稀有度上限校验、一键复制/导入代码
// ============================================================================

window.GameDeckBuilder = (function () {
  const { CARDS, RARITIES, STARTER_DECK_LIST } = window.GameData;
  const COLLECTIBLE_IDS = STARTER_DECK_LIST.map(([id]) => id);
  const NUM_SLOTS = 5;

  function storageKey() {
    const accId =
      window.GameProfile && window.GameProfile.getActiveAccount
        ? window.GameProfile.getActiveAccount().id
        : 'default';
    return `immortal_journey_deck_slots_v2_${accId}`;
  }

  function starterMap() {
    const m = {};
    STARTER_DECK_LIST.forEach(([id, cnt]) => {
      m[id] = cnt;
    });
    return m;
  }

  function makePresetSlots() {
    const base = starterMap();

    // 预设槽位 2：双雷暴奥术控场（满编雷暴×2、塑造×2，微调低费）
    const arcane = { ...base, thunderstorm: 2, shape_terrain: 2, conscript: 3, watchtower: 3 };

    // 预设槽位 3：铁壁阵地推进（满编城堡×2、皇家骑士×2、火枪手×2、哨塔×4，精简地形塑造）
    const fortress = { ...base, shape_terrain: 0, thunderstorm: 2 };

    return {
      activeSlot: 0,
      slots: [
        { name: '官方均衡 60 张', map: { ...base } },
        { name: '双雷暴奥术流', map: arcane },
        { name: '铁壁阵地推进', map: fortress },
        { name: '自定义卡组 4', map: { ...base } },
        { name: '自定义卡组 5', map: { ...base } }
      ]
    };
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

  function loadSlotsData() {
    try {
      const raw = localStorage.getItem(storageKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.slots) && parsed.slots.length === NUM_SLOTS) {
          return parsed;
        }
      }
      // 兼容旧版单套卡组存档
      const legacy = localStorage.getItem('immortal_journey_custom_deck_v1');
      if (legacy) {
        const parsedMap = JSON.parse(legacy);
        if (isValidDeckMap(parsedMap)) {
          const init = makePresetSlots();
          init.slots[0].map = parsedMap;
          return init;
        }
      }
    } catch (_) {}
    return makePresetSlots();
  }

  function saveSlotsData(data) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(data));
    } catch (_) {}
  }

  // 卡组代码编解码（格式：IJ1-<21位数字>#<卡组名>，短小易发微信/QQ）
  function encodeDeckCode(name, map) {
    const digits = COLLECTIBLE_IDS.map((id) => String(Math.min(9, Math.max(0, Number(map[id] || 0))))).join('');
    const safeName = String(name || '分享卡组').replace(/[#\r\n]/g, '').trim().slice(0, 14);
    return `IJ1-${digits}#${safeName}`;
  }

  function decodeDeckCode(rawCode) {
    const str = String(rawCode || '').trim();
    const m = str.match(/^IJ1-([0-9]{21})(?:#(.*))?$/);
    if (!m) {
      return { ok: false, error: '代码格式不正确（需以 IJ1- 开头并包含 21 位卡牌配比数字）。' };
    }
    const digits = m[1];
    const parsedName = (m[2] || '').trim().slice(0, 14);
    const map = {};
    let total = 0;
    for (let i = 0; i < COLLECTIBLE_IDS.length; i++) {
      const id = COLLECTIBLE_IDS[i];
      const n = Number(digits[i]);
      const lim = RARITIES[CARDS[id].rarity].limit;
      if (n > lim) {
        return { ok: false, error: `【${CARDS[id].name}】携带数 (${n}) 超过稀有度上限 (${lim})！` };
      }
      map[id] = n;
      total += n;
    }
    if (total !== 60) {
      return { ok: false, error: `卡组总张数为 ${total} 张，必须严格等于 60 张！` };
    }
    return { ok: true, map, name: parsedName || '导入卡组' };
  }

  function getSlotsSummary() {
    const data = loadSlotsData();
    return {
      activeSlot: data.activeSlot,
      slots: data.slots.map((s, idx) => ({ idx, name: s.name }))
    };
  }

  function setActiveSlot(idx) {
    const data = loadSlotsData();
    if (idx >= 0 && idx < data.slots.length) {
      data.activeSlot = idx;
      saveSlotsData(data);
    }
  }

  function getActiveDeckInfo() {
    const data = loadSlotsData();
    const slot = data.slots[data.activeSlot] || data.slots[0];
    return {
      slotIndex: data.activeSlot,
      name: slot.name,
      list: COLLECTIBLE_IDS.filter((id) => (slot.map[id] || 0) > 0).map((id) => [id, slot.map[id]])
    };
  }

  function getActiveDeckList() {
    return getActiveDeckInfo().list;
  }

  // 构筑器交互状态
  let loadedAccountKey = '';
  let slotsData = null;
  let editingSlotIdx = 0;
  let draftMap = null;
  let draftName = '';
  let currentFilter = 'all';
  let statusNote = '';

  function ensureSynced() {
    const k = storageKey();
    if (loadedAccountKey !== k || !slotsData) {
      loadedAccountKey = k;
      slotsData = loadSlotsData();
      editingSlotIdx = slotsData.activeSlot || 0;
      draftMap = { ...slotsData.slots[editingSlotIdx].map };
      draftName = slotsData.slots[editingSlotIdx].name;
      statusNote = '';
    }
  }

  function totalCount(map) {
    return COLLECTIBLE_IDS.reduce((s, id) => s + (map[id] || 0), 0);
  }

  function renderBuilderInto(container) {
    ensureSynced();
    const FI = window.GameIcons;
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

    const slotTabsHtml = slotsData.slots
      .map((s, idx) => {
        const isEditing = idx === editingSlotIdx;
        const isEquipped = idx === slotsData.activeSlot;
        return `
          <button class="db-slot-tab ${isEditing ? 'active' : ''} ${isEquipped ? 'equipped' : ''}" data-slot-idx="${idx}">
            <span class="db-slot-num">槽位 ${idx + 1}${isEquipped ? ' · 出战中' : ''}</span>
            <span class="db-slot-name">${s.name}</span>
          </button>
        `;
      })
      .join('');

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
        const costText = `${def.reserves > 0 ? `${FI.svg('reserves', 'fi-xs')}${def.reserves}` : ''}${
          def.reserves > 0 && def.mana > 0 ? '+' : ''
        }${def.mana > 0 || def.type === 'spell' ? `${FI.svg('mana', 'fi-xs')}${def.mana}` : ''}`;
        return `
          <div class="db-pool-card" style="border-color:${rarity.color}">
            <div class="db-pool-top">
              <div class="deck-item-thumb db-inspect-btn" data-inspect-id="${id}" style="background-image:url('${def.image || ''}')" title="点击查看大图与简评">
                <span>${def.icon}</span>
              </div>
              <div class="db-pool-meta">
                <div class="db-pool-name">${def.name} <small style="color:${rarity.color}">[${rarity.name}]</small></div>
                <div class="db-pool-sub">${costText || '0费'}${
          def.type !== 'spell'
            ? ` · ${FI.svg('hp', 'fi-xs')}${def.hp}/${FI.svg('atk', 'fi-xs')}${def.atk}/${FI.svg('range', 'fi-xs')}${def.range}`
            : ' · 法术'
        }</div>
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
            <span class="db-row-name">${def.name}</span>
            <span class="db-row-cnt">×${draftMap[id]}</span>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="db-slots-bar">${slotTabsHtml}</div>
      <div class="db-layout">
        <div class="db-pool-col">
          <div class="db-toolbar">
            <div class="rb-tabs" style="margin:0;border:none;padding:0;">${filters}</div>
            <div class="db-code-tools">
              <button id="db-btn-export" class="top-btn" ${!isExact60 ? 'disabled' : ''}>复制卡组代码</button>
              <button id="db-btn-import" class="top-btn">导入卡组代码</button>
            </div>
          </div>
          <div class="db-pool-grid">${poolHtml}</div>
        </div>
        <div class="db-side-col">
          <div class="db-name-row">
            <input id="db-name-input" class="acct-input" maxlength="14" value="${draftName.split('"').join('&quot;')}" placeholder="卡组名称" />
          </div>
          <div class="db-counter-box ${isExact60 ? 'valid-60' : 'invalid-60'}">
            <div class="db-counter-title">槽位 ${editingSlotIdx + 1} 容量</div>
            <div class="db-counter-val"><strong>${total}</strong> / 60</div>
            <div class="db-breakdown">部队 ${unitCnt} ｜ 建筑 ${buildCnt} ｜ 法术 ${spellCnt}</div>
          </div>
          <div class="db-list-scroll">${listRowsHtml || '<div class="empty-grave">卡组为空，请从左侧添加卡牌</div>'}</div>
          ${statusNote ? `<div class="db-status-note">${statusNote}</div>` : ''}
          <div class="db-actions">
            <div class="db-actions-half">
              <button id="db-btn-autofill" class="top-btn" ${isExact60 ? 'disabled' : ''}>自动补齐60</button>
              <button id="db-btn-reset" class="top-btn">恢复官方默认</button>
            </div>
            <button id="db-btn-save" class="btn btn-primary db-save-btn" ${!isExact60 ? 'disabled' : ''}>保存并设为当前出战卡组</button>
          </div>
        </div>
      </div>
    `;

    // 切换 5 套槽位
    container.querySelectorAll('[data-slot-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingSlotIdx = Number(btn.dataset.slotIdx);
        draftMap = { ...slotsData.slots[editingSlotIdx].map };
        draftName = slotsData.slots[editingSlotIdx].name;
        statusNote = '';
        renderBuilderInto(container);
      });
    });

    // 卡组名称输入
    const nameInput = document.getElementById('db-name-input');
    if (nameInput) {
      nameInput.addEventListener('input', () => {
        draftName = nameInput.value;
      });
    }

    // 筛选
    container.querySelectorAll('[data-db-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.dbFilter;
        renderBuilderInto(container);
      });
    });

    // 增减张数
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

    // 点缩略图进单卡大图鉴赏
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

    // 复制分享卡组代码
    document.getElementById('db-btn-export').addEventListener('click', () => {
      if (!isValidDeckMap(draftMap)) return;
      const code = encodeDeckCode(draftName, draftMap);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(code)
          .then(() => {
            statusNote = `已复制分享代码：${code}（可直接发给微信/QQ好友导入）`;
            renderBuilderInto(container);
          })
          .catch(() => {
            window.prompt('请全选复制下方卡组分享代码发给好友：', code);
          });
      } else {
        window.prompt('请全选复制下方卡组分享代码发给好友：', code);
      }
    });

    // 导入好友分享的卡组代码
    document.getElementById('db-btn-import').addEventListener('click', () => {
      const raw = window.prompt('请粘贴好友分享的《不朽之旅》卡组代码（IJ1-开头）：', '');
      if (raw === null) return;
      const res = decodeDeckCode(raw);
      if (!res.ok) {
        statusNote = `导入失败：${res.error}`;
      } else {
        draftMap = res.map;
        if (res.name) draftName = res.name;
        statusNote = `已成功导入【${draftName}】！点击下方保存即可写入当前槽位。`;
      }
      renderBuilderInto(container);
    });

    // 恢复默认 & 自动补齐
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

    // 保存并设为当前出战槽位
    document.getElementById('db-btn-save').addEventListener('click', () => {
      if (!isValidDeckMap(draftMap)) return;
      const cleanName = (draftName || `自定义卡组 ${editingSlotIdx + 1}`).trim().slice(0, 14);
      slotsData.slots[editingSlotIdx] = { name: cleanName, map: { ...draftMap } };
      slotsData.activeSlot = editingSlotIdx;
      draftName = cleanName;
      saveSlotsData(slotsData);
      statusNote = `已保存【${cleanName}】至槽位 ${editingSlotIdx + 1}，并设为当前出战卡组！`;
      renderBuilderInto(container);
    });
  }

  return {
    getActiveDeckList,
    getActiveDeckInfo,
    getSlotsSummary,
    setActiveSlot,
    encodeDeckCode,
    decodeDeckCode,
    renderBuilderInto
  };
})();
