// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 完整规则书 & 全卡图鉴（中英双语 + 西幻 SVG）
// ============================================================================

window.GameRulebook = (function () {
  const { KEYWORDS, RARITIES, HEROES, CARDS, STARTER_DECK_LIST } = window.GameData;

  function en() {
    return window.GameI18N && window.GameI18N.isEn();
  }

  function svg(name, sz = 'fi-xs') {
    return window.GameIcons ? window.GameIcons.svg(name, sz) : '';
  }

  function getChapters() {
    const I18N = window.GameI18N;
    if (en()) {
      return [
        {
          id: 'turns',
          label: '1. Turns & Tempo',
          html: `
            <h4>${svg('endturn', 'fi-sm')} Turn Flow & Dual Tempo Rhythm</h4>
            <ul>
              <li><strong>[Initiative]</strong>: The right to act first at the start of a round.</li>
              <li><strong>[Standard Turn]</strong>: Draw <strong>1 card</strong> from the top of your deck at the start of your turn.</li>
              <li><strong>[Assault Turn]</strong>: Every 3rd round (<strong>R3, R6, R9, R12...</strong>), draw <strong>2 cards</strong> instead of 1 (Reserves still scale normally).</li>
              <li><strong>[Dynamic Order Swap]</strong>: Before rounds <strong>6, 12, 18...</strong> begin, First/Second player order swaps permanently—giving the former second player <strong>two consecutive turns</strong>!</li>
              <li><strong>[Turn-Start Sequence]</strong>: <code>1. Cooldowns & Build Time -1</code> → <code>2. Reserves & Start-of-Turn Mana</code> → <code>3. Draw</code> → <code>4. Clear Fatigue & Trigger Auras</code> → <code>5. Action Phase</code>.</li>
              <li><strong>[Action Phase]</strong>: Deploy, move, attack, cast spells, trigger hero power, or discard cards in any order. Moving and attacking with ready units are <strong>free</strong>.</li>
            </ul>
          `
        },
        {
          id: 'deck',
          label: '2. Deck & Cycle',
          html: `
            <h4>${svg('deck', 'fi-sm')} Deckbuilding, Hand Cap & Reshuffle</h4>
            <ul>
              <li><strong>[Deck Size]</strong>: Exactly <strong>60 cards</strong>. Rarity caps: <strong>Common 4 · Rare 3 · Epic 2 · Legendary 1</strong>.</li>
              <li><strong>[Opening Mulligan (3 of 5)]</strong>: Shows 5 cards prioritizing cost ≤ 4. Keep <strong>3</strong>; the other 2 shuffle back.</li>
              <li><strong>[Hand Cap & Spell Protection]</strong>: Hand cap is <strong>12</strong>. While holding <strong>4+ spells</strong>, you cannot draw or gain more spells. Voluntary discard removes the card from play:
                <ul>
                  <li><strong>Discard [Unit / Building]</strong>: Heal your hero for <strong>+1 HP</strong> (except Necromancer).</li>
                  <li><strong>Discard [Spell]</strong>: Gain <strong>+1 Mana</strong> (cap 5, works for all heroes).</li>
                </ul>
              </li>
              <li><strong>[Shared Graveyard vs Exile]</strong>: Deck units/buildings enter the shared graveyard (latest on top). Token minions vanish on death; token spells vanish on cast; discarded cards never enter the graveyard.</li>
              <li><strong>[Reshuffle & Draw]</strong>: Running out alone has <strong>no fatigue damage</strong>. Once <strong>both</strong> decks are empty, the shared graveyard reshuffles and deals alternately to both players. Exhausting the second cycle ends in a <strong>Draw</strong>.</li>
            </ul>
          `
        },
        {
          id: 'resources',
          label: '3. Resources & Spells',
          html: `
            <h4>${svg('reserves', 'fi-sm')} Dual Resources & Spell Recursion</h4>
            <ul>
              <li><strong>[Reserves]</strong>: Primary resource. Grants <code>min(8, Round + 1)</code> each turn (+2 on R1, +3 on R2, up to +8 from R7). <strong>Persists between turns</strong>, capped at <strong>20</strong>.</li>
              <li><strong>[Mana]</strong>: Arcane resource for spells and elite units. <strong>Does not refill automatically</strong>; gained via cards, discards, or effects. Capped at <strong>5</strong>.</li>
              <li><strong>[Spell Recursion]</strong>: Regular spells shuffle back into the <strong>bottom half</strong> of your deck after resolving (exiled if deck is empty). Token spells vanish immediately.</li>
            </ul>
          `
        },
        {
          id: 'board',
          label: '4. Five Lanes & Last Stand',
          html: `
            <h4>${svg('map', 'fi-sm')} Exclusive Lanes, Positioning & Last Stand</h4>
            <ul>
              <li><strong>[Symmetric 5-Lane Map]</strong>: <code>Enemy Reserve (1) / Enemy Front (2) / Contested Line (3) / Your Front (4) / Your Reserve (5)</code>. Up to 5 units per lane, centered dynamically with free adjacent insertion.</li>
              <li><strong>[Lane Exclusivity]</strong>: Only one faction may occupy a lane at a time. Units advance across empty or friendly lanes (Move ≥ 2 crosses multiple in one turn).</li>
              <li><strong>[Hero Protection]</strong>: Enemies cannot hit your hero while any friendly unit stands on your Reserve Line.</li>
              <li><strong>[${svg('fire', 'fi-xs')} Last Stand Strike]</strong>: If your Reserve Line is occupied by enemies, any non-building unit in hand with ATK &gt; 0 may pay its cost to strike an enemy there <strong>without counterattack</strong>:
                <ul>
                  <li>If the strike <strong>clears the entire lane</strong>, the unit deploys onto it!</li>
                  <li>Otherwise, the card vanishes after dealing damage.</li>
                </ul>
              </li>
              <li><strong>[Buildings]</strong>: Deploy onto any owned lane. Immobile and immune to knockback; inactive during Build Time (1–2T).</li>
            </ul>
          `
        },
        {
          id: 'combat',
          label: '5. Combat & Terrain',
          html: `
            <h4>${svg('atk', 'fi-sm')} Combat Resolution & Terrain Synthesis</h4>
            <ul>
              <li><strong>[Stats]</strong>: Displayed as <code>HP / ATK / Range</code>. Distance equals lane row difference.</li>
              <li><strong>[Direct vs Arc Fire]</strong>: Regular ranged shots are blocked by intervening enemy lanes; <strong>[Arc Fire]</strong> (Catapult) arcs over blockers within range (cannot skip past blockers to hit heroes).</li>
              <li><strong>[Counterattack]</strong>: Defenders counterattack <strong>even if slain by the attack</strong>, as long as the attacker is in their range/line-of-fire (checked after knockback if the defender survives; blocked by Ambush, Last Stand, or buildings under construction).</li>
              <li><strong>[Terrain Synthesis]</strong>: Each lane starts with a permanent Tier-1 base (<strong>Plains / Mountain / Forest</strong>):
                <ul>
                  <li><code>Plains + Mountain = Hills</code>, <code>Mountain + Forest = Cragwood</code>, <code>Plains + Forest = Woodland</code>.</li>
                  <li>Applying the base Tier-1 terrain reverts a Tier-2 lane back to its base.</li>
                </ul>
              </li>
            </ul>
          `
        },
        {
          id: 'keywords',
          label: '6. Keywords & Heroes',
          html: `
            <h4>${svg('shield', 'fi-sm')} All v1.0.0 Keywords</h4>
            <ul class="kw-list">
              ${Object.keys(KEYWORDS)
                .map((id) => `<li><strong>[${I18N.kwName(id)}]</strong>: ${I18N.kwDesc(id)}</li>`)
                .join('')}
            </ul>
            <h4 style="margin-top:14px;">${svg('crown', 'fi-sm')} Four Core Heroes</h4>
            <ul class="kw-list">
              ${Object.values(HEROES)
                .map((h) => {
                  const act = I18N.heroActive(h);
                  const pas = I18N.heroPassive(h);
                  return `<li><strong>${I18N.heroName(h)} (${h.startHp}${h.maxHp > h.startHp ? `/${h.maxHp}` : ''} HP)</strong>:<br/>[Active · ${act.name}] ${act.desc}<br/>[Passive · ${pas.name}] ${pas.desc}</li>`;
                })
                .join('')}
            </ul>
          `
        }
      ];
    }

    return [
      {
        id: 'turns',
        label: '一、回合与节奏',
        html: `
          <h4>${svg('endturn', 'fi-sm')} 回合流程与双节奏大轴</h4>
          <ul>
            <li><strong>【预先行动权】</strong>：开局首个回合中优先行动的权利（先手权）。</li>
            <li><strong>【常规回合】</strong>：除预备攻击回合外的普通回合；己方常规回合开始时，从牌堆顶抽取 <strong>1 张</strong>卡牌。</li>
            <li><strong>【预备攻击回合】</strong>：每第 3 回合（<strong>第 3、6、9、12……回合</strong>）触发；该回合开始时改为抽取 <strong>2 张</strong>卡牌（替代常规 1 张抽牌，预备兵仍正常递增发放）。</li>
            <li><strong>【动态先后手轮转】</strong>：每 6 个回合触发一次——在<strong>第 6、12、18……回合</strong>正式开始前，先后手永久互换，原后手方获得<strong>连续两个己方回合</strong>的爆发窗口！</li>
            <li><strong>【己方回合开始结算顺序】</strong>：<code>① 冷却与施工 -1</code> → <code>② 获得预备兵与回合开始魔力</code> → <code>③ 抽牌</code> → <code>④ 解除部署疲惫并触发光环</code> → <code>⑤ 行动阶段</code>。</li>
            <li><strong>【行动阶段】</strong>：可任意顺序部署、移动、攻击、施法、发动技能或弃牌转化；已就绪部队的移动与攻击<strong>完全免费</strong>。</li>
          </ul>
        `
      },
      {
        id: 'deck',
        label: '二、卡组与循环',
        html: `
          <h4>${svg('deck', 'fi-sm')} 卡组构筑、手牌上限与牌库循环</h4>
          <ul>
            <li><strong>【卡组容量】</strong>：每局固定 <strong>60 张</strong>，同名携带上限：<strong>普通 4 / 稀有 3 / 史诗 2 / 传说 1</strong>。</li>
            <li><strong>【起手调度（五选三）】</strong>：优先检索 4 费及以下卡牌展示 5 张，选 <strong>3 张</strong>开局，剩余 2 张洗回牌堆。</li>
            <li><strong>【手牌上限与弃牌转化】</strong>：上限 <strong>12 张</strong>；持有 <strong>4 张及以上法术</strong>时不再抽获法术牌。主动弃牌直接移出游戏：
              <ul>
                <li><strong>弃置【部队 / 建筑】</strong>：回复己方英雄 <strong>1 点生命</strong>（死灵法师除外）。</li>
                <li><strong>弃置【法术】</strong>：回复 <strong>1 点魔力</strong>（上限 5，全英雄通用）。</li>
              </ul>
            </li>
            <li><strong>【公共墓地 vs 移出游戏】</strong>：卡组部队/建筑阵亡进入公共墓地（最新在顶部）；衍生随从阵亡、衍生法术使用后均直接消失；弃牌不进墓地。</li>
            <li><strong>【二次洗牌与平局】</strong>：单方耗尽无疲劳扣血；<strong>双方均抽空</strong>时混洗公共墓地交替平发，第二轮再打光判平局。</li>
          </ul>
        `
      },
      {
        id: 'resources',
        label: '三、资源与法术',
        html: `
          <h4>${svg('reserves', 'fi-sm')} 双资源体系与法术循环</h4>
          <ul>
            <li><strong>【预备兵】</strong>：每回合补给 <code>min(8, 回合数 + 1)</code>（第 7 回合起 +8）。回合结束<strong>不清空</strong>，上限 <strong>20 点</strong>。</li>
            <li><strong>【魔力】</strong>：<strong>不自动补充</strong>，仅可通过卡牌、弃法术或英雄特效获取，上限 <strong>5 点</strong>。</li>
            <li><strong>【法术循环】</strong>：常规法术结算后洗回己方牌堆下半部分（空库则移出游戏）；衍生法术使用后直接消失。</li>
          </ul>
        `
      },
      {
        id: 'board',
        label: '四、五线与底线反扑',
        html: `
          <h4>${svg('map', 'fi-sm')} 五线独占、动态排布、底线反扑与建筑</h4>
          <ul>
            <li><strong>【对称五线地图】</strong>：<code>敌方预备线(1) / 敌方攻击线(2) / 争夺线(3) / 己方攻击线(4) / 己方预备线(5)</code>，每线最多 5 支部队，支持自由插入相邻位。</li>
            <li><strong>【战线独占与逐级推进】</strong>：同线仅限一方占领；移速 ≥ 2 可连续跨越多条空置/友方战线。</li>
            <li><strong>【英雄掩护】</strong>：己方预备线有友军时，敌方近战部队不可直击英雄。</li>
            <li><strong>【${svg('fire', 'fi-xs')} 底线反扑】</strong>：己方预备线被敌占时，手牌中攻击力 &gt; 0 的非建筑部队可发动一次<strong>免还击强攻</strong>：
              <ul>
                <li>击杀目标并<strong>清空底线</strong>：该部队顺势落位至己方预备线！</li>
                <li>未清空底线：结算伤害后直接移出游戏。</li>
              </ul>
            </li>
            <li><strong>【建筑与修建时间】</strong>：可部署至任意己方占领战线，不可移动且免疫击退；施工期无法攻击/还击且特效不生效。</li>
          </ul>
        `
      },
      {
        id: 'combat',
        label: '五、战斗与地形合成',
        html: `
          <h4>${svg('atk', 'fi-sm')} 战斗结算与三层地形合成</h4>
          <ul>
            <li><strong>【三维属性】</strong>：统一表示 <code>生命 / 攻击 / 射程</code>，距离按纵向战线间隔计算。</li>
            <li><strong>【直射与抛射】</strong>：常规远程不可越过前排阻挡；【抛射】（投石机）可越过前排攻击射程内任意单位/建筑（不可越线直击英雄）。</li>
            <li><strong>【还击】</strong>：防御方<strong>即使在攻击中阵亡也会触发一次临终还击</strong>；只要攻击方在射程内且未被袭击/底线反扑免反（若防御方存活且被冲击击退，则按击退后位置判定射程）。</li>
            <li><strong>【地形合成】</strong>：开局基座为<strong>平原 / 山地 / 森林</strong>，施加异类一类地形自动合成：<code>平原+山地=丘陵</code>、<code>山地+森林=山林</code>、<code>平原+森林=林地</code>；施加与基座相同地形则还原。</li>
          </ul>
        `
      },
      {
        id: 'keywords',
        label: '六、1.0.0 词条与英雄',
        html: `
          <h4>${svg('shield', 'fi-sm')} 1.0.0 全部特效词条</h4>
          <ul class="kw-list">
            ${Object.values(KEYWORDS)
              .map((k) => `<li><strong>【${k.name}】</strong>：${k.desc}</li>`)
              .join('')}
          </ul>
          <h4 style="margin-top:14px;">${svg('crown', 'fi-sm')} 1.0.0 四位初始英雄</h4>
          <ul class="kw-list">
            ${Object.values(HEROES)
              .map(
                (h) =>
                  `<li><strong>${h.name}（${h.startHp}血${h.maxHp > h.startHp ? `/上限${h.maxHp}` : ''}）</strong>：<br/>[主动·${h.active.name}] ${h.active.desc}<br/>[被动·${h.passive.name}] ${h.passive.desc}</li>`
              )
              .join('')}
          </ul>
        `
      }
    ];
  }

  function renderRulebookInto(container, activeChapterId = 'turns') {
    const chapters = getChapters();
    const tabsHtml = chapters
      .map(
        (ch) =>
          `<button class="rb-tab ${ch.id === activeChapterId ? 'active' : ''}" data-chapter="${ch.id}">${ch.label}</button>`
      )
      .join('');
    const current = chapters.find((c) => c.id === activeChapterId) || chapters[0];

    container.innerHTML = `
      <div class="rb-tabs">${tabsHtml}</div>
      <div class="rb-body">${current.html}</div>
    `;

    container.querySelectorAll('.rb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.GameAudio) window.GameAudio.playUI('tab');
        renderRulebookInto(container, btn.dataset.chapter);
      });
    });
  }

  function renderDeckViewerInto(container, filterType = 'all') {
    const I18N = window.GameI18N;
    const FI = window.GameIcons;
    const isEn = en();
    const totalCount = STARTER_DECK_LIST.reduce((s, [, n]) => s + n, 0);
    const fullList = [
      ...STARTER_DECK_LIST.map(([id, count]) => ({ def: CARDS[id], count })),
      { def: CARDS.judgment_knight, count: 0 }
    ];
    const items = fullList.filter((x) => {
      if (filterType === 'all') return true;
      if (filterType === 'token') return !!x.def.isDerived;
      return x.def.type === filterType && !x.def.isDerived;
    });

    const filterBtns = (
      isEn
        ? [
            ['all', `All (${totalCount}+Token)`],
            ['unit', 'Units'],
            ['building', 'Buildings'],
            ['spell', 'Spells'],
            ['token', 'Token']
          ]
        : [
            ['all', `全部 (${totalCount}张+衍生)`],
            ['unit', '部队'],
            ['building', '建筑'],
            ['spell', '法术'],
            ['token', '英雄随从']
          ]
    )
      .map(
        ([k, lbl]) =>
          `<button class="rb-tab ${filterType === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`
      )
      .join('');

    const cardsHtml = items
      .map(({ def, count }, idx) => {
        const FI = window.GameIcons;
        const rarity = RARITIES[def.rarity];
        const cName = I18N ? I18N.cardName(def) : def.name;
        const rName = I18N ? I18N.rarityName(def.rarity) : rarity.name;
        const costBadge =
          def.reserves > 0 && def.mana > 0
            ? `<span class="gal-cost">${FI.svg('reserves', 'fi-xs')}${def.reserves}+${FI.svg('mana', 'fi-xs')}${def.mana}</span>`
            : def.reserves > 0
            ? `<span class="gal-cost">${FI.svg('reserves', 'fi-xs')}${def.reserves}</span>`
            : `<span class="gal-cost gal-cost-mana">${FI.svg('mana', 'fi-xs')}${def.mana || 0}</span>`;
        const artStyle = def.image ? `style="background-image:url('${def.image}')"` : '';
        return `
          <button type="button" class="gal-card-tile gal-rarity-${def.rarity}" data-card-idx="${idx}" title="${cName} [${rName}]">
            <div class="gal-art-bg" ${artStyle}>
              ${costBadge}
              <span class="gal-qty-badge">${count > 0 ? `×${count}` : isEn ? 'Token' : '衍生'}</span>
            </div>
            <div class="gal-name-bar">
              <span class="gal-name-text">${cName}</span>
            </div>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="deck-summary-bar gal-slim-bar">
        <div class="rb-tabs" style="margin:0;border:none;padding:0;">${filterBtns}</div>
        <span class="gal-hint-text">${FI.svg('gallery', 'fi-xs')} ${isEn ? 'Click any card to inspect details' : '点击任意卡面查看详细数据'}</span>
      </div>
      <div class="gal-binder-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll('.rb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.GameAudio) window.GameAudio.playUI('tab');
        renderDeckViewerInto(container, btn.dataset.filter);
      });
    });

    container.querySelectorAll('.gal-card-tile').forEach((cardEl) => {
      cardEl.addEventListener('click', () => {
        if (window.GameAudio) window.GameAudio.playUI('modal_open');
        const idx = Number(cardEl.dataset.cardIdx);
        openCardDetailModal(items, idx);
      });
    });
  }

  function openCardDetailModal(items, currentIndex) {
    const modal = document.getElementById('card-detail-modal');
    const body = document.getElementById('card-detail-body');
    if (!modal || !body) return;

    const I18N = window.GameI18N;
    const isEn = en();
    const entry = items[currentIndex];
    if (!entry) return;
    const { def, count } = entry;
    const rarity = RARITIES[def.rarity];
    const cName = I18N ? I18N.cardName(def) : def.name;
    const cDesc = I18N ? I18N.cardDesc(def) : def.desc;
    const cRev = I18N ? I18N.cardReview(def) : def.review;
    const rName = I18N ? I18N.rarityName(def.rarity) : rarity.name;

    const typeName = isEn
      ? def.type === 'building' ? 'Unit · Building' : def.type === 'spell' ? 'Spell' : def.isDerived ? 'Hero Token' : 'Unit'
      : def.type === 'building' ? '部队 · 建筑' : def.type === 'spell' ? '法术牌' : def.isDerived ? '英雄衍生随从' : '常规部队';

    const kwHtml = (def.keywords || [])
      .map((k) => `<div class="detail-kw"><strong>[${I18N ? I18N.kwName(k) : KEYWORDS[k].name}]</strong>: ${I18N ? I18N.kwDesc(k) : KEYWORDS[k].desc}</div>`)
      .join('');

    const FI = window.GameIcons;
    const statsRows = [];
    statsRows.push(
      `<div class="detail-stat-cell"><span>${isEn ? 'Cost' : '消耗'}</span><strong>${
        def.reserves > 0 ? `${FI.svg('reserves', 'fi-xs')}${def.reserves}` : ''
      }${def.reserves > 0 && def.mana > 0 ? ' + ' : ''}${
        def.mana > 0 || def.type === 'spell' ? `${FI.svg('mana', 'fi-xs')}${def.mana}` : ''
      }${def.reserves === 0 && def.mana === 0 && def.type !== 'spell' ? (isEn ? '0' : '0费') : ''}</strong></div>`
    );
    statsRows.push(
      `<div class="detail-stat-cell"><span>${isEn ? 'Deck Cap' : '卡组携带'}</span><strong>${
        count > 0
          ? isEn ? `${count} (Max ${rarity.limit})` : `${count} 张（上限${rarity.limit}）`
          : isEn ? 'Token' : '技能衍生'
      }</strong></div>`
    );
    if (def.type !== 'spell') {
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('hp', 'fi-xs')} ${isEn ? 'HP' : '生命值'}</span><strong>${def.hp}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('atk', 'fi-xs')} ${isEn ? 'ATK' : '攻击力'}</span><strong>${def.atk}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('range', 'fi-xs')} ${isEn ? 'Range' : '攻击距离'}</span><strong>${def.range}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('move', 'fi-xs')} ${isEn ? 'Move' : '行动距离'}</span><strong>${def.moveRange}</strong></div>`);
    }
    if (def.buildTime) {
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('builder', 'fi-xs')} ${isEn ? 'Build Time' : '修建时间'}</span><strong>${isEn ? `${def.buildTime}T` : `${def.buildTime} 回合`}</strong></div>`);
    }
    if (def.terrainTag) {
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('map', 'fi-xs')} ${isEn ? 'Terrain Bonus' : '地形标签'}</span><strong>${I18N ? I18N.terrainName(def.terrainTag.terrain) : def.terrainTag.label}</strong></div>`);
    }

    body.innerHTML = `
      <div class="card-detail-split">
        <div class="detail-art-col">
          <div class="detail-art-card rarity-${def.rarity}">
            <div class="detail-art-img" style="background-image:url('${def.image || ''}')"></div>
            <div class="detail-art-caption">
              <span>${cName}</span>
              <span style="color:${rarity.color}">[${rName}]</span>
            </div>
          </div>
          <div class="detail-nav-row">
            <button id="detail-prev-btn" class="top-btn">${isEn ? 'Prev' : '上一张'}</button>
            <button id="detail-sfx-btn" class="top-btn">${FI.svg('volume', 'fi-xs')} ${isEn ? 'SFX' : '试听音效'}</button>
            <button id="detail-next-btn" class="top-btn">${isEn ? 'Next' : '下一张'}</button>
          </div>
        </div>

        <div class="detail-info-col">
          <div class="detail-title-row">
            <h3>${cName}</h3>
            <span class="detail-rarity-pill" style="border-color:${rarity.color};color:${rarity.color}">${rName}</span>
            <span class="detail-type-pill">${typeName}</span>
          </div>

          <div class="detail-stats-grid">${statsRows.join('')}</div>

          <div class="detail-section">
            <div class="detail-sec-label">${FI.svg('rules', 'fi-xs')} ${isEn ? 'Card Effect' : '卡牌效果'}</div>
            <div class="detail-desc-text">${cDesc}</div>
            ${kwHtml}
          </div>

          <div class="detail-review-box">
            <div class="detail-review-label">${FI.svg('crown', 'fi-xs')} ${isEn ? 'Tactical Note' : '战术简评'}</div>
            <div class="detail-review-text">“${cRev || (isEn ? 'A dependable asset on the battlefield.' : '值得信赖的战场力量。')}”</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('detail-prev-btn').onclick = () => {
      if (window.GameAudio) window.GameAudio.playUI('tab');
      openCardDetailModal(items, (currentIndex - 1 + items.length) % items.length);
    };
    document.getElementById('detail-next-btn').onclick = () => {
      if (window.GameAudio) window.GameAudio.playUI('tab');
      openCardDetailModal(items, (currentIndex + 1) % items.length);
    };
    document.getElementById('detail-sfx-btn').onclick = () => {
      if (window.GameAudio) window.GameAudio.playCard(def.id, 'deploy');
    };

    modal.classList.remove('hidden');
  }

  return { renderRulebookInto, renderDeckViewerInto, openCardDetailModal };
})();
