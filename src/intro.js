// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 史诗开场动画播放器
// 纯原生离线实现（零依赖、无 fetch、无 ES Module）：
// - 同步驱动 6 幕 2K 高清油画镜头（Ken Burns + 震屏 + 闪白/暗幕转场 + 灰烬/金尘粒子）
// - 绑定 55.5s 英文配音 + 厮杀吼叫 + 号角/马蹄/箭雨/投石机/钟鸣雷暴混音轨
// - 自动处理浏览器自动播放策略；支持随时跳过 / 静音 / 拖动进度 / 设置内重播
// ============================================================================

window.GameIntro = (function () {
  const SEEN_KEY = 'immortal_journey_intro_seen_v2';
  const TOTAL_DUR = 55.5;
  const AUDIO_SRC = 'assets/audio/intro-cinematic.mp3';

  // 6 幕画面时间轴（精确对齐 assets/audio/intro-cinematic.mp3）
  const SCENES = [
    {
      id: 'legion',
      src: 'assets/intro-1-legion.jpg',
      start: 0.0,
      end: 10.6,
      mood: 'dawn',
      kb: 'scale(1.03) translate(0%, 1.2%)',
      kbEnd: 'scale(1.13) translate(0%, -1.4%)'
    },
    {
      id: 'cavalry',
      src: 'assets/intro-cavalry-charge.jpg',
      start: 10.6,
      end: 15.0,
      mood: 'battle',
      kb: 'scale(1.04) translate(-2.2%, 0.8%)',
      kbEnd: 'scale(1.16) translate(2.4%, -1.2%)'
    },
    {
      id: 'volley',
      src: 'assets/intro-2-volley-siege.jpg',
      start: 15.0,
      end: 20.6,
      mood: 'battle',
      kb: 'scale(1.04) translate(1.8%, 1.5%)',
      kbEnd: 'scale(1.14) translate(-1.8%, -2.0%)'
    },
    {
      id: 'fall',
      src: 'assets/intro-3-empire-falls.jpg',
      start: 20.6,
      end: 32.0,
      mood: 'ash',
      kb: 'scale(1.12) translate(0%, -1.2%)',
      kbEnd: 'scale(1.02) translate(0.8%, 1.4%)'
    },
    {
      id: 'rebirth',
      src: 'assets/intro-4-heroes-rise.jpg',
      start: 32.0,
      end: 43.8,
      mood: 'hope',
      kb: 'scale(1.08) translate(-2.2%, 0.5%)',
      kbEnd: 'scale(1.15) translate(2.2%, -1.0%)'
    },
    {
      id: 'citadel',
      src: 'assets/intro-glory-finale.jpg',
      start: 43.8,
      end: 55.5,
      mood: 'glory',
      kb: 'scale(1.04) translate(0%, 1.0%)',
      kbEnd: 'scale(1.16) translate(0%, -2.0%)'
    }
  ];

  // 双语电影字幕时间轴（精确对齐 narr_1..5 语音起止）
  const SUBTITLES = [
    {
      start: 1.0,
      end: 10.2,
      en: 'For centuries, the banners of the Golden Empire stood unbroken. Legions of steel, sworn to defend the realm of men.',
      zh: '数百年来，黄金帝国的战旗巍然不倒。钢铁军团列阵于黎明之巅，誓死捍卫人类疆域。'
    },
    {
      start: 11.0,
      end: 19.3,
      en: 'Thunderous cavalry charged the horizon! Arrows blotted out the sun, and engines of war shook the earth!',
      zh: '铁骑奔雷般撕裂地平线！箭雨蔽日而落，攻城巨械轰鸣着撼动大地！'
    },
    {
      start: 21.0,
      end: 31.4,
      en: 'Yet even empires bleed. In a single cataclysmic age, the Great Capital fell… and entire legions vanished into ash.',
      zh: '然而，即便最辉煌的帝国亦会流血。在一场倾覆天地的浩劫中，宏伟王都轰然沦陷……无数军团化作灰烬。'
    },
    {
      start: 32.6,
      end: 43.3,
      en: 'From the embers rose a handful of commanders. Gathering the broken remnants, they raised a new kingdom from the ruins… and reclaimed the lands once lost.',
      zh: '然而火种未灭。少数统领者于废墟中挺身而出，凝聚幸存的子民重建王国……并夺回了昔日沦丧的土地。'
    },
    {
      start: 44.1,
      end: 53.0,
      en: 'Now, the Immortal Journey lies in your hands. Lead your armies from war to war… and claim endless glory!',
      zh: '如今，伟大的不朽之旅将由您亲自引领。统率大军征战一场又一场史诗战役……赢取无尽的荣耀！'
    }
  ];

  // 关键冲击时间点（震屏 / 闪光）
  const CUES = [
    { t: 10.65, kind: 'flash-warm' },
    { t: 11.2, kind: 'shake-med' },
    { t: 13.5, kind: 'shake-heavy' },
    { t: 17.15, kind: 'shake-heavy' },
    { t: 18.4, kind: 'shake-med' },
    { t: 20.55, kind: 'flash-crimson' },
    { t: 20.6, kind: 'shake-heavy' },
    { t: 26.85, kind: 'flash-cold' },
    { t: 31.9, kind: 'flash-dawn' },
    { t: 43.8, kind: 'flash-warm' },
    { t: 51.75, kind: 'flash-dawn' }
  ];

  function muteIconSvg(isMuted) {
    if (window.GameIcons && typeof window.GameIcons.svg === 'function') {
      return isMuted
        ? window.GameIcons.svg('cancel', 'fi-xs')
        : window.GameIcons.svg('music', 'fi-xs');
    }
    return isMuted ? 'MUTE' : 'SFX';
  }

  function isEn() {
    return !!(window.GameI18N && window.GameI18N.isEn());
  }

  class IntroPlayer {
    constructor(opts = {}) {
      this.onComplete = opts.onComplete || (() => {});
      this.overlay = null;
      this.audio = null;
      this.rafId = null;
      this.active = false;
      this.playing = false;
      this.muted = false;
      this.startWallTs = 0;
      this.fallbackTime = 0;
      this.firedCues = new Set();
      this.lastSceneId = null;
      this.particles = [];
      this._keyHandler = (ev) => this._onKey(ev);
      this._resizeHandler = () => this._resizeCanvas();
      this._buildDOM();
    }

    hasSeen() {
      try {
        return localStorage.getItem(SEEN_KEY) === '1';
      } catch (_) {
        return false;
      }
    }

    markSeen() {
      try {
        localStorage.setItem(SEEN_KEY, '1');
      } catch (_) {}
    }

    _buildDOM() {
      let el = document.getElementById('intro-cinematic');
      if (el) {
        this.overlay = el;
        return;
      }
      el = document.createElement('div');
      el.id = 'intro-cinematic';
      el.className = 'intro-cinematic hidden';
      el.setAttribute('aria-label', 'Opening Cinematic');
      el.innerHTML = `
        <div class="intro-stage" id="intro-stage">
          ${SCENES.map(
            (s, i) => `<div class="intro-scene ${i === 0 ? 'active' : ''}" data-scene="${s.id}" style="background-image:url('${s.src}')"></div>`
          ).join('')}
          <div class="intro-color-grade" id="intro-color-grade"></div>
          <canvas class="intro-particles" id="intro-particles"></canvas>
          <div class="intro-vignette"></div>
          <div class="intro-flash" id="intro-flash"></div>
        </div>

        <div class="intro-letterbox intro-bar-top"></div>
        <div class="intro-letterbox intro-bar-bottom"></div>

        <!-- 顶部控制栏 -->
        <div class="intro-hud-top">
          <span class="intro-chapter-pill" id="intro-chapter">PROLOGUE · IMMORTAL JOURNEY</span>
          <div class="intro-controls">
            <button type="button" id="intro-mute-btn" class="intro-ctrl-btn" title="Mute / Unmute">${muteIconSvg(false)}</button>
            <button type="button" id="intro-skip-btn" class="intro-ctrl-btn intro-skip-btn">跳过序幕 · Skip</button>
          </div>
        </div>

        <!-- 终幕片名卡 -->
        <div class="intro-title-card" id="intro-title-card">
          <div class="intro-title-rule"></div>
          <div class="intro-title-en">IMMORTAL JOURNEY</div>
          <div class="intro-title-zh">不朽之旅</div>
          <div class="intro-title-ver">v1.0.0 · FIVE-LANE CHRONICLES</div>
          <div class="intro-title-rule"></div>
        </div>

        <!-- 电影级双语字幕 -->
        <div class="intro-subtitle-box" id="intro-subtitle-box">
          <div class="intro-sub-en" id="intro-sub-en"></div>
          <div class="intro-sub-zh" id="intro-sub-zh"></div>
        </div>

        <!-- 自动播放受限时的优雅启幕按钮 -->
        <div class="intro-gate hidden" id="intro-gate">
          <div class="intro-gate-emblem">
            <div class="intro-gate-en">IMMORTAL JOURNEY</div>
            <div class="intro-gate-zh">不朽之旅 · 史诗序幕</div>
          </div>
          <button type="button" id="intro-start-btn" class="intro-gate-btn">开启史诗序幕 · PLAY</button>
          <button type="button" id="intro-gate-skip" class="intro-gate-skip">跳过动画，直接进入战旗大厅</button>
        </div>

        <!-- 底部细金进度条 -->
        <div class="intro-progress-wrap" id="intro-progress-wrap" title="Click to seek">
          <div class="intro-progress-fill" id="intro-progress-fill"></div>
        </div>
      `;
      document.body.appendChild(el);
      this.overlay = el;

      // 预加载音频并读取玩家音量/静音设置
      this.audio = new Audio();
      this.audio.src = AUDIO_SRC;
      this.audio.preload = 'auto';
      this._syncAudioPrefs();

      // 绑定控制按钮
      el.querySelector('#intro-skip-btn').addEventListener('click', () => this.finish(true));
      el.querySelector('#intro-gate-skip').addEventListener('click', () => this.finish(true));
      el.querySelector('#intro-start-btn').addEventListener('click', () => this._startPlaybackFromGesture());
      el.querySelector('#intro-mute-btn').addEventListener('click', () => this._toggleMute());
      el.querySelector('#intro-progress-wrap').addEventListener('click', (ev) => this._seekByClick(ev));

      this._initParticles();
    }

    _syncAudioPrefs() {
      if (!this.audio) return;
      let vol = 0.78;
      let enabled = true;
      try {
        const ui = window.gameUI;
        if (ui && ui.settings) {
          enabled = ui.settings.bgmEnabled !== false;
          const v = Number(ui.settings.bgmVol);
          if (Number.isFinite(v)) vol = Math.max(0.05, Math.min(1, (v / 100) * 1.35));
        }
      } catch (_) {}
      this.audio.volume = vol;
      this.muted = !enabled;
      this.audio.muted = this.muted;
      const btn = this.overlay && this.overlay.querySelector('#intro-mute-btn');
      if (btn) btn.innerHTML = muteIconSvg(this.muted);
    }

    _syncLabels() {
      const en = isEn();
      const skipBtn = this.overlay.querySelector('#intro-skip-btn');
      const gateSkip = this.overlay.querySelector('#intro-gate-skip');
      const startBtn = this.overlay.querySelector('#intro-start-btn');
      if (skipBtn) skipBtn.textContent = en ? 'Skip · Esc' : '跳过 · Skip';
      if (gateSkip) gateSkip.textContent = en ? 'Skip intro and enter the hall' : '跳过动画，直接进入战旗大厅';
      if (startBtn) startBtn.textContent = en ? 'PLAY OPENING' : '开启史诗序幕 · PLAY';
    }

    start({ manual = false } = {}) {
      if (this.active) return;
      this._syncLabels();
      this.active = true;
      this.playing = false;
      this.firedCues.clear();
      this.lastSceneId = null;
      this.fallbackTime = 0;

      // 暂停大厅 BGM 以免叠加
      if (window.GameAudio && typeof window.GameAudio.pauseBgm === 'function') {
        try {
          window.GameAudio.pauseBgm();
        } catch (_) {}
      } else {
        const bgm = document.querySelector('audio');
        if (bgm && bgm !== this.audio) {
          try {
            bgm.pause();
          } catch (_) {}
        }
      }

      // 预载所有 6 幕图片
      SCENES.forEach((s) => {
        const im = new Image();
        im.src = s.src;
      });

      this.overlay.classList.remove('hidden', 'fade-out');
      this.overlay.querySelector('#intro-title-card').classList.remove('show');
      this.overlay.querySelector('#intro-subtitle-box').classList.remove('show');
      this._setScene('legion', 0);
      this._resizeCanvas();

      window.addEventListener('keydown', this._keyHandler);
      window.addEventListener('resize', this._resizeHandler);

      // 重置音频并同步全局音量与静音状态
      this._syncAudioPrefs();
      try {
        this.audio.currentTime = 0;
      } catch (_) {}

      const gate = this.overlay.querySelector('#intro-gate');
      if (manual) {
        gate.classList.add('hidden');
        this._beginClock();
        this.audio.play().catch(() => {});
      } else {
        // 先尝试直接自动播放（如 EXE/桌面允许则直接起播），受限则弹出优雅「开启史诗序幕」按钮
        const p = this.audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!this.active) return;
            gate.classList.add('hidden');
            this._beginClock();
          }).catch(() => {
            if (!this.active) return;
            gate.classList.remove('hidden');
            // 维持第一幕静态光影与金尘流动，等待一次点击解锁高清配音
            this._startAmbientLoop();
          });
        } else {
          gate.classList.add('hidden');
          this._beginClock();
        }
      }
    }

    _startPlaybackFromGesture() {
      if (!this.active) return;
      this.overlay.querySelector('#intro-gate').classList.add('hidden');
      try {
        this.audio.currentTime = 0;
        this.audio.muted = this.muted;
      } catch (_) {}
      this.audio.play().catch(() => {});
      this._beginClock();
    }

    _beginClock() {
      this.playing = true;
      this.startWallTs = performance.now();
      this.firedCues.clear();
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const tick = () => {
        if (!this.active) return;
        let t = 0;
        if (this.audio && !this.audio.paused && !Number.isNaN(this.audio.currentTime) && this.audio.currentTime > 0) {
          t = this.audio.currentTime;
        } else {
          t = (performance.now() - this.startWallTs) / 1000 + this.fallbackTime;
        }
        this._renderFrame(t);
        if (t >= TOTAL_DUR) {
          this.finish(false);
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _startAmbientLoop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const loop = () => {
        if (!this.active || this.playing) return;
        this._drawParticles('dawn');
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _seekByClick(ev) {
      if (!this.playing) return;
      const bar = ev.currentTarget;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const targetT = ratio * TOTAL_DUR;
      this.fallbackTime = targetT;
      this.startWallTs = performance.now();
      this.firedCues.clear();
      CUES.forEach((c) => {
        if (c.t < targetT - 0.1) this.firedCues.add(c.t);
      });
      try {
        this.audio.currentTime = targetT;
      } catch (_) {}
      this._renderFrame(targetT);
    }

    _toggleMute() {
      this.muted = !this.muted;
      if (this.audio) this.audio.muted = this.muted;
      const btn = this.overlay.querySelector('#intro-mute-btn');
      if (btn) btn.innerHTML = muteIconSvg(this.muted);
    }

    _onKey(ev) {
      if (!this.active) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.finish(true);
      } else if (ev.key === ' ' && !this.playing) {
        ev.preventDefault();
        this._startPlaybackFromGesture();
      } else if (ev.key === 'm' || ev.key === 'M') {
        this._toggleMute();
      }
    }

    _setScene(sceneId, progress01) {
      const nodes = this.overlay.querySelectorAll('.intro-scene');
      const scene = SCENES.find((s) => s.id === sceneId);
      nodes.forEach((n) => {
        const isAct = n.dataset.scene === sceneId;
        n.classList.toggle('active', isAct);
        if (isAct && scene) {
          n.style.setProperty('--kb-start', scene.kb);
          n.style.setProperty('--kb-end', scene.kbEnd);
          if (this.lastSceneId !== sceneId) {
            n.style.setProperty('--kb-dur', `${Math.max(3, scene.end - scene.start + 1.2).toFixed(2)}s`);
            n.classList.remove('kb-run');
            void n.offsetWidth;
            n.classList.add('kb-run');
          }
        }
      });

      const grade = this.overlay.querySelector('#intro-color-grade');
      if (grade && scene) grade.className = `intro-color-grade mood-${scene.mood}`;

      const chap = this.overlay.querySelector('#intro-chapter');
      if (chap && scene && this.lastSceneId !== sceneId) {
        const labels = {
          legion: isEn() ? 'I · THE GOLDEN LEGIONS' : '第一章 · 黄金军团',
          cavalry: isEn() ? 'II · THUNDER OF THE CHARGE' : '第二章 · 铁骑奔雷',
          volley: isEn() ? 'II · VOLLEY & SIEGE' : '第二章 · 箭雨与巨械',
          fall: isEn() ? 'III · THE FALL OF THE EMPIRE' : '第三章 · 帝国沦陷',
          rebirth: isEn() ? 'IV · FROM THE EMBERS' : '第四章 · 火种重燃',
          citadel: isEn() ? 'V · ENDLESS GLORY' : '终章 · 无尽荣耀'
        };
        chap.textContent = labels[sceneId] || '';
      }

      this.lastSceneId = sceneId;
      void progress01;
    }

    _fireCue(kind) {
      const stage = this.overlay.querySelector('#intro-stage');
      const flash = this.overlay.querySelector('#intro-flash');
      if (kind.startsWith('shake-') && stage) {
        const cls = kind === 'shake-heavy' ? 'intro-shake-heavy' : 'intro-shake-med';
        stage.classList.remove('intro-shake-heavy', 'intro-shake-med');
        void stage.offsetWidth;
        stage.classList.add(cls);
        setTimeout(() => stage.classList.remove(cls), 460);
      }
      if (kind.startsWith('flash-') && flash) {
        flash.className = `intro-flash ${kind}`;
        void flash.offsetWidth;
        flash.classList.add('go');
        setTimeout(() => flash.classList.remove('go'), 620);
      }
    }

    _renderFrame(t) {
      // 进度条
      const pct = Math.max(0, Math.min(100, (t / TOTAL_DUR) * 100));
      const fill = this.overlay.querySelector('#intro-progress-fill');
      if (fill) fill.style.width = `${pct.toFixed(2)}%`;

      // 当前幕
      let scene = SCENES[SCENES.length - 1];
      for (const s of SCENES) {
        if (t >= s.start && t < s.end) {
          scene = s;
          break;
        }
      }
      const p01 = Math.max(0, Math.min(1, (t - scene.start) / (scene.end - scene.start)));
      this._setScene(scene.id, p01);

      // 关键冲击触发
      for (const c of CUES) {
        if (t >= c.t && !this.firedCues.has(c.t)) {
          this.firedCues.add(c.t);
          this._fireCue(c.kind);
        }
      }

      // 字幕
      const subBox = this.overlay.querySelector('#intro-subtitle-box');
      const subEn = this.overlay.querySelector('#intro-sub-en');
      const subZh = this.overlay.querySelector('#intro-sub-zh');
      const activeSub = SUBTITLES.find((s) => t >= s.start && t <= s.end);
      if (activeSub) {
        subEn.textContent = activeSub.en;
        subZh.textContent = isEn() ? '' : activeSub.zh;
        subZh.style.display = isEn() ? 'none' : 'block';
        subBox.classList.add('show');
      } else {
        subBox.classList.remove('show');
      }

      // 终幕片名卡（52.6s 起优雅淡入，与最后一句旁白收尾自然衔接）
      const titleCard = this.overlay.querySelector('#intro-title-card');
      titleCard.classList.toggle('show', t >= 52.6);

      // 粒子系统
      this._drawParticles(scene.mood);
    }

    _initParticles() {
      this.particles = [];
      for (let i = 0; i < 64; i++) {
        this.particles.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.0 + Math.random() * 2.8,
          vx: (Math.random() - 0.5) * 0.0012,
          vy: (Math.random() - 0.5) * 0.001,
          a: 0.25 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    _resizeCanvas() {
      const cv = this.overlay && this.overlay.querySelector('#intro-particles');
      if (!cv) return;
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
    }

    _drawParticles(mood) {
      const cv = this.overlay && this.overlay.querySelector('#intro-particles');
      if (!cv) return;
      const ctx = cv.getContext('2d');
      const w = cv.width || window.innerWidth;
      const h = cv.height || window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const palette = {
        dawn: [255, 224, 150],
        battle: [255, 138, 60],
        ash: [255, 92, 48],
        hope: [255, 232, 168],
        glory: [254, 240, 138]
      };
      const [cr, cg, cb] = palette[mood] || palette.dawn;

      for (const p of this.particles) {
        if (mood === 'ash') {
          p.y += 0.0022 + p.r * 0.0005;
          p.x += Math.sin(p.phase += 0.03) * 0.0008 - 0.0005;
          if (p.y > 1.05) { p.y = -0.04; p.x = Math.random(); }
        } else if (mood === 'battle') {
          p.x += 0.0028 + p.r * 0.0007;
          p.y -= 0.0018 + p.r * 0.0004;
          if (p.x > 1.05 || p.y < -0.05) { p.x = Math.random() * 0.7; p.y = 1.04; }
        } else {
          p.y -= 0.0007 + p.r * 0.00025;
          p.x += Math.sin(p.phase += 0.015) * 0.00035;
          if (p.y < -0.04) { p.y = 1.04; p.x = Math.random(); }
        }
        const px = p.x * w;
        const py = p.y * h;
        const rad = mood === 'ash' ? p.r * 1.15 : p.r;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${p.a * (mood === 'ash' ? 0.72 : 0.58)})`;
        ctx.shadowColor = `rgba(${cr},${cg},${cb},0.85)`;
        ctx.shadowBlur = rad * 4;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    finish(skipped = false) {
      if (!this.active) return;
      this.active = false;
      this.playing = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      window.removeEventListener('keydown', this._keyHandler);
      window.removeEventListener('resize', this._resizeHandler);
      this.markSeen();

      try {
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch (_) {}

      this.overlay.classList.add('fade-out');
      setTimeout(() => {
        this.overlay.classList.add('hidden');
        this.overlay.classList.remove('fade-out');
        this.onComplete({ skipped });
      }, 460);
    }
  }

  return { IntroPlayer, SCENES, SUBTITLES, TOTAL_DUR, SEEN_KEY };
})();
