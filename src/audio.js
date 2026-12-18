// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 写实奇幻管弦配乐 & 拟音人声引擎
// 支持：4 首原声管弦 BGM 自动优劣势无缝淡入淡出 + 32 种真实拟音/人声/怪物/兵器 WAV
// ============================================================================

window.GameAudio = (function () {
  const BGM_FILES = {
    lobby: 'assets/audio/bgm-lobby.mp3',
    'battle-normal': 'assets/audio/bgm-battle-normal.mp3',
    'battle-danger': 'assets/audio/bgm-battle-danger.mp3',
    'battle-advantage': 'assets/audio/bgm-battle-advantage.mp3'
  };

  const BGM_LABELS = {
    lobby: '大厅 · 不朽序章',
    'battle-normal': '常规 · 五线对峙',
    'battle-danger': '劣势 · 危城铁蹄',
    'battle-advantage': '优势 · 荣耀冲锋'
  };

  const BGM_LABELS_EN = {
    lobby: 'Lobby · Overture',
    'battle-normal': 'Battle · Five Lanes',
    'battle-danger': 'Battle · Under Siege',
    'battle-advantage': 'Battle · Charge!'
  };

  class AudioManager {
    constructor() {
      this.sfxEnabled = true;
      this.bgmEnabled = true;
      this.unlocked = false;

      this.bgmTargetVol = 0.42;
      this.sfxMasterVol = 0.78;

      this.bgmTracks = {};
      this.currentBgmMode = 'none';
      this.lastDynamicSwitchTs = 0;
      this.fadeTimer = null;

      this.sfxCache = {};

      this._initBgmElements();
      this._setupAutoUnlock();
    }

    _initBgmElements() {
      Object.keys(BGM_FILES).forEach((key) => {
        const el = new Audio(BGM_FILES[key]);
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
        this.bgmTracks[key] = el;
      });
    }

    _setupAutoUnlock() {
      const unlock = () => {
        if (this.unlocked) return;
        this.unlocked = true;
        if (this.bgmEnabled && this.currentBgmMode !== 'none') {
          this._startCrossfade();
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }

    setSfxEnabled(on) {
      this.sfxEnabled = !!on;
    }

    setSfxVolume(vol) {
      this.sfxMasterVol = Math.max(0, Math.min(1, Number(vol) || 0));
    }

    setBgmVolume(vol) {
      this.bgmTargetVol = Math.max(0, Math.min(1, Number(vol) || 0));
      if (this.bgmEnabled && this.currentBgmMode !== 'none') {
        const cur = this.bgmTracks[this.currentBgmMode];
        if (cur && !cur.paused) cur.volume = this.bgmTargetVol;
      }
    }

    setBgmEnabled(on) {
      this.bgmEnabled = !!on;
      if (!this.bgmEnabled) {
        Object.values(this.bgmTracks).forEach((el) => {
          el.volume = 0;
          el.pause();
        });
      } else if (this.unlocked && this.currentBgmMode !== 'none') {
        this._startCrossfade();
      }
    }

    // =========================================================================
    // 1. 四首奇幻原声 BGM 无缝交叉淡入淡出
    // =========================================================================
    setBgmMode(mode) {
      if (!BGM_FILES[mode] && mode !== 'none') return;
      if (this.currentBgmMode === mode) return;
      this.currentBgmMode = mode;
      if (this.bgmEnabled && this.unlocked) {
        this._startCrossfade();
      }
    }

    getBgmLabel() {
      const en = window.GameI18N && window.GameI18N.isEn();
      return (en ? BGM_LABELS_EN[this.currentBgmMode] : BGM_LABELS[this.currentBgmMode]) || '';
    }

    // 对局动态局势检测：根据双方场上兵力、底线安危、英雄血量自动无缝切换常规/劣势/优势战曲
    evaluateBattleBgm(engine) {
      if (!engine || engine.phase !== 'playing') return;
      if (this.currentBgmMode === 'lobby' || this.currentBgmMode === 'none') return;

      const pUnits = engine.getUnitsByOwner('player');
      const aUnits = engine.getUnitsByOwner('ai');
      const pPower = pUnits.reduce((s, u) => s + u.hp + u.effectiveAtk * 1.35, 0);
      const aPower = aUnits.reduce((s, u) => s + u.hp + u.effectiveAtk * 1.35, 0);

      const pHero = engine.players.player;
      const aHero = engine.players.ai;
      const playerBaseBreached = engine.getLaneOwner(5) === 'ai';
      const enemyBaseBreached = engine.getLaneOwner(1) === 'player';

      const inDanger =
        playerBaseBreached ||
        pHero.hp <= Math.max(4, Math.floor(pHero.maxHp * 0.35)) ||
        aUnits.length >= pUnits.length + 2 ||
        aPower >= pPower + 9;

      const inAdvantage =
        !inDanger &&
        (enemyBaseBreached ||
          aHero.hp <= Math.max(4, Math.floor(aHero.maxHp * 0.35)) ||
          pUnits.length >= aUnits.length + 2 ||
          pPower >= aPower + 9);

      const desired = inDanger ? 'battle-danger' : inAdvantage ? 'battle-advantage' : 'battle-normal';
      if (desired === this.currentBgmMode) return;

      const now = Date.now();
      // 紧急危机立即切入，其余状态保持至少 4 秒防频繁抖动
      if (!inDanger && now - this.lastDynamicSwitchTs < 4000) return;

      this.lastDynamicSwitchTs = now;
      this.setBgmMode(desired);
    }

    pauseBgm() {
      if (this.fadeTimer) clearInterval(this.fadeTimer);
      Object.values(this.bgmTracks || {}).forEach((el) => {
        try {
          el.pause();
        } catch (_) {}
      });
    }

    _startCrossfade() {
      if (this.fadeTimer) clearInterval(this.fadeTimer);
      const target = this.bgmTracks[this.currentBgmMode];
      if (target && this.bgmEnabled && target.paused) {
        target.play().catch(() => {});
      }

      const step = 0.025; // ~1.2 秒丝滑淡入淡出
      this.fadeTimer = setInterval(() => {
        let allSettled = true;
        Object.entries(this.bgmTracks).forEach(([key, el]) => {
          const want = this.bgmEnabled && key === this.currentBgmMode ? this.bgmTargetVol : 0;
          if (Math.abs(el.volume - want) <= step) {
            el.volume = want;
            if (want === 0 && !el.paused) el.pause();
          } else {
            allSettled = false;
            if (want > el.volume && el.paused) el.play().catch(() => {});
            el.volume = Math.max(0, Math.min(1, el.volume + (want > el.volume ? step : -step)));
          }
        });
        if (allSettled) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }, 60);
    }

    // =========================================================================
    // 2. 写实音频文件播放池（支持重叠叠加，100% 兼容离线 file:// 打开）
    // =========================================================================
    _playFile(filename, volume = 0.8, delayMs = 0) {
      if (!this.sfxEnabled) return;
      const run = () => {
        try {
          const path = `assets/audio/${filename}`;
          let base = this.sfxCache[path];
          if (!base) {
            base = new Audio(path);
            base.preload = 'auto';
            this.sfxCache[path] = base;
          }
          const inst = base.cloneNode(true);
          inst.volume = Math.max(0, Math.min(1, volume * this.sfxMasterVol));
          inst.play().catch(() => {});
        } catch (_) {}
      };
      if (delayMs > 0) setTimeout(run, delayMs);
      else run();
    }

    // =========================================================================
    // 3. UI 按钮与全局事件拟音
    // =========================================================================
    playUI(kind) {
      if (!this.sfxEnabled) return;
      switch (kind) {
        case 'click':
          this._playFile('sfx-ui-click.mp3', 0.65);
          break;
        case 'tab':
          this._playFile('sfx-ui-tab.mp3', 0.65);
          break;
        case 'modal_open':
          this._playFile('sfx-ui-tab.mp3', 0.72);
          break;
        case 'modal_close':
          this._playFile('sfx-ui-click.mp3', 0.55);
          break;
        case 'card_hover':
          this._playFile('sfx-card-hover.mp3', 0.25);
          break;
        case 'card_select':
          this._playFile('sfx-card-select.mp3', 0.68);
          break;
        case 'draw':
          this._playFile('sfx-card-draw.mp3', 0.68);
          break;
        case 'discard':
          this._playFile('sfx-card-discard.mp3', 0.72);
          break;
        case 'end_turn':
          this._playFile('sfx-turn-horn.mp3', 0.62);
          break;
        case 'turn_start':
          this._playFile('sfx-turn-horn.mp3', 0.52);
          break;
        case 'turn_flip':
          this._playFile('sfx-turn-flip.mp3', 0.88);
          break;
        case 'reshuffle':
          this._playFile('sfx-card-draw.mp3', 0.75, 0);
          this._playFile('sfx-card-draw.mp3', 0.75, 110);
          this._playFile('sfx-turn-flip.mp3', 0.7, 220);
          break;
        case 'victory':
          this._playFile('sfx-victory.mp3', 0.92);
          break;
        case 'defeat':
          this._playFile('sfx-defeat.mp3', 0.88);
          break;
        case 'move':
          this._playFile('sfx-march.mp3', 0.82);
          break;
        case 'gallop':
          this._playFile('sfx-gallop.mp3', 0.86);
          break;
        case 'heal':
          this._playFile('sfx-mana.mp3', 0.68);
          break;
        case 'mana':
          this._playFile('sfx-crystal.mp3', 0.65);
          break;
        case 'heavy_armor':
          this._playFile('sfx-heavy-shield.mp3', 0.85);
          break;
        case 'knockback':
          this._playFile('sfx-heavy-shield.mp3', 0.88);
          this._playFile('sfx-march.mp3', 0.65, 120);
          break;
        case 'breakout':
          this._playFile('sfx-human-cry-2.mp3', 0.82);
          this._playFile('sfx-heavy-shield.mp3', 0.85, 80);
          break;
        case 'berserk':
          this._playFile('sfx-orc-roar.mp3', 0.9);
          break;
        case 'hit':
        case 'attack':
          this._playFile('sfx-sword.mp3', 0.8);
          break;
        case 'error':
          this._playFile('sfx-ui-click.mp3', 0.45);
          break;
      }
    }

    // =========================================================================
    // 4. 四位英雄专属大招音效
    // =========================================================================
    playHeroSkill(heroId) {
      if (!this.sfxEnabled) return;
      switch (heroId) {
        case 'paladin':
          this._playFile('sfx-paladin-bell.mp3', 0.9);
          this._playFile('sfx-gallop.mp3', 0.78, 160);
          break;
        case 'archmage':
          this._playFile('sfx-thunderstorm.mp3', 0.92);
          this._playFile('sfx-mage-corps.mp3', 0.75, 120);
          break;
        case 'emperor':
          this._playFile('sfx-emperor-horn.mp3', 0.92);
          break;
        case 'necromancer':
          this._playFile('sfx-necro-wail.mp3', 0.92);
          break;
        default:
          this._playFile('sfx-turn-flip.mp3', 0.8);
      }
    }

    // =========================================================================
    // 5. 全 25 张卡牌写实拟音 + 人声战吼 + 怪物/元素咆哮组合
    // =========================================================================
    playCard(cardId, phase = 'deploy') {
      if (!this.sfxEnabled) return;
      const isAtk = phase === 'attack';

      switch (cardId) {
        case 'conscript':
          if (isAtk) {
            this._playFile('sfx-human-cry-1.mp3', 0.78);
            this._playFile('sfx-sword.mp3', 0.76, 90);
          } else {
            this._playFile('sfx-march.mp3', 0.82);
            this._playFile('sfx-human-cry-1.mp3', 0.52, 160);
          }
          break;

        case 'guard':
          if (isAtk) {
            this._playFile('sfx-human-cry-2.mp3', 0.82);
            this._playFile('sfx-heavy-shield.mp3', 0.82, 80);
          } else {
            this._playFile('sfx-march.mp3', 0.78);
            this._playFile('sfx-heavy-shield.mp3', 0.75, 120);
          }
          break;

        case 'archer':
          this._playFile('sfx-bow.mp3', 0.86);
          if (!isAtk) this._playFile('sfx-march.mp3', 0.55, 140);
          break;

        case 'crossbowman':
          this._playFile('sfx-crossbow.mp3', 0.88);
          if (!isAtk) this._playFile('sfx-march.mp3', 0.55, 150);
          break;

        case 'knight':
          this._playFile('sfx-gallop.mp3', 0.86);
          if (isAtk) {
            this._playFile('sfx-human-cry-2.mp3', 0.78, 60);
            this._playFile('sfx-heavy-shield.mp3', 0.8, 160);
          } else {
            this._playFile('sfx-human-cry-1.mp3', 0.6, 200);
          }
          break;

        case 'royal_knight':
          if (isAtk) {
            this._playFile('sfx-gallop.mp3', 0.88);
            this._playFile('sfx-human-cry-2.mp3', 0.84, 50);
            this._playFile('sfx-heavy-shield.mp3', 0.86, 150);
          } else {
            this._playFile('sfx-emperor-horn.mp3', 0.75);
            this._playFile('sfx-gallop.mp3', 0.82, 180);
          }
          break;

        case 'orc_berserker':
          // 半兽人怪物嘶吼 + 重型劈砍！
          this._playFile('sfx-orc-roar.mp3', 0.92);
          this._playFile(isAtk ? 'sfx-heavy-shield.mp3' : 'sfx-march.mp3', 0.76, 130);
          break;

        case 'elf_ranger':
          this._playFile('sfx-sword.mp3', 0.82);
          if (isAtk) this._playFile('sfx-bow.mp3', 0.65, 80);
          break;

        case 'catapult':
          this._playFile('sfx-catapult.mp3', 0.92);
          break;

        case 'water_sprite':
          // 水元素涌浪咆哮！
          this._playFile('sfx-water-roar.mp3', 0.9);
          break;

        case 'goblin_musketeer':
          // 地精尖啸 + 火枪爆响！
          this._playFile('sfx-musket.mp3', 0.9);
          break;

        case 'watchtower':
          this._playFile('sfx-watchtower.mp3', 0.85);
          break;

        case 'castle':
          this._playFile('sfx-castle.mp3', 0.9);
          if (isAtk) this._playFile('sfx-catapult.mp3', 0.7, 100);
          break;

        case 'spell_orb':
          this._playFile('sfx-mana.mp3', 0.82);
          this._playFile('sfx-lightning.mp3', 0.45, 110);
          break;

        case 'abundant':
          this._playFile('sfx-mana.mp3', 0.85);
          break;

        case 'mana_crystal':
          this._playFile('sfx-crystal.mp3', 0.88);
          break;

        case 'lightning':
          this._playFile('sfx-lightning.mp3', 0.92);
          break;

        case 'thunderstorm':
          this._playFile('sfx-thunderstorm.mp3', 0.94);
          break;

        case 'shape_terrain':
        case 'terrain_mountain':
        case 'terrain_plains':
        case 'terrain_forest':
          this._playFile('sfx-terrain.mp3', 0.88);
          break;

        case 'mage_corps':
          this._playFile('sfx-mage-corps.mp3', 0.9);
          if (isAtk) this._playFile('sfx-lightning.mp3', 0.65, 110);
          break;

        case 'fallen_angel':
          this._playFile('sfx-angel-wing.mp3', 0.92);
          if (isAtk) this._playFile('sfx-heavy-shield.mp3', 0.78, 150);
          break;

        case 'judgment_knight':
          this._playFile('sfx-paladin-bell.mp3', 0.82);
          this._playFile(isAtk ? 'sfx-heavy-shield.mp3' : 'sfx-gallop.mp3', 0.84, 100);
          break;

        default:
          this.playUI(isAtk ? 'attack' : 'move');
      }
    }
  }

  return new AudioManager();
})();
