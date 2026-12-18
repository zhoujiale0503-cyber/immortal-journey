// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 主界面大厅 + 沙盘对战 + 实战教程控制器
// ============================================================================

(function () {
  const { TERRAINS, KEYWORDS, RARITIES, HEROES, CARDS } = window.GameData;
  const { Engine, MAX_LANE_UNITS } = window.GameEngine;
  const { AIRunner, chooseMulliganIndices, AI_DIFFICULTIES, getDifficultyProfile } = window.GameAI;
  const { renderRulebookInto, renderDeckViewerInto } = window.GameRulebook;
  const { TutorialController } = window.GameTutorial;
  const Audio = window.GameAudio;
  const FI = window.GameIcons;

  const LANE_NAMES = {
    1: '敌方预备线',
    2: '敌方攻击线',
    3: '争夺线',
    4: '己方攻击线',
    5: '己方预备线'
  };

  class GameUI {
    constructor() {
      this.engine = null;
      this.aiRunner = null;
      this.tutorial = new TutorialController(this);

      this.setup = {
        playerHero: 'paladin',
        aiHero: 'archmage',
        aiDifficulty: 'count',
        startOrder: 'random'
      };

      const SPEED_PRESETS = {
        slow: { label: '慢速', aiRevealHold: 1850, aiStepDelay: 1080, flyDeploy: 440, flySpell: 520, lunge: 360 },
        medium: { label: '中速', aiRevealHold: 1200, aiStepDelay: 650, flyDeploy: 290, flySpell: 350, lunge: 240 },
        fast: { label: '快速', aiRevealHold: 660, aiStepDelay: 320, flyDeploy: 150, flySpell: 180, lunge: 135 }
      };
      this.SPEED_PRESETS = SPEED_PRESETS;
      this.settings = this._loadSettings();
      this._aimState = null;
      this._aimRafId = null;

      this.mode = 'idle';
      this.selectedCardUid = null;
      this.selectedCardRect = null;
      this.selectedUnit = null;
      this.emperorUnit = null;
      this.mulliganSelected = new Set();
      this.inspectedItem = null;
      this.bannerTimer = null;
      this.busyAnimating = false;
      this.knownHandUids = new Set();

      FI.hydrateStaticIcons();
      this._bindHomeControls();
      this._bindGameControls();
      this._bindGlobalButtonAudio();
      this._bindDragAndAimSystem();
      this._syncSettingsUI();
      this._refreshProfileBadge();
      this._registerPWA();
      this.showHomeView();
    }

    _refreshProfileBadge() {
      if (window.GameProfile) {
        window.GameProfile.renderTopRightBadge(document.getElementById('home-profile-btn'));
      }
    }

    _openProfileModal() {
      if (!window.GameProfile) return;
      const body = document.getElementById('profile-modal-content');
      window.GameProfile.renderProfileModalInto(body, {
        onChallengeRank: (rankId) => {
          this.setup.aiDifficulty = rankId;
          this._hideModal('profile-modal');
          this._renderSetupModal();
          this._showModal('setup-modal');
        },
        onAccountChanged: () => {
          this._refreshProfileBadge();
        }
      });
      this._showModal('profile-modal');
    }

    _loadSettings() {
      try {
        const raw = localStorage.getItem('immortal_journey_settings_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && ['slow', 'medium', 'fast'].includes(parsed.animSpeed)) {
            return { animSpeed: parsed.animSpeed };
          }
        }
      } catch (_) {}
      return { animSpeed: 'medium' };
    }

    _saveSettings() {
      try {
        localStorage.setItem('immortal_journey_settings_v1', JSON.stringify(this.settings));
      } catch (_) {}
    }

    getSpeedPreset() {
      return this.SPEED_PRESETS[this.settings.animSpeed] || this.SPEED_PRESETS.medium;
    }

    _registerPWA() {
      if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    }

    _bindGlobalButtonAudio() {
      // 为全站所有按钮统一挂接清脆点击反馈音（避开已自带专属音效的按钮）
      document.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button');
        if (!btn || btn.disabled) return;
        const skipIds = new Set(['detail-sfx-btn', 'btn-end-turn', 'btn-hero-skill']);
        if (skipIds.has(btn.id)) return;
        if (btn.classList.contains('rb-tab') || btn.classList.contains('bulletin-tab') || btn.classList.contains('drawer-tab')) {
          Audio.playUI('tab');
        } else if (btn.dataset.closeModal) {
          Audio.playUI('modal_close');
        } else {
          Audio.playUI('click');
        }
      });
    }

    // =========================================================================
    // 视图切换（主界面大厅 <-> 牌桌实战界面，自动切换大厅/战斗 BGM）
    // =========================================================================
    showHomeView() {
      if (this.aiRunner) this.aiRunner.cancel();
      this.tutorial.stop();
      this._clearSelection();
      document.getElementById('home-screen').classList.remove('hidden');
      document.getElementById('game-screen').classList.add('hidden');
      this._hideModal('gameover-modal');
      Audio.setBgmMode('lobby');
    }

    showGameView() {
      document.getElementById('home-screen').classList.add('hidden');
      document.getElementById('game-screen').classList.remove('hidden');
      Audio.setBgmMode('battle-normal');
    }

    // =========================================================================
    // 主界面事件绑定（公告栏标签、顶部卡组/规则/教程/设置、右下角开始对战）
    // =========================================================================
    _bindHomeControls() {
      // 公告栏标签切换
      document.querySelectorAll('.bulletin-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const id = tab.dataset.btab;
          document.querySelectorAll('.bulletin-tab').forEach((t) => t.classList.toggle('active', t === tab));
          document.querySelectorAll('.bulletin-pane').forEach((p) => p.classList.toggle('active', p.id === `btab-${id}`));
        });
      });

      // 右下角主按钮：开始对战
      document.getElementById('home-btn-play').addEventListener('click', () => {
        this._renderSetupModal();
        this._showModal('setup-modal');
      });

      // 新手教程入口（顶部 & 右下角辅助按钮 & 设置内按钮）
      const startTut = () => {
        this._hideModal('settings-modal');
        this.tutorial.start();
      };
      document.getElementById('home-btn-tutorial').addEventListener('click', startTut);
      document.getElementById('home-btn-tutorial-cta').addEventListener('click', startTut);
      document.getElementById('setting-launch-tutorial').addEventListener('click', startTut);

      // 独立全卡图鉴入口（纯原画与简评鉴赏）
      document.getElementById('home-btn-deck').addEventListener('click', () => {
        renderDeckViewerInto(document.getElementById('deck-viewer-content'), 'all');
        this._showModal('deck-modal');
      });

      // 独立 60 张卡组构筑器入口（大厅顶部 & 匹配前快捷入口）
      const openDeckBuilder = () => {
        if (window.GameDeckBuilder) {
          window.GameDeckBuilder.renderBuilderInto(document.getElementById('deckbuilder-content'));
        }
        this._showModal('deckbuilder-modal');
      };
      document.getElementById('home-btn-builder').addEventListener('click', openDeckBuilder);
      document.getElementById('btn-setup-open-builder').addEventListener('click', openDeckBuilder);

      // 右上角指挥官登录与爵位战绩入口
      const profBtn = document.getElementById('home-profile-btn');
      if (profBtn) profBtn.addEventListener('click', () => this._openProfileModal());

      // 点击长按详情浮窗暗色背景直接关闭
      const qiModal = document.getElementById('quick-inspect-modal');
      if (qiModal) {
        qiModal.addEventListener('click', (ev) => {
          if (ev.target === qiModal) this._hideModal('quick-inspect-modal');
        });
      }

      // 完整 1.0.0 规则书（大厅与局内共用）
      const openRulebook = () => {
        renderRulebookInto(document.getElementById('rules-content'), 'turns');
        this._showModal('rules-modal');
      };
      document.getElementById('home-btn-rules').addEventListener('click', openRulebook);
      document.getElementById('btn-rules').addEventListener('click', openRulebook);

      // 设置弹窗（大厅与局内共用）
      const openSettings = () => {
        this._syncSettingsUI();
        this._showModal('settings-modal');
      };
      document.getElementById('home-btn-settings').addEventListener('click', openSettings);
      document.getElementById('btn-settings-ingame').addEventListener('click', openSettings);

      const toggleBgm = () => {
        Audio.setBgmEnabled(!Audio.bgmEnabled);
        this._syncSettingsUI();
      };
      document.getElementById('home-btn-bgm').addEventListener('click', toggleBgm);
      document.getElementById('btn-bgm-ingame').addEventListener('click', toggleBgm);
      document.getElementById('setting-toggle-bgm').addEventListener('click', toggleBgm);

      document.getElementById('setting-toggle-sfx').addEventListener('click', () => {
        Audio.setSfxEnabled(!Audio.sfxEnabled);
        this._syncSettingsUI();
      });

      document.querySelectorAll('#setting-speed-group .speed-seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sp = btn.dataset.speed;
          if (this.SPEED_PRESETS[sp]) {
            this.settings.animSpeed = sp;
            this._saveSettings();
            this._syncSettingsUI();
          }
        });
      });
    }

    _syncSettingsUI() {
      const bgmHtml = Audio.bgmEnabled ? `${FI.svg('music', 'fi-xs')} 音乐: 开` : `${FI.svg('music', 'fi-xs')} 音乐: 关`;
      const hb = document.getElementById('home-btn-bgm');
      const gb = document.getElementById('btn-bgm-ingame');
      if (hb) hb.innerHTML = bgmHtml;
      if (gb) gb.innerHTML = bgmHtml;
      document.getElementById('setting-toggle-bgm').innerHTML = Audio.bgmEnabled ? `${FI.svg('music', 'fi-xs')} 已开启` : '已关闭';
      document.getElementById('setting-toggle-sfx').innerHTML = Audio.sfxEnabled ? `${FI.svg('skill', 'fi-xs')} 已开启` : '已关闭';
      document.querySelectorAll('#setting-speed-group .speed-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.speed === this.settings.animSpeed);
      });
    }

    // =========================================================================
    // 局内控制事件绑定
    // =========================================================================
    _bindGameControls() {
      document.getElementById('btn-start-match').addEventListener('click', () => this._startNewMatch());

      document.getElementById('btn-back-home').addEventListener('click', () => this.showHomeView());
      document.getElementById('btn-gameover-home').addEventListener('click', () => this.showHomeView());
      document.getElementById('btn-exit-tutorial').addEventListener('click', () => this.showHomeView());

      document.getElementById('btn-restart').addEventListener('click', () => {
        if (this.tutorial.active) {
          this.tutorial.start();
          return;
        }
        if (this.aiRunner) this.aiRunner.cancel();
        this._clearSelection();
        this._renderSetupModal();
        this._showModal('setup-modal');
      });

      document.getElementById('btn-play-again').addEventListener('click', () => {
        this.tutorial.stop();
        this._hideModal('gameover-modal');
        this._renderSetupModal();
        this._showModal('setup-modal');
      });

      document.getElementById('btn-graveyard').addEventListener('click', () => {
        this._renderGraveyardModal();
        this._showModal('graveyard-modal');
      });
      document.getElementById('mob-btn-grave').addEventListener('click', () => {
        this._renderGraveyardModal();
        this._showModal('graveyard-modal');
      });
      document.getElementById('mob-btn-log').addEventListener('click', () => {
        this._renderLogs();
        this._showModal('mobile-drawer-modal');
      });

      document.getElementById('btn-end-turn').addEventListener('click', () => this._onPlayerEndTurn());
      document.getElementById('btn-hero-skill').addEventListener('click', () => this._onPlayerHeroSkillClick());

      document.getElementById('btn-discard-mode').addEventListener('click', () => {
        if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;
        if (this.mode === 'discard_mode') this._clearSelection();
        else {
          this._clearSelection();
          this.mode = 'discard_mode';
        }
        this.render();
      });

      document.getElementById('btn-cancel-action').addEventListener('click', () => {
        this._clearSelection();
        this.render();
      });

      document.getElementById('btn-confirm-cast').addEventListener('click', () => {
        if (this.mode === 'card_spell_none' && this.selectedCardUid) {
          this._executePlayerSpellWithFX(this.selectedCardUid, null, '.scroll-board-frame');
        }
      });

      document.getElementById('btn-mulligan-confirm').addEventListener('click', () => {
        if (this.mulliganSelected.size !== 3) return;
        const pIndices = Array.from(this.mulliganSelected);
        const aiIndices = chooseMulliganIndices(this.engine.mulliganPool.ai, this.setup.aiDifficulty);
        this._hideModal('mulligan-modal');
        this.knownHandUids.clear();
        this.engine.completeMulligan(pIndices, aiIndices);
        this.render();
        this._maybeRunAI();
      });

      document.querySelectorAll('.shape-choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const terrainKey = btn.dataset.terrain;
          this._hideModal('shape-modal');
          this.engine.addDerivedTerrainCard('player', terrainKey);
          this.render();
        });
      });

      document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => this._hideModal(btn.dataset.closeModal));
      });

      document.querySelectorAll('.drawer-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const target = tab.dataset.tab;
          document.querySelectorAll('.drawer-tab').forEach((t) => t.classList.toggle('active', t === tab));
          document.getElementById('inspector-body').classList.toggle('active', target === 'inspector');
          document.getElementById('battle-log').classList.toggle('active', target === 'log');
        });
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.mode !== 'idle') {
          this._clearSelection();
          this.render();
        }
      });
      window.addEventListener('contextmenu', (e) => {
        if (this.mode !== 'idle') {
          e.preventDefault();
          this._clearSelection();
          this.render();
        }
      });
    }

    _showModal(id) {
      document.getElementById(id).classList.remove('hidden');
      if (id !== 'card-detail-modal') Audio.playUI('modal_open');
    }

    _hideModal(id) {
      document.getElementById(id).classList.add('hidden');
    }

    _renderSetupModal() {
      const playerGrid = document.getElementById('setup-player-heroes');
      const aiGrid = document.getElementById('setup-ai-heroes');
      const heroList = Object.values(HEROES);

      const renderCards = (container, selectedKey, onSelect, includeRandom = false) => {
        container.innerHTML = '';
        if (includeRandom) {
          const rCard = document.createElement('div');
          rCard.className = `hero-pick-card ${selectedKey === 'random' ? 'selected' : ''}`;
          rCard.innerHTML = `
            <div class="hero-pick-head">
              <div class="hero-pick-portrait"><span>🎲</span></div>
              <div>
                <div class="hero-pick-name">随机对手</div>
                <div class="hero-pick-hp">随机抽取四位英雄之一</div>
              </div>
            </div>
            <div class="hero-pick-desc">适合测试不同对局与克制关系。</div>
          `;
          rCard.addEventListener('click', () => onSelect('random'));
          container.appendChild(rCard);
        }
        for (const h of heroList) {
          const div = document.createElement('div');
          div.className = `hero-pick-card ${selectedKey === h.id ? 'selected' : ''}`;
          div.style.setProperty('--hero-accent', h.accent);
          const portraitStyle = h.portrait ? `style="background-image:url('${h.portrait}')"` : '';
          div.innerHTML = `
            <div class="hero-pick-head">
              <div class="hero-pick-portrait" ${portraitStyle}><span>${h.icon}</span></div>
              <div>
                <div class="hero-pick-name">${h.name}</div>
                <div class="hero-pick-hp">❤️ 初始 ${h.startHp}${h.maxHp > h.startHp ? ` / 上限 ${h.maxHp}` : ''}</div>
              </div>
            </div>
            <div class="hero-pick-skill"><strong>[主动] ${h.active.name}</strong>（${this._formatCostText(h.active.reserves, h.active.mana)} · CD ${h.active.cooldown}）：${h.active.desc}</div>
            <div class="hero-pick-passive"><strong>[被动] ${h.passive.name}</strong>：${h.passive.desc}</div>
          `;
          div.addEventListener('click', () => onSelect(h.id));
          container.appendChild(div);
        }
      };

      renderCards(playerGrid, this.setup.playerHero, (id) => {
        this.setup.playerHero = id;
        this._renderSetupModal();
      });

      renderCards(
        aiGrid,
        this.setup.aiHero,
        (id) => {
          this.setup.aiHero = id;
          this._renderSetupModal();
        },
        true
      );

      const deckRow = document.getElementById('setup-deck-slots');
      if (deckRow && window.GameDeckBuilder && window.GameDeckBuilder.getSlotsSummary) {
        const sum = window.GameDeckBuilder.getSlotsSummary();
        deckRow.innerHTML = '';
        sum.slots.forEach((s) => {
          const b = document.createElement('button');
          b.className = `setup-deck-btn ${sum.activeSlot === s.idx ? 'selected' : ''}`;
          b.textContent = `${s.idx + 1}. ${s.name}`;
          b.addEventListener('click', () => {
            window.GameDeckBuilder.setActiveSlot(s.idx);
            this._renderSetupModal();
          });
          deckRow.appendChild(b);
        });
      }

      const diffRow = document.getElementById('setup-ai-difficulty');
      const diffDesc = document.getElementById('setup-ai-diff-desc');
      if (diffRow && AI_DIFFICULTIES) {
        diffRow.innerHTML = '';
        for (const key of ['knight', 'baron', 'count', 'duke', 'emperor']) {
          const d = AI_DIFFICULTIES[key];
          const btn = document.createElement('button');
          btn.className = `diff-btn diff-${key} ${this.setup.aiDifficulty === key ? 'selected' : ''}`;
          btn.innerHTML = `<span class="diff-badge">${d.badge}</span><span class="diff-tier">${d.tierLabel}</span>`;
          btn.addEventListener('click', () => {
            this.setup.aiDifficulty = key;
            this._renderSetupModal();
          });
          diffRow.appendChild(btn);
        }
        const cur = getDifficultyProfile(this.setup.aiDifficulty);
        if (diffDesc) diffDesc.textContent = `${cur.badge}（${cur.tierLabel}）：${cur.desc}`;
      }

      document.querySelectorAll('.order-btn').forEach((btn) => {
        btn.classList.toggle('selected', btn.dataset.order === this.setup.startOrder);
        btn.onclick = () => {
          this.setup.startOrder = btn.dataset.order;
          this._renderSetupModal();
        };
      });
    }

    _startNewMatch() {
      if (this.aiRunner) this.aiRunner.cancel();
      this.tutorial.stop();

      const heroIds = Object.keys(HEROES);
      const chosenAiHero =
        this.setup.aiHero === 'random'
          ? heroIds[Math.floor(Math.random() * heroIds.length)]
          : this.setup.aiHero;

      this.engine = new Engine({
        playerHero: this.setup.playerHero,
        aiHero: chosenAiHero,
        startOrder: this.setup.startOrder,
        onEvent: (ev) => this._handleEngineEvent(ev)
      });

      this.aiRunner = new AIRunner(
        this.engine,
        () => this.render(),
        () => this.getSpeedPreset().aiStepDelay,
        this.setup.aiDifficulty
      );

      this._clearSelection();
      this._hideModal('setup-modal');
      this._hideModal('gameover-modal');
      this.showGameView();
      this.render();
      this._openMulliganModal();
    }

    _openMulliganModal() {
      this.mulliganSelected = new Set([0, 1, 2]);
      const orderHint = document.getElementById('mulligan-order-hint');
      orderHint.textContent =
        this.engine.firstPlayer === 'player'
          ? '🎲 本局【预先行动权】：我方先手！请从以下 5 张牌中选择 3 张作为初始手牌。'
          : '🎲 本局【预先行动权】：敌方先手！请从以下 5 张牌中选择 3 张作为初始手牌。';
      this._renderMulliganCards();
      this._showModal('mulligan-modal');
    }

    _renderMulliganCards() {
      const container = document.getElementById('mulligan-cards');
      const countEl = document.getElementById('mulligan-count');
      const confirmBtn = document.getElementById('btn-mulligan-confirm');
      container.innerHTML = '';

      this.engine.mulliganPool.player.forEach((cardInst, idx) => {
        const isSel = this.mulliganSelected.has(idx);
        const cardEl = this._buildCardElement(cardInst, { isSelected: isSel, compact: false });
        cardEl.addEventListener('click', () => {
          if (this.mulliganSelected.has(idx)) this.mulliganSelected.delete(idx);
          else if (this.mulliganSelected.size < 3) this.mulliganSelected.add(idx);
          this._renderMulliganCards();
        });
        container.appendChild(cardEl);
      });

      countEl.textContent = `${this.mulliganSelected.size} / 3`;
      confirmBtn.disabled = this.mulliganSelected.size !== 3;
    }

    // =========================================================================
    // 炉石 / KARDS 式拖拽出牌 + 动态弯曲瞄准箭头（兼容鼠标与触屏）
    // =========================================================================
    _bindDragAndAimSystem() {
      this.drag = {
        active: false,
        dragging: false,
        kind: null, // 'hand' | 'unit'
        cardInst: null,
        unit: null,
        startX: 0,
        startY: 0,
        originX: 0,
        originY: 0,
        cardRect: null
      };
      this.suppressNextClick = false;
      this.aiRevealTimer = null;
      this.longPressTimer = null;
      this.longPressTriggered = false;

      window.addEventListener('pointercancel', () => this._cancelLongPress());

      window.addEventListener('pointermove', (ev) => {
        // 只要手指/鼠标开始拖动，立即取消长按详情计时器
        if (this.longPressTimer) {
          const d = Math.hypot(ev.clientX - this.drag.startX, ev.clientY - this.drag.startY);
          if (d >= 12) this._cancelLongPress();
        }
        // 1. 正在拖拽中
        if (this.drag.active) {
          const dist = Math.hypot(ev.clientX - this.drag.startX, ev.clientY - this.drag.startY);
          const threshold = ev.pointerType === 'touch' ? 10 : 14;
          if (!this.drag.dragging && dist >= threshold) {
            this.drag.dragging = true;
            this._enterDragMode();
          }
          if (this.drag.dragging) {
            const color = this._computeAimColor(ev.clientX, ev.clientY);
            this._drawAimArrow(this.drag.originX, this.drag.originY, ev.clientX, ev.clientY, color);
          }
          return;
        }

        // 2. 点击选中后的瞄准箭头引导（选定部队攻击/移动、法术指定、底线反扑、皇帝技能）
        const aimModes = new Set(['unit_selected', 'card_breakout', 'card_spell_unit', 'emperor_pick_target']);
        if (aimModes.has(this.mode) && this.engine && this.engine.activePlayer === 'player' && !this.busyAnimating) {
          const origin = this._getModeAimOrigin();
          if (origin) {
            const color = this._computeAimColor(ev.clientX, ev.clientY);
            this._drawAimArrow(origin.x, origin.y, ev.clientX, ev.clientY, color);
          } else {
            this._hideAimArrow();
          }
        } else {
          this._hideAimArrow();
        }
      });

      window.addEventListener('pointerup', (ev) => {
        this._cancelLongPress();
        if (this.longPressTriggered) {
          this.longPressTriggered = false;
          this.drag.active = false;
          this.drag.dragging = false;
          this._hideAimArrow();
          return;
        }
        if (!this.drag.active) return;
        const wasDragging = this.drag.dragging;
        const dragSnapshot = { ...this.drag };
        this.drag.active = false;
        this.drag.dragging = false;
        this._hideAimArrow();

        if (wasDragging) {
          this.suppressNextClick = true;
          setTimeout(() => {
            this.suppressNextClick = false;
          }, 80);
          this._finishPointerDragDrop(dragSnapshot, ev.clientX, ev.clientY);
        }
      });
    }

    _startLongPress(item, startX, startY) {
      this._cancelLongPress();
      this.longPressTriggered = false;
      this.longPressTimer = setTimeout(() => {
        this.longPressTimer = null;
        this.longPressTriggered = true;
        this.drag.active = false;
        this.drag.dragging = false;
        this._hideAimArrow();
        this.suppressNextClick = true;
        setTimeout(() => {
          this.suppressNextClick = false;
        }, 250);
        this._openQuickInspect(item);
      }, 380);
      // 记录起点以便非拖拽元素（如敌方单位/地形/英雄）也能检测移动取消
      if (!this.drag.active) {
        this.drag.startX = startX;
        this.drag.startY = startY;
      }
    }

    _cancelLongPress() {
      if (this.longPressTimer) {
        clearTimeout(this.longPressTimer);
        this.longPressTimer = null;
      }
    }

    _openQuickInspect(item) {
      if (!item || !this.engine) return;
      this.inspectedItem = item;
      this._renderInspector();
      const titleEl = document.getElementById('qi-title');
      const bodyEl = document.getElementById('qi-body');
      const srcEl = document.getElementById('inspector-body');
      if (!bodyEl || !srcEl) return;

      const labelMap = { card: '手牌详情', unit: '战场单位详情', hero: '英雄详情', lane: '战线地形详情' };
      if (titleEl) titleEl.textContent = labelMap[item.kind] || '卡牌详情';
      bodyEl.innerHTML = srcEl.innerHTML;
      Audio.playUI('modal_open');
      this._showModal('quick-inspect-modal');
    }

    _beginHandDrag(cardInst, cardEl, ev) {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      this._startLongPress({ kind: 'card', data: cardInst }, ev.clientX, ev.clientY);
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;
      if (this.mode === 'discard_mode') return;
      if (!this.engine.canAffordCard('player', cardInst)) return;

      const rect = cardEl.getBoundingClientRect();
      this.drag = {
        active: true,
        dragging: false,
        kind: 'hand',
        cardInst,
        unit: null,
        startX: ev.clientX,
        startY: ev.clientY,
        originX: rect.left + rect.width / 2,
        originY: rect.top + rect.height / 2,
        cardRect: rect
      };
    }

    _beginUnitDrag(unit, unitEl, ev) {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      this._startLongPress({ kind: 'unit', data: unit }, ev.clientX, ev.clientY);
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;
      if (unit.owner !== 'player') return;
      const canAct = this.engine.canUnitMove(unit) || this.engine.getValidAttackTargets(unit).length > 0;
      if (!canAct) return;

      const rect = unitEl.getBoundingClientRect();
      this.drag = {
        active: true,
        dragging: false,
        kind: 'unit',
        cardInst: null,
        unit,
        startX: ev.clientX,
        startY: ev.clientY,
        originX: rect.left + rect.width / 2,
        originY: rect.top + rect.height / 2,
        cardRect: rect
      };
    }

    _enterDragMode() {
      if (this.drag.kind === 'hand' && this.drag.cardInst) {
        const cardInst = this.drag.cardInst;
        const def = CARDS[cardInst.cardId];
        Audio.playUI('card_select');
        this._clearSelection();
        this.selectedCardUid = cardInst.uid;
        this.selectedCardRect = this.drag.cardRect;
        if (def.type === 'unit' || def.type === 'building') {
          if (this.engine.getValidDeployLanes('player', cardInst).length > 0) this.mode = 'card_deploy';
          else if (this.engine.canBreakoutStrike('player', cardInst)) this.mode = 'card_breakout';
        } else if (def.type === 'spell') {
          if (def.targetType === 'none') this.mode = 'card_spell_none';
          else if (def.targetType === 'any_unit') this.mode = 'card_spell_unit';
          else if (def.targetType === 'lane') this.mode = 'card_spell_lane';
        }
        this.render();
      } else if (this.drag.kind === 'unit' && this.drag.unit) {
        Audio.playUI('card_select');
        this._clearSelection();
        this.mode = 'unit_selected';
        this.selectedUnit = this.drag.unit;
        this.render();
      }
    }

    _finishPointerDragDrop(snap, x, y) {
      const el = document.elementFromPoint(x, y);

      if (snap.kind === 'hand') {
        if (this.mode === 'card_spell_none' && this.selectedCardUid) {
          // 拖到战场区域松手即刻释放无目标法术（炉石手感）
          if (y < window.innerHeight - 150) {
            this._executePlayerSpellWithFX(this.selectedCardUid, null, '.scroll-board-frame');
            return;
          }
        } else if (this.mode === 'card_deploy') {
          const slotEl = el && el.closest('.insert-slot');
          if (slotEl) {
            this._onLaneInsertClick(Number(slotEl.dataset.row), Number(slotEl.dataset.gap));
            return;
          }
          const laneEl = el && el.closest('.lane-row');
          if (laneEl) {
            const r = Number(laneEl.dataset.row);
            const card = this.engine.players.player.hand.find((c) => c.uid === this.selectedCardUid);
            if (card && this.engine.getValidDeployLanes('player', card).includes(r)) {
              this._onLaneInsertClick(r, this.engine.lanes[r].units.length);
              return;
            }
          }
        } else if (this.mode === 'card_breakout') {
          const unitEl = el && el.closest('.board-unit');
          if (unitEl) {
            const u = this.engine.getAllUnits().find((item) => item.uid === unitEl.dataset.unitUid);
            if (u && u.owner === 'ai' && u.row === 5) {
              this._onUnitClick(u, null);
              return;
            }
          }
        } else if (this.mode === 'card_spell_unit') {
          const unitEl = el && el.closest('.board-unit');
          if (unitEl) {
            const u = this.engine.getAllUnits().find((item) => item.uid === unitEl.dataset.unitUid);
            if (u) {
              this._onUnitClick(u, null);
              return;
            }
          }
        } else if (this.mode === 'card_spell_lane') {
          const laneEl = el && el.closest('.lane-row');
          if (laneEl) {
            this._executePlayerSpellWithFX(this.selectedCardUid, { row: Number(laneEl.dataset.row) }, `.lane-row[data-row="${laneEl.dataset.row}"] .lane-stage`);
            return;
          }
        }
      } else if (snap.kind === 'unit' && this.selectedUnit) {
        if (el && el.closest('#ai-hero-bar')) {
          this._onEnemyHeroClick();
          return;
        }
        const unitEl = el && el.closest('.board-unit');
        if (unitEl) {
          const targetU = this.engine.getAllUnits().find((item) => item.uid === unitEl.dataset.unitUid);
          if (targetU && targetU.owner === 'ai') {
            this._onUnitClick(targetU, null);
            return;
          }
        }
        const slotEl = el && el.closest('.insert-slot');
        if (slotEl) {
          this._onLaneInsertClick(Number(slotEl.dataset.row), Number(slotEl.dataset.gap));
          return;
        }
        const laneEl = el && el.closest('.lane-row');
        if (laneEl) {
          const r = Number(laneEl.dataset.row);
          const mv = this.engine.getValidMoveLanes(this.selectedUnit);
          if (mv.crossLanes.includes(r)) {
            this._onLaneInsertClick(r, this.engine.lanes[r].units.length);
            return;
          }
        }
      }

      this._clearSelection();
      this.render();
    }

    _getModeAimOrigin() {
      if (this.mode === 'unit_selected' && this.selectedUnit) {
        const el = document.querySelector(`[data-unit-uid="${this.selectedUnit.uid}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
      }
      if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
        const el = document.querySelector(`[data-unit-uid="${this.emperorUnit.uid}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
      }
      if ((this.mode === 'card_breakout' || this.mode === 'card_spell_unit') && this.selectedCardRect) {
        const r = this.selectedCardRect;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      return null;
    }

    _computeAimColor(x, y) {
      if (this.mode === 'card_breakout' || this.mode === 'emperor_pick_target') return 'red';
      if (this.mode === 'card_spell_unit') return 'purple';
      if (this.mode === 'card_spell_lane' || this.mode === 'card_spell_none') return 'gold';
      if (this.mode === 'card_deploy') return 'green';
      if (this.mode === 'unit_selected') {
        const el = document.elementFromPoint(x, y);
        if (el && (el.closest('.unit-ai') || el.closest('#ai-hero-bar'))) return 'red';
        if (el && (el.closest('.lane-move-ready') || el.closest('.insert-slot'))) return 'blue';
        const hasAtk = this.selectedUnit && this.engine.getValidAttackTargets(this.selectedUnit).length > 0;
        return hasAtk ? 'red' : 'blue';
      }
      return 'red';
    }

    _drawAimArrow(x1, y1, x2, y2, colorKey = 'red') {
      const svg = document.getElementById('aim-arrow-svg');
      if (!svg) return;
      svg.classList.remove('hidden');

      const el = document.elementFromPoint(x2, y2);
      const locked = Boolean(
        el &&
          (el.closest('.unit-ai') ||
            el.closest('#ai-hero-bar') ||
            el.closest('.target-attack') ||
            el.closest('.target-breakout') ||
            el.closest('.target-spell-unit'))
      );

      this._aimState = { x1, y1, x2, y2, colorKey, locked };
      this._renderAimFrame();
      if (!this._aimRafId) {
        const tick = () => {
          if (!this._aimState) {
            this._aimRafId = null;
            return;
          }
          this._renderAimFrame();
          this._aimRafId = requestAnimationFrame(tick);
        };
        this._aimRafId = requestAnimationFrame(tick);
      }
    }

    _renderAimFrame() {
      const st = this._aimState;
      if (!st) return;

      // 移动端可滚动战场支持：拖拽到战场上下边缘时自动平滑滚屏，并实时同步单位起点坐标
      if (this.drag && this.drag.dragging) {
        const boardEl = document.getElementById('battlefield-grid');
        if (boardEl && boardEl.scrollHeight > boardEl.clientHeight + 4) {
          const br = boardEl.getBoundingClientRect();
          const edgeZone = 52;
          if (st.y2 >= br.top - 24 && st.y2 < br.top + edgeZone) {
            boardEl.scrollTop = Math.max(0, boardEl.scrollTop - 8);
          } else if (st.y2 <= br.bottom + 24 && st.y2 > br.bottom - edgeZone) {
            boardEl.scrollTop = Math.min(boardEl.scrollHeight, boardEl.scrollTop + 8);
          }
        }
        if (this.drag.kind === 'unit' && this.drag.unit) {
          const uEl = document.querySelector(`[data-unit-uid="${this.drag.unit.uid}"]`);
          if (uEl) {
            const ur = uEl.getBoundingClientRect();
            st.x1 = ur.left + ur.width / 2;
            st.y1 = ur.top + ur.height / 2;
            this.drag.originX = st.x1;
            this.drag.originY = st.y1;
          }
        }
      }

      const { x1, y1, x2, y2, colorKey, locked } = st;

      const glow = document.getElementById('aim-arrow-glow');
      const core = document.getElementById('aim-arrow-core');
      const chevronsLayer = document.getElementById('aim-chevrons-layer');
      const originOuter = document.getElementById('aim-origin-outer');
      const originInner = document.getElementById('aim-origin-inner');
      const headGroup = document.getElementById('aim-head-group');
      const headOuter = document.getElementById('aim-head-outer');
      const reticleGroup = document.getElementById('aim-reticle-group');
      if (!core || !headGroup) return;

      const palettes = {
        red: { main: '#ef4444', bright: '#fca5a5', glow: '#dc2626' },
        blue: { main: '#38bdf8', bright: '#bae6fd', glow: '#0284c7' },
        green: { main: '#10b981', bright: '#a7f3d0', glow: '#059669' },
        purple: { main: '#c084fc', bright: '#f3e8ff', glow: '#9333ea' },
        gold: { main: '#facc15', bright: '#fef9c3', glow: '#d97706' }
      };
      const pal = palettes[colorKey] || palettes.red;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);

      // 自然柔和拱弧控制点，避免短距或向下拖拽时扭曲翻转
      const lift = Math.min(108, Math.max(18, dist * 0.24));
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 - lift;

      // 精确计算曲线终点切线方向（距离极短时自然向上，绝不歪斜或倒转）
      let tx = x2 - mx;
      let ty = y2 - my;
      if (dist < 24) {
        tx = dist < 3 ? 0 : dx;
        ty = dist < 3 ? -1 : dy;
      }
      const angleRad = Math.atan2(ty, tx);
      const angleDeg = (angleRad * 180) / Math.PI;

      // 让能量尾迹干净收束在箭头颈部，绝不穿刺出箭尖
      const pullBack = Math.min(16, dist * 0.45);
      const endX = x2 - Math.cos(angleRad) * pullBack;
      const endY = y2 - Math.sin(angleRad) * pullBack;

      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
      glow.setAttribute('d', d);
      glow.setAttribute('stroke', pal.glow);
      core.setAttribute('d', d);
      core.setAttribute('stroke', pal.main);

      // 起点符文锚环
      originOuter.setAttribute('cx', x1);
      originOuter.setAttribute('cy', y1);
      originOuter.setAttribute('stroke', pal.bright);
      originInner.setAttribute('cx', x1);
      originInner.setAttribute('cy', y1);
      originInner.setAttribute('fill', pal.main);

      // 沿贝塞尔曲线流动的炉石风符文光翼（取代简陋虚线，每个节点严格顺着切线朝前！）
      const now = performance.now();
      const phase = (now * 0.00145) % 1;
      const count = Math.max(4, Math.min(14, Math.floor(dist / 36)));
      let chevHtml = '';
      for (let i = 0; i < count; i++) {
        const t = (i + phase) / count;
        if (t < 0.05 || t > 0.94) continue;
        const u = 1 - t;
        const px = u * u * x1 + 2 * u * t * mx + t * t * endX;
        const py = u * u * y1 + 2 * u * t * my + t * t * endY;
        const dtx = 2 * u * (mx - x1) + 2 * t * (endX - mx);
        const dty = 2 * u * (my - y1) + 2 * t * (endY - my);
        const deg = (Math.atan2(dty, dtx) * 180) / Math.PI;
        const sc = 0.62 + t * 0.48;
        const op = Math.min(1, t * 2.4) * (1 - Math.max(0, (t - 0.82) * 4.5));
        chevHtml += `<path d="M -8 -6.5 L 5.5 0 L -8 6.5 L -3.2 0 Z" transform="translate(${px.toFixed(1)},${py.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${sc.toFixed(2)})" fill="${pal.bright}" stroke="${pal.glow}" stroke-width="1" opacity="${op.toFixed(2)}" />`;
      }
      chevronsLayer.innerHTML = chevHtml;

      // 箭头精准对齐末端切线，锁定敌方目标时略微放大增强打击反馈
      const headScale = locked ? 1.18 : 1.0;
      headGroup.setAttribute('transform', `translate(${x2.toFixed(1)}, ${y2.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${headScale})`);
      headOuter.setAttribute('fill', pal.main);

      // 末端旋转锁定十字准星
      const spin = ((now * 0.06) % 360).toFixed(1);
      const retScale = locked ? 1.15 : 0.85;
      reticleGroup.setAttribute('transform', `translate(${x2.toFixed(1)}, ${y2.toFixed(1)}) rotate(${spin}) scale(${retScale})`);
      reticleGroup.setAttribute('stroke', locked ? pal.bright : pal.main);
      reticleGroup.setAttribute('opacity', locked ? '0.96' : '0.45');
    }

    _hideAimArrow() {
      this._aimState = null;
      if (this._aimRafId) {
        cancelAnimationFrame(this._aimRafId);
        this._aimRafId = null;
      }
      const svg = document.getElementById('aim-arrow-svg');
      if (svg) svg.classList.add('hidden');
    }

    // =========================================================================
    // AI 出牌 / 施法居中亮牌展示演出（受慢 / 中 / 快三档速度控制）
    // =========================================================================
    _showAIReveal(ev) {
      const dock = document.getElementById('ai-reveal-dock');
      if (!dock || !ev.cardInst) return;
      dock.innerHTML = '';

      const badge = document.createElement('div');
      badge.className = `ai-reveal-label kind-${ev.kind || 'deploy'}`;
      badge.textContent = ev.actionLabel || '🔴 敌方行动';
      dock.appendChild(badge);

      const cardEl = this._buildCardElement(ev.cardInst, { compact: false });
      cardEl.classList.add('ai-reveal-card');
      dock.appendChild(cardEl);

      dock.classList.remove('hidden');
      dock.classList.remove('show');
      void dock.offsetWidth;
      dock.classList.add('show');

      if (this.aiRevealTimer) clearTimeout(this.aiRevealTimer);
      const holdMs = this.getSpeedPreset().aiRevealHold;
      this.aiRevealTimer = setTimeout(() => {
        dock.classList.remove('show');
        setTimeout(() => dock.classList.add('hidden'), 240);
      }, holdMs);
    }

    // =========================================================================
    // 出牌飞行动画 / 冲击波 / 攻击突刺动画
    // =========================================================================
    _playCardFlyFX(cardInst, fromRect, targetSelector, kind, onDone) {
      const fxLayer = document.getElementById('fx-layer');
      const targetEl = document.querySelector(targetSelector);
      if (!fxLayer || !targetEl || !fromRect) {
        onDone();
        return;
      }

      this.busyAnimating = true;
      const toRect = targetEl.getBoundingClientRect();
      const flyCard = this._buildCardElement(cardInst, { compact: true });
      flyCard.className = `hand-card flying-card fly-${kind}`;
      flyCard.style.left = `${fromRect.left}px`;
      flyCard.style.top = `${fromRect.top}px`;
      flyCard.style.width = `${fromRect.width}px`;
      flyCard.style.height = `${fromRect.height}px`;
      fxLayer.appendChild(flyCard);

      const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
      const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
      const sp = this.getSpeedPreset();
      const dur = kind === 'spell' ? sp.flySpell : sp.flyDeploy;

      const anim = flyCard.animate(
        [
          { transform: 'translate(0px, 0px) scale(1.12) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 48}px) scale(1.18) rotate(${dx > 0 ? 6 : -6}deg)`,
            opacity: 1,
            offset: 0.45
          },
          { transform: `translate(${dx}px, ${dy}px) scale(0.72) rotate(0deg)`, opacity: 0.25 }
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 0.85, 0.35, 1)', fill: 'forwards' }
      );

      anim.onfinish = () => {
        flyCard.remove();
        this._spawnShockwave(toRect.left + toRect.width / 2, toRect.top + toRect.height / 2, kind);
        this.busyAnimating = false;
        onDone();
      };
    }

    _playUnitLungeFX(attackerUid, targetSelector, onDone) {
      const atkEl = document.querySelector(`[data-unit-uid="${attackerUid}"]`);
      const tgtEl = document.querySelector(targetSelector);
      if (!atkEl || !tgtEl) {
        onDone();
        return;
      }
      this.busyAnimating = true;
      const aRect = atkEl.getBoundingClientRect();
      const tRect = tgtEl.getBoundingClientRect();
      const dx = (tRect.left + tRect.width / 2 - (aRect.left + aRect.width / 2)) * 0.52;
      const dy = (tRect.top + tRect.height / 2 - (aRect.top + aRect.height / 2)) * 0.52;
      const dur = this.getSpeedPreset().lunge;

      const anim = atkEl.animate(
        [
          { transform: 'translate(0, 0) scale(1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(1.1)`, offset: 0.48 },
          { transform: 'translate(0, 0) scale(1)' }
        ],
        { duration: dur, easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)' }
      );

      setTimeout(() => {
        this._spawnShockwave(tRect.left + tRect.width / 2, tRect.top + tRect.height / 2, 'attack');
      }, Math.floor(dur * 0.48));

      anim.onfinish = () => {
        this.busyAnimating = false;
        onDone();
      };
    }

    _spawnShockwave(x, y, kind = 'deploy') {
      const fxLayer = document.getElementById('fx-layer');
      if (!fxLayer) return;
      const ring = document.createElement('div');
      ring.className = `shockwave shockwave-${kind}`;
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      fxLayer.appendChild(ring);
      setTimeout(() => ring.remove(), 480);
    }

    // =========================================================================
    // 引擎事件响应
    // =========================================================================
    _handleEngineEvent(ev) {
      if (ev.type === 'sfx') {
        if (ev.sound === 'card' && ev.cardId) {
          Audio.playCard(ev.cardId, ev.phase || 'deploy');
        } else if (ev.sound === 'hero_skill' && ev.heroId) {
          Audio.playHeroSkill(ev.heroId);
        } else {
          Audio.playUI(ev.sound);
        }
      } else if (ev.type === 'ai_reveal') {
        this._showAIReveal(ev);
      } else if (ev.type === 'banner') {
        if (ev.kind === 'flip') Audio.playUI('turn_flip');
        else if (ev.kind === 'reshuffle') Audio.playUI('reshuffle');
        this._showBanner(ev.title, ev.subtitle, ev.kind);
      } else if (ev.type === 'turn_start') {
        Audio.playUI('turn_start');
        if (this.tutorial.active) return;
        const who = ev.pid === 'player' ? '我方回合' : '敌方回合';
        const sub = ev.isPrepRound
          ? '🔥 预备攻击回合：本回合抽取 2 张卡牌！'
          : `第 ${ev.round} 回合 · 补给 +${Math.min(8, ev.round + 1)} 预备兵`;
        this._showBanner(who, sub, ev.pid === 'player' ? 'player-turn' : 'ai-turn');
      } else if (ev.type === 'float_unit') {
        this._spawnFloatingText(
          `[data-unit-uid="${ev.uid}"]`,
          ev.text,
          ev.kind,
          `.lane-row[data-row="${ev.row}"] .lane-stage`
        );
      } else if (ev.type === 'float_hero') {
        const sel = ev.pid === 'player' ? '#player-hero-bar' : '#ai-hero-bar';
        this._spawnFloatingText(sel, ev.text, ev.kind);
      } else if (ev.type === 'gameover') {
        Audio.playUI(ev.winner === 'player' ? 'victory' : 'defeat');
        setTimeout(() => this._openGameOverModal(ev.winner, ev.reason), 420);
      }
    }

    _showBanner(title, subtitle, kind = 'info') {
      const el = document.getElementById('turn-banner');
      el.className = `turn-banner show banner-${kind}`;
      el.innerHTML = `<div class="banner-title">${title}</div><div class="banner-sub">${subtitle}</div>`;
      if (this.bannerTimer) clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    _spawnFloatingText(selector, text, kind = 'info', fallbackSelector = null) {
      requestAnimationFrame(() => {
        const target = document.querySelector(selector) || (fallbackSelector && document.querySelector(fallbackSelector));
        if (!target) return;
        const rect = target.getBoundingClientRect();
        const f = document.createElement('div');
        f.className = `floating-num float-${kind}`;
        f.textContent = text;
        f.style.left = `${rect.left + rect.width / 2}px`;
        f.style.top = `${rect.top + rect.height / 2}px`;
        document.body.appendChild(f);
        setTimeout(() => f.remove(), 1100);
      });
    }

    _openGameOverModal(winner, reason) {
      const titleEl = document.getElementById('gameover-title');
      const reasonEl = document.getElementById('gameover-reason');
      const statsEl = document.getElementById('gameover-stats');
      const playAgainBtn = document.getElementById('btn-play-again');

      if (this.tutorial.active) {
        titleEl.textContent = '🎓 新手实战教程通关！';
        titleEl.style.color = '#fbbf24';
        reasonEl.textContent = '恭喜你已经亲手掌握了拖拽出牌、建筑相邻插入、弃法术回魔、弃部队回血、发光待机/暗淡已动、底线反扑与红线斩杀！';
        statsEl.innerHTML = `
          <div>正式对战亮点：开局<strong>五选三</strong>、每 3 回合<strong>预备攻击抽 2 张</strong>、手牌<strong>4 法术上限</strong>、第 6 回合<strong>动态轮转</strong>与公共墓地二次洗牌！</div>
          <div>你可以在大厅【卡组构筑】自由搭配 60 张卡组，并挑战【骑士 → 皇帝】五档爵位 AI！</div>
        `;
        playAgainBtn.textContent = '⚔️ 立即开启正式人机对战';
        this.tutorial.stop();
        this._showModal('gameover-modal');
        return;
      }

      playAgainBtn.textContent = '⚔️ 再来一局';
      if (winner === 'player') {
        titleEl.textContent = '🏆 胜利！';
        titleEl.style.color = '#fbbf24';
      } else if (winner === 'ai') {
        titleEl.textContent = '💀 战败';
        titleEl.style.color = '#f87171';
      } else {
        titleEl.textContent = '⚖️ 平局';
        titleEl.style.color = '#38bdf8';
      }
      const diffProf = getDifficultyProfile(this.setup.aiDifficulty);
      if (window.GameProfile) {
        window.GameProfile.recordMatch({
          winner,
          playerHero: this.engine.players.player.heroId,
          aiHero: this.engine.players.ai.heroId,
          difficulty: this.setup.aiDifficulty,
          rounds: this.engine.round,
          unitsKilled: this.engine.stats.unitsKilled.player,
          spellsCast: this.engine.stats.spellsCast.player
        });
        this._refreshProfileBadge();
      }
      reasonEl.textContent = reason;
      const unlockTip =
        winner === 'player'
          ? `<div><strong>已计入指挥官战绩！</strong>解锁/累积【${diffProf.badge}】胜场记录。</div>`
          : '';
      statsEl.innerHTML = `
        ${unlockTip}
        <div>对手爵位：<strong>${diffProf.badge}（${diffProf.tierLabel}）</strong> ｜ 总回合数：<strong>${this.engine.round}</strong></div>
        <div>我方消灭部队：<strong>${this.engine.stats.unitsKilled.player}</strong> ｜ 敌方消灭：<strong>${this.engine.stats.unitsKilled.ai}</strong></div>
        <div>我方释放法术：<strong>${this.engine.stats.spellsCast.player}</strong> ｜ 二次洗牌次数：<strong>${this.engine.reshuffleCount}</strong></div>
      `;
      this._showModal('gameover-modal');
    }

    // =========================================================================
    // 玩家交互处理
    // =========================================================================
    _clearSelection() {
      this.mode = 'idle';
      this.selectedCardUid = null;
      this.selectedCardRect = null;
      this.selectedUnit = null;
      this.emperorUnit = null;
      this._hideAimArrow();
    }

    _maybeRunAI() {
      if (this.tutorial.active) return;
      if (this.engine && this.engine.phase === 'playing' && this.engine.activePlayer === 'ai' && this.aiRunner) {
        this._clearSelection();
        this.render();
        this.aiRunner.runTurn();
      }
    }

    _onPlayerEndTurn() {
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;

      if (this.tutorial.active) {
        this.tutorial.handleTutorialEndTurn();
        return;
      }

      const p = this.engine.players.player;
      if (p.hand.length > 12) {
        this._clearSelection();
        this.mode = 'discard_mode';
        this._showBanner(
          `⚠️ 手牌超上限 (${p.hand.length}/12)`,
          `请先点击弃置 ${p.hand.length - 12} 张手牌（弃部队回1血 / 弃法术回1魔）后再结束回合！`,
          'warn'
        );
        this.render();
        return;
      }

      this._clearSelection();
      Audio.playUI('end_turn');
      this.engine.endTurn('player');
      this.render();
      this._maybeRunAI();
    }

    _onPlayerHeroSkillClick() {
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;
      const check = this.engine.canUseHeroSkill('player');
      if (!check.ok) {
        this._showBanner('无法发动英雄技能', check.reason, 'warn');
        return;
      }

      if (this.engine.players.player.heroId === 'emperor') {
        this._clearSelection();
        this.mode = 'emperor_pick_unit';
        this.render();
        return;
      }

      this._clearSelection();
      this.engine.useHeroSkill('player');
      this.render();
    }

    _onHandCardClick(cardInst, cardDomEl) {
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;

      this.inspectedItem = { kind: 'card', data: cardInst };

      if (this.mode === 'discard_mode') {
        const cardType = CARDS[cardInst.cardId].type;
        const res = this.engine.discardFromHand('player', cardInst.uid);
        if (this.engine.players.player.hand.length <= 12) this._clearSelection();
        if (res.ok) this.tutorial.onAfterPlayerAction('discard', { cardId: cardInst.cardId, cardType });
        this.render();
        return;
      }

      if (this.mode === 'card_spell_none' && this.selectedCardUid === cardInst.uid) {
        this._executePlayerSpellWithFX(cardInst.uid, null, '.scroll-board-frame');
        return;
      }

      if (this.selectedCardUid === cardInst.uid) {
        this._clearSelection();
        this.render();
        return;
      }

      if (!this.engine.canAffordCard('player', cardInst)) {
        this._showBanner('资源不足', '预备兵或魔力不足以打出该卡牌', 'warn');
        this.render();
        return;
      }

      const def = CARDS[cardInst.cardId];
      const rect = cardDomEl ? cardDomEl.getBoundingClientRect() : null;
      Audio.playUI('card_select');
      this._clearSelection();
      this.selectedCardUid = cardInst.uid;
      this.selectedCardRect = rect;

      if (def.type === 'unit' || def.type === 'building') {
        const validLanes = this.engine.getValidDeployLanes('player', cardInst);
        if (validLanes.length > 0) {
          this.mode = 'card_deploy';
        } else if (this.engine.canBreakoutStrike('player', cardInst)) {
          this.mode = 'card_breakout';
        } else {
          this._showBanner(
            '无法部署',
            def.type === 'building' ? '己方占领战线均已满员或被敌方占据' : '己方预备线已满员（5/5）',
            'warn'
          );
          this._clearSelection();
        }
      } else if (def.type === 'spell') {
        if (def.targetType === 'none') {
          this.mode = 'card_spell_none';
        } else if (def.targetType === 'any_unit') {
          if (this.engine.getAllUnits().length === 0) {
            this._showBanner('无合法目标', '当前战场上没有部队单位', 'warn');
            this._clearSelection();
          } else {
            this.mode = 'card_spell_unit';
          }
        } else if (def.targetType === 'lane') {
          this.mode = 'card_spell_lane';
        }
      }

      this.render();
    }

    _executePlayerSpellWithFX(cardUid, target, targetSelector) {
      const cardInst = this.engine.players.player.hand.find((c) => c.uid === cardUid);
      const cardId = cardInst ? cardInst.cardId : null;
      const fromRect = this.selectedCardRect;
      this._clearSelection();
      this.render();

      const run = () => {
        const res = this.engine.castSpell('player', cardUid, target);
        if (res.ok) this.tutorial.onAfterPlayerAction('spell', { cardId });
        this.render();
        if (res.ok && res.needsTerrainChoice) {
          this._showModal('shape-modal');
        }
      };

      if (cardInst && fromRect) {
        this._playCardFlyFX(cardInst, fromRect, targetSelector, 'spell', run);
      } else {
        run();
      }
    }

    _onLaneInsertClick(row, gapIndex) {
      if (!this.engine || this.engine.phase !== 'playing' || this.engine.activePlayer !== 'player' || this.busyAnimating) return;

      if (this.mode === 'card_deploy' && this.selectedCardUid) {
        const cardUid = this.selectedCardUid;
        const cardInst = this.engine.players.player.hand.find((c) => c.uid === cardUid);
        const cardId = cardInst ? cardInst.cardId : null;
        const fromRect = this.selectedCardRect;
        this._clearSelection();
        this.render();

        const runDeploy = () => {
          const res = this.engine.deployCard('player', cardUid, row, gapIndex);
          if (res.ok) {
            this.inspectedItem = { kind: 'unit', data: res.unit };
            this.tutorial.onAfterPlayerAction('deploy', { cardId, row });
          }
          this.render();
        };

        if (cardInst && fromRect) {
          this._playCardFlyFX(cardInst, fromRect, `.lane-row[data-row="${row}"] .lane-stage`, 'deploy', runDeploy);
        } else {
          runDeploy();
        }
        return;
      }

      if (this.mode === 'card_spell_lane' && this.selectedCardUid) {
        this._executePlayerSpellWithFX(this.selectedCardUid, { row }, `.lane-row[data-row="${row}"] .lane-stage`);
        return;
      }

      if (this.mode === 'unit_selected' && this.selectedUnit) {
        const unitCardId = this.selectedUnit.cardId;
        const res = this.engine.moveUnit(this.selectedUnit, row, gapIndex);
        if (res.ok) {
          this._clearSelection();
          this.tutorial.onAfterPlayerAction('move', { cardId: unitCardId, row });
        }
        this.render();
        return;
      }

      this.inspectedItem = { kind: 'lane', data: this.engine.lanes[row] };
      this._clearSelection();
      this.render();
    }

    _onUnitClick(unit, ev) {
      if (ev) ev.stopPropagation();
      if (!this.engine || this.engine.phase !== 'playing' || this.busyAnimating) return;

      this.inspectedItem = { kind: 'unit', data: unit };
      if (this.engine.activePlayer !== 'player') {
        this.render();
        return;
      }

      if (this.mode === 'card_breakout' && this.selectedCardUid) {
        if (unit.owner === 'ai' && unit.row === 5) {
          const cardUid = this.selectedCardUid;
          const cardInst = this.engine.players.player.hand.find((c) => c.uid === cardUid);
          const cardId = cardInst ? cardInst.cardId : null;
          const fromRect = this.selectedCardRect;
          this._clearSelection();
          this.render();

          const runBreakout = () => {
            const res = this.engine.breakoutStrike('player', cardUid, unit);
            if (res.ok) this.tutorial.onAfterPlayerAction('breakout', { cardId });
            this.render();
          };

          if (cardInst && fromRect) {
            this._playCardFlyFX(cardInst, fromRect, `[data-unit-uid="${unit.uid}"]`, 'breakout', runBreakout);
          } else {
            runBreakout();
          }
        } else {
          this._clearSelection();
          this.render();
        }
        return;
      }

      if (this.mode === 'card_spell_lane' && this.selectedCardUid) {
        this._executePlayerSpellWithFX(this.selectedCardUid, { row: unit.row }, `.lane-row[data-row="${unit.row}"] .lane-stage`);
        return;
      }

      if (this.mode === 'card_spell_unit' && this.selectedCardUid) {
        this._executePlayerSpellWithFX(this.selectedCardUid, { unit }, `[data-unit-uid="${unit.uid}"]`);
        return;
      }

      if (this.mode === 'emperor_pick_unit') {
        if (
          unit.owner === 'player' &&
          unit.buildTime === 0 &&
          unit.effectiveAtk > 0 &&
          this.engine.getValidAttackTargets(unit, { ignoreFatigue: true }).length > 0
        ) {
          this.emperorUnit = unit;
          this.mode = 'emperor_pick_target';
        } else {
          this._clearSelection();
        }
        this.render();
        return;
      }

      if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
        if (unit.owner === 'ai') {
          const empUnit = this.emperorUnit;
          this._clearSelection();
          this._playUnitLungeFX(empUnit.uid, `[data-unit-uid="${unit.uid}"]`, () => {
            this.engine.useHeroSkill('player', { unit: empUnit, target: { type: 'unit', unit } });
            this.render();
          });
        } else {
          this._clearSelection();
          this.render();
        }
        return;
      }

      if (this.mode === 'unit_selected' && this.selectedUnit) {
        if (unit === this.selectedUnit) {
          this._clearSelection();
          this.render();
          return;
        }
        if (unit.owner === 'ai') {
          const targets = this.engine.getValidAttackTargets(this.selectedUnit);
          if (targets.some((t) => t.type === 'unit' && t.unit === unit)) {
            const attacker = this.selectedUnit;
            this._clearSelection();
            this._playUnitLungeFX(attacker.uid, `[data-unit-uid="${unit.uid}"]`, () => {
              this.engine.performAttack(attacker, { type: 'unit', unit });
              this.tutorial.onAfterPlayerAction('attack', { cardId: attacker.cardId });
              this.render();
            });
            return;
          }
        }
      }

      if (unit.owner === 'player') {
        const canAct = this.engine.canUnitMove(unit) || this.engine.getValidAttackTargets(unit).length > 0;
        this._clearSelection();
        if (canAct) {
          this.mode = 'unit_selected';
          this.selectedUnit = unit;
        }
        this.inspectedItem = { kind: 'unit', data: unit };
      } else {
        this._clearSelection();
      }
      this.render();
    }

    _onEnemyHeroClick() {
      if (!this.engine || this.engine.phase !== 'playing' || this.busyAnimating) return;
      this.inspectedItem = { kind: 'hero', data: this.engine.players.ai };

      if (this.engine.activePlayer !== 'player') {
        this.render();
        return;
      }

      if (this.mode === 'unit_selected' && this.selectedUnit) {
        const targets = this.engine.getValidAttackTargets(this.selectedUnit);
        if (targets.some((t) => t.type === 'hero')) {
          const attacker = this.selectedUnit;
          this._clearSelection();
          this._playUnitLungeFX(attacker.uid, '#ai-hero-bar', () => {
            this.engine.performAttack(attacker, { type: 'hero', owner: 'ai' });
            this.render();
          });
          return;
        }
      }

      if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
        const targets = this.engine.getValidAttackTargets(this.emperorUnit, { ignoreFatigue: true });
        if (targets.some((t) => t.type === 'hero')) {
          const empUnit = this.emperorUnit;
          this._clearSelection();
          this._playUnitLungeFX(empUnit.uid, '#ai-hero-bar', () => {
            this.engine.useHeroSkill('player', { unit: empUnit, target: { type: 'hero', owner: 'ai' } });
            this.render();
          });
          return;
        }
      }

      this.render();
    }

    // =========================================================================
    // 主桌面全量渲染（含教程指引条高亮）
    // =========================================================================
    render() {
      if (!this.engine) return;
      Audio.evaluateBattleBgm(this.engine);
      const gb = document.getElementById('btn-bgm-ingame');
      if (gb && Audio.bgmEnabled) {
        gb.innerHTML = `${FI.svg('music', 'fi-xs')} ${Audio.getBgmLabel()}`;
      }
      this._renderTutorialBar();
      this._renderSidePlaques();
      this._renderMobileHUD();
      this._renderHeroCrests();
      this._renderBoard();
      this._renderControls();
      this._renderHandFan();
      this._renderInspector();
      this._renderLogs();
    }

    _renderMobileHUD() {
      const p = this.engine.players.player;
      const ai = this.engine.players.ai;
      const r = this.engine.round;
      const elR = document.getElementById('mob-round');
      if (!elR) return;
      elR.textContent = `R${r}${this.engine.activePlayer === 'player' ? '·我' : '·敌'}`;
      document.getElementById('mob-rhythm').innerHTML =
        r % 3 === 0 ? `${FI.svg('fire', 'fi-xs')}抽2 · 轮:${6 - (r % 6)}T` : `抽2:${3 - (r % 3)}T · 轮:${6 - (r % 6)}T`;
      document.getElementById('mob-enemy-info').innerHTML = `敌${FI.svg('reserves', 'fi-xs')}${ai.reserves} ${FI.svg('mana', 'fi-xs')}${ai.mana} ${FI.svg('deck', 'fi-xs')}${ai.deck.length}`;
      const myTop = document.getElementById('mob-my-res-top');
      if (myTop) {
        myTop.innerHTML = `我${FI.svg('reserves', 'fi-xs')}${p.reserves} ${FI.svg('mana', 'fi-xs')}${p.mana}`;
      }
      document.getElementById('mob-grave-cnt').textContent = this.engine.sharedGraveyard.length;
      document.getElementById('mob-p-res').textContent = p.reserves;
      document.getElementById('mob-p-mana').textContent = p.mana;
      document.getElementById('mob-p-deck').textContent = p.deck.length;
      document.getElementById('mob-p-hand').textContent = p.hand.length;
    }

    _renderTutorialBar() {
      const bar = document.getElementById('tutorial-bar');
      const guide = this.tutorial.getGuide();

      document.querySelectorAll('.tutorial-pulse').forEach((el) => el.classList.remove('tutorial-pulse'));

      if (!guide) {
        bar.classList.add('hidden');
        return;
      }

      bar.classList.remove('hidden');
      document.getElementById('tut-step-badge').textContent = guide.stepLabel;
      document.getElementById('tut-title').textContent = guide.title;
      document.getElementById('tut-detail').textContent = guide.detail;

      if (guide.highlightSelector) {
        const el = document.querySelector(guide.highlightSelector);
        if (el) el.classList.add('tutorial-pulse');
      }
    }

    _renderSidePlaques() {
      const p = this.engine.players.player;
      const ai = this.engine.players.ai;
      const round = this.engine.round;
      const isPrep = round % 3 === 0;
      const turnsToFlip = 6 - (round % 6);
      const isPlayerTurn = this.engine.activePlayer === 'player';

      document.getElementById('hud-ai-deck').textContent = ai.deck.length;
      document.getElementById('hud-ai-hand').textContent = ai.hand.length;
      document.getElementById('hud-player-deck').textContent = p.deck.length;
      document.getElementById('hud-player-hand').textContent = `${p.hand.length}/12`;
      document.getElementById('hud-reshuffle-note').textContent =
        this.engine.reshuffleCount > 0 ? '⚠️ 已进入二次洗牌残局' : '双方抽空触发二次洗牌';

      document.getElementById('hud-graveyard-count').textContent = this.engine.sharedGraveyard.length;

      document.getElementById('hud-round').innerHTML = `第 <strong>${round}</strong> 回合`;
      const activeBadge = document.getElementById('hud-active-badge');
      activeBadge.className = `turn-status ${isPlayerTurn ? 'pill-player' : 'pill-ai'}`;
      const diffBadge = !this.tutorial.active && this.aiRunner ? ` · ${getDifficultyProfile(this.setup.aiDifficulty).badge}` : '';
      activeBadge.textContent = isPlayerTurn ? `🟢 我方行动${diffBadge}` : `🔴 敌方思考${diffBadge}`;

      const prepBadge = document.getElementById('hud-prep-badge');
      prepBadge.classList.toggle('active', isPrep);
      prepBadge.innerHTML = isPrep
        ? `${FI.svg('fire', 'fi-xs')} 本回合预备攻击 (抽2)`
        : `${FI.svg('fire', 'fi-xs')} 预备攻击(抽2): ${3 - (round % 3)}回合`;

      const flipBadge = document.getElementById('hud-flip-badge');
      flipBadge.classList.toggle('active', round % 6 === 0);
      flipBadge.innerHTML =
        round % 6 === 0
          ? `${FI.svg('flip', 'fi-xs')} 已轮转 (${this.engine.firstPlayer === 'player' ? '我方' : '敌方'}先手)`
          : `${FI.svg('flip', 'fi-xs')} 动态轮转: ${turnsToFlip}回合 (${this.engine.firstPlayer === 'player' ? '我' : '敌'}先)`;

      document.getElementById('hud-player-reserves').textContent = p.reserves;
      document.getElementById('hud-reserves-fill').style.width = `${Math.min(100, (p.reserves / 20) * 100)}%`;
      document.getElementById('hud-reserves-next').textContent = `下回合补给 +${Math.min(8, round + 2)}（不清空）`;

      document.getElementById('hud-player-mana').textContent = p.mana;
      const gemsEl = document.getElementById('hud-mana-gems');
      gemsEl.innerHTML = '';
      for (let i = 0; i < 5; i++) {
        const gem = document.createElement('span');
        gem.className = `mana-gem ${i < p.mana ? 'filled' : ''}`;
        gemsEl.appendChild(gem);
      }
      document.getElementById('hud-mana-pending').textContent =
        p.pendingManaCrystal > 0
          ? `💎 下回合开始 +${p.pendingManaCrystal * 3} 魔力！`
          : p.heroId === 'archmage'
          ? `每 3 个己方回合回 1 魔（当前第 ${p.ownTurnCount} 回合）`
          : '通过卡牌与特效获取';
    }

    _renderHeroCrests() {
      const renderCrest = (pid, elId) => {
        const p = this.engine.players[pid];
        const h = HEROES[p.heroId];
        const el = document.getElementById(elId);

        let isTargetable = false;
        if (pid === 'ai' && this.engine.activePlayer === 'player') {
          if (this.mode === 'unit_selected' && this.selectedUnit) {
            isTargetable = this.engine.getValidAttackTargets(this.selectedUnit).some((t) => t.type === 'hero');
          } else if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
            isTargetable = this.engine
              .getValidAttackTargets(this.emperorUnit, { ignoreFatigue: true })
              .some((t) => t.type === 'hero');
          }
        }

        el.className = `hero-crest crest-${pid} ${this.engine.activePlayer === pid ? 'crest-active' : ''} ${
          isTargetable ? 'target-attack-hero' : ''
        }`;
        el.style.setProperty('--hero-accent', h.accent);

        const portraitStyle = h.portrait ? `style="background-image:url('${h.portrait}')"` : '';
        el.innerHTML = `
          <div class="crest-shield" ${portraitStyle}>
            <span class="crest-fallback-icon">${h.icon}</span>
            <div class="crest-hp-gem" title="英雄生命 / 上限">${p.hp}</div>
            ${this.engine.firstPlayer === pid ? `<span class="crest-crown" title="当前先手">${FI.svg('crown', 'fi-sm')}</span>` : ''}
          </div>
          <div class="crest-ribbon">
            <span class="crest-name">${h.name}</span>
            <span class="crest-hp-max">/${p.maxHp}</span>
          </div>
        `;

        el.onpointerdown = (ev) => {
          this._startLongPress({ kind: 'hero', data: p }, ev.clientX, ev.clientY);
        };
        el.onclick = () => {
          if (this.suppressNextClick) return;
          if (pid === 'ai') this._onEnemyHeroClick();
          else {
            this.inspectedItem = { kind: 'hero', data: p };
            this._renderInspector();
          }
        };
      };

      renderCrest('ai', 'ai-hero-bar');
      renderCrest('player', 'player-hero-bar');

      const ai = this.engine.players.ai;
      const aiH = HEROES[ai.heroId];
      document.getElementById('ai-res-val').textContent = ai.reserves;
      document.getElementById('ai-mana-val').textContent = ai.mana;
      document.getElementById('ai-skill-label').innerHTML =
        ai.heroCooldown > 0
          ? `${FI.svg('skill', 'fi-xs')} ${aiH.active.name} (CD ${ai.heroCooldown})`
          : `${FI.svg('skill', 'fi-xs')} ${aiH.active.name} (就绪)`;
    }

    _renderBoard() {
      const boardEl = document.getElementById('battlefield-grid');
      const prevScrollTop = boardEl.scrollTop;
      const hadChildren = boardEl.children.length > 0;
      boardEl.innerHTML = '';

      const guide = this.tutorial.getGuide();
      const deployLaneSet = new Set();
      const moveLaneSet = new Set();
      let sameLaneReorderRow = null;
      const attackUnitSet = new Set();
      const breakoutUnitSet = new Set();
      const spellUnitTargetMode = this.mode === 'card_spell_unit';
      const spellLaneTargetMode = this.mode === 'card_spell_lane';
      const emperorUnitSet = new Set();

      if (this.mode === 'card_deploy' && this.selectedCardUid) {
        const card = this.engine.players.player.hand.find((c) => c.uid === this.selectedCardUid);
        if (card) this.engine.getValidDeployLanes('player', card).forEach((r) => deployLaneSet.add(r));
      } else if (this.mode === 'card_breakout' && this.selectedCardUid) {
        const card = this.engine.players.player.hand.find((c) => c.uid === this.selectedCardUid);
        if (card) this.engine.getBreakoutTargets('player', card).forEach((u) => breakoutUnitSet.add(u.uid));
      } else if (this.mode === 'unit_selected' && this.selectedUnit) {
        const mv = this.engine.getValidMoveLanes(this.selectedUnit);
        mv.crossLanes.forEach((r) => moveLaneSet.add(r));
        if (mv.canSameLane) sameLaneReorderRow = this.selectedUnit.row;
        this.engine.getValidAttackTargets(this.selectedUnit).forEach((t) => {
          if (t.type === 'unit') attackUnitSet.add(t.unit.uid);
        });
      } else if (this.mode === 'emperor_pick_unit') {
        this.engine.getUnitsByOwner('player').forEach((u) => {
          if (u.buildTime === 0 && u.effectiveAtk > 0 && this.engine.getValidAttackTargets(u, { ignoreFatigue: true }).length > 0) {
            emperorUnitSet.add(u.uid);
          }
        });
      } else if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
        this.engine.getValidAttackTargets(this.emperorUnit, { ignoreFatigue: true }).forEach((t) => {
          if (t.type === 'unit') attackUnitSet.add(t.unit.uid);
        });
      }

      for (let r = 1; r <= 5; r++) {
        const lane = this.engine.lanes[r];
        const tDef = TERRAINS[lane.currentTerrain];
        const baseDef = TERRAINS[lane.baseTerrain];
        const owner = this.engine.getLaneOwner(r);
        const isDeployLane = deployLaneSet.has(r);
        const isMoveLane = moveLaneSet.has(r);
        const isSameLaneReorder = sameLaneReorderRow === r;
        const isPlayerBaseBreached = r === 5 && owner === 'ai';

        const rowEl = document.createElement('div');
        rowEl.dataset.row = r;
        rowEl.className = `lane-row ${tDef.colorClass} ${
          owner === 'player' ? 'lane-owned-player' : owner === 'ai' ? 'lane-owned-ai' : 'lane-neutral'
        } ${spellLaneTargetMode ? 'lane-spell-targetable' : ''} ${
          isDeployLane ? 'lane-deploy-ready' : ''
        } ${isMoveLane ? 'lane-move-ready' : ''} ${isPlayerBaseBreached ? 'lane-breached' : ''}`;

        if (tDef.image) {
          rowEl.style.setProperty('--terrain-img', `url('${tDef.image}')`);
        }

        const ribbon = document.createElement('div');
        ribbon.className = 'lane-ribbon';
        ribbon.innerHTML = `
          <span>${r === 3 ? `${FI.svg('atk', 'fi-xs')} ` : ''}${LANE_NAMES[r]}</span>
          <span class="ribbon-sep">·</span>
          <span class="ribbon-terrain" title="${tDef.desc}（基座：${baseDef.name}）">${FI.terrainSvg(lane.currentTerrain, 'fi-xs')}${tDef.name}</span>
          ${lane.tier3Duration > 0 ? `<span class="t3-cd">剩${lane.tier3Duration}轮</span>` : ''}
          ${isPlayerBaseBreached ? `<span class="breach-badge">${FI.svg('fire', 'fi-xs')}底线被占·部队可反扑</span>` : ''}
        `;
        ribbon.addEventListener('pointerdown', (ev) => {
          this._startLongPress({ kind: 'lane', data: lane }, ev.clientX, ev.clientY);
        });
        ribbon.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (this.suppressNextClick) return;
          if (spellLaneTargetMode && this.selectedCardUid) {
            this._executePlayerSpellWithFX(this.selectedCardUid, { row: r }, `.lane-row[data-row="${r}"] .lane-stage`);
          } else {
            this.inspectedItem = { kind: 'lane', data: lane };
            this._renderInspector();
          }
        });
        rowEl.appendChild(ribbon);

        const corner = document.createElement('div');
        corner.className = 'lane-corner-meta';
        corner.innerHTML = `
          <span class="owner-dot ${owner || 'none'}">${owner === 'player' ? '我方占领' : owner === 'ai' ? '敌方占领' : '空置'}</span>
          <span>${lane.units.length}/${MAX_LANE_UNITS}</span>
          <span>基:${baseDef.name}</span>
        `;
        rowEl.appendChild(corner);

        const stage = document.createElement('div');
        stage.className = 'lane-stage';

        stage.addEventListener('click', () => {
          if (spellLaneTargetMode && this.selectedCardUid) {
            this._executePlayerSpellWithFX(this.selectedCardUid, { row: r }, `.lane-row[data-row="${r}"] .lane-stage`);
          } else if (isDeployLane || isMoveLane) {
            this._onLaneInsertClick(r, lane.units.length);
          } else {
            this.inspectedItem = { kind: 'lane', data: lane };
            if (this.mode === 'unit_selected' || this.mode === 'card_deploy' || this.mode === 'card_breakout') {
              this._clearSelection();
            }
            this.render();
          }
        });

        const showInsertSlots = (isDeployLane || isMoveLane || isSameLaneReorder) && lane.units.length > 0;
        const selectedIdx = isSameLaneReorder && this.selectedUnit ? lane.units.indexOf(this.selectedUnit) : -1;

        const appendInsertSlot = (gapIdx) => {
          if (!showInsertSlots) return;
          if (isSameLaneReorder && (gapIdx === selectedIdx || gapIdx === selectedIdx + 1)) return;
          const slot = document.createElement('div');
          slot.dataset.row = r;
          slot.dataset.gap = gapIdx;
          slot.className = `insert-slot ${
            isDeployLane ? 'slot-deploy' : isSameLaneReorder ? 'slot-reorder' : 'slot-move'
          }`;
          slot.innerHTML = `<span class="slot-plus">${isDeployLane ? '＋' : '⇣'}</span>`;
          slot.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this._onLaneInsertClick(r, gapIdx);
          });
          stage.appendChild(slot);
        };

        if (lane.units.length === 0) {
          if (isDeployLane || isMoveLane || spellLaneTargetMode) {
            const cue = document.createElement('div');
            cue.className = `lane-empty-cue ${isDeployLane ? 'cue-deploy' : isMoveLane ? 'cue-move' : 'cue-spell'}`;
            cue.textContent = isDeployLane
              ? `＋ 点击部署至【${LANE_NAMES[r]}】`
              : isMoveLane
              ? `➜ 点击推进至【${LANE_NAMES[r]}】`
              : `🗺️ 点击施加地形`;
            stage.appendChild(cue);
          }
        } else {
          appendInsertSlot(0);
          lane.units.forEach((u, idx) => {
            const unitEl = this._buildBoardUnitElement(u, {
              attackUnitSet,
              breakoutUnitSet,
              spellUnitTargetMode,
              emperorUnitSet,
              tutorialPulse:
                guide &&
                guide.highlightUnitCardId &&
                u.owner === 'player' &&
                u.cardId === guide.highlightUnitCardId &&
                this.mode === 'idle'
            });
            stage.appendChild(unitEl);
            appendInsertSlot(idx + 1);
          });
        }

        rowEl.appendChild(stage);
        boardEl.appendChild(rowEl);
      }

      // 保留玩家当前上下滑动查看的战线位置；首次进入牌局时自动滚至己方半场（第3~5行）
      if (boardEl.scrollHeight > boardEl.clientHeight + 4) {
        boardEl.scrollTop = hadChildren ? prevScrollTop : boardEl.scrollHeight;
      }
    }

    _buildBoardUnitElement(u, { attackUnitSet, breakoutUnitSet, spellUnitTargetMode, emperorUnitSet, tutorialPulse = false }) {
      const def = CARDS[u.cardId];
      const rarity = RARITIES[def.rarity] || RARITIES.common;
      const isReady =
        u.owner === 'player' &&
        this.engine.activePlayer === 'player' &&
        u.buildTime === 0 &&
        !u.fatigued &&
        !u.actedThisTurn &&
        (this.engine.canUnitMove(u) || this.engine.getValidAttackTargets(u).length > 0);

      const isBreakoutTarget = breakoutUnitSet.has(u.uid);

      const unitEl = document.createElement('div');
      unitEl.dataset.unitUid = u.uid;
      unitEl.style.setProperty('--rarity-color', rarity.color);
      unitEl.className = `board-unit unit-${u.owner} rarity-${def.rarity} ${u.isBuilding ? 'unit-building' : ''} ${
        u.buildTime > 0 ? 'unit-constructing' : ''
      } ${isReady ? 'unit-ready' : ''} ${u.fatigued || u.actedThisTurn ? 'unit-spent' : ''} ${
        this.selectedUnit === u || this.emperorUnit === u ? 'unit-selected' : ''
      } ${attackUnitSet.has(u.uid) ? 'target-attack' : ''} ${
        isBreakoutTarget ? 'target-breakout' : ''
      } ${spellUnitTargetMode ? 'target-spell-unit' : ''} ${
        emperorUnitSet.has(u.uid) ? 'target-emperor-unit' : ''
      } ${tutorialPulse ? 'tutorial-pulse' : ''}`;

      const hpClass = u.hp < u.effectiveMaxHp ? 'stat-damaged' : u.auraMaxHp + u.permMaxHp > 0 ? 'stat-buffed' : '';
      const atkClass = u.auraAtk + u.permAtk > 0 ? 'stat-buffed' : u.effectiveAtk < u.baseAtk ? 'stat-damaged' : '';

      const kwBadges = u.keywords
        .filter((k) => k !== 'building')
        .map((k) => {
          if (k === 'impact' && u.impactUsed) return '';
          return `<span class="kw-chip">${KEYWORDS[k] ? KEYWORDS[k].name : k}</span>`;
        })
        .join('');

      const terrainBadge = u.terrainTag
        ? `<span class="kw-chip ${u.terrainActive ? 'kw-terrain-on' : 'kw-terrain-off'}">${FI.terrainSvg(u.terrainTag.terrain, 'fi-xs')}</span>`
        : '';

      const artStyle = def.image ? `style="background-image:url('${def.image}')"` : '';
      const frameGemHtml = this._buildRarityOrnaments(def.rarity);

      // 竖版立牌造型：顶部纤细名牌 + 中央大画幅竖卡插画 + 卡牌脚部突出【攻击/射程/生命】徽章！
      unitEl.innerHTML = `
        ${frameGemHtml}
        <div class="unit-card-titlebar">
          <span class="unit-name">${u.name}</span>
        </div>
        <div class="unit-art-frame ${def.image ? 'has-image' : ''}" ${artStyle}>
          <span class="unit-icon">${u.icon}</span>
          ${u.buildTime > 0 ? `<span class="build-overlay">🏗️ 剩${u.buildTime}T</span>` : ''}
          ${isBreakoutTarget ? `<span class="breakout-overlay">🔥强攻</span>` : ''}
          <div class="unit-top-badges">
            ${terrainBadge}
            ${kwBadges}
          </div>
        </div>
        <div class="unit-foot-bar">
          <span class="foot-medallion foot-atk ${atkClass}" title="攻击力">${u.effectiveAtk}</span>
          <span class="foot-rng" title="攻击距离 / 行动距离">${FI.svg('range', 'fi-xs')}${u.effectiveRange}${u.moveRange > 1 ? `·${FI.svg('move', 'fi-xs')}${u.moveRange}` : ''}</span>
          <span class="foot-medallion foot-hp ${hpClass}" title="生命值">${u.hp}</span>
        </div>
      `;

      unitEl.addEventListener('mouseenter', () => {
        this.inspectedItem = { kind: 'unit', data: u };
        this._renderInspector();
      });
      unitEl.addEventListener('pointerdown', (ev) => this._beginUnitDrag(u, unitEl, ev));
      unitEl.addEventListener('click', (ev) => {
        if (this.suppressNextClick) return;
        this._onUnitClick(u, ev);
      });

      return unitEl;
    }

    _renderControls() {
      const promptEl = document.getElementById('action-prompt');
      const heroBtn = document.getElementById('btn-hero-skill');
      const discardBtn = document.getElementById('btn-discard-mode');
      const endBtn = document.getElementById('btn-end-turn');
      const cancelBtn = document.getElementById('btn-cancel-action');
      const confirmCastBtn = document.getElementById('btn-confirm-cast');

      const p = this.engine.players.player;
      const h = HEROES[p.heroId];
      const isMyTurn = this.engine.phase === 'playing' && this.engine.activePlayer === 'player';

      const skillCheck = this.engine.canUseHeroSkill('player');
      heroBtn.disabled = !skillCheck.ok;
      heroBtn.title = `${h.active.name}：${h.active.desc}`;
      heroBtn.innerHTML = `
        <span class="hp-icon">${FI.svg('skill', 'fi-sm')}</span>
        <span class="hp-text">${h.active.name}</span>
        <span class="hp-cost">${this._formatCostText(h.active.reserves, h.active.mana)}${p.heroCooldown > 0 ? ` · CD${p.heroCooldown}` : ''}</span>
      `;

      discardBtn.disabled = !isMyTurn || p.hand.length === 0;
      discardBtn.classList.toggle('active-mode', this.mode === 'discard_mode');
      discardBtn.title = '弃置部队/建筑：回1血（禁疗除外）；弃置法术：回1魔力（上限5）';
      discardBtn.innerHTML =
        this.mode === 'discard_mode' ? '退出弃牌' : `${FI.svg('discard', 'fi-xs')} 弃牌转化`;

      endBtn.disabled = !isMyTurn;
      endBtn.innerHTML = p.hand.length > 12 ? `需先弃牌 (${p.hand.length}/12)` : `${FI.svg('endturn', 'fi-xs')} 结束回合`;

      cancelBtn.classList.toggle('hidden', this.mode === 'idle');
      confirmCastBtn.classList.toggle('hidden', this.mode !== 'card_spell_none');

      const prompts = {
        idle: isMyTurn
          ? '支持拖拽出牌与拉红线瞄准攻击！弃置法术回 1 魔、弃置部队回 1 血；底线被占时可用部队牌强攻反扑。'
          : '敌方回合进行中，请观察敌方亮牌行动...',
        card_deploy: '🟩 拖至或点击高亮战线 / 【＋】插入槽精准落位（右键 / ESC 取消）。',
        card_breakout: '🔥 【底线反扑】拖至或点击占领底线的敌军发动强攻（免还击）！清线则落位，未清线则该牌消失！',
        card_spell_none: '✨ 拖至战场松手、再次点击该法术或点右上角【确认释放法术】立即生效。',
        card_spell_unit: '🔮 拖至或点击战场上任意紫色高亮的部队作为法术目标。',
        card_spell_lane: '🗺️ 拖至或点击任意一条战线施加地形（按开局基座自动合成或还原）。',
        unit_selected: '🎯 拉出红色箭头瞄准敌军/英雄发起攻击，或拖向蓝色战线/【⇣】推进换位！',
        discard_mode: '🗑️ 【弃牌转化】点击部队/建筑手牌回 1 血（死灵除外）；点击法术手牌直接回 1 点魔力（上限 5）！',
        emperor_pick_unit: '👑 【攻势组织】第一步：点击一支已竣工且射程内有目标的己方部队。',
        emperor_pick_target: '👑 【攻势组织】第二步：瞄准并点击红色高亮敌方目标发动免还击突袭！'
      };
      promptEl.textContent = prompts[this.mode] || '';
    }

    _renderHandFan() {
      const handEl = document.getElementById('player-hand');
      handEl.innerHTML = '';
      const p = this.engine.players.player;
      const n = p.hand.length;
      const isMyTurn = this.engine.phase === 'playing' && this.engine.activePlayer === 'player';
      const guide = this.tutorial.getGuide();

      const overlap = n <= 4 ? -12 : n <= 6 ? -28 : n <= 8 ? -46 : n <= 10 ? -62 : -76;
      handEl.style.setProperty('--fan-overlap', `${overlap}px`);

      const mid = (n - 1) / 2;
      const maxAngle = Math.min(14, n * 1.75);

      p.hand.forEach((cardInst, i) => {
        const def = CARDS[cardInst.cardId];
        const canNormalPlay = isMyTurn && this.engine.canAffordCard('player', cardInst);
        const isBreakoutReady =
          canNormalPlay &&
          def.type === 'unit' &&
          this.engine.getValidDeployLanes('player', cardInst).length === 0 &&
          this.engine.canBreakoutStrike('player', cardInst);
        const isSel = this.selectedCardUid === cardInst.uid;
        const isNew = !this.knownHandUids.has(cardInst.uid);
        const isTutPulse =
          guide &&
          guide.highlightCardId &&
          cardInst.cardId === guide.highlightCardId &&
          this.mode === 'idle';

        const cardEl = this._buildCardElement(cardInst, {
          playable: canNormalPlay,
          breakoutReady: isBreakoutReady,
          isSelected: isSel,
          discardMode: this.mode === 'discard_mode',
          compact: true
        });

        const angle = n <= 1 ? 0 : ((i - mid) / Math.max(1, mid)) * maxAngle;
        const arcY = Math.pow(Math.abs(i - mid), 1.65) * (n > 8 ? 2.4 : 4.2);

        cardEl.style.setProperty('--fan-angle', `${angle.toFixed(2)}deg`);
        cardEl.style.setProperty('--fan-y', `${arcY.toFixed(1)}px`);
        cardEl.style.setProperty('--fan-z', `${i + 2}`);

        if (isNew) {
          cardEl.classList.add('card-draw-in');
          this.knownHandUids.add(cardInst.uid);
        }
        if (isTutPulse) {
          cardEl.classList.add('tutorial-pulse');
        }

        cardEl.addEventListener('pointerdown', (ev) => this._beginHandDrag(cardInst, cardEl, ev));
        cardEl.addEventListener('click', () => {
          if (this.suppressNextClick) return;
          this._onHandCardClick(cardInst, cardEl);
        });
        cardEl.addEventListener('mouseenter', () => {
          Audio.playUI('card_hover');
          this.inspectedItem = { kind: 'card', data: cardInst };
          this._renderInspector();
        });
        handEl.appendChild(cardEl);
      });
    }

    _buildCardElement(
      cardInst,
      { playable = false, breakoutReady = false, isSelected = false, discardMode = false, compact = false } = {}
    ) {
      const def = CARDS[cardInst.cardId];
      const cost = this.engine ? this.engine.getCardCost(cardInst) : { reserves: def.reserves || 0, mana: def.mana || 0 };
      const rarity = RARITIES[def.rarity] || RARITIES.common;
      const isDiscounted = (cardInst.reservesDiscount || 0) > 0 || (cardInst.manaDiscount || 0) > 0;

      const el = document.createElement('div');
      el.className = `hand-card type-${def.type} rarity-${def.rarity} ${playable ? 'playable' : ''} ${
        breakoutReady ? 'breakout-ready' : ''
      } ${isSelected ? 'selected' : ''} ${discardMode ? 'discard-pick' : ''} ${compact ? 'compact' : ''}`;
      el.style.setProperty('--rarity-color', rarity.color);

      const costHtml = [];
      if (cost.reserves > 0 || (def.reserves > 0 && cost.reserves === 0)) {
        costHtml.push(`<span class="cost-badge cost-res ${isDiscounted ? 'discounted' : ''}">${FI.svg('reserves', 'fi-xs')}${cost.reserves}</span>`);
      }
      if (cost.mana > 0 || def.type === 'spell') {
        costHtml.push(`<span class="cost-badge cost-mana ${isDiscounted ? 'discounted' : ''}">${FI.svg('mana', 'fi-xs')}${cost.mana}</span>`);
      }
      if (costHtml.length === 0) {
        costHtml.push(`<span class="cost-badge cost-free">0费</span>`);
      }

      const typeLabel = breakoutReady
        ? `${FI.svg('fire', 'fi-xs')}可反扑`
        : def.type === 'building'
        ? `建筑·修${def.buildTime}T`
        : def.type === 'spell'
        ? cardInst.isDerived
          ? '衍生法术'
          : '法术'
        : cardInst.isDerived
        ? '衍生随从'
        : '部队';

      const statsRow =
        def.type === 'unit' || def.type === 'building'
          ? `<div class="card-stats"><span>${FI.svg('atk', 'fi-xs')}${def.atk}</span><span>${FI.svg('range', 'fi-xs')}${def.range}${def.moveRange > 1 ? `·${def.moveRange}` : ''}</span><span>${FI.svg('hp', 'fi-xs')}${def.hp}</span></div>`
          : `<div class="card-stats spell-tag">${cardInst.isDerived ? '用后直接消失' : '洗回牌库下半'}</div>`;

      const artStyle = def.image ? `style="background-image:url('${def.image}')"` : '';
      const frameGemHtml = this._buildRarityOrnaments(def.rarity);

      el.innerHTML = `
        ${frameGemHtml}
        <div class="card-art-frame ${def.image ? 'has-image' : ''}" ${artStyle}>
          <div class="card-header">
            <div class="card-costs">${costHtml.join('')}</div>
            <span class="card-type-pill ${breakoutReady ? 'pill-breakout' : ''}">${typeLabel}</span>
          </div>
          <div class="card-art">${def.icon}</div>
        </div>
        <div class="card-body">
          <div class="card-title">${def.name}</div>
          <div class="card-desc">${def.desc}</div>
          ${statsRow}
        </div>
      `;
      return el;
    }

    // 四档稀有度实体边框饰件（普通：朴素黄铜；稀有：黄铜+宝石；史诗：黄铜雕花+紫宝石；传说：黄金雕花+宝石冠饰）
    _buildRarityOrnaments(rarity) {
      if (rarity === 'rare') {
        return `<span class="frame-gem gem-rare-top"></span><span class="frame-gem gem-rare-l"></span><span class="frame-gem gem-rare-r"></span>`;
      }
      if (rarity === 'epic') {
        return `<span class="frame-filigree filigree-epic"></span><span class="frame-gem gem-epic-top"></span><span class="frame-gem gem-epic-bl"></span><span class="frame-gem gem-epic-br"></span>`;
      }
      if (rarity === 'legendary') {
        return `<span class="frame-filigree filigree-legendary"></span><span class="frame-gem gem-leg-crown"></span><span class="frame-gem gem-leg-tl"></span><span class="frame-gem gem-leg-tr"></span><span class="frame-gem gem-leg-bl"></span><span class="frame-gem gem-leg-br"></span>`;
      }
      return '';
    }

    _renderInspector() {
      const el = document.getElementById('inspector-body');
      if (!this.inspectedItem) {
        el.innerHTML = `<div class="inspector-empty">悬停或点击任意卡牌、场上单位、战线地形或英雄查看详细规则与数值。</div>`;
        return;
      }

      const { kind, data } = this.inspectedItem;
      if (kind === 'card') {
        const def = CARDS[data.cardId];
        const cost = this.engine.getCardCost(data);
        const rarity = RARITIES[def.rarity];
        const kwHtml = (def.keywords || [])
          .map((k) => `<div class="insp-kw"><strong>【${KEYWORDS[k].name}】</strong>${KEYWORDS[k].desc}</div>`)
          .join('');
        const artBanner = def.image ? `<div class="insp-art-banner" style="background-image:url('${def.image}')"></div>` : '';
        el.innerHTML = `
          ${artBanner}
          <div class="insp-title">${def.icon} ${def.name} <span style="color:${rarity.color}">[${rarity.name}]</span></div>
          <div class="insp-sub">消耗：${this._formatCostText(cost.reserves, cost.mana)}${
          def.type !== 'spell' ? ` ｜ 三维 ${def.hp}/${def.atk}/${def.range} ｜ 移${def.moveRange}` : ''
        }</div>
          <div class="insp-desc">${def.desc}</div>
          ${def.terrainTag ? `<div class="insp-kw"><strong>【地形标签】</strong>${def.terrainTag.label}</div>` : ''}
          ${kwHtml}
        `;
      } else if (kind === 'unit') {
        const u = data;
        const def = CARDS[u.cardId];
        const kwHtml = u.keywords
          .map((k) => `<div class="insp-kw"><strong>【${KEYWORDS[k].name}】</strong>${KEYWORDS[k].desc}</div>`)
          .join('');
        const stateTags = [];
        if (u.buildTime > 0) stateTags.push(`🏗️ 修建中（剩 ${u.buildTime} 回合）`);
        if (u.fatigued) stateTags.push('⏳ 部署疲惫');
        if (u.actedThisTurn) stateTags.push('✅ 已行动');
        if (u.keywords.includes('impact')) stateTags.push(u.impactUsed ? '🐴 冲击已用' : '🐴 冲击就绪');
        if (u.terrainTag) {
          stateTags.push(`${u.terrainActive ? '🌿 地形激活' : '⚪ 地形未激活'}（${u.terrainTag.label}）`);
        }
        const artBanner = def && def.image ? `<div class="insp-art-banner" style="background-image:url('${def.image}')"></div>` : '';

        el.innerHTML = `
          ${artBanner}
          <div class="insp-title">${u.icon} ${u.name} <span class="insp-owner-${u.owner}">${u.owner === 'player' ? '我方' : '敌方'}</span></div>
          <div class="insp-sub">${LANE_NAMES[u.row]}（左起第 ${u.col + 1} 位）｜ 移 ${u.moveRange}</div>
          <div class="insp-stats-box">
            <span>${FI.svg('hp', 'fi-xs')} 生命：<strong>${u.hp}/${u.effectiveMaxHp}</strong></span>
            <span>${FI.svg('atk', 'fi-xs')} 攻击：<strong>${u.effectiveAtk}</strong> (基${u.baseAtk}${u.permAtk ? ` 永${u.permAtk > 0 ? '+' : ''}${u.permAtk}` : ''}${u.auraAtk ? ` 环+${u.auraAtk}` : ''})</span>
            <span>${FI.svg('range', 'fi-xs')} 射程：<strong>${u.effectiveRange}</strong></span>
          </div>
          ${stateTags.length ? `<div class="insp-states">${stateTags.join(' ｜ ')}</div>` : ''}
          ${kwHtml}
        `;
      } else if (kind === 'hero') {
        const h = HEROES[data.heroId];
        el.innerHTML = `
          <div class="insp-title">${h.icon} ${h.name} · ${h.title}</div>
          <div class="insp-sub">${FI.svg('hp', 'fi-xs')} ${data.hp}/${data.maxHp} ｜ ${FI.svg('reserves', 'fi-xs')} ${data.reserves}/20 ｜ ${FI.svg('mana', 'fi-xs')} ${data.mana}/5</div>
          <div class="insp-kw"><strong>[主动] ${h.active.name}</strong>（${this._formatCostText(h.active.reserves, h.active.mana)} · CD ${h.active.cooldown}，当前CD ${data.heroCooldown}）：${h.active.desc}</div>
          <div class="insp-kw"><strong>[被动] ${h.passive.name}</strong>：${h.passive.desc}</div>
        `;
      } else if (kind === 'lane') {
        const t = TERRAINS[data.currentTerrain];
        const base = TERRAINS[data.baseTerrain];
        el.innerHTML = `
          <div class="insp-title">${t.icon} ${LANE_NAMES[data.row]} · ${t.name}</div>
          <div class="insp-sub">${t.tier}类地形 ｜ 开局永久基座：<strong>${base.name}</strong></div>
          <div class="insp-desc">${t.desc}</div>
        `;
      }
    }

    _renderLogs() {
      const html = this.engine.logs
        .slice(-60)
        .map((l) => `<div class="log-entry log-${l.type}"><span class="log-round">R${l.round}</span> ${l.msg}</div>`)
        .join('');
      const logEl = document.getElementById('battle-log');
      logEl.innerHTML = html;
      logEl.scrollTop = logEl.scrollHeight;

      const mobLog = document.getElementById('mobile-log-mirror');
      if (mobLog) {
        mobLog.innerHTML = html;
        mobLog.scrollTop = mobLog.scrollHeight;
      }
    }

    _renderGraveyardModal() {
      const body = document.getElementById('graveyard-list');
      const total = this.engine.sharedGraveyard.length;
      document.getElementById('graveyard-subtitle').textContent = `当前公共墓地共 ${total} 张阵亡卡牌（上方最新，死灵法师【亡者归来】优先回收最上方 2 张）`;

      if (total === 0) {
        body.innerHTML = `<div class="empty-grave">公共墓地目前空空如也。</div>`;
        return;
      }

      body.innerHTML = '';
      this.engine.sharedGraveyard
        .slice()
        .reverse()
        .forEach((cardInst, idx) => {
          const wrap = document.createElement('div');
          wrap.className = 'grave-item-wrap';
          if (idx < 2) {
            const badge = document.createElement('div');
            badge.className = 'grave-top-badge';
            badge.textContent = `墓地上方 #${idx + 1}`;
            wrap.appendChild(badge);
          }
          wrap.appendChild(this._buildCardElement(cardInst, { compact: true }));
          body.appendChild(wrap);
        });
    }

    _formatCostText(res, mana) {
      const parts = [];
      if (res > 0) parts.push(`${res}预备兵`);
      if (mana > 0) parts.push(`${mana}魔力`);
      return parts.length ? parts.join('+') : '0费';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.gameUI = new GameUI();
  });
})();
