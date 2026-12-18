// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 完整 1.0.0 规则书 & 卡组图鉴渲染器
// ============================================================================

window.GameRulebook = (function () {
  const { TERRAINS, KEYWORDS, RARITIES, HEROES, CARDS, STARTER_DECK_LIST } = window.GameData;

  const CHAPTERS = [
    {
      id: 'turns',
      label: '一、回合与节奏',
      html: `
        <h4>⏱️ 回合流程与双节奏大轴</h4>
        <ul>
          <li><strong>【预先行动权】</strong>：开局首个回合中优先行动的权利（先手权）。</li>
          <li><strong>【常规回合】</strong>：除预备攻击回合外的普通回合；己方常规回合开始时，从牌堆顶抽取 <strong>1 张</strong>卡牌。</li>
          <li><strong>【预备攻击回合】</strong>：每第 3 回合（<strong>第 3、6、9、12……回合</strong>）触发；该回合开始时改为抽取 <strong>2 张</strong>卡牌（直接替代常规 1 张抽牌，预备兵仍正常递增发放），是集中调兵与发起总攻的节点。</li>
          <li><strong>【动态先后手轮转】</strong>：每 6 个回合触发一次——在<strong>第 6、12、18……回合</strong>正式开始前，先执行先后手永久切换，再按新顺序结算双方回合。切换瞬间原后手方将自然获得<strong>连续两个己方回合</strong>的追赶爆发窗口（且与第 6/12/18 回合的抽 2 叠加！）。</li>
          <li><strong>【己方回合开始严格结算顺序】</strong>：
            <code>① 冷却回合与建筑施工时间 -1</code> → <code>② 获得本回合【预备兵】补给与回合开始魔力触发</code> → <code>③ 抽取卡牌</code> → <code>④ 解除己方原有单位【部署疲惫】与过期状态，并结算单位回合开始特效</code> → <code>⑤ 进入【行动阶段】</code>。
          </li>
          <li><strong>【行动阶段】</strong>：可按任意顺序执行部署部队/建筑、移动部队、发起攻击、释放法术、发动英雄特效或主动弃牌回血；场上已就绪部队的移动与攻击<strong>完全免费</strong>（不消耗预备兵或魔力）。</li>
          <li><strong>【冷却回合】</strong>：英雄主动特效触发后进入不可用状态，每次己方回合开始最先 -1，归零后即可再次使用。</li>
        </ul>
      `
    },
    {
      id: 'deck',
      label: '二、卡组与循环',
      html: `
        <h4>📚 卡组构筑、手牌上限与牌库循环</h4>
        <ul>
          <li><strong>【卡组（牌堆）】</strong>：每局固定容量 <strong>60 张</strong>（不可多于或少于 60 张），严格遵守稀有度同名携带上限：<strong>普通最多 4 张、稀有最多 3 张、史诗最多 2 张、传说最多 1 张</strong>。</li>
          <li><strong>【初始手牌调度（五选三）】</strong>：开局优先从卡组中检索 4 费及以下卡牌随机展示 5 张（不足则按 5 费、6 费…由低到高补足），由玩家选 <strong>3 张</strong>作为起手，剩余 2 张洗回牌堆。</li>
          <li><strong>【手牌上限、法术持有保护与弃牌分类收益】</strong>：常驻手牌上限 <strong>12 张</strong>；当手中已拥有 <strong>4 张及以上法术牌</strong>时，将不再获得法术牌（抽牌时自动跳过法术顺延抽取部队/建筑）。己方行动阶段随时可主动弃置任意手牌（移出游戏，回合结束超 12 张须强制弃至 12 张）：
            <ul>
              <li><strong>弃置【部队 / 建筑】手牌</strong>：为己方英雄恢复 <strong>1 点生命</strong>（死灵法师等禁疗英雄除外）。</li>
              <li><strong>弃置【法术】手牌</strong>：为己方回复 <strong>1 点魔力</strong>（上限 5，所有英雄均可触发！）。</li>
            </ul>
          </li>
          <li><strong>【公共墓地 vs 移出游戏】</strong>：
            <ul>
              <li>源自初始 60 张卡组的【部队】与【建筑】阵亡后进入双方共用的<strong>【公共墓地】</strong>（最新阵亡的位于最上方）。</li>
              <li>英雄特效或卡牌生成的<strong>衍生随从</strong>（如审判骑士）阵亡后直接移出游戏；<strong>衍生法术</strong>（如塑造地形牌）使用后直接消失。</li>
              <li>所有被<strong>【弃置】</strong>的卡牌，无论来源均直接移出游戏，不进墓地也不参与二次洗牌。</li>
            </ul>
          </li>
          <li><strong>【单方耗尽、二次洗牌与平局】</strong>：仅一方率先抽空牌堆时，抽牌阶段安全空过（<strong>无疲劳扣血</strong>）。当<strong>双方牌堆均抽空</strong>时，将【公共墓地】全部卡牌混洗，按“当前先手一张、后手一张”交替平均发给双方（奇数多出 1 张归当前先手），解除原归属与同名限制。若第二轮牌堆再次全部打光仍未分出胜负，则本局判为<strong>平局</strong>。</li>
        </ul>
      `
    },
    {
      id: 'resources',
      label: '三、资源与法术',
      html: `
        <h4>🪙 双资源体系与法术循环</h4>
        <ul>
          <li><strong>【预备兵】</strong>：部署常规部队/建筑或发动部分英雄技能的基础资源。第 1 回合补给 2 点、第 2 回合 3 点……公式为 <code>min(8, 当前回合数 + 1)</code>（第 7 回合起每回合 +8）。回合结束时<strong>不会清空</strong>，永久保留累加，总存储上限 <strong>20 点</strong>。</li>
          <li><strong>【魔力】</strong>：释放法术、部署高阶单位或发动法术系英雄技能的进阶资源。<strong>不会每回合自动补充</strong>，仅可通过特定卡牌或英雄特效获取，存储上限 <strong>5 点</strong>。</li>
          <li><strong>【法术循环】</strong>：常规法术消耗魔力打出并结算完毕后，若己方牌堆仍有余牌，会自动<strong>洗回己方牌堆 1/2（下半部分）以下</strong>的任意位置；若己方牌堆已为空，则结算后直接移出游戏。衍生法术使用后始终直接消失。</li>
        </ul>
      `
    },
    {
      id: 'board',
      label: '四、五线与底线反扑',
      html: `
        <h4>🗺️ 五线独占、动态排布、底线反扑与建筑</h4>
        <ul>
          <li><strong>【对称五线地图】</strong>：主战场划分 5 条战线——<code>敌方预备线(1) / 敌方攻击线(2) / 争夺线(3) / 己方攻击线(4) / 己方预备线(5)</code>，每条战线最多容纳 5 支部队，采用 KARDS 式<strong>自动居中排布</strong>（部署与移动时可自由选择插入相邻位，离场自动收拢）。上下正中突出格为双方独立【英雄格】（第 0 行与第 6 行，不受“某一行”地形或全行法术波及）。</li>
          <li><strong>【战线独占制与逐级推进】</strong>：同条战线同一时间仅能由一方占领；部队不可穿越或进入敌方占领战线，必须按相邻战线逐级推进（行动距离 ≥ 2 可在单次移动中连续跨越多条空置/友方战线）。每回合在“移动/同线换位”与“攻击”中免费二选一。</li>
          <li><strong>【英雄受击条件与掩护】</strong>：只要【己方预备线】存在至少 1 个友方单位，敌方近战部队便不可攻击己方英雄；仅当敌军成功推进至己方预备线且该线无友军阻挡时，方可直击英雄。</li>
          <li><strong>【🔥 底线反扑（强攻解线）】</strong>：当己方预备线被敌方占领导致无法常规部署时，手牌中<strong>攻击力 &gt; 0 的非建筑部队牌</strong>可直接消耗资源对底线上的指定敌军发动一次<strong>免还击强攻</strong>（正常触发敌方重甲与狂暴，支持审判/皇家加成）：
            <ul>
              <li>若本次强攻击杀目标且<strong>彻底清空己方预备线</strong>：该部队顺势正式部署落位至己方预备线！</li>
              <li>若目标存活或底线仍存在其他敌军：该部队打完本次伤害后<strong>直接消失（移出游戏）</strong>。</li>
            </ul>
          </li>
          <li><strong>【部队·建筑与修建时间】</strong>：建筑无法移动且免疫击退，可无视预备线限制<strong>直接部署在任意己方占领战线</strong>。部署后须经历修建时间（默认 1~2 回合，替代部署疲惫）；施工期间可被攻击，但<strong>无法攻击、无法还击、自身光环与重甲等特效均不生效</strong>，竣工后全面激活。</li>
        </ul>
      `
    },
    {
      id: 'combat',
      label: '五、战斗与地形合成',
      html: `
        <h4>⚔️ 战斗结算与三层地形合成</h4>
        <ul>
          <li><strong>【三维属性】</strong>：统一表示为 <code>生命 / 攻击 / 攻击距离</code>。距离按纵向战线间隔计算（相邻战线距离为 1）。</li>
          <li><strong>【直射与抛射】</strong>：常规远程单位属于<strong>直射</strong>，攻击路线不可越过中间战线的敌方单位；拥有【抛射】词条的单位（如投石机）可跨越前排攻击射程内任意敌方部队/建筑（不可越线直击英雄）。</li>
          <li><strong>【还击】</strong>：受敌方部队常规攻击且存活时，若攻击方处于自身射程与合法弹道内（按冲击击退后的位置判定），自动造成等同于自身攻击力的反击伤害（法术、袭击词条、底线反扑与免反英雄技能除外）。</li>
          <li><strong>【三层地形与永久基座合成】</strong>：每条战线开局随机生成一种一类地形（<strong>平原 / 山地 / 森林</strong>）作为该战线的<strong>永久基础地基</strong>：
            <ul>
              <li><strong>合成二类地形</strong>：施加不同一类地形时与开局基座合成：<code>平原+山地 = 丘陵</code>、<code>山地+森林 = 山林</code>、<code>平原+森林 = 林地</code>。二类地形同时激活其两种基础地形与自身三类标签！</li>
              <li><strong>还原覆盖</strong>：施加与开局基座相同的一类地形，可将二类地形还原回基础地形。</li>
              <li><strong>三类特殊地形</strong>（雪原 / 荒漠 / 沼泽）：直接覆盖一/二类地形，施加后的下一个完整回合结束起倒计时，归零回退基础地形；期间施加一类地形会立即解除三类地形并按基座重新合成/还原。</li>
            </ul>
          </li>
        </ul>
      `
    },
    {
      id: 'keywords',
      label: '六、1.0.0 词条与英雄',
      html: `
        <h4>🏷️ 1.0.0 全部特效词条</h4>
        <ul class="kw-list">
          ${Object.values(KEYWORDS)
            .map((k) => `<li><strong>【${k.name}】</strong>：${k.desc}</li>`)
            .join('')}
        </ul>
        <h4 style="margin-top:14px;">👑 1.0.0 四位初始英雄</h4>
        <ul class="kw-list">
          ${Object.values(HEROES)
            .map(
              (h) =>
                `<li><strong>${h.icon} ${h.name}（${h.startHp}血${h.maxHp > h.startHp ? `/上限${h.maxHp}` : ''}）</strong>：<br/>[主动·${h.active.name}] ${h.active.desc}<br/>[被动·${h.passive.name}] ${h.passive.desc}</li>`
            )
            .join('')}
        </ul>
      `
    }
  ];

  function renderRulebookInto(container, activeChapterId = 'turns') {
    const tabsHtml = CHAPTERS.map(
      (ch) =>
        `<button class="rb-tab ${ch.id === activeChapterId ? 'active' : ''}" data-chapter="${ch.id}">${ch.label}</button>`
    ).join('');
    const current = CHAPTERS.find((c) => c.id === activeChapterId) || CHAPTERS[0];

    container.innerHTML = `
      <div class="rb-tabs">${tabsHtml}</div>
      <div class="rb-body">${current.html}</div>
    `;

    container.querySelectorAll('.rb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        renderRulebookInto(container, btn.dataset.chapter);
      });
    });
  }

  // 卡组与 60 张基创全卡图鉴浏览器（支持点击展开：左原画 + 右数值与战术简评 + 单卡试听音效）
  function renderDeckViewerInto(container, filterType = 'all') {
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

    const filterBtns = [
      ['all', `全部 (${totalCount}张+衍生)`],
      ['unit', '部队'],
      ['building', '建筑'],
      ['spell', '法术'],
      ['token', '英雄随从']
    ]
      .map(
        ([k, lbl]) =>
          `<button class="rb-tab ${filterType === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`
      )
      .join('');

    const cardsHtml = items
      .map(({ def, count }, idx) => {
        const FI = window.GameIcons;
        const rarity = RARITIES[def.rarity];
        const costParts = [];
        if (def.reserves > 0) costParts.push(`${FI.svg('reserves', 'fi-xs')}${def.reserves}`);
        if (def.mana > 0 || def.type === 'spell') costParts.push(`${FI.svg('mana', 'fi-xs')}${def.mana}`);
        const stats =
          def.type !== 'spell'
            ? `${FI.svg('hp', 'fi-xs')}${def.hp} ${FI.svg('atk', 'fi-xs')}${def.atk} ${FI.svg('range', 'fi-xs')}${def.range}${def.moveRange > 1 ? ` ${FI.svg('move', 'fi-xs')}${def.moveRange}` : ''}`
            : '法术牌';
        const artStyle = def.image ? `style="background-image:url('${def.image}')"` : '';
        return `
          <div class="deck-item-card deck-rarity-${def.rarity}" data-card-idx="${idx}" style="border-color:${rarity.color}">
            <div class="deck-item-head">
              <div class="deck-item-thumb" ${artStyle}><span>${def.icon}</span></div>
              <div class="deck-item-title-box">
                <div class="deck-item-name">${def.name} <span style="color:${rarity.color};font-size:11px">[${rarity.name}]</span></div>
                <div class="deck-item-meta">${costParts.join(' + ') || '0费'} ｜ ${stats}</div>
              </div>
              <span class="deck-item-count">${count > 0 ? `×${count}` : '衍生'}</span>
            </div>
            <div class="deck-item-desc">${def.desc}</div>
            <div class="deck-item-hint">🔍 点击查看高清原画与简评</div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="deck-summary-bar">
        <span>📦 当前内置卡组：<strong>1.0.0 完整基创新手卡组（共 ${totalCount} 张）</strong></span>
        <span>点击任意卡牌可展开大图鉴赏与战术简评</span>
      </div>
      <div class="rb-tabs">${filterBtns}</div>
      <div class="deck-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll('.rb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.GameAudio) window.GameAudio.playUI('tab');
        renderDeckViewerInto(container, btn.dataset.filter);
      });
    });

    container.querySelectorAll('.deck-item-card').forEach((cardEl) => {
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

    const entry = items[currentIndex];
    if (!entry) return;
    const { def, count } = entry;
    const rarity = RARITIES[def.rarity];

    const typeName =
      def.type === 'building' ? '部队 · 建筑' : def.type === 'spell' ? '法术牌' : def.isDerived ? '英雄衍生随从' : '常规部队';

    const kwHtml = (def.keywords || [])
      .map((k) => `<div class="detail-kw"><strong>【${KEYWORDS[k].name}】</strong>：${KEYWORDS[k].desc}</div>`)
      .join('');

    const FI = window.GameIcons;
    const statsRows = [];
    statsRows.push(`<div class="detail-stat-cell"><span>消耗</span><strong>${def.reserves > 0 ? `${FI.svg('reserves', 'fi-xs')}${def.reserves}` : ''}${def.reserves > 0 && def.mana > 0 ? ' + ' : ''}${def.mana > 0 || def.type === 'spell' ? `${FI.svg('mana', 'fi-xs')}${def.mana}` : ''}${def.reserves === 0 && def.mana === 0 && def.type !== 'spell' ? '0费' : ''}</strong></div>`);
    statsRows.push(`<div class="detail-stat-cell"><span>卡组携带</span><strong>${count > 0 ? `${count} 张（上限${rarity.limit}）` : '技能衍生'}</strong></div>`);
    if (def.type !== 'spell') {
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('hp', 'fi-xs')} 生命值</span><strong>${def.hp}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('atk', 'fi-xs')} 攻击力</span><strong>${def.atk}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('range', 'fi-xs')} 攻击距离</span><strong>${def.range}</strong></div>`);
      statsRows.push(`<div class="detail-stat-cell"><span>${FI.svg('move', 'fi-xs')} 行动距离</span><strong>${def.moveRange}</strong></div>`);
    }
    if (def.buildTime) {
      statsRows.push(`<div class="detail-stat-cell"><span>🏗️ 修建时间</span><strong>${def.buildTime} 回合</strong></div>`);
    }
    if (def.terrainTag) {
      statsRows.push(`<div class="detail-stat-cell"><span>🗺️ 地形标签</span><strong>${def.terrainTag.label}</strong></div>`);
    }

    body.innerHTML = `
      <div class="card-detail-split">
        <!-- 左侧：大尺寸稀有度画框原画 -->
        <div class="detail-art-col">
          <div class="detail-art-card rarity-${def.rarity}">
            <div class="detail-art-img" style="background-image:url('${def.image || ''}')"></div>
            <div class="detail-art-caption">
              <span>${def.icon} ${def.name}</span>
              <span style="color:${rarity.color}">[${rarity.name}]</span>
            </div>
          </div>
          <div class="detail-nav-row">
            <button id="detail-prev-btn" class="top-btn">◀ 上一张</button>
            <button id="detail-sfx-btn" class="top-btn">🔊 试听音效</button>
            <button id="detail-next-btn" class="top-btn">下一张 ▶</button>
          </div>
        </div>

        <!-- 右侧：完整数值、词条说明与战术简评 -->
        <div class="detail-info-col">
          <div class="detail-title-row">
            <h3>${def.icon} ${def.name}</h3>
            <span class="detail-rarity-pill" style="border-color:${rarity.color};color:${rarity.color}">${rarity.name}</span>
            <span class="detail-type-pill">${typeName}</span>
          </div>

          <div class="detail-stats-grid">${statsRows.join('')}</div>

          <div class="detail-section">
            <div class="detail-sec-label">📜 卡牌效果</div>
            <div class="detail-desc-text">${def.desc}</div>
            ${kwHtml}
          </div>

          <div class="detail-review-box">
            <div class="detail-review-label">💬 战术简评</div>
            <div class="detail-review-text">“${def.review || '值得信赖的战场力量。'}”</div>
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

  return { renderRulebookInto, renderDeckViewerInto, openCardDetailModal, CHAPTERS };
})();
