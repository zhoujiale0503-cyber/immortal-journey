// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 指挥官本地登录端 / 爵位挑战 / 生涯战绩系统
// ============================================================================

window.GameProfile = (function () {
  const { HEROES } = window.GameData;
  const STORAGE_KEY = 'immortal_journey_accounts_v1';

  const NOBLE_LADDER = [
    { id: 'knight', rankName: '骑士', badge: '🥉 骑士', rewardTitle: '见习骑士', tier: '入门', color: '#94a3b8' },
    { id: 'baron', rankName: '男爵', badge: '⚔️ 男爵', rewardTitle: '领地男爵', tier: '普通', color: '#38bdf8' },
    { id: 'count', rankName: '伯爵', badge: '🛡️ 伯爵', rewardTitle: '边境伯爵', tier: '标准', color: '#34d399' },
    { id: 'duke', rankName: '公爵', badge: '👑 公爵', rewardTitle: '皇家公爵', tier: '困难', color: '#c084fc' },
    { id: 'emperor', rankName: '皇帝', badge: '🔥 皇帝', rewardTitle: '不朽帝皇', tier: '大师', color: '#facc15' }
  ];

  function createBlankAccount(id, name, avatar = 'paladin', pin = '') {
    return {
      id,
      name: (name || '见习指挥官').trim().slice(0, 14),
      avatar: HEROES[avatar] ? avatar : 'paladin',
      pin: String(pin || '').trim().slice(0, 12),
      createdAt: Date.now(),
      stats: {
        wins: 0,
        losses: 0,
        draws: 0,
        streak: 0,
        bestStreak: 0,
        unitsKilled: 0,
        spellsCast: 0,
        heroPlays: { paladin: 0, archmage: 0, emperor: 0, necromancer: 0 },
        rankWins: { knight: 0, baron: 0, count: 0, duke: 0, emperor: 0 },
        history: []
      }
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.accounts && Object.keys(parsed.accounts).length > 0) {
          if (!parsed.activeId || !parsed.accounts[parsed.activeId]) {
            parsed.activeId = Object.keys(parsed.accounts)[0];
          }
          return parsed;
        }
      }
    } catch (_) {}
    const guest = createBlankAccount('cmd_guest', '旅途指挥官', 'paladin', '');
    return {
      activeId: guest.id,
      accounts: { [guest.id]: guest }
    };
  }

  let store = loadStore();
  let currentTab = 'challenge'; // 'challenge' | 'stats' | 'account'
  let authNote = '';

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function getActiveAccount() {
    return store.accounts[store.activeId] || Object.values(store.accounts)[0];
  }

  function getUnlockedTitle(acc = getActiveAccount()) {
    const rw = (acc && acc.stats && acc.stats.rankWins) || {};
    let title = '见习指挥官';
    let color = '#d6c3a0';
    for (const item of NOBLE_LADDER) {
      if ((rw[item.id] || 0) > 0) {
        title = item.rewardTitle;
        color = item.color;
      }
    }
    return { title, color };
  }

  function recordMatch({ winner, playerHero, aiHero, difficulty, rounds, unitsKilled, spellsCast }) {
    const acc = getActiveAccount();
    if (!acc) return;
    const st = acc.stats;
    if (!st.rankWins) st.rankWins = { knight: 0, baron: 0, count: 0, duke: 0, emperor: 0 };
    if (!st.heroPlays) st.heroPlays = { paladin: 0, archmage: 0, emperor: 0, necromancer: 0 };
    if (!Array.isArray(st.history)) st.history = [];

    if (winner === 'player') {
      st.wins += 1;
      st.streak += 1;
      if (st.streak > st.bestStreak) st.bestStreak = st.streak;
      if (st.rankWins[difficulty] !== undefined) st.rankWins[difficulty] += 1;
    } else if (winner === 'ai') {
      st.losses += 1;
      st.streak = 0;
    } else {
      st.draws += 1;
    }

    st.unitsKilled += unitsKilled || 0;
    st.spellsCast += spellsCast || 0;
    if (st.heroPlays[playerHero] !== undefined) st.heroPlays[playerHero] += 1;

    const now = new Date();
    const timeStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    st.history.unshift({
      time: timeStr,
      winner,
      playerHero,
      aiHero,
      difficulty: difficulty || 'count',
      rounds: rounds || 1
    });
    if (st.history.length > 15) st.history.length = 15;

    saveStore();
  }

  function renderTopRightBadge(btnEl) {
    if (!btnEl) return;
    const acc = getActiveAccount();
    const h = HEROES[acc.avatar] || HEROES.paladin;
    const { title, color } = getUnlockedTitle(acc);
    const total = acc.stats.wins + acc.stats.losses + acc.stats.draws;
    btnEl.innerHTML = `
      <span class="prof-avatar-mini" style="background-image:url('${h.portrait || ''}')"></span>
      <span class="prof-pill-text">
        <span class="prof-pill-name">${escapeHtml(acc.name)}</span>
        <span class="prof-pill-sub" style="color:${color}">${title} · ${acc.stats.wins}胜/${total}场</span>
      </span>
    `;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .split('"').join('&quot;');
  }

  function renderProfileModalInto(container, { onChallengeRank, onAccountChanged } = {}) {
    const acc = getActiveAccount();
    const st = acc.stats;
    const h = HEROES[acc.avatar] || HEROES.paladin;
    const { title, color } = getUnlockedTitle(acc);
    const total = st.wins + st.losses + st.draws;
    const winRate = total > 0 ? Math.round((st.wins / total) * 100) : 0;

    const tabsHtml = [
      ['challenge', '爵位挑战之路'],
      ['stats', '生涯战绩统计'],
      ['account', '指挥官登录与账号']
    ]
      .map(
        ([k, lbl]) =>
          `<button class="rb-tab ${currentTab === k ? 'active' : ''}" data-prof-tab="${k}">${lbl}</button>`
      )
      .join('');

    let bodyHtml = '';
    if (currentTab === 'challenge') {
      const cardsHtml = NOBLE_LADDER.map((item) => {
        const w = (st.rankWins && st.rankWins[item.id]) || 0;
        const cleared = w > 0;
        return `
          <div class="noble-card ${cleared ? 'cleared' : ''}" style="border-color:${cleared ? item.color : 'var(--brass-dim)'}">
            <div class="noble-card-left">
              <div class="noble-card-badge" style="color:${item.color}">${item.badge} <small>(${item.tier})</small></div>
              <div class="noble-card-meta">击败解锁头衔：<strong>${item.rewardTitle}</strong> ｜ 胜场：<strong>${w}</strong></div>
            </div>
            <div class="noble-card-right">
              <span class="noble-seal ${cleared ? 'seal-done' : ''}">${cleared ? '已攻克' : '待挑战'}</span>
              <button class="btn btn-primary noble-fight-btn" data-challenge-rank="${item.id}">立即挑战</button>
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="prof-banner">
          <div class="prof-avatar-lg" style="background-image:url('${h.portrait || ''}')"></div>
          <div class="prof-banner-info">
            <div class="prof-banner-name">${escapeHtml(acc.name)} <span class="prof-title-chip" style="border-color:${color};color:${color}">${title}</span></div>
            <div class="prof-banner-sub">单机爵位进阶：击败对应爵位 AI 即可点亮徽章并晋升右上角头衔！</div>
          </div>
        </div>
        <div class="noble-ladder-list">${cardsHtml}</div>
      `;
    } else if (currentTab === 'stats') {
      let favHeroId = 'paladin';
      let favCount = -1;
      for (const [hid, cnt] of Object.entries(st.heroPlays || {})) {
        if (cnt > favCount) {
          favCount = cnt;
          favHeroId = hid;
        }
      }
      const favHeroName = favCount > 0 && HEROES[favHeroId] ? `${HEROES[favHeroId].name} (${favCount}场)` : '暂无记录';

      const histHtml =
        st.history && st.history.length > 0
          ? st.history
              .map((rec) => {
                const ph = HEROES[rec.playerHero] ? HEROES[rec.playerHero].name : rec.playerHero;
                const ah = HEROES[rec.aiHero] ? HEROES[rec.aiHero].name : rec.aiHero;
                const nInfo = NOBLE_LADDER.find((x) => x.id === rec.difficulty) || NOBLE_LADDER[2];
                const resCls = rec.winner === 'player' ? 'hist-win' : rec.winner === 'ai' ? 'hist-loss' : 'hist-draw';
                const resLbl = rec.winner === 'player' ? '胜利' : rec.winner === 'ai' ? '战败' : '平局';
                return `
                  <div class="hist-row">
                    <span class="hist-res ${resCls}">${resLbl}</span>
                    <span class="hist-match">${ph} vs ${ah}（${nInfo.badge}）</span>
                    <span class="hist-meta">${rec.rounds}回合 · ${rec.time}</span>
                  </div>
                `;
              })
              .join('')
          : '<div class="empty-grave">暂无正式对局记录，快去打一局人机吧！</div>';

      bodyHtml = `
        <div class="prof-kpi-grid">
          <div class="prof-kpi"><span>总对局 / 胜率</span><strong>${total} 场 · ${winRate}%</strong></div>
          <div class="prof-kpi"><span>胜 / 负 / 平</span><strong>${st.wins} / ${st.losses} / ${st.draws}</strong></div>
          <div class="prof-kpi"><span>当前 / 最高连胜</span><strong>${st.streak} / ${st.bestStreak}</strong></div>
          <div class="prof-kpi"><span>累计歼敌 / 施法</span><strong>${st.unitsKilled} / ${st.spellsCast}</strong></div>
          <div class="prof-kpi"><span>最常用英雄</span><strong>${favHeroName}</strong></div>
          <div class="prof-kpi"><span>当前最高爵位</span><strong style="color:${color}">${title}</strong></div>
        </div>
        <div class="setup-section-title" style="margin-top:12px;">最近对局战报（最多保留 15 场）</div>
        <div class="prof-hist-list">${histHtml}</div>
      `;
    } else {
      const accountListHtml = Object.values(store.accounts)
        .map((a) => {
          const ah = HEROES[a.avatar] || HEROES.paladin;
          const isCur = a.id === acc.id;
          const t = getUnlockedTitle(a);
          return `
            <div class="acct-row ${isCur ? 'acct-active' : ''}">
              <span class="prof-avatar-mini" style="background-image:url('${ah.portrait || ''}')"></span>
              <div class="acct-info">
                <div class="acct-name">${escapeHtml(a.name)} ${a.pin ? '<small class="acct-lock">[已设口令]</small>' : ''}</div>
                <div class="acct-sub" style="color:${t.color}">${t.title} · ${a.stats.wins}胜/${a.stats.wins + a.stats.losses + a.stats.draws}场</div>
              </div>
              <div class="acct-btns">
                ${isCur ? '<span class="noble-seal seal-done">当前登录</span>' : `<button class="top-btn" data-switch-acct="${a.id}">切换登录</button>`}
              </div>
            </div>
          `;
        })
        .join('');

      const avatarOpts = Object.values(HEROES)
        .map(
          (hero) => `
            <button type="button" class="avatar-pick-btn ${acc.avatar === hero.id ? 'selected' : ''}" data-pick-avatar="${hero.id}" title="${hero.name}">
              <span class="prof-avatar-mini" style="background-image:url('${hero.portrait || ''}')"></span>
              <span>${hero.name}</span>
            </button>
          `
        )
        .join('');

      bodyHtml = `
        ${authNote ? `<div class="db-status-note" style="margin-bottom:10px;">${authNote}</div>` : ''}
        <div class="acct-split">
          <div class="acct-panel">
            <div class="setup-section-title" style="margin-top:0;">当前登录指挥官资料</div>
            <div class="acct-form-row">
              <label>指挥官昵称</label>
              <input id="prof-edit-name" class="acct-input" maxlength="14" value="${escapeHtml(acc.name)}" />
              <button id="prof-btn-rename" class="top-btn">保存昵称</button>
            </div>
            <div class="acct-form-row" style="flex-direction:column;align-items:stretch;">
              <label>更换头像立绘</label>
              <div class="avatar-pick-grid">${avatarOpts}</div>
            </div>
            <div class="setup-section-title">已注册本地账号（支持多人共用设备切换）</div>
            <div class="acct-list">${accountListHtml}</div>
          </div>

          <div class="acct-panel">
            <div class="setup-section-title" style="margin-top:0;">注册新指挥官 / 创建独立存档</div>
            <div class="acct-reg-form">
              <input id="prof-reg-name" class="acct-input" maxlength="14" placeholder="输入新指挥官昵称（如：亚瑟王）" />
              <input id="prof-reg-pin" class="acct-input" type="password" maxlength="12" placeholder="可选：登录口令/密码（留空则免密切换）" />
              <button id="prof-btn-register" class="btn btn-primary">注册并立即登录</button>
            </div>
            <div class="acct-tip">
              说明：当前为本地离线指挥官账号系统，战绩、爵位与 5 套卡组槽位自动保存在本设备中，后续升级联机服时可直接平滑绑定云端账号。
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="rb-tabs">${tabsHtml}</div>
      <div class="prof-body">${bodyHtml}</div>
    `;

    // 绑定标签页
    container.querySelectorAll('[data-prof-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentTab = btn.dataset.profTab;
        authNote = '';
        renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
      });
    });

    // 绑定发起爵位挑战
    container.querySelectorAll('[data-challenge-rank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (onChallengeRank) onChallengeRank(btn.dataset.challengeRank);
      });
    });

    // 绑定改名
    const renameBtn = document.getElementById('prof-btn-rename');
    if (renameBtn) {
      renameBtn.addEventListener('click', () => {
        const val = (document.getElementById('prof-edit-name').value || '').trim();
        if (!val) {
          authNote = '昵称不能为空。';
        } else {
          acc.name = val.slice(0, 14);
          saveStore();
          authNote = `已将指挥官昵称更新为【${acc.name}】！`;
          if (onAccountChanged) onAccountChanged();
        }
        renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
      });
    }

    // 绑定换头像
    container.querySelectorAll('[data-pick-avatar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        acc.avatar = btn.dataset.pickAvatar;
        saveStore();
        authNote = '头像立绘已更换！';
        if (onAccountChanged) onAccountChanged();
        renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
      });
    });

    // 绑定切换登录
    container.querySelectorAll('[data-switch-acct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = store.accounts[btn.dataset.switchAcct];
        if (!target) return;
        if (target.pin) {
          const inputPin = window.prompt(`请输入【${target.name}】的登录口令：`, '');
          if (inputPin === null) return;
          if (inputPin.trim() !== target.pin) {
            authNote = '口令不正确，切换登录失败。';
            renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
            return;
          }
        }
        store.activeId = target.id;
        saveStore();
        authNote = `欢迎回来，【${target.name}】！已切换至该指挥官战绩与卡组存档。`;
        if (onAccountChanged) onAccountChanged();
        renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
      });
    });

    // 绑定注册新指挥官
    const regBtn = document.getElementById('prof-btn-register');
    if (regBtn) {
      regBtn.addEventListener('click', () => {
        const name = (document.getElementById('prof-reg-name').value || '').trim();
        const pin = (document.getElementById('prof-reg-pin').value || '').trim();
        if (!name) {
          authNote = '请先输入新指挥官昵称！';
          renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
          return;
        }
        const newId = `cmd_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const newAcc = createBlankAccount(newId, name, 'paladin', pin);
        store.accounts[newId] = newAcc;
        store.activeId = newId;
        saveStore();
        authNote = `注册成功！欢迎新指挥官【${newAcc.name}】加入《不朽之旅》！`;
        if (onAccountChanged) onAccountChanged();
        renderProfileModalInto(container, { onChallengeRank, onAccountChanged });
      });
    }
  }

  return {
    NOBLE_LADDER,
    getActiveAccount,
    getUnlockedTitle,
    recordMatch,
    renderTopRightBadge,
    renderProfileModalInto
  };
})();
