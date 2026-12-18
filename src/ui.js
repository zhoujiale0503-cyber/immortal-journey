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
  const I18N = window.GameI18N;
  const BULLETIN_VERSION = 'v1.0.0';
  const BULLETIN_DISMISS_KEY = 'immortal_journey_bulletin_dismissed_ver';
  const HOME_BG_STORAGE_KEY = 'immortal_journey_home_bg_v1';
  const HOME_BACKGROUNDS = [
    { id: 'archmage', zh: '雷电法尊', en: 'Archmage Storm', src: 'assets/home-keyart.jpg' },
    { id: 'orcs', zh: '兽人军团', en: 'Orc Legion', src: 'assets/home-bg-orcs.jpg' },
    { id: 'imperial_march', zh: '帝国行军', en: 'Imperial March', src: 'assets/home-bg-imperial-march.jpg' },
    { id: 'cavalry', zh: '铁骑冲锋', en: 'Cavalry Charge', src: 'assets/home-bg-cavalry.jpg' },
    { id: 'citadel', zh: '巨岩王城', en: 'Colossal Citadel', src: 'assets/home-bg-citadel.jpg' },
    { id: 'elf_march', zh: '精灵行军', en: 'Elven March', src: 'assets/home-bg-elf-march.jpg' },
    { id: 'elf_archers', zh: '精灵齐射', en: 'Elven Volley', src: 'assets/home-bg-elf-archers.jpg' },
    { id: 'peaks', zh: '雪峰圣境', en: 'Twilight Peaks', src: 'assets/home-bg-landscape-peaks.jpg' },
    { id: 'vale', zh: '翡翠古林', en: 'Emerald Vale', src: 'assets/home-bg-landscape-vale.jpg' }
  ];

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
      this.vfx = window.GameVFX ? new window.GameVFX.VFXController(this) : null;
      this.intro = window.GameIntro
        ? new window.GameIntro.IntroPlayer({ onComplete: () => this._onIntroComplete() })
        : null;
      this._introBootChecked = false;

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
      this._bulletinAutoShownOnce = false;

      FI.hydrateStaticIcons();
      if (I18N) I18N.applyDOM(document);
      this._applyPreferences();
      this._bindHomeControls();
      this._initHomeBackgrounds();
      this._bindGameControls();
      this._bindGlobalButtonAudio();
      this._bindDragAndAimSystem();
      this._bindShortcutsAndFullscreen();
      this._syncSettingsUI();
      this._refreshProfileBadge();
      this._registerPWA();
      window.addEventListener('ij-lang-changed', () => {
        this._syncSettingsUI();
        this._refreshProfileBadge();
        const isOpen = (id) => {
          const el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        };
        if (isOpen('setup-modal')) this._renderSetupModal();
        if (isOpen('rules-modal')) renderRulebookInto(document.getElementById('rules-content'), 'turns');
        if (isOpen('deck-modal')) renderDeckViewerInto(document.getElementById('deck-viewer-content'), 'all');
        if (isOpen('deckbuilder-modal') && window.GameDeckBuilder) {
          window.GameDeckBuilder.renderBuilderInto(document.getElementById('deckbuilder-content'));
        }
        if (isOpen('profile-modal')) this._openProfileModal();
        this._renderBgDrawer();
        if (this.engine && !document.getElementById('game-screen').classList.contains('hidden')) {
          this.render();
        }
      });
      window.addEventListener('ij-deck-saved', () => {
        const setupModal = document.getElementById('setup-modal');
        if (setupModal && !setupModal.classList.contains('hidden')) this._renderSetupModal();
      });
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

    _defaultSettings() {
      return {
        animSpeed: 'medium',
        cardSize: 'normal',
        tableTheme: 'tavern',
        embers: true,
        bannerAnim: true,
        bulletinAuto: true,
        aimArrow: true,
        reducedMotion: false,
        bgmEnabled: true,
        sfxEnabled: true,
        bgmVol: 42,
        sfxVol: 78
      };
    }

    _loadSettings() {
      const defs = this._defaultSettings();
      try {
        const raw = localStorage.getItem('immortal_journey_settings_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              ...defs,
              ...parsed,
              animSpeed: ['slow', 'medium', 'fast'].includes(parsed.animSpeed) ? parsed.animSpeed : defs.animSpeed,
              cardSize: ['normal', 'large', 'huge'].includes(parsed.cardSize) ? parsed.cardSize : defs.cardSize,
              tableTheme: ['tavern', 'council', 'stone'].includes(parsed.tableTheme) ? parsed.tableTheme : defs.tableTheme,
              bgmVol: Number.isFinite(Number(parsed.bgmVol)) ? Math.max(0, Math.min(100, Number(parsed.bgmVol))) : defs.bgmVol,
              sfxVol: Number.isFinite(Number(parsed.sfxVol)) ? Math.max(0, Math.min(100, Number(parsed.sfxVol))) : defs.sfxVol
            };
          }
        }
      } catch (_) {}
      return defs;
    }

    _applyPreferences() {
      document.body.dataset.cardScale = this.settings.cardSize || 'normal';
      document.body.dataset.tableTheme = this.settings.tableTheme || 'tavern';
      document.body.classList.toggle('no-embers', !this.settings.embers);
      document.body.classList.toggle('no-banner-anim', !this.settings.bannerAnim);
      document.body.classList.toggle('reduced-motion', !!this.settings.reducedMotion);
      Audio.setBgmEnabled(this.settings.bgmEnabled !== false);
      Audio.setSfxEnabled(this.settings.sfxEnabled !== false);
      if (Audio.setBgmVolume) Audio.setBgmVolume((this.settings.bgmVol ?? 42) / 100);
      if (Audio.setSfxVolume) Audio.setSfxVolume((this.settings.sfxVol ?? 78) / 100);
    }

    _isBulletinDismissed() {
      try {
        return localStorage.getItem(BULLETIN_DISMISS_KEY) === BULLETIN_VERSION;
      } catch (_) {
        return false;
      }
    }

    _setBulletinDismissed(dismiss) {
      try {
        if (dismiss) localStorage.setItem(BULLETIN_DISMISS_KEY, BULLETIN_VERSION);
        else localStorage.removeItem(BULLETIN_DISMISS_KEY);
      } catch (_) {}
    }

    _toggleFullscreen() {
      const doc = document;
      const el = document.documentElement;
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) req.call(el).catch(() => {});
      } else {
        const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (exit) exit.call(doc).catch(() => {});
      }
    }

    _bindShortcutsAndFullscreen() {
      const onFsChange = () => {
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        document.body.classList.toggle('is-fullscreen', isFs);
        this._syncSettingsUI();
      };
      document.addEventListener('fullscreenchange', onFsChange);
      document.addEventListener('webkitfullscreenchange', onFsChange);

      document.addEventListener('keydown', (ev) => {
        const tag = (ev.target && ev.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const k = (ev.key || '').toLowerCase();
        if (k === 'f') {
          this._toggleFullscreen();
        } else if (k === 'm') {
          this.settings.bgmEnabled = !Audio.bgmEnabled;
          Audio.setBgmEnabled(this.settings.bgmEnabled);
          this._saveSettings();
          this._syncSettingsUI();
        } else if (k === 'escape') {
          const modals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
          if (modals.length > 0) {
            const top = modals[modals.length - 1];
            if (top.id !== 'mulligan-modal') this._hideModal(top.id);
          } else if (this.selectedCardUid || this.selectedUnit || this.mode !== 'idle') {
            this._clearSelection();
            this.renderAll();
          } else {
            this._setBulletinOpen(false);
          }
        } else if (k === 'e') {
          const endBtn = document.getElementById('btn-end-turn');
          const gameOpen = !document.getElementById('game-screen').classList.contains('hidden');
          const hasModal = document.querySelectorAll('.modal-backdrop:not(.hidden)').length > 0;
          if (gameOpen && !hasModal && endBtn && !endBtn.disabled) endBtn.click();
        }
      });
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
      const home = document.getElementById('home-screen');
      home.classList.remove('hidden');
      document.getElementById('game-screen').classList.add('hidden');
      this._hideModal('gameover-modal');

      // 首次启动先播放史诗开场动画，播完或跳过后再展旗 + 弹出战报
      if (this.intro && !this._introBootChecked) {
        this._introBootChecked = true;
        if (!this.intro.hasSeen()) {
          this._setBulletinOpen(false);
          this.intro.start({ manual: false });
          return;
        }
      }

      this._revealHomeHall();
    }

    _onIntroComplete() {
      this._revealHomeHall();
    }

    _revealHomeHall() {
      const home = document.getElementById('home-screen');
      home.classList.remove('hidden');
      // 每次回到主界面重新触发古罗马战旗向下滚展动画（受设置控制）
      home.classList.remove('banner-unrolling');
      if (this.settings.bannerAnim) {
        void home.offsetWidth;
        home.classList.add('banner-unrolling');
      }
      const dontShowBox = document.getElementById('bulletin-dont-show');
      if (dontShowBox) dontShowBox.checked = this._isBulletinDismissed();
      const shouldAutoPopup =
        !this._bulletinAutoShownOnce && this.settings.bulletinAuto && !this._isBulletinDismissed();
      this._setBulletinOpen(false);
      if (shouldAutoPopup) {
        this._bulletinAutoShownOnce = true;
        setTimeout(() => {
          if (!home.classList.contains('hidden')) this._setBulletinOpen(true);
        }, this.settings.bannerAnim ? 980 : 120);
      }
      Audio.setBgmMode('lobby');
    }

    _setBulletinOpen(open) {
      const board = document.getElementById('home-bulletin-board');
      const backdrop = document.getElementById('bulletin-backdrop');
      const toggle = document.getElementById('bulletin-toggle-btn');
      if (open) this._setBgDrawerOpen(false);
      if (!board) return;
      board.classList.toggle('is-collapsed', !open);
      board.setAttribute('aria-hidden', open ? 'false' : 'true');
      const bgOpen = (() => {
        const d = document.getElementById('home-bg-drawer');
        return d && !d.classList.contains('is-collapsed');
      })();
      if (backdrop) backdrop.classList.toggle('hidden', !open && !bgOpen);
      if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    _setBgDrawerOpen(open) {
      const drawer = document.getElementById('home-bg-drawer');
      const backdrop = document.getElementById('bulletin-backdrop');
      const toggle = document.getElementById('bg-toggle-btn');
      if (!drawer) return;
      if (open) {
        const board = document.getElementById('home-bulletin-board');
        if (board) {
          board.classList.add('is-collapsed');
          board.setAttribute('aria-hidden', 'true');
        }
        const bt = document.getElementById('bulletin-toggle-btn');
        if (bt) bt.setAttribute('aria-expanded', 'false');
      }
      drawer.classList.toggle('is-collapsed', !open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      const bulOpen = (() => {
        const b = document.getElementById('home-bulletin-board');
        return b && !b.classList.contains('is-collapsed');
      })();
      if (backdrop) backdrop.classList.toggle('hidden', !open && !bulOpen);
      if (open) this._renderBgDrawer();
    }

    _initHomeBackgrounds() {
      let saved = { bgId: 'archmage', auto: false };
      try {
        const raw = localStorage.getItem(HOME_BG_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && HOME_BACKGROUNDS.some((b) => b.id === parsed.bgId)) {
            saved.bgId = parsed.bgId;
          }
          if (parsed && typeof parsed.auto === 'boolean') saved.auto = parsed.auto;
        }
      } catch (_) {}
      this._homeBgState = { bgId: saved.bgId, auto: saved.auto, activeLayer: 'a' };
      this._homeBgTimer = null;

      const cur = HOME_BACKGROUNDS.find((b) => b.id === this._homeBgState.bgId) || HOME_BACKGROUNDS[0];
      const layerA = document.getElementById('home-bg-a');
      const layerB = document.getElementById('home-bg-b');
      if (layerA) {
        layerA.style.backgroundImage = `url('${cur.src}')`;
        layerA.classList.add('active');
      }
      if (layerB) layerB.classList.remove('active');

      const toggleBtn = document.getElementById('bg-toggle-btn');
      const closeBtn = document.getElementById('bg-drawer-close');
      const prevBtn = document.getElementById('bg-btn-prev');
      const nextBtn = document.getElementById('bg-btn-next');
      const autoBtn = document.getElementById('bg-btn-auto');

      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          const d = document.getElementById('home-bg-drawer');
          this._setBgDrawerOpen(d ? d.classList.contains('is-collapsed') : true);
        });
      }
      if (closeBtn) closeBtn.addEventListener('click', () => this._setBgDrawerOpen(false));
      if (prevBtn) prevBtn.addEventListener('click', () => this._stepHomeBg(-1));
      if (nextBtn) nextBtn.addEventListener('click', () => this._stepHomeBg(1));
      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          this._homeBgState.auto = !this._homeBgState.auto;
          this._saveHomeBgState();
          this._syncHomeBgTimer();
          this._renderBgDrawer();
        });
      }

      this._syncHomeBgTimer();
      this._renderBgDrawer();
    }

    _saveHomeBgState() {
      try {
        localStorage.setItem(HOME_BG_STORAGE_KEY, JSON.stringify({
          bgId: this._homeBgState.bgId,
          auto: this._homeBgState.auto
        }));
      } catch (_) {}
    }

    _syncHomeBgTimer() {
      if (this._homeBgTimer) {
        clearInterval(this._homeBgTimer);
        this._homeBgTimer = null;
      }
      const dot = document.getElementById('bg-auto-dot');
      if (dot) dot.classList.toggle('hidden', !this._homeBgState.auto);
      if (this._homeBgState.auto) {
        this._homeBgTimer = setInterval(() => {
          const home = document.getElementById('home-screen');
          if (home && !home.classList.contains('hidden')) {
            this._stepHomeBg(1);
          }
        }, 12000);
      }
    }

    _stepHomeBg(delta) {
      const idx = Math.max(0, HOME_BACKGROUNDS.findIndex((b) => b.id === this._homeBgState.bgId));
      const next = HOME_BACKGROUNDS[(idx + delta + HOME_BACKGROUNDS.length) % HOME_BACKGROUNDS.length];
      this._setHomeBg(next.id);
    }

    _setHomeBg(bgId) {
      const target = HOME_BACKGROUNDS.find((b) => b.id === bgId);
      if (!target || !this._homeBgState) return;
      this._homeBgState.bgId = target.id;
      this._saveHomeBgState();
      this._renderBgDrawer();

      const layerA = document.getElementById('home-bg-a');
      const layerB = document.getElementById('home-bg-b');
      if (!layerA || !layerB) return;

      const incoming = this._homeBgState.activeLayer === 'a' ? layerB : layerA;
      const outgoing = this._homeBgState.activeLayer === 'a' ? layerA : layerB;
      const nextLayerKey = this._homeBgState.activeLayer === 'a' ? 'b' : 'a';

      const applySwap = () => {
        incoming.style.backgroundImage = `url('${target.src}')`;
        incoming.classList.add('active');
        outgoing.classList.remove('active');
        this._homeBgState.activeLayer = nextLayerKey;
      };

      const img = new Image();
      img.onload = applySwap;
      img.onerror = applySwap;
      img.src = target.src;
    }

    _renderBgDrawer() {
      if (!this._homeBgState) return;
      const grid = document.getElementById('bg-thumb-grid');
      const autoBtn = document.getElementById('bg-btn-auto');
      const autoLbl = document.getElementById('bg-btn-auto-label');
      const en = I18N && I18N.isEn();

      if (autoBtn) autoBtn.classList.toggle('is-on', this._homeBgState.auto);
      if (autoLbl) {
        autoLbl.textContent = I18N
          ? I18N.t(this._homeBgState.auto ? 'bgAutoOn' : 'bgAutoOff')
          : this._homeBgState.auto ? '自动轮换: 开' : '自动轮换: 关';
      }
      const dot = document.getElementById('bg-auto-dot');
      if (dot) dot.classList.toggle('hidden', !this._homeBgState.auto);

      if (!grid) return;
      grid.innerHTML = '';
      HOME_BACKGROUNDS.forEach((bg) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `bg-thumb-card ${this._homeBgState.bgId === bg.id ? 'active' : ''}`;
        btn.style.backgroundImage = `url('${bg.src}')`;
        btn.innerHTML = `<span class="bg-thumb-label">${en ? bg.en : bg.zh}</span>`;
        btn.addEventListener('click', () => {
          this._setHomeBg(bg.id);
        });
        grid.appendChild(btn);
      });
    }

    showGameView() {
      document.getElementById('home-screen').classList.add('hidden');
      document.getElementById('game-screen').classList.remove('hidden');
      Audio.setBgmMode('battle-normal');
    }

    // =========================================================================
    // 主界面事件绑定（古罗马战旗菜单、可折叠火漆皇家战报、右上角指挥官与音乐）
    // =========================================================================
    _bindHomeControls() {
      // 右下角「皇家战报」折叠卷轴开关
      const bulToggle = document.getElementById('bulletin-toggle-btn');
      const bulClose = document.getElementById('bulletin-close-btn');
      const bulBackdrop = document.getElementById('bulletin-backdrop');
      if (bulToggle) {
        bulToggle.addEventListener('click', () => {
          const board = document.getElementById('home-bulletin-board');
          const willOpen = board ? board.classList.contains('is-collapsed') : true;
          this._setBulletinOpen(willOpen);
        });
      }
      if (bulClose) bulClose.addEventListener('click', () => this._setBulletinOpen(false));
      if (bulBackdrop) {
        bulBackdrop.addEventListener('click', () => {
          this._setBulletinOpen(false);
          this._setBgDrawerOpen(false);
        });
      }
      const dontShowBox = document.getElementById('bulletin-dont-show');
      if (dontShowBox) {
        dontShowBox.addEventListener('change', () => {
          this._setBulletinDismissed(dontShowBox.checked);
          this._syncSettingsUI();
        });
      }

      // 语言切换（右上角 & 局内 & 设置内共用）
      const toggleLang = () => {
        if (!I18N) return;
        I18N.setLang(I18N.isEn() ? 'zh' : 'en');
      };
      const homeLang = document.getElementById('home-btn-lang');
      const gameLang = document.getElementById('btn-lang-ingame');
      if (homeLang) homeLang.addEventListener('click', toggleLang);
      if (gameLang) gameLang.addEventListener('click', toggleLang);

      // 全屏按钮（大厅 & 局内 & 设置内共用）
      ['home-btn-fs', 'btn-fs-ingame', 'setting-toggle-fs'].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => this._toggleFullscreen());
      });

      // 右下角「酒馆」预留入口
      const introBtn = document.getElementById('home-btn-intro');
      if (introBtn && this.intro) {
        introBtn.addEventListener('click', () => {
          this._setBulletinOpen(false);
          this._setBgDrawerOpen(false);
          this.intro.start({ manual: true });
        });
      }

      const tavernBtn = document.getElementById('home-btn-tavern');
      if (tavernBtn) {
        tavernBtn.addEventListener('click', () => {
          this._setBulletinOpen(false);
          this._setBgDrawerOpen(false);
          this._showModal('tavern-modal');
        });
      }

      // 公告栏标签切换
      document.querySelectorAll('.bulletin-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const id = tab.dataset.btab;
          document.querySelectorAll('.bulletin-tab').forEach((t) => t.classList.toggle('active', t === tab));
          document.querySelectorAll('.bulletin-pane').forEach((p) => p.classList.toggle('active', p.id === `btab-${id}`));
        });
      });

      // 战旗主按钮：开始对战
      document.getElementById('home-btn-play').addEventListener('click', () => {
        this._renderSetupModal();
        this._showModal('setup-modal');
      });

      // 新手教程入口（战旗菜单 & 设置内按钮）
      const startTut = () => {
        this._hideModal('settings-modal');
        this.tutorial.start();
      };
      document.getElementById('home-btn-tutorial').addEventListener('click', startTut);
      const tutCta = document.getElementById('home-btn-tutorial-cta');
      if (tutCta) tutCta.addEventListener('click', startTut);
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
        this.settings.bgmEnabled = !Audio.bgmEnabled;
        Audio.setBgmEnabled(this.settings.bgmEnabled);
        this._saveSettings();
        this._syncSettingsUI();
      };
      document.getElementById('home-btn-bgm').addEventListener('click', toggleBgm);
      document.getElementById('btn-bgm-ingame').addEventListener('click', toggleBgm);
      document.getElementById('setting-toggle-bgm').addEventListener('click', toggleBgm);

      document.getElementById('setting-toggle-sfx').addEventListener('click', () => {
        this.settings.sfxEnabled = !Audio.sfxEnabled;
        Audio.setSfxEnabled(this.settings.sfxEnabled);
        this._saveSettings();
        this._syncSettingsUI();
      });

      // 设置四分页切换
      document.querySelectorAll('.settings-tabs .rb-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const id = tab.dataset.stab;
          document.querySelectorAll('.settings-tabs .rb-tab').forEach((t) => t.classList.toggle('active', t === tab));
          document.querySelectorAll('.settings-pane').forEach((p) => p.classList.toggle('active', p.id === `stab-${id}`));
        });
      });

      document.querySelectorAll('#setting-lang-group .speed-seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (I18N && btn.dataset.lang) I18N.setLang(btn.dataset.lang);
        });
      });

      document.querySelectorAll('#setting-cardsize-group .speed-seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sz = btn.dataset.cardsize;
          if (['normal', 'large', 'huge'].includes(sz)) {
            this.settings.cardSize = sz;
            this._saveSettings();
            this._applyPreferences();
            this._syncSettingsUI();
          }
        });
      });

      document.querySelectorAll('#setting-table-group .speed-seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const th = btn.dataset.table;
          if (['tavern', 'council', 'stone'].includes(th)) {
            this.settings.tableTheme = th;
            this._saveSettings();
            this._applyPreferences();
            this._syncSettingsUI();
          }
        });
      });

      const bindBoolSetting = (id, key) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', () => {
          this.settings[key] = !this.settings[key];
          if (key === 'bulletinAuto' && this.settings[key]) {
            this._setBulletinDismissed(false);
          }
          this._saveSettings();
          this._applyPreferences();
          this._syncSettingsUI();
        });
      };
      bindBoolSetting('setting-toggle-embers', 'embers');
      bindBoolSetting('setting-toggle-banner-anim', 'bannerAnim');
      bindBoolSetting('setting-toggle-bulletin-auto', 'bulletinAuto');
      bindBoolSetting('setting-toggle-aim', 'aimArrow');
      bindBoolSetting('setting-toggle-motion', 'reducedMotion');

      const bgmVol = document.getElementById('setting-bgm-vol');
      if (bgmVol) {
        bgmVol.addEventListener('input', () => {
          this.settings.bgmVol = Number(bgmVol.value);
          if (Audio.setBgmVolume) Audio.setBgmVolume(this.settings.bgmVol / 100);
          document.getElementById('setting-bgm-vol-val').textContent = `${this.settings.bgmVol}%`;
          this._saveSettings();
        });
      }
      const sfxVol = document.getElementById('setting-sfx-vol');
      if (sfxVol) {
        sfxVol.addEventListener('input', () => {
          this.settings.sfxVol = Number(sfxVol.value);
          if (Audio.setSfxVolume) Audio.setSfxVolume(this.settings.sfxVol / 100);
          document.getElementById('setting-sfx-vol-val').textContent = `${this.settings.sfxVol}%`;
          this._saveSettings();
        });
      }

      const replayIntroBtn = document.getElementById('setting-replay-intro');
      if (replayIntroBtn && this.intro) {
        replayIntroBtn.addEventListener('click', () => {
          this._hideModal('settings-modal');
          this._setBulletinOpen(false);
          this._setBgDrawerOpen(false);
          this.intro.start({ manual: true });
        });
      }

      const openBulBtn = document.getElementById('setting-open-bulletin');
      if (openBulBtn) {
        openBulBtn.addEventListener('click', () => {
          this._hideModal('settings-modal');
          this.showHomeView();
          this._setBulletinOpen(true);
        });
      }

      const resetBtn = document.getElementById('setting-reset-all');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          this.settings = this._defaultSettings();
          this._setBulletinDismissed(false);
          this._saveSettings();
          this._applyPreferences();
          if (I18N) I18N.setLang('zh');
          this._syncSettingsUI();
        });
      }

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
      const tr = (k, fb) => (I18N ? I18N.t(k, fb) : fb);
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      const onTxt = tr('enabledText', '已开启');
      const offTxt = tr('disabledText', '已关闭');
      const bgmLabel = Audio.bgmEnabled ? tr('musicOn', '音乐: 开') : tr('musicOff', '音乐: 关');
      const bgmTrack = Audio.getBgmLabel ? Audio.getBgmLabel() : '';
      const bgmHtml = `${FI.svg('music', 'fi-xs')} ${bgmTrack && Audio.bgmEnabled ? bgmTrack : bgmLabel}`;
      const hb = document.getElementById('home-btn-bgm');
      const gb = document.getElementById('btn-bgm-ingame');
      if (hb) {
        hb.innerHTML = FI.svg('music', 'fi-sm');
        hb.classList.toggle('is-muted', !Audio.bgmEnabled);
        hb.title = bgmLabel;
      }
      if (gb) gb.innerHTML = bgmHtml;

      const langTxt = tr('langBtnText', 'EN');
      const langTitle = tr('langBtnTitle', 'Switch Language');
      ['home-btn-lang', 'btn-lang-ingame'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.textContent = langTxt;
          el.title = langTitle;
        }
      });

      const fsIcon = FI.svg(isFs ? 'exitscreen' : 'fullscreen', 'fi-sm');
      const fsLabel = tr(isFs ? 'fullscreenExit' : 'fullscreenEnter', isFs ? '退出全屏' : '全屏');
      const hfs = document.getElementById('home-btn-fs');
      const gfs = document.getElementById('btn-fs-ingame');
      const sfs = document.getElementById('setting-toggle-fs');
      if (hfs) { hfs.innerHTML = fsIcon; hfs.title = fsLabel; }
      if (gfs) { gfs.innerHTML = FI.svg(isFs ? 'exitscreen' : 'fullscreen', 'fi-xs'); gfs.title = fsLabel; }
      if (sfs) sfs.innerHTML = `${FI.svg(isFs ? 'exitscreen' : 'fullscreen', 'fi-xs')} ${fsLabel}`;

      document.getElementById('setting-toggle-bgm').innerHTML = `${FI.svg('music', 'fi-xs')} ${Audio.bgmEnabled ? onTxt : offTxt}`;
      document.getElementById('setting-toggle-sfx').innerHTML = `${FI.svg('volume', 'fi-xs')} ${Audio.sfxEnabled ? onTxt : offTxt}`;

      const bgmVolEl = document.getElementById('setting-bgm-vol');
      const bgmValEl = document.getElementById('setting-bgm-vol-val');
      if (bgmVolEl) bgmVolEl.value = String(this.settings.bgmVol ?? 42);
      if (bgmValEl) bgmValEl.textContent = `${this.settings.bgmVol ?? 42}%`;

      const sfxVolEl = document.getElementById('setting-sfx-vol');
      const sfxValEl = document.getElementById('setting-sfx-vol-val');
      if (sfxVolEl) sfxVolEl.value = String(this.settings.sfxVol ?? 78);
      if (sfxValEl) sfxValEl.textContent = `${this.settings.sfxVol ?? 78}%`;

      const setTxt = (id, on) => {
        const el = document.getElementById(id);
        if (el) el.textContent = on ? onTxt : offTxt;
      };
      setTxt('setting-toggle-embers', this.settings.embers);
      setTxt('setting-toggle-banner-anim', this.settings.bannerAnim);
      setTxt('setting-toggle-bulletin-auto', this.settings.bulletinAuto && !this._isBulletinDismissed());
      setTxt('setting-toggle-aim', this.settings.aimArrow);
      setTxt('setting-toggle-motion', this.settings.reducedMotion);

      const curLang = I18N ? I18N.getLang() : 'zh';
      document.querySelectorAll('#setting-lang-group .speed-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.lang === curLang);
      });
      document.querySelectorAll('#setting-cardsize-group .speed-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.cardsize === this.settings.cardSize);
      });
      document.querySelectorAll('#setting-table-group .speed-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.table === (this.settings.tableTheme || 'tavern'));
      });
      document.querySelectorAll('#setting-speed-group .speed-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.speed === this.settings.animSpeed);
      });
      const dontShowBox = document.getElementById('bulletin-dont-show');
      if (dontShowBox) dontShowBox.checked = this._isBulletinDismissed();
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
      const en = I18N && I18N.isEn();
      const deckRow = document.getElementById('setup-deck-slots');
      if (deckRow && window.GameDeckBuilder && window.GameDeckBuilder.getSlotsSummary) {
        const sum = window.GameDeckBuilder.getSlotsSummary();
        deckRow.innerHTML = '';
        sum.slots.forEach((s) => {
          const h = HEROES[s.heroId] || HEROES.paladin;
          const hName = I18N ? I18N.heroName(h) : h.name;
          const hAct = I18N ? I18N.heroActive(h) : h.active;
          const card = document.createElement('div');
          card.className = `setup-deck-hero-card ${sum.activeSlot === s.idx ? 'selected' : ''}`;
          card.style.setProperty('--hero-accent', h.accent);
          card.innerHTML = `
            <div class="sdhc-portrait" style="background-image:url('${h.portrait || ''}')"></div>
            <div class="sdhc-info">
              <div class="sdhc-slot">${en ? `Slot ${s.idx + 1}` : `槽位 ${s.idx + 1}`}</div>
              <div class="sdhc-deck-name">${s.name}</div>
              <div class="sdhc-hero">${hName} · <small>${hAct.name}</small></div>
            </div>
            <button type="button" class="sdhc-edit-btn" title="${en ? 'Edit deck & hero' : '编辑卡组与英雄'}">${FI.svg('builder', 'fi-xs')}</button>
          `;
          card.addEventListener('click', (ev) => {
            if (ev.target.closest('.sdhc-edit-btn')) {
              window.GameDeckBuilder.setActiveSlot(s.idx);
              window.GameDeckBuilder.renderBuilderInto(document.getElementById('deckbuilder-content'), { initialSlot: s.idx });
              this._showModal('deckbuilder-modal');
              return;
            }
            window.GameDeckBuilder.setActiveSlot(s.idx);
            this._renderSetupModal();
          });
          deckRow.appendChild(card);
        });
      }

      const diffRow = document.getElementById('setup-ai-difficulty');
      const diffDesc = document.getElementById('setup-ai-diff-desc');
      if (diffRow && AI_DIFFICULTIES) {
        diffRow.innerHTML = '';
        for (const key of ['knight', 'baron', 'count', 'duke', 'emperor']) {
          const d = I18N ? I18N.diffInfo(key) : AI_DIFFICULTIES[key];
          const rawD = AI_DIFFICULTIES[key];
          const btn = document.createElement('button');
          btn.className = `diff-btn diff-${key} ${this.setup.aiDifficulty === key ? 'selected' : ''}`;
          btn.innerHTML = `<span class="diff-badge">${FI.svg(rawD.iconKey || 'shield', 'fi-xs')} ${d.name}</span><span class="diff-tier">${d.tierLabel}</span>`;
          btn.addEventListener('click', () => {
            this.setup.aiDifficulty = key;
            this._renderSetupModal();
          });
          diffRow.appendChild(btn);
        }
        const cur = I18N ? I18N.diffInfo(this.setup.aiDifficulty) : getDifficultyProfile(this.setup.aiDifficulty);
        if (diffDesc) diffDesc.textContent = `${cur.name} (${cur.tierLabel}): ${cur.desc}`;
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

      // 我方英雄从当前出战卡组槽位读取；单机 AI 英雄完全随机，AI 卡组从 3 套默认预设中随机抽取
      const activeDeck = window.GameDeckBuilder ? window.GameDeckBuilder.getActiveDeckInfo() : null;
      const chosenPlayerHero = (activeDeck && HEROES[activeDeck.heroId]) ? activeDeck.heroId : 'paladin';

      const heroIds = Object.keys(HEROES);
      const chosenAiHero = heroIds[Math.floor(Math.random() * heroIds.length)];

      let chosenAiDeckList = null;
      let chosenAiDeckName = '';
      if (window.GameDeckBuilder && window.GameDeckBuilder.getPresetDecks) {
        const presets = window.GameDeckBuilder.getPresetDecks();
        const pick = presets[Math.floor(Math.random() * presets.length)];
        if (pick) {
          chosenAiDeckList = pick.list;
          chosenAiDeckName = I18N && I18N.isEn() ? pick.nameEn : pick.name;
        }
      }

      this.setup.playerHero = chosenPlayerHero;
      this.setup.aiHero = chosenAiHero;

      this.engine = new Engine({
        playerHero: chosenPlayerHero,
        aiHero: chosenAiHero,
        aiDeckList: chosenAiDeckList,
        startOrder: this.setup.startOrder,
        onEvent: (ev) => this._handleEngineEvent(ev)
      });
      if (chosenAiDeckName) {
        this.engine.log(I18N && I18N.isEn()
          ? `AI Deck: [${chosenAiDeckName}] (random preset)`
          : `敌方卡组：【${chosenAiDeckName}】（默认预设随机）`);
      }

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
      if (!this.settings.aimArrow) return;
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
      badge.innerHTML = `${FI.svg('dot_ai', 'fi-xs')} ${ev.actionLabel || (I18N && I18N.isEn() ? 'Enemy Action' : '敌方行动')}`;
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
        const en = I18N && I18N.isEn();
        const who = ev.pid === 'player' ? (en ? 'Your Turn' : '我方回合') : (en ? 'Enemy Turn' : '敌方回合');
        const supply = Math.min(8, ev.round + 1);
        const sub = ev.isPrepRound
          ? (en ? 'Surge Round: Draw 2 cards this turn!' : '预备攻击回合：本回合抽取 2 张卡牌！')
          : (en ? `Round ${ev.round} · +${supply} Reserves` : `第 ${ev.round} 回合 · 补给 +${supply} 预备兵`);
        this._showBanner(who, sub, ev.pid === 'player' ? 'player-turn' : 'ai-turn');
      } else if (ev.type === 'combat_clash') {
        if (this.vfx) this.vfx.onCombatClash(ev);
      } else if (ev.type === 'unit_died') {
        if (this.vfx) this.vfx.onUnitDied(ev);
      } else if (ev.type === 'spell_vfx') {
        if (this.vfx) this.vfx.onSpellVfx(ev);
      } else if (ev.type === 'hero_skill_vfx') {
        if (this.vfx) this.vfx.onHeroSkillVfx(ev);
      } else if (ev.type === 'float_unit') {
        if (this.vfx) {
          this.vfx.onFloatUnit(ev);
        } else {
          this._spawnFloatingText(
            `[data-unit-uid="${ev.uid}"]`,
            ev.text,
            ev.kind,
            `.lane-row[data-row="${ev.row}"] .lane-stage`
          );
        }
      } else if (ev.type === 'float_hero') {
        if (this.vfx) {
          this.vfx.onFloatHero(ev);
        } else {
          const sel = ev.pid === 'player' ? '#player-hero-bar' : '#ai-hero-bar';
          this._spawnFloatingText(sel, ev.text, ev.kind);
        }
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
      const en = I18N && I18N.isEn();

      if (this.tutorial.active) {
        titleEl.innerHTML = `${FI.svg('crown', 'fi-sm')} ${en ? 'Tutorial Complete!' : '新手实战教程通关！'}`;
        titleEl.style.color = '#fbbf24';
        reasonEl.textContent = en
          ? 'You have mastered deploying, building placement, mana vs reserves, ranged combos, cavalry dashes, discard conversions, and Last Stand strikes!'
          : '恭喜你已经亲手掌握了双资源、建筑施工、远程配合、骑兵奔袭、弃牌转化、底线反扑与斩杀技巧！';
        statsEl.innerHTML = en
          ? `<div>Match highlights: <strong>Pick 3 of 5</strong> opening, <strong>Draw 2</strong> every 3rd round, <strong>4-spell hand cap</strong>, <strong>turn-order swap</strong> at Round 6, and graveyard reshuffle!</div>
             <div>Build custom 60-card decks in the Hall and challenge all 5 AI ranks!</div>`
          : `<div>正式对战亮点：开局<strong>五选三</strong>、每 3 回合<strong>预备攻击抽 2 张</strong>、手牌<strong>4 法术上限</strong>、第 6 回合<strong>动态轮转</strong>与公共墓地二次洗牌！</div>
             <div>你可以在大厅【卡组构筑】自由搭配 60 张卡组，并挑战【骑士 → 皇帝】五档爵位 AI！</div>`;
        playAgainBtn.innerHTML = `${FI.svg('atk', 'fi-xs')} ${en ? 'Start Live Match' : '立即开启正式人机对战'}`;
        this.tutorial.stop();
        this._showModal('gameover-modal');
        return;
      }

      playAgainBtn.innerHTML = `${FI.svg('atk', 'fi-xs')} ${en ? 'Play Again' : '再来一局'}`;
      if (winner === 'player') {
        titleEl.innerHTML = `${FI.svg('trophy', 'fi-sm')} ${en ? 'Victory!' : '胜利！'}`;
        titleEl.style.color = '#fbbf24';
      } else if (winner === 'ai') {
        titleEl.innerHTML = `${FI.svg('skull', 'fi-sm')} ${en ? 'Defeat' : '战败'}`;
        titleEl.style.color = '#f87171';
      } else {
        titleEl.innerHTML = `${FI.svg('shield', 'fi-sm')} ${en ? 'Draw' : '平局'}`;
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
          ? (en
              ? `<div><strong>Match Recorded!</strong> Added a win against [${diffProf.badge}].</div>`
              : `<div><strong>已计入指挥官战绩！</strong>解锁/累积【${diffProf.badge}】胜场记录。</div>`)
          : '';
      statsEl.innerHTML = en
        ? `${unlockTip}
           <div>Opponent Rank: <strong>${diffProf.badge} (${diffProf.tierLabel})</strong> | Rounds: <strong>${this.engine.round}</strong></div>
           <div>Units Slain: <strong>${this.engine.stats.unitsKilled.player}</strong> | Enemy Slain: <strong>${this.engine.stats.unitsKilled.ai}</strong></div>
           <div>Spells Cast: <strong>${this.engine.stats.spellsCast.player}</strong> | Reshuffles: <strong>${this.engine.reshuffleCount}</strong></div>`
        : `${unlockTip}
           <div>对手爵位：<strong>${diffProf.badge}（${diffProf.tierLabel}）</strong> ｜ 总回合数：<strong>${this.engine.round}</strong></div>
           <div>我方消灭部队：<strong>${this.engine.stats.unitsKilled.player}</strong> ｜ 敌方消灭：<strong>${this.engine.stats.unitsKilled.ai}</strong></div>
           <div>我方释放法术：<strong>${this.engine.stats.spellsCast.player}</strong> ｜ 二次洗牌次数：<strong>${this.engine.reshuffleCount}</strong></div>`;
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
        const enRes = I18N && I18N.isEn();
        this._showBanner(
          enRes ? 'Not Enough Resources' : '资源不足',
          enRes ? 'Insufficient Reserves or Mana to play this card.' : '预备兵或魔力不足以打出该卡牌',
          'warn'
        );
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
          this.engine.useHeroSkill('player', { unit: empUnit, target: { type: 'unit', unit } });
          this.render();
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
            this.engine.performAttack(attacker, { type: 'unit', unit });
            this.tutorial.onAfterPlayerAction('attack', { cardId: attacker.cardId });
            this.render();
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
          this.engine.performAttack(attacker, { type: 'hero', owner: 'ai' });
          this.render();
          return;
        }
      }

      if (this.mode === 'emperor_pick_target' && this.emperorUnit) {
        const targets = this.engine.getValidAttackTargets(this.emperorUnit, { ignoreFatigue: true });
        if (targets.some((t) => t.type === 'hero')) {
          const empUnit = this.emperorUnit;
          this._clearSelection();
          this.engine.useHeroSkill('player', { unit: empUnit, target: { type: 'hero', owner: 'ai' } });
          this.render();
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

      const en = I18N && I18N.isEn();
      document.getElementById('hud-ai-deck').textContent = ai.deck.length;
      document.getElementById('hud-ai-hand').textContent = ai.hand.length;
      document.getElementById('hud-player-deck').textContent = p.deck.length;
      document.getElementById('hud-player-hand').textContent = `${p.hand.length}/12`;
      document.getElementById('hud-reshuffle-note').textContent =
        this.engine.reshuffleCount > 0
          ? (en ? 'Second deck cycle (Draw on empty)' : '已进入二次洗牌残局')
          : (en ? 'Reshuffles when both empty' : '双方抽空触发二次洗牌');

      document.getElementById('hud-graveyard-count').textContent = this.engine.sharedGraveyard.length;

      document.getElementById('hud-round').innerHTML = en
        ? `Round <strong>${round}</strong>`
        : `第 <strong>${round}</strong> 回合`;
      const activeBadge = document.getElementById('hud-active-badge');
      activeBadge.className = `turn-status ${isPlayerTurn ? 'pill-player' : 'pill-ai'}`;
      const diffName = !this.tutorial.active && this.aiRunner && I18N
        ? I18N.diffInfo(this.setup.aiDifficulty).name
        : !this.tutorial.active && this.aiRunner
        ? getDifficultyProfile(this.setup.aiDifficulty).name
        : '';
      const diffBadge = diffName ? ` · ${diffName}` : '';
      activeBadge.innerHTML = isPlayerTurn
        ? `${FI.svg('dot_player', 'fi-xs')} ${en ? 'Your Turn' : '我方行动'}${diffBadge}`
        : `${FI.svg('dot_ai', 'fi-xs')} ${en ? 'AI Thinking' : '敌方思考'}${diffBadge}`;

      const prepBadge = document.getElementById('hud-prep-badge');
      prepBadge.classList.toggle('active', isPrep);
      prepBadge.innerHTML = isPrep
        ? `${FI.svg('fire', 'fi-xs')} ${en ? 'Assault Turn (Draw 2)' : '本回合预备攻击 (抽2)'}`
        : `${FI.svg('fire', 'fi-xs')} ${en ? `Assault (Draw 2): ${3 - (round % 3)}T` : `预备攻击(抽2): ${3 - (round % 3)}回合`}`;

      const flipBadge = document.getElementById('hud-flip-badge');
      flipBadge.classList.toggle('active', round % 6 === 0);
      flipBadge.innerHTML =
        round % 6 === 0
          ? `${FI.svg('flip', 'fi-xs')} ${en ? `Swapped (${this.engine.firstPlayer === 'player' ? 'You' : 'AI'} 1st)` : `已轮转 (${this.engine.firstPlayer === 'player' ? '我方' : '敌方'}先手)`}`
          : `${FI.svg('flip', 'fi-xs')} ${en ? `Swap in ${turnsToFlip}T (${this.engine.firstPlayer === 'player' ? 'You' : 'AI'} 1st)` : `动态轮转: ${turnsToFlip}回合 (${this.engine.firstPlayer === 'player' ? '我' : '敌'}先)`}`;

      document.getElementById('hud-player-reserves').textContent = p.reserves;
      document.getElementById('hud-reserves-fill').style.width = `${Math.min(100, (p.reserves / 20) * 100)}%`;
      document.getElementById('hud-reserves-next').textContent = en
        ? `Next turn +${Math.min(8, round + 2)} (persists)`
        : `下回合补给 +${Math.min(8, round + 2)}（不清空）`;

      document.getElementById('hud-player-mana').textContent = p.mana;
      const gemsEl = document.getElementById('hud-mana-gems');
      gemsEl.innerHTML = '';
      for (let i = 0; i < 5; i++) {
        const gem = document.createElement('span');
        gem.className = `mana-gem ${i < p.mana ? 'filled' : ''}`;
        gemsEl.appendChild(gem);
      }
      document.getElementById('hud-mana-pending').innerHTML =
        p.pendingManaCrystal > 0
          ? `${FI.svg('mana', 'fi-xs')} ${en ? `Next turn +${p.pendingManaCrystal * 3} Mana!` : `下回合开始 +${p.pendingManaCrystal * 3} 魔力！`}`
          : p.heroId === 'archmage'
          ? (en ? `+1 Mana every 3 own turns (T${p.ownTurnCount})` : `每 3 个己方回合回 1 魔（当前第 ${p.ownTurnCount} 回合）`)
          : (en ? 'Gained via cards & effects' : '通过卡牌与特效获取');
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
            <span class="crest-name">${I18N ? I18N.heroName(h) : h.name}</span>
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
      const aiAct = I18N ? I18N.heroActive(aiH) : aiH.active;
      const en = I18N && I18N.isEn();
      document.getElementById('ai-res-val').textContent = ai.reserves;
      document.getElementById('ai-mana-val').textContent = ai.mana;
      document.getElementById('ai-skill-label').innerHTML =
        ai.heroCooldown > 0
          ? `${FI.svg('skill', 'fi-xs')} ${aiAct.name} (CD ${ai.heroCooldown})`
          : `${FI.svg('skill', 'fi-xs')} ${aiAct.name} (${en ? 'Ready' : '就绪'})`;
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
        const lName = I18N ? I18N.laneName(r) : LANE_NAMES[r];
        const tName = I18N ? I18N.terrainName(tDef) : tDef.name;
        const bName = I18N ? I18N.terrainName(baseDef) : baseDef.name;
        const tDesc = I18N ? I18N.terrainDesc(tDef) : tDef.desc;
        ribbon.innerHTML = `
          <span>${r === 3 ? `${FI.svg('atk', 'fi-xs')} ` : ''}${lName}</span>
          <span class="ribbon-sep">·</span>
          <span class="ribbon-terrain" title="${tDesc} (${bName})">${FI.terrainSvg(lane.currentTerrain, 'fi-xs')}${tName}</span>
          ${lane.tier3Duration > 0 ? `<span class="t3-cd">${I18N && I18N.isEn() ? `${lane.tier3Duration}T` : `剩${lane.tier3Duration}轮`}</span>` : ''}
          ${isPlayerBaseBreached ? `<span class="breach-badge">${FI.svg('fire', 'fi-xs')}${I18N && I18N.isEn() ? 'Breached · Last Stand' : '底线被占·部队可反扑'}</span>` : ''}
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
        const enLane = I18N && I18N.isEn();
        const bNameC = I18N ? I18N.terrainName(baseDef) : baseDef.name;
        corner.innerHTML = `
          <span class="owner-dot ${owner || 'none'}">${owner === 'player' ? (enLane ? 'Ally' : '我方占领') : owner === 'ai' ? (enLane ? 'Enemy' : '敌方占领') : (enLane ? 'Empty' : '空置')}</span>
          <span>${lane.units.length}/${MAX_LANE_UNITS}</span>
          <span>${enLane ? `Base:${bNameC}` : `基:${bNameC}`}</span>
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

      const enBoardUnit = I18N && I18N.isEn();
      const kwBadges = u.keywords
        .filter((k) => k !== 'building')
        .map((k) => {
          if (k === 'impact' && u.impactUsed) return '';
          return `<span class="kw-chip">${I18N ? I18N.kwName(k) : (KEYWORDS[k] ? KEYWORDS[k].name : k)}</span>`;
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
          <span class="unit-name">${I18N ? I18N.cardName(u.cardId) : u.name}</span>
        </div>
        <div class="unit-art-frame ${def.image ? 'has-image' : ''}" ${artStyle}>
          <span class="unit-icon">${u.icon}</span>
          ${u.buildTime > 0 ? `<span class="build-overlay">${FI.svg('builder', 'fi-xs')} ${enBoardUnit ? `${u.buildTime}T` : `剩${u.buildTime}T`}</span>` : ''}
          ${isBreakoutTarget ? `<span class="breakout-overlay">${FI.svg('fire', 'fi-xs')}${enBoardUnit ? 'Strike' : '强攻'}</span>` : ''}
          <div class="unit-top-badges">
            ${terrainBadge}
            ${kwBadges}
          </div>
        </div>
        <div class="unit-foot-bar">
          <span class="foot-medallion foot-atk foot-sword ${atkClass}" title="${enBoardUnit ? 'Attack' : '攻击力'}">
            <svg class="stat-emblem-svg" viewBox="0 0 38 44" aria-hidden="true">
              <path d="M19 1.5 L24.5 11 L23 28 L15 28 L13.5 11 Z" fill="url(#ijSwordBlade)" stroke="#fef3c7" stroke-width="1.25" stroke-linejoin="round"/>
              <line x1="19" y1="5.5" x2="19" y2="26" stroke="#fff7ed" stroke-width="1.1" opacity="0.65"/>
              <path d="M6.5 28 L31.5 28 L29 32.5 L9 32.5 Z" fill="#92400e" stroke="#fde68a" stroke-width="1.35" stroke-linejoin="round"/>
              <rect x="16.2" y="32.5" width="5.6" height="7" rx="1" fill="#451a03" stroke="#d97706" stroke-width="1"/>
              <circle cx="19" cy="41" r="2.7" fill="#d97706" stroke="#fde68a" stroke-width="1"/>
              <path d="M8 14.5 L30 14.5 L32 23.5 L30 30 L8 30 L6 23.5 Z" fill="url(#ijSwordPlate)" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/>
            </svg>
            <span class="stat-num">${u.effectiveAtk}</span>
          </span>
          <span class="foot-rng" title="${enBoardUnit ? 'Range / Move' : '攻击距离 / 行动距离'}">${FI.svg('range', 'fi-xs')}${u.effectiveRange}${u.moveRange > 1 ? `·${FI.svg('move', 'fi-xs')}${u.moveRange}` : ''}</span>
          <span class="foot-medallion foot-hp foot-shield ${hpClass}" title="${enBoardUnit ? 'Health' : '生命值'}">
            <svg class="stat-emblem-svg" viewBox="0 0 38 44" aria-hidden="true">
              <path class="shield-fill-path" d="M19 2 L35.2 7.5 L33.5 23.5 C32 32.5 25.5 38.6 19 42.2 C12.5 38.6 6 32.5 4.5 23.5 L2.8 7.5 Z" fill="url(#ijShieldBody)" stroke="url(#ijShieldRim)" stroke-width="2.4" stroke-linejoin="round"/>
              <path d="M19 5.5 L31.2 9.8 L30 22.8 C28.8 30 23.8 35.1 19 38 C14.2 35.1 9.2 30 8 22.8 L6.8 9.8 Z" fill="none" stroke="rgba(255,228,230,0.4)" stroke-width="1"/>
              <circle cx="19" cy="7.5" r="1.4" fill="#fde68a"/>
              <circle cx="8.6" cy="11" r="1.15" fill="#fde68a"/>
              <circle cx="29.4" cy="11" r="1.15" fill="#fde68a"/>
            </svg>
            <span class="stat-num">${u.hp}</span>
          </span>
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
      const hAct = I18N ? I18N.heroActive(h) : h.active;
      const en = I18N && I18N.isEn();
      const isMyTurn = this.engine.phase === 'playing' && this.engine.activePlayer === 'player';

      const skillCheck = this.engine.canUseHeroSkill('player');
      heroBtn.disabled = !skillCheck.ok;
      heroBtn.style.setProperty('--hero-accent', h.accent || '#d9a734');
      heroBtn.title = `${hAct.name}: ${hAct.desc}`;
      const costVal = h.active.reserves > 0 ? h.active.reserves : h.active.mana;
      const costIcon = h.active.reserves > 0 ? FI.svg('reserves', 'fi-xs') : FI.svg('mana', 'fi-xs');
      heroBtn.innerHTML = `
        <span class="hp-ring">
          <span class="hp-core-icon">${FI.svg('skill', 'fi-md')}</span>
        </span>
        <span class="hp-nameplate">${hAct.name}</span>
        <span class="hp-cost-gem">${p.heroCooldown > 0 ? `CD ${p.heroCooldown}` : `${costIcon}${costVal}`}</span>
      `;

      discardBtn.disabled = !isMyTurn || p.hand.length === 0;
      discardBtn.classList.toggle('active-mode', this.mode === 'discard_mode');
      discardBtn.title = en
        ? 'Discard Unit/Bldg: +1 HP (except Necro) | Discard Spell: +1 Mana (cap 5)'
        : '弃置部队/建筑：回1血（禁疗除外）；弃置法术：回1魔力（上限5）';
      discardBtn.innerHTML =
        this.mode === 'discard_mode'
          ? `${FI.svg('cancel', 'fi-xs')} ${en ? 'Exit' : '退出弃牌'}`
          : `${FI.svg('discard', 'fi-xs')} ${en ? 'Discard' : '弃牌转化'}`;

      endBtn.disabled = !isMyTurn;
      endBtn.innerHTML = p.hand.length > 12
        ? `${FI.svg('warning', 'fi-xs')} ${en ? `Discard (${p.hand.length}/12)` : `需先弃牌 (${p.hand.length}/12)`}`
        : `${FI.svg('endturn', 'fi-xs')} ${en ? 'End Turn' : '结束回合'}`;

      cancelBtn.classList.toggle('hidden', this.mode === 'idle');
      confirmCastBtn.classList.toggle('hidden', this.mode !== 'card_spell_none');

      const prompts = en
        ? {
            idle: isMyTurn
              ? 'Drag cards upward or pull the gilded arrow from ready units. Discard spells for +1 Mana, units for +1 HP.'
              : 'Enemy turn in progress...',
            card_deploy: 'Drag or click a highlighted lane / [+] slot to deploy (Right-click / Esc to cancel).',
            card_breakout: '[Last Stand] Target an enemy occupying your Reserve Line for a counter-free strike!',
            card_spell_none: 'Release on the board, click the spell again, or click [Cast Spell] to resolve.',
            card_spell_unit: 'Drag or click any highlighted unit on the battlefield as spell target.',
            card_spell_lane: 'Drag or click any lane to apply terrain synthesis/restore.',
            unit_selected: 'Pull the arrow onto an enemy/hero to attack, or onto a blue lane to advance.',
            discard_mode: '[Discard] Click a Unit/Bldg for +1 HP, or a Spell for +1 Mana (cap 5)!',
            emperor_pick_unit: '[Marshal Order] Step 1: Pick a ready friendly unit with a valid target.',
            emperor_pick_target: '[Marshal Order] Step 2: Click a red-highlighted enemy to strike counter-free!'
          }
        : {
            idle: isMyTurn
              ? '支持拖拽出牌与拉箭瞄准攻击！弃置法术回 1 魔、弃置部队回 1 血；底线被占时可用部队牌强攻反扑。'
              : '敌方回合进行中，请观察敌方亮牌行动...',
            card_deploy: '拖至或点击高亮战线 / 【＋】插入槽精准落位（右键 / ESC 取消）。',
            card_breakout: '【底线反扑】拖至或点击占领底线的敌军发动免还击强攻！清线则落位，未清线则消失。',
            card_spell_none: '拖至战场松手、再次点击该法术或点右上角【确认释放法术】立即生效。',
            card_spell_unit: '拖至或点击战场上任意紫色高亮的部队作为法术目标。',
            card_spell_lane: '拖至或点击任意一条战线施加地形（按开局基座自动合成或还原）。',
            unit_selected: '拉出箭头瞄准敌军/英雄发起攻击，或拖向蓝色战线推进换位！',
            discard_mode: '【弃牌转化】点击部队/建筑手牌回 1 血（死灵除外）；点击法术手牌回 1 点魔力！',
            emperor_pick_unit: '【攻势组织】第一步：点击一支已竣工且射程内有目标的己方部队。',
            emperor_pick_target: '【攻势组织】第二步：瞄准并点击红色高亮敌方目标发动免还击突袭！'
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
      const enCard = I18N && I18N.isEn();
      if (costHtml.length === 0) {
        costHtml.push(`<span class="cost-badge cost-free">${enCard ? '0' : '0费'}</span>`);
      }

      const typeLabel = breakoutReady
        ? `${FI.svg('fire', 'fi-xs')}${enCard ? 'Strike' : '可反扑'}`
        : def.type === 'building'
        ? enCard ? `Bldg·${def.buildTime}T` : `建筑·修${def.buildTime}T`
        : def.type === 'spell'
        ? cardInst.isDerived
          ? enCard ? 'Token Spell' : '衍生法术'
          : enCard ? 'Spell' : '法术'
        : cardInst.isDerived
        ? enCard ? 'Token' : '衍生随从'
        : enCard ? 'Unit' : '部队';

      const statsRow =
        def.type === 'unit' || def.type === 'building'
          ? `<div class="card-stats"><span>${FI.svg('atk', 'fi-xs')}${def.atk}</span><span>${FI.svg('range', 'fi-xs')}${def.range}${def.moveRange > 1 ? `·${def.moveRange}` : ''}</span><span>${FI.svg('hp', 'fi-xs')}${def.hp}</span></div>`
          : `<div class="card-stats spell-tag">${cardInst.isDerived ? (enCard ? 'Vanishes' : '用后直接消失') : (enCard ? 'Reshuffles' : '洗回牌库下半')}</div>`;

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
          <div class="card-title">${I18N ? I18N.cardName(def) : def.name}</div>
          <div class="card-desc">${I18N ? I18N.cardDesc(def) : def.desc}</div>
          ${statsRow}
        </div>
      `;
      return el;
    }

    // 四档稀有度实体边框饰件（普通：朴素黄铜；稀有：黄铜+宝石；史诗：黄铜雕花+紫宝石；传说：黄金雕花+宝石冠饰）
    _buildRarityOrnaments(rarity) {
      if (rarity === 'common') {
        return `<span class="frame-rivet rivet-tl"></span><span class="frame-rivet rivet-tr"></span>`;
      }
      if (rarity === 'rare') {
        return `<span class="frame-filigree filigree-rare"></span><span class="frame-gem gem-rare-top"></span><span class="frame-gem gem-rare-l"></span><span class="frame-gem gem-rare-r"></span>`;
      }
      if (rarity === 'epic') {
        return `<span class="frame-filigree filigree-epic"></span><span class="frame-gem gem-epic-top"></span><span class="frame-gem gem-epic-bl"></span><span class="frame-gem gem-epic-br"></span>`;
      }
      if (rarity === 'legendary') {
        return `<span class="frame-shimmer"></span><span class="frame-filigree filigree-legendary"></span><span class="frame-gem gem-leg-crown"></span><span class="frame-gem gem-leg-tl"></span><span class="frame-gem gem-leg-tr"></span><span class="frame-gem gem-leg-bl"></span><span class="frame-gem gem-leg-br"></span>`;
      }
      if (rarity === 'token') {
        return `<span class="frame-filigree filigree-token"></span><span class="frame-gem gem-token-top"></span>`;
      }
      return '';
    }

    _renderInspector() {
      const el = document.getElementById('inspector-body');
      if (!this.inspectedItem) {
        el.innerHTML = `<div class="inspector-empty">${I18N ? I18N.t('inspectorEmpty') : '悬停或点击任意卡牌、场上单位、战线地形或英雄查看详细规则与数值。'}</div>`;
        return;
      }

      const { kind, data } = this.inspectedItem;
      const en = I18N && I18N.isEn();
      if (kind === 'card') {
        const def = CARDS[data.cardId];
        const cost = this.engine.getCardCost(data);
        const rarity = RARITIES[def.rarity];
        const kwHtml = (def.keywords || [])
          .map((k) => `<div class="insp-kw"><strong>[${I18N ? I18N.kwName(k) : KEYWORDS[k].name}]</strong> ${I18N ? I18N.kwDesc(k) : KEYWORDS[k].desc}</div>`)
          .join('');
        const artBanner = def.image ? `<div class="insp-art-banner" style="background-image:url('${def.image}')"></div>` : '';
        el.innerHTML = `
          ${artBanner}
          <div class="insp-title">${I18N ? I18N.cardName(def) : def.name} <span style="color:${rarity.color}">[${I18N ? I18N.rarityName(def.rarity) : rarity.name}]</span></div>
          <div class="insp-sub">${en ? 'Cost' : '消耗'}：${this._formatCostText(cost.reserves, cost.mana)}${
          def.type !== 'spell' ? ` ｜ ${def.hp}/${def.atk}/${def.range} ｜ ${en ? 'Move' : '移'}${def.moveRange}` : ''
        }</div>
          <div class="insp-desc">${I18N ? I18N.cardDesc(def) : def.desc}</div>
          ${def.terrainTag ? `<div class="insp-kw"><strong>[${en ? 'Terrain' : '地形标签'}]</strong> ${def.terrainTag.label}</div>` : ''}
          ${kwHtml}
        `;
      } else if (kind === 'unit') {
        const u = data;
        const def = CARDS[u.cardId];
        const kwHtml = u.keywords
          .map((k) => `<div class="insp-kw"><strong>[${I18N ? I18N.kwName(k) : KEYWORDS[k].name}]</strong> ${I18N ? I18N.kwDesc(k) : KEYWORDS[k].desc}</div>`)
          .join('');
        const stateTags = [];
        if (u.buildTime > 0) stateTags.push(`${FI.svg('builder', 'fi-xs')} ${en ? `Building (${u.buildTime}T)` : `修建中（剩 ${u.buildTime} 回合）`}`);
        if (u.fatigued) stateTags.push(`${FI.svg('endturn', 'fi-xs')} ${en ? 'Fatigued' : '部署疲惫'}`);
        if (u.actedThisTurn) stateTags.push(`${FI.svg('check', 'fi-xs')} ${en ? 'Acted' : '已行动'}`);
        if (u.keywords.includes('impact')) stateTags.push(`${FI.svg('atk', 'fi-xs')} ${u.impactUsed ? (en ? 'Impact Used' : '冲击已用') : (en ? 'Impact Ready' : '冲击就绪')}`);
        if (u.terrainTag) {
          stateTags.push(`${u.terrainActive ? FI.svg('forest', 'fi-xs') : FI.svg('shield', 'fi-xs')} ${u.terrainActive ? (en ? 'Terrain Active' : '地形激活') : (en ? 'Terrain Inactive' : '地形未激活')}`);
        }
        const artBanner = def && def.image ? `<div class="insp-art-banner" style="background-image:url('${def.image}')"></div>` : '';

        el.innerHTML = `
          ${artBanner}
          <div class="insp-title">${I18N ? I18N.cardName(u.cardId) : u.name} <span class="insp-owner-${u.owner}">${u.owner === 'player' ? (en ? 'Ally' : '我方') : (en ? 'Enemy' : '敌方')}</span></div>
          <div class="insp-sub">${I18N ? I18N.laneName(u.row) : LANE_NAMES[u.row]}（${en ? `Slot ${u.col + 1}` : `左起第 ${u.col + 1} 位`}）｜ ${en ? 'Move' : '移'} ${u.moveRange}</div>
          <div class="insp-stats-box">
            <span>${FI.svg('hp', 'fi-xs')} ${en ? 'HP' : '生命'}：<strong>${u.hp}/${u.effectiveMaxHp}</strong></span>
            <span>${FI.svg('atk', 'fi-xs')} ${en ? 'ATK' : '攻击'}：<strong>${u.effectiveAtk}</strong></span>
            <span>${FI.svg('range', 'fi-xs')} ${en ? 'RNG' : '射程'}：<strong>${u.effectiveRange}</strong></span>
          </div>
          ${stateTags.length ? `<div class="insp-states">${stateTags.join(' ｜ ')}</div>` : ''}
          ${kwHtml}
        `;
      } else if (kind === 'hero') {
        const h = HEROES[data.heroId];
        const hAct = I18N ? I18N.heroActive(h) : h.active;
        const hPas = I18N ? I18N.heroPassive(h) : h.passive;
        el.innerHTML = `
          <div class="insp-title">${I18N ? I18N.heroName(h) : h.name} · ${I18N ? I18N.heroTitle(h) : h.title}</div>
          <div class="insp-sub">${FI.svg('hp', 'fi-xs')} ${data.hp}/${data.maxHp} ｜ ${FI.svg('reserves', 'fi-xs')} ${data.reserves}/20 ｜ ${FI.svg('mana', 'fi-xs')} ${data.mana}/5</div>
          <div class="insp-kw"><strong>[${en ? 'Active' : '主动'}] ${hAct.name}</strong>（${this._formatCostText(h.active.reserves, h.active.mana)} · CD ${h.active.cooldown}）：${hAct.desc}</div>
          <div class="insp-kw"><strong>[${en ? 'Passive' : '被动'}] ${hPas.name}</strong>：${hPas.desc}</div>
        `;
      } else if (kind === 'lane') {
        const t = TERRAINS[data.currentTerrain];
        const base = TERRAINS[data.baseTerrain];
        el.innerHTML = `
          <div class="insp-title">${FI.terrainSvg(data.currentTerrain, 'fi-xs')} ${I18N ? I18N.laneName(data.row) : LANE_NAMES[data.row]} · ${I18N ? I18N.terrainName(t) : t.name}</div>
          <div class="insp-sub">${en ? `Tier ${t.tier} · Base: ` : `${t.tier}类地形 ｜ 开局基座：`}<strong>${I18N ? I18N.terrainName(base) : base.name}</strong></div>
          <div class="insp-desc">${I18N ? I18N.terrainDesc(t) : t.desc}</div>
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
            badge.textContent = (I18N && I18N.isEn()) ? `Top of Grave #${idx + 1}` : `墓地上方 #${idx + 1}`;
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

  // 自绘西幻输入/复制弹窗工具（全局替代原生 window.prompt）
  window.GamePrompt = {
    ask({ title = '提示', message = '', defaultValue = '', placeholder = '', password = false, readOnly = false, confirmText = '确定', cancelText = '取消' } = {}) {
      return new Promise((resolve) => {
        const modal = document.getElementById('fantasy-prompt-modal');
        const titleEl = document.getElementById('fp-title-text') || document.getElementById('fp-title');
        const msgEl = document.getElementById('fp-message');
        const inputEl = document.getElementById('fp-input');
        const okBtn = document.getElementById('fp-confirm');
        const cancelBtn = document.getElementById('fp-cancel');
        if (!modal || !inputEl || !okBtn || !cancelBtn) {
          resolve(null);
          return;
        }
        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        inputEl.type = password ? 'password' : 'text';
        inputEl.readOnly = !!readOnly;
        inputEl.placeholder = placeholder || '';
        inputEl.value = defaultValue || '';
        okBtn.textContent = confirmText;
        cancelBtn.textContent = cancelText;
        modal.classList.remove('hidden');
        setTimeout(() => {
          inputEl.focus();
          if (readOnly) inputEl.select();
        }, 40);

        const cleanup = (val) => {
          modal.classList.add('hidden');
          okBtn.removeEventListener('click', onOk);
          cancelBtn.removeEventListener('click', onCancel);
          inputEl.removeEventListener('keydown', onKey);
          resolve(val);
        };
        const onOk = () => cleanup(inputEl.value);
        const onCancel = () => cleanup(null);
        const onKey = (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); onOk(); }
          else if (ev.key === 'Escape') { ev.preventDefault(); onCancel(); }
        };
        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        inputEl.addEventListener('keydown', onKey);
      });
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    window.gameUI = new GameUI();
  });
})();
