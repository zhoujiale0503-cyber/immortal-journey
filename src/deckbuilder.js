// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 5 槽位卡组构筑器 + 绑定英雄 + 双语 + 代码分享
// ============================================================================

window.GameDeckBuilder = (function () {
  const { CARDS, RARITIES, HEROES, STARTER_DECK_LIST } = window.GameData;
  const COLLECTIBLE_IDS = STARTER_DECK_LIST.map(([id]) => id);
  const HERO_IDS = Object.keys(HEROES);
  const NUM_SLOTS = 5;

  function en() {
    return window.GameI18N && window.GameI18N.isEn();
  }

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

  function mapToList(map) {
    return COLLECTIBLE_IDS.filter((id) => (map[id] || 0) > 0).map((id) => [id, map[id]]);
  }

  function getPresetDefinitions() {
    const base = starterMap();
    // 预设 2：双雷暴奥术流（大魔法师）
    const arcane = { ...base, thunderstorm: 2, shape_terrain: 2, conscript: 3, watchtower: 3 };
    // 预设 3：铁壁阵地推进（皇帝）
    const fortress = { ...base, shape_terrain: 0, thunderstorm: 2 };
    return [
      { name: '官方均衡 60 张', nameEn: 'Balanced Vanguard', heroId: 'paladin', map: { ...base } },
      { name: '双雷暴奥术流', nameEn: 'Arcane Tempest', heroId: 'archmage', map: arcane },
      { name: '铁壁阵地推进', nameEn: 'Iron Citadel', heroId: 'emperor', map: fortress }
    ];
  }

  function getPresetDecks() {
    return getPresetDefinitions().map((p) => ({
      name: p.name,
      nameEn: p.nameEn,
      heroId: p.heroId,
      list: mapToList(p.map)
    }));
  }

  function defaultHeroForSlot(idx) {
    return ['paladin', 'archmage', 'emperor', 'necromancer', 'paladin'][idx] || 'paladin';
  }

  function makePresetSlots() {
    const presets = getPresetDefinitions();
    return {
      activeSlot: 0,
      slots: [
        { name: presets[0].name, heroId: presets[0].heroId, map: { ...presets[0].map } },
        { name: presets[1].name, heroId: presets[1].heroId, map: { ...presets[1].map } },
        { name: presets[2].name, heroId: presets[2].heroId, map: { ...presets[2].map } },
        { name: '自定义卡组 4', heroId: 'necromancer', map: { ...presets[0].map } },
        { name: '自定义卡组 5', heroId: 'paladin', map: { ...presets[0].map } }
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
          parsed.slots.forEach((s, idx) => {
            if (!s.heroId || !HEROES[s.heroId]) s.heroId = defaultHeroForSlot(idx);
          });
          return parsed;
        }
      }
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

  function displaySlotName(slot, idx) {
    const presets = getPresetDefinitions();
    if (en() && presets[idx] && slot.name === presets[idx].name) {
      return presets[idx].nameEn;
    }
    if (en() && /^自定义卡组\s*(\d+)$/.test(slot.name)) {
      return slot.name.replace(/^自定义卡组\s*/, 'Custom Deck ');
    }
    return slot.name;
  }

  function encodeDeckCode(name, map) {
    const digits = COLLECTIBLE_IDS.map((id) => String(Math.min(9, Math.max(0, Number(map[id] || 0))))).join('');
    const safeName = String(name || 'Deck').replace(/[#\r\n]/g, '').trim().slice(0, 14);
    return `IJ1-${digits}#${safeName}`;
  }

  function decodeDeckCode(rawCode) {
    const str = String(rawCode || '').trim();
    const m = str.match(/^IJ1-([0-9]{21})(?:#(.*))?$/);
    if (!m) {
      return {
        ok: false,
        error: en()
          ? 'Invalid format (must start with IJ1- followed by 21 digits).'
          : '代码格式不正确（需以 IJ1- 开头并包含 21 位卡牌配比数字）。'
      };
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
        const cn = window.GameI18N ? window.GameI18N.cardName(id) : CARDS[id].name;
        return {
          ok: false,
          error: en() ? `[${cn}] count (${n}) exceeds cap (${lim})!` : `【${cn}】携带数 (${n}) 超过稀有度上限 (${lim})！`
        };
      }
      map[id] = n;
      total += n;
    }
    if (total !== 60) {
      return {
        ok: false,
        error: en() ? `Total count is ${total}; must be exactly 60!` : `卡组总张数为 ${total} 张，必须严格等于 60 张！`
      };
    }
    return { ok: true, map, name: parsedName || (en() ? 'Imported Deck' : '导入卡组') };
  }

  function getSlotsSummary() {
    const data = loadSlotsData();
    return {
      activeSlot: data.activeSlot,
      slots: data.slots.map((s, idx) => ({
        idx,
        name: displaySlotName(s, idx),
        rawName: s.name,
        heroId: HEROES[s.heroId] ? s.heroId : defaultHeroForSlot(idx)
      }))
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
      name: displaySlotName(slot, data.activeSlot),
      heroId: HEROES[slot.heroId] ? slot.heroId : defaultHeroForSlot(data.activeSlot),
      list: mapToList(slot.map)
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
  let draftHeroId = 'paladin';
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
      draftHeroId = slotsData.slots[editingSlotIdx].heroId || defaultHeroForSlot(editingSlotIdx);
      statusNote = '';
    }
  }

  function totalCount(map) {
    return COLLECTIBLE_IDS.reduce((s, id) => s + (map[id] || 0), 0);
  }

  function renderBuilderInto(container, options = {}) {
    if (typeof options.initialSlot === 'number' && options.initialSlot >= 0 && options.initialSlot < NUM_SLOTS) {
      ensureSynced();
      editingSlotIdx = options.initialSlot;
      draftMap = { ...slotsData.slots[editingSlotIdx].map };
      draftName = slotsData.slots[editingSlotIdx].name;
      draftHeroId = slotsData.slots[editingSlotIdx].heroId || defaultHeroForSlot(editingSlotIdx);
      statusNote = '';
    } else {
      ensureSynced();
    }

    const FI = window.GameIcons;
    const I18N = window.GameI18N;
    const isEn = en();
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
        const h = HEROES[s.heroId] || HEROES.paladin;
        const hName = I18N ? I18N.heroName(h) : h.name;
        return `
          <button class="db-slot-tab ${isEditing ? 'active' : ''} ${isEquipped ? 'equipped' : ''}" data-slot-idx="${idx}">
            <span class="db-slot-hero-dot" style="background-image:url('${h.portrait || ''}')"></span>
            <span class="db-slot-tab-text">
              <span class="db-slot-num">${isEn ? `Slot ${idx + 1}` : `槽位 ${idx + 1}`}${isEquipped ? (isEn ? ' · Active' : ' · 出战中') : ''}</span>
              <span class="db-slot-name">${displaySlotName(s, idx)} · <small>${hName}</small></span>
            </span>
          </button>
        `;
      })
      .join('');

    const heroBarHtml = HERO_IDS.map((hid) => {
      const h = HEROES[hid];
      const hName = I18N ? I18N.heroName(h) : h.name;
      const hAct = I18N ? I18N.heroActive(h) : h.active;
      const hPas = I18N ? I18N.heroPassive(h) : h.passive;
      const active = draftHeroId === hid;
      return `
        <button type="button" class="db-hero-btn ${active ? 'selected' : ''}" data-db-hero="${hid}" style="--hero-accent:${h.accent}" title="${hAct.name}: ${hAct.desc} | ${hPas.name}: ${hPas.desc}">
          <span class="db-hero-portrait" style="background-image:url('${h.portrait || ''}')"></span>
          <span class="db-hero-info">
            <span class="db-hero-name">${hName}</span>
            <span class="db-hero-sub">${FI.svg('hp', 'fi-xs')}${h.startHp}${h.maxHp > h.startHp ? `/${h.maxHp}` : ''} · ${hAct.name}</span>
          </span>
        </button>
      `;
    }).join('');

    const filters = isEn
      ? [['all', 'All'], ['unit', 'Units'], ['building', 'Buildings'], ['spell', 'Spells']]
      : [['all', '全部卡牌'], ['unit', '部队'], ['building', '建筑'], ['spell', '法术']];
    const filtersHtml = filters
      .map(
        ([k, lbl]) => `<button class="rb-tab ${currentFilter === k ? 'active' : ''}" data-db-filter="${k}">${lbl}</button>`
      )
      .join('');

    const visibleIds = COLLECTIBLE_IDS.filter((id) => currentFilter === 'all' || CARDS[id].type === currentFilter);

    const poolHtml = visibleIds
      .map((id) => {
        const def = CARDS[id];
        const rarity = RARITIES[def.rarity];
        const cName = I18N ? I18N.cardName(def) : def.name;
        const cnt = draftMap[id] || 0;
        const lim = rarity.limit;
        return `
          <div class="db-art-tile db-rarity-${def.rarity} ${cnt > 0 ? 'has-copies' : ''}">
            <div class="db-art-face db-inspect-btn" data-inspect-id="${id}" style="background-image:url('${def.image || ''}')" title="${isEn ? 'Click to view details' : '点击查看详细数据'}">
              <span class="db-art-name">${cName}</span>
            </div>
            <div class="db-art-controls">
              <button class="db-qty-btn" data-dec="${id}" ${cnt <= 0 ? 'disabled' : ''}>-</button>
              <span class="db-qty-num ${cnt === lim ? 'at-max' : ''}">${cnt}/${lim}</span>
              <button class="db-qty-btn" data-inc="${id}" ${cnt >= lim || total >= 60 ? 'disabled' : ''}>+</button>
            </div>
          </div>
        `;
      })
      .join('');

    const listRowsHtml = COLLECTIBLE_IDS.filter((id) => (draftMap[id] || 0) > 0)
      .map((id) => {
        const def = CARDS[id];
        const rarity = RARITIES[def.rarity];
        const cName = I18N ? I18N.cardName(def) : def.name;
        return `
          <div class="db-list-row" data-dec-row="${id}" title="${isEn ? 'Click to remove 1' : '点击减少 1 张'}">
            <span class="db-row-dot" style="background:${rarity.color}"></span>
            <span class="db-row-name">${cName}</span>
            <span class="db-row-cnt">×${draftMap[id]}</span>
          </div>
        `;
      })
      .join('');

    const curHero = HEROES[draftHeroId] || HEROES.paladin;
    const curHeroName = I18N ? I18N.heroName(curHero) : curHero.name;

    container.innerHTML = `
      <div class="db-strip db-slots-strip">${slotTabsHtml}</div>
      <div class="db-strip db-heroes-strip">
        <div class="db-strip-tag">${FI.svg('crown', 'fi-xs')} ${isEn ? 'Hero' : '英雄'}</div>
        <div class="db-heroes-seg">${heroBarHtml}</div>
      </div>
      <div class="db-strip db-filter-strip">
        <div class="db-filter-seg">${filtersHtml}</div>
        <div class="db-code-tools">
          <button id="db-btn-export" class="top-btn" ${!isExact60 ? 'disabled' : ''}>${isEn ? 'Copy Code' : '复制代码'}</button>
          <button id="db-btn-import" class="top-btn">${isEn ? 'Import' : '导入代码'}</button>
        </div>
      </div>
      <div class="db-layout db-layout-clean">
        <div class="db-pool-col">
          <div class="db-art-grid">${poolHtml}</div>
        </div>
        <div class="db-side-col">
          <div class="db-name-row">
            <input id="db-name-input" class="acct-input" maxlength="14" value="${draftName.split('"').join('&quot;')}" placeholder="${isEn ? 'Deck name' : '卡组名称'}" />
          </div>
          <div class="db-counter-box ${isExact60 ? 'valid-60' : 'invalid-60'}">
            <div class="db-counter-title">${isEn ? `Slot ${editingSlotIdx + 1} · ${curHeroName}` : `槽位 ${editingSlotIdx + 1} · ${curHeroName}`}</div>
            <div class="db-counter-val"><strong>${total}</strong> / 60</div>
            <div class="db-breakdown">${isEn ? `Unit ${unitCnt} · Bldg ${buildCnt} · Spell ${spellCnt}` : `部队 ${unitCnt} · 建筑 ${buildCnt} · 法术 ${spellCnt}`}</div>
          </div>
          <div class="db-list-scroll">${listRowsHtml || `<div class="empty-grave">${isEn ? 'Empty deck — add cards from the left.' : '卡组为空，请从左侧添加卡牌'}</div>`}</div>
          ${statusNote ? `<div class="db-status-note">${statusNote}</div>` : ''}
          <div class="db-actions">
            <div class="db-actions-half">
              <button id="db-btn-autofill" class="top-btn" ${isExact60 ? 'disabled' : ''}>${isEn ? 'Auto-fill 60' : '补齐60'}</button>
              <button id="db-btn-reset" class="top-btn">${isEn ? 'Reset' : '恢复默认'}</button>
            </div>
            <button id="db-btn-save" class="btn btn-primary db-save-btn" ${!isExact60 ? 'disabled' : ''}>${isEn ? 'Save & Equip' : '保存并出战'}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-slot-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingSlotIdx = Number(btn.dataset.slotIdx);
        draftMap = { ...slotsData.slots[editingSlotIdx].map };
        draftName = slotsData.slots[editingSlotIdx].name;
        draftHeroId = slotsData.slots[editingSlotIdx].heroId || defaultHeroForSlot(editingSlotIdx);
        statusNote = '';
        renderBuilderInto(container);
      });
    });

    container.querySelectorAll('[data-db-hero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftHeroId = btn.dataset.dbHero;
        statusNote = isEn
          ? `Hero set to ${I18N.heroName(draftHeroId)} (Save to apply).`
          : `已切换绑定英雄为【${HEROES[draftHeroId].name}】（点击下方保存生效）。`;
        renderBuilderInto(container);
      });
    });

    const nameInput = document.getElementById('db-name-input');
    if (nameInput) {
      nameInput.addEventListener('input', () => {
        draftName = nameInput.value;
      });
    }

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

    document.getElementById('db-btn-export').addEventListener('click', () => {
      if (!isValidDeckMap(draftMap)) return;
      const code = encodeDeckCode(draftName, draftMap);
      const showCopyModal = () => {
        if (window.GamePrompt && typeof window.GamePrompt.ask === 'function') {
          window.GamePrompt.ask({
            title: isEn ? 'Export Deck Code' : '导出卡组分享代码',
            message: isEn ? 'Select and copy the code below:' : '请全选复制下方卡组分享代码：',
            defaultValue: code,
            readOnly: true,
            confirmText: isEn ? 'Done' : '完成',
            cancelText: isEn ? 'Close' : '关闭'
          });
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(code)
          .then(() => {
            statusNote = isEn ? `Copied code: ${code}` : `已复制分享代码：${code}（可直接发送给好友导入）`;
            renderBuilderInto(container);
          })
          .catch(showCopyModal);
      } else {
        showCopyModal();
      }
    });

    document.getElementById('db-btn-import').addEventListener('click', () => {
      const handleRaw = (raw) => {
        if (raw === null || raw === undefined) return;
        const res = decodeDeckCode(raw);
        if (!res.ok) {
          statusNote = (isEn ? 'Import failed: ' : '导入失败：') + res.error;
        } else {
          draftMap = res.map;
          if (res.name) draftName = res.name;
          statusNote = isEn
            ? `Imported [${draftName}]! Click Save below.`
            : `已成功导入【${draftName}】！点击下方保存即可写入当前槽位。`;
        }
        renderBuilderInto(container);
      };
      if (window.GamePrompt && typeof window.GamePrompt.ask === 'function') {
        window.GamePrompt.ask({
          title: isEn ? 'Import Deck Code' : '导入卡组代码',
          message: isEn ? 'Paste a deck code starting with IJ1-:' : '请粘贴以 IJ1- 开头的卡组分享代码：',
          placeholder: 'IJ1-...',
          confirmText: isEn ? 'Import' : '导入',
          cancelText: isEn ? 'Cancel' : '取消'
        }).then(handleRaw);
      }
    });

    document.getElementById('db-btn-reset').addEventListener('click', () => {
      const presets = getPresetDefinitions();
      const targetPreset = presets[editingSlotIdx] || presets[0];
      draftMap = { ...targetPreset.map };
      draftHeroId = targetPreset.heroId;
      statusNote = isEn ? 'Reset to official preset (Save to apply).' : '已重置为官方默认预设（点击保存生效）';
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
      statusNote = isEn ? 'Auto-filled to 60 cards (Save to apply).' : '已按稀有度上限自动补满至 60 张（点击保存生效）';
      renderBuilderInto(container);
    });

    document.getElementById('db-btn-save').addEventListener('click', () => {
      if (!isValidDeckMap(draftMap)) return;
      const cleanName = (draftName || (isEn ? `Custom Deck ${editingSlotIdx + 1}` : `自定义卡组 ${editingSlotIdx + 1}`)).trim().slice(0, 14);
      slotsData.slots[editingSlotIdx] = { name: cleanName, heroId: draftHeroId, map: { ...draftMap } };
      slotsData.activeSlot = editingSlotIdx;
      draftName = cleanName;
      saveSlotsData(slotsData);
      statusNote = isEn
        ? `Saved [${cleanName}] (${I18N.heroName(draftHeroId)}) as active deck!`
        : `已保存【${cleanName}】（${HEROES[draftHeroId].name}）并设为当前出战卡组！`;
      window.dispatchEvent(new CustomEvent('ij-deck-saved'));
      renderBuilderInto(container);
    });
  }

  return {
    getActiveDeckList,
    getActiveDeckInfo,
    getSlotsSummary,
    getPresetDecks,
    setActiveSlot,
    encodeDeckCode,
    decodeDeckCode,
    renderBuilderInto
  };
})();
