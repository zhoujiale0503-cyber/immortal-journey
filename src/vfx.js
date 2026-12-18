// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 战斗碰撞 / 兵种演出 / 阵亡流光 / 技能风暴 VFX 引擎
// 纯原生离线实现（零依赖、无 fetch、无 ES Module），通过 #fx-layer 叠加播放
// ============================================================================

window.GameVFX = (function () {
  function getFxLayer() {
    let layer = document.getElementById('fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'fx-layer';
      layer.className = 'fx-layer';
      document.body.appendChild(layer);
    }
    return layer;
  }

  function isReducedMotion() {
    return document.body.classList.contains('reduced-motion');
  }

  function getSpeedScale(ui) {
    try {
      const sp = ui && ui.settings ? ui.settings.animSpeed : 'medium';
      if (sp === 'fast') return 0.65;
      if (sp === 'slow') return 1.32;
    } catch (_) {}
    return 1.0;
  }

  function classifyWeapon(cardId) {
    if (cardId === 'knight' || cardId === 'royal_knight' || cardId === 'judgment_knight') return 'charge';
    if (cardId === 'catapult') return 'siege';
    if (cardId === 'goblin_musketeer') return 'musket';
    if (cardId === 'archer' || cardId === 'crossbowman' || cardId === 'castle') return 'ranged';
    if (cardId === 'mage_corps' || cardId === 'fallen_angel') return 'magic';
    if (cardId === 'orc_berserker') return 'heavy_melee';
    if (cardId === 'elf_ranger') return 'twin_melee';
    return 'melee';
  }

  function centerOf(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, rect: r };
  }

  function snapshotUnit(uid, fallbackRow) {
    if (uid) {
      const el = document.querySelector(`[data-unit-uid="${uid}"]`);
      const c = centerOf(el);
      if (c) return { ...c, el, found: true };
    }
    if (fallbackRow) {
      const laneEl = document.querySelector(`.lane-row[data-row="${fallbackRow}"] .lane-stage`);
      const c = centerOf(laneEl);
      if (c) return { ...c, el: laneEl, found: false };
    }
    return null;
  }

  function snapshotHero(pid) {
    const el = document.getElementById(pid === 'player' ? 'player-hero-bar' : 'ai-hero-bar');
    return centerOf(el);
  }

  function snapshotGraveyard() {
    const desktop = document.getElementById('graveyard-box');
    const dc = centerOf(desktop);
    if (dc) return { ...dc, el: desktop };
    const mob = document.getElementById('mob-grave-btn');
    const mc = centerOf(mob);
    if (mc) return { ...mc, el: mob };
    return { x: 56, y: window.innerHeight * 0.48, w: 60, h: 60, el: null };
  }

  function pulseElementClass(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  function shakeBoard(level = 'light') {
    if (isReducedMotion()) return;
    const board = document.getElementById('battlefield-grid');
    if (!board) return;
    const cls = level === 'heavy' ? 'vfx-shake-heavy' : level === 'medium' ? 'vfx-shake-med' : 'vfx-shake-light';
    pulseElementClass(board, cls, level === 'heavy' ? 420 : 280);
  }

  function spawnShockwave(x, y, kind = 'attack', scale = 1) {
    const fx = getFxLayer();
    const ring = document.createElement('div');
    ring.className = `shockwave shockwave-${kind}`;
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    if (scale !== 1) ring.style.setProperty('--sw-scale', String(scale));
    fx.appendChild(ring);
    setTimeout(() => ring.remove(), 520);
  }

  function spawnSparks(x, y, count = 10, color = '#fbbf24', spread = 68, dur = 440) {
    if (isReducedMotion()) return;
    const fx = getFxLayer();
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('div');
      sp.className = 'vfx-spark';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const dist = spread * (0.45 + Math.random() * 0.75);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const size = 3 + Math.random() * 4.5;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.width = `${size}px`;
      sp.style.height = `${size}px`;
      sp.style.background = color;
      sp.style.boxShadow = `0 0 ${size * 2.2}px ${color}`;
      fx.appendChild(sp);
      sp.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1.2)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.1)`, opacity: 0 }
        ],
        { duration: dur * (0.78 + Math.random() * 0.4), easing: 'cubic-bezier(0.12, 0.85, 0.25, 1)', fill: 'forwards' }
      ).onfinish = () => sp.remove();
    }
  }

  function spawnSlashArc(x, y, angleDeg, color = '#fde68a', glow = '#f97316', scale = 1, dur = 260) {
    const fx = getFxLayer();
    const wrap = document.createElement('div');
    wrap.className = 'vfx-slash-arc';
    wrap.style.left = `${x}px`;
    wrap.style.top = `${y}px`;
    wrap.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg) scale(${scale})`;
    wrap.innerHTML = `<svg viewBox="0 0 140 140" width="126" height="126" overflow="visible">
      <defs>
        <linearGradient id="slg-${Math.floor(Math.random() * 99999)}" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${color}" stop-opacity="0"/>
          <stop offset="45%" stop-color="${color}" stop-opacity="0.98"/>
          <stop offset="85%" stop-color="#ffffff" stop-opacity="1"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="M 16 112 Q 52 24 126 24 Q 68 50 32 118 Z"
        fill="${color}" opacity="0.92"
        style="filter: drop-shadow(0 0 10px ${glow}) drop-shadow(0 0 4px #fff);" />
    </svg>`;
    fx.appendChild(wrap);
    wrap.animate(
      [
        { opacity: 0, transform: `translate(-50%, -50%) rotate(${angleDeg - 28}deg) scale(${scale * 0.55})` },
        { opacity: 1, transform: `translate(-50%, -50%) rotate(${angleDeg + 4}deg) scale(${scale * 1.12})`, offset: 0.42 },
        { opacity: 0, transform: `translate(-50%, -50%) rotate(${angleDeg + 22}deg) scale(${scale * 1.28})` }
      ],
      { duration: dur, easing: 'cubic-bezier(0.16, 0.9, 0.3, 1)', fill: 'forwards' }
    ).onfinish = () => wrap.remove();
  }

  function spawnProjectileArrow(from, to, kind = 'ranged', dur = 240, onHit = null) {
    const fx = getFxLayer();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const el = document.createElement('div');
    el.className = `vfx-projectile proj-${kind}`;
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    if (kind === 'musket') {
      el.innerHTML = `<div class="vfx-bullet-streak"></div>`;
    } else if (kind === 'magic') {
      el.innerHTML = `<div class="vfx-magic-lance"></div>`;
    } else {
      // 写实箭矢/弩箭 SVG
      el.innerHTML = `<svg viewBox="0 0 88 24" width="76" height="22" overflow="visible">
        <line x1="8" y1="12" x2="72" y2="12" stroke="#d4b178" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="84,12 66,5 70,12 66,19" fill="#f8fafc" stroke="#475569" stroke-width="1"/>
        <polygon points="18,12 6,5 12,12 6,19" fill="#e2e8f0" opacity="0.95"/>
        <line x1="20" y1="12" x2="68" y2="12" stroke="rgba(255,244,214,0.8)" stroke-width="1.2"/>
      </svg>`;
    }
    fx.appendChild(el);
    el.animate(
      [
        { transform: `translate(-50%, -50%) rotate(${angle}deg) scale(0.85)`, opacity: 0.9 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${angle}deg) scale(1.08)`, opacity: 1 }
      ],
      { duration: dur, easing: 'cubic-bezier(0.22, 0.7, 0.4, 1)', fill: 'forwards' }
    ).onfinish = () => {
      el.remove();
      if (onHit) onHit();
    };
  }

  function spawnPierceLines(x, y, angleDeg, color = '#fef08a', dur = 260) {
    const fx = getFxLayer();
    const wrap = document.createElement('div');
    wrap.className = 'vfx-pierce-burst';
    wrap.style.left = `${x}px`;
    wrap.style.top = `${y}px`;
    wrap.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg)`;
    wrap.innerHTML = `<div class="pierce-core" style="background:linear-gradient(90deg, transparent, ${color}, #fff, ${color}, transparent);"></div>
      <div class="pierce-cross"></div>`;
    fx.appendChild(wrap);
    wrap.animate(
      [
        { opacity: 1, transform: `translate(-50%, -50%) rotate(${angleDeg}deg) scaleX(0.35) scaleY(0.7)` },
        { opacity: 1, transform: `translate(-50%, -50%) rotate(${angleDeg}deg) scaleX(1.35) scaleY(1.25)`, offset: 0.4 },
        { opacity: 0, transform: `translate(-50%, -50%) rotate(${angleDeg}deg) scaleX(1.65) scaleY(0.4)` }
      ],
      { duration: dur, easing: 'ease-out', fill: 'forwards' }
    ).onfinish = () => wrap.remove();
  }

  function spawnSiegeBoulder(from, to, dur = 430, onHit = null) {
    const fx = getFxLayer();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const arcLift = Math.min(180, Math.max(95, Math.hypot(dx, dy) * 0.46));
    const el = document.createElement('div');
    el.className = 'vfx-boulder';
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    el.innerHTML = `<span class="boulder-core"></span>`;
    fx.appendChild(el);
    const anim = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.7) rotate(0deg)', opacity: 0.95 },
        { transform: `translate(calc(-50% + ${dx * 0.35}px), calc(-50% + ${dy * 0.35 - arcLift}px)) scale(1.28) rotate(130deg)`, opacity: 1, offset: 0.42 },
        { transform: `translate(calc(-50% + ${dx * 0.72}px), calc(-50% + ${dy * 0.72 - arcLift * 0.65}px)) scale(1.18) rotate(240deg)`, opacity: 1, offset: 0.74 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.85) rotate(360deg)`, opacity: 1 }
      ],
      { duration: dur, easing: 'cubic-bezier(0.28, 0.12, 0.72, 0.9)', fill: 'forwards' }
    );
    anim.onfinish = () => {
      el.remove();
      if (onHit) onHit();
    };
  }

  function spawnCavalryCharge(from, to, isRoyal = false, dur = 300, onHit = null) {
    const fx = getFxLayer();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    // 起跑扬尘波纹
    spawnShockwave(from.x, from.y, 'dust', 0.85);
    spawnSparks(from.x, from.y, 6, '#d6c3a0', 40, 260);
    // 冲锋长枪金红彗星尾迹
    const lance = document.createElement('div');
    lance.className = `vfx-charge-lance ${isRoyal ? 'lance-royal' : ''}`;
    lance.style.left = `${from.x}px`;
    lance.style.top = `${from.y}px`;
    lance.style.width = `${Math.max(85, Math.min(180, Math.hypot(dx, dy) * 0.65))}px`;
    fx.appendChild(lance);
    lance.animate(
      [
        { transform: `translate(-85%, -50%) rotate(${angle}deg) scaleX(0.45)`, opacity: 0.15 },
        { transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55}px)) rotate(${angle}deg) scaleX(1.15)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-15% + ${dx}px), calc(-50% + ${dy}px)) rotate(${angle}deg) scaleX(0.6)`, opacity: 0 }
      ],
      { duration: dur, easing: 'cubic-bezier(0.18, 0.9, 0.3, 1)', fill: 'forwards' }
    ).onfinish = () => {
      lance.remove();
      if (onHit) onHit();
    };
    setTimeout(() => {
      if (onHit) return; // already invoked by onfinish
    }, dur + 30);
  }

  function spawnLightningBolt(x, y, color = '#7dd3fc', outer = '#3b82f6', width = 62, dur = 360) {
    const fx = getFxLayer();
    const startY = Math.max(0, y - Math.max(240, window.innerHeight * 0.42));
    const h = Math.max(180, y - startY);
    const segs = 7;
    let pts = `${width / 2},0`;
    for (let i = 1; i < segs; i++) {
      const yy = (h * i) / segs;
      const jitter = (Math.random() - 0.5) * width * 0.92;
      pts += ` ${width / 2 + jitter},${yy}`;
    }
    pts += ` ${width / 2},${h}`;

    // 分支电弧
    const bStart = Math.floor(segs * 0.45);
    const by1 = (h * bStart) / segs;
    const bPts = `${width / 2},${by1} ${width / 2 + (Math.random() > 0.5 ? 20 : -20)},${by1 + h * 0.16} ${width / 2 + (Math.random() > 0.5 ? 30 : -30)},${by1 + h * 0.28}`;

    const el = document.createElement('div');
    el.className = 'vfx-lightning-bolt';
    el.style.left = `${x - width / 2}px`;
    el.style.top = `${startY}px`;
    el.style.width = `${width}px`;
    el.style.height = `${h}px`;
    el.innerHTML = `<svg viewBox="0 0 ${width} ${h}" width="${width}" height="${h}" overflow="visible">
      <polyline points="${pts}" fill="none" stroke="${outer}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" style="filter:blur(3px);"/>
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 8px ${outer});"/>
      <polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${bPts}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
    </svg>`;
    fx.appendChild(el);
    el.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { opacity: 0.45, offset: 0.34 },
        { opacity: 1, offset: 0.48 },
        { opacity: 0 }
      ],
      { duration: dur, easing: 'ease-out', fill: 'forwards' }
    ).onfinish = () => el.remove();
  }

  function spawnStormVeil(kind = 'storm', dur = 680) {
    if (isReducedMotion()) return;
    const fx = getFxLayer();
    const veil = document.createElement('div');
    veil.className = `vfx-storm-veil veil-${kind}`;
    fx.appendChild(veil);
    setTimeout(() => veil.remove(), dur + 60);
  }

  function spawnSoulStream(from, to, opts = {}) {
    const fx = getFxLayer();
    const color = opts.color || '#38bdf8';
    const glow = opts.glow || '#a855f7';
    const dur = opts.dur || 560;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const curveLift = (opts.curveLift !== undefined ? opts.curveLift : -Math.max(70, Math.min(160, Math.hypot(dx, dy) * 0.25)));
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2 + curveLift;

    const minX = Math.min(from.x, to.x, mx) - 40;
    const minY = Math.min(from.y, to.y, my) - 40;
    const svgW = Math.max(from.x, to.x, mx) - minX + 40;
    const svgH = Math.max(from.y, to.y, my) - minY + 40;

    // 渐变 SVG 拖尾光带
    const svgWrap = document.createElement('div');
    svgWrap.className = 'vfx-soul-ribbon';
    svgWrap.style.left = `${minX}px`;
    svgWrap.style.top = `${minY}px`;
    const dPath = `M ${from.x - minX} ${from.y - minY} Q ${mx - minX} ${my - minY} ${to.x - minX} ${to.y - minY}`;
    svgWrap.innerHTML = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" overflow="visible">
      <path d="${dPath}" fill="none" stroke="${glow}" stroke-width="6" stroke-linecap="round" opacity="0.4" style="filter:blur(3px);" class="soul-path"/>
      <path d="${dPath}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" opacity="0.92" class="soul-path"/>
    </svg>`;
    fx.appendChild(svgWrap);
    svgWrap.animate(
      [
        { opacity: 0 },
        { opacity: 0.95, offset: 0.28 },
        { opacity: 0.85, offset: 0.65 },
        { opacity: 0 }
      ],
      { duration: dur + 140, easing: 'ease-out', fill: 'forwards' }
    ).onfinish = () => svgWrap.remove();

    // 沿贝塞尔曲线飞行的流光灵魂光点（3颗错落光珠）
    for (let k = 0; k < 3; k++) {
      const orb = document.createElement('div');
      orb.className = 'vfx-soul-orb';
      const sz = 14 - k * 3;
      orb.style.width = `${sz}px`;
      orb.style.height = `${sz}px`;
      orb.style.background = k === 0 ? '#fff' : color;
      orb.style.boxShadow = `0 0 ${16 - k * 3}px ${color}, 0 0 ${26 - k * 5}px ${glow}`;
      fx.appendChild(orb);

      const delay = k * 58;
      const steps = 16;
      const frames = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const inv = 1 - t;
        const px = inv * inv * from.x + 2 * inv * t * mx + t * t * to.x;
        const py = inv * inv * from.y + 2 * inv * t * my + t * t * to.y;
        const sc = 0.55 + Math.sin(t * Math.PI) * 0.72;
        frames.push({
          left: `${px}px`,
          top: `${py}px`,
          transform: `translate(-50%, -50%) scale(${sc})`,
          opacity: t > 0.9 ? (1 - t) * 10 : 1
        });
      }
      const anim = orb.animate(frames, {
        duration: dur,
        delay,
        easing: 'cubic-bezier(0.32, 0.08, 0.45, 1)',
        fill: 'forwards'
      });
      anim.onfinish = () => {
        orb.remove();
        if (k === 0 && opts.onArrive) opts.onArrive();
      };
    }
  }

  function cloneCardGhost(el, rect) {
    if (!el || !rect) return null;
    const ghost = el.cloneNode(true);
    ghost.removeAttribute('data-unit-uid');
    ghost.className = `${el.className} vfx-card-ghost`;
    ghost.style.position = 'fixed';
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.margin = '0';
    ghost.style.pointerEvents = 'none';
    ghost.style.zIndex = '112';
    ghost.style.transition = 'none';
    return ghost;
  }

  function spawnFloatingNumber(x, y, text, kind = 'info', delayMs = 0) {
    setTimeout(() => {
      const fx = getFxLayer();
      const f = document.createElement('div');
      const jitterX = (Math.random() - 0.5) * 28;
      f.className = `floating-num float-${kind}`;
      f.textContent = text;
      f.style.left = `${x + jitterX}px`;
      f.style.top = `${y - 8}px`;
      fx.appendChild(f);
      const life = kind === 'fatal' || kind === 'crit' ? 1280 : 1080;
      setTimeout(() => f.remove(), life);
    }, delayMs);
  }

  // ===========================================================================
  // VFX 控制器（绑定在 GameUI 实例上，负责同步快照 + 错峰播放）
  // ===========================================================================
  class VFXController {
    constructor(ui) {
      this.ui = ui;
      this._pendingDeaths = new Map(); // uid -> { snap, ev, hasFinalCounter }
      this._combatBatchDelay = new Map(); // uid -> delayMs
    }

    onCombatClash(ev) {
      const speed = getSpeedScale(this.ui);
      const isCounter = ev.phase === 'counter' || ev.phase === 'final_counter' || ev.phase === 'preemptive';
      const isFinalCounter = ev.phase === 'final_counter';
      const delay = Math.floor((ev.delayMs || 0) * speed);

      // 立即在 render() 之前快照精确屏幕坐标
      const from =
        ev.atkUid
          ? snapshotUnit(ev.atkUid, ev.atkRow)
          : snapshotHero(ev.atkOwner) || snapshotUnit(null, ev.atkRow);
      const to =
        ev.targetType === 'hero'
          ? snapshotHero(ev.targetOwner)
          : snapshotUnit(ev.defUid, ev.defRow);

      if (!from || !to) return;

      const style = classifyWeapon(ev.atkCardId);
      const isRoyal = ev.atkCardId === 'royal_knight' || ev.atkCardId === 'judgment_knight';

      if (isFinalCounter && ev.atkUid) {
        const pd = this._pendingDeaths.get(ev.atkUid);
        if (pd) pd.delayExtra = Math.max(pd.delayExtra || 0, Math.floor(290 * speed));
      }

      if (ev.defUid) {
        this._combatBatchDelay.set(ev.defUid, delay + Math.floor(110 * speed));
      }

      // 攻击方实时卡面短暂前倾（仅未阵亡或立即播放的主攻）
      const atkLiveEl = ev.atkUid ? document.querySelector(`[data-unit-uid="${ev.atkUid}"]`) : null;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

      setTimeout(() => {
        const fx = getFxLayer();

        // 若是临终反击且攻击方已从 DOM 移除，用猩红幽灵卡补一次反向突刺！
        let ghostForFinal = null;
        if (isFinalCounter) {
          const pd = this._pendingDeaths.get(ev.atkUid);
          if (pd && pd.snap && pd.snap.el) {
            ghostForFinal = cloneCardGhost(pd.snap.el, pd.snap.rect);
            ghostForFinal.classList.add('vfx-final-counter-flare');
            fx.appendChild(ghostForFinal);
            ghostForFinal.animate(
              [
                { transform: 'translate(0,0) scale(1)', filter: 'brightness(1.3) sepia(0.4) hue-rotate(-30deg)' },
                { transform: `translate(${dx * 0.42}px, ${dy * 0.42}px) scale(1.12)`, offset: 0.45 },
                { transform: 'translate(0,0) scale(1)', opacity: 0.9 }
              ],
              { duration: Math.floor(250 * speed), easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)' }
            ).onfinish = () => ghostForFinal.remove();
          }
        } else if (atkLiveEl && atkLiveEl.isConnected && !isReducedMotion()) {
          const lungeScale = style === 'charge' ? 0.56 : style === 'ranged' || style === 'siege' || style === 'musket' ? -0.14 : 0.36;
          atkLiveEl.animate(
            [
              { transform: 'translate(0, 0) scale(1)' },
              { transform: `translate(${dx * lungeScale}px, ${dy * lungeScale}px) scale(${style === 'charge' ? 1.14 : 1.05})`, offset: 0.45 },
              { transform: 'translate(0, 0) scale(1)' }
            ],
            { duration: Math.floor(240 * speed), easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)' }
          );
        }

        const onImpact = () => {
          const tgtLive = ev.defUid ? document.querySelector(`[data-unit-uid="${ev.defUid}"]`) : null;
          if (tgtLive && tgtLive.isConnected) {
            pulseElementClass(tgtLive, 'vfx-hit-flash', 260);
          } else if (ev.targetType === 'hero') {
            const hEl = document.getElementById(ev.targetOwner === 'player' ? 'player-hero-bar' : 'ai-hero-bar');
            pulseElementClass(hEl, 'vfx-hit-flash', 280);
          }

          if (ev.isJudgment) {
            spawnLightningBolt(to.x, to.y, '#fef08a', '#f59e0b', 54, Math.floor(320 * speed));
            spawnShockwave(to.x, to.y, 'judgment', 1.35);
            shakeBoard('heavy');
          }

          if (style === 'charge') {
            spawnShockwave(to.x, to.y, 'charge', 1.25);
            spawnSlashArc(to.x, to.y, angle, '#fde047', '#f97316', 1.12, Math.floor(250 * speed));
            spawnSparks(to.x, to.y, 14, '#fbbf24', 86, Math.floor(420 * speed));
            shakeBoard('heavy');
          } else if (style === 'siege') {
            spawnShockwave(to.x, to.y, 'siege', 1.4);
            spawnSparks(to.x, to.y, 16, '#fb923c', 96, Math.floor(480 * speed));
            shakeBoard('heavy');
          } else if (style === 'ranged' || style === 'musket') {
            spawnPierceLines(to.x, to.y, angle, style === 'musket' ? '#fdba74' : '#f8fafc', Math.floor(250 * speed));
            spawnShockwave(to.x, to.y, isCounter ? 'counter' : 'pierce', 0.95);
            spawnSparks(to.x, to.y, 9, style === 'musket' ? '#fb923c' : '#fef3c7', 64, Math.floor(340 * speed));
            shakeBoard('light');
          } else if (style === 'magic') {
            spawnShockwave(to.x, to.y, 'spell', 1.15);
            spawnSparks(to.x, to.y, 12, ev.atkCardId === 'fallen_angel' ? '#c084fc' : '#38bdf8', 78, Math.floor(420 * speed));
            shakeBoard('medium');
          } else if (style === 'heavy_melee') {
            spawnSlashArc(to.x, to.y, isCounter ? angle + 14 : angle - 12, '#fca5a5', '#ef4444', 1.22, Math.floor(280 * speed));
            spawnShockwave(to.x, to.y, 'attack', 1.15);
            spawnSparks(to.x, to.y, 12, '#ef4444', 76, Math.floor(380 * speed));
            shakeBoard('medium');
          } else if (style === 'twin_melee') {
            spawnSlashArc(to.x, to.y, angle - 28, '#a7f3d0', '#10b981', 0.95, Math.floor(210 * speed));
            setTimeout(() => spawnSlashArc(to.x, to.y, angle + 32, '#f0fdf4', '#34d399', 0.95, Math.floor(210 * speed)), 75);
            spawnSparks(to.x, to.y, 8, '#6ee7b7', 58, Math.floor(320 * speed));
            shakeBoard('light');
          } else {
            const cColor = isCounter ? '#fca5a5' : '#fef9c3';
            const cGlow = isCounter ? '#ef4444' : '#f59e0b';
            spawnSlashArc(to.x, to.y, isCounter ? 155 : 28, cColor, cGlow, isCounter ? 1.0 : 1.05, Math.floor(250 * speed));
            spawnShockwave(to.x, to.y, isCounter ? 'counter' : 'attack', 1.0);
            spawnSparks(to.x, to.y, 9, isCounter ? '#f87171' : '#fde68a', 60, Math.floor(350 * speed));
            shakeBoard(isFinalCounter ? 'medium' : 'light');
          }
        };

        if (style === 'ranged' || style === 'musket' || style === 'magic') {
          spawnProjectileArrow(from, to, style, Math.floor((style === 'musket' ? 140 : 210) * speed), onImpact);
        } else if (style === 'siege') {
          spawnSiegeBoulder(from, to, Math.floor(390 * speed), onImpact);
        } else if (style === 'charge') {
          spawnCavalryCharge(from, to, isRoyal, Math.floor(250 * speed), onImpact);
        } else {
          setTimeout(onImpact, Math.floor(75 * speed));
        }
      }, delay);
    }

    onUnitDied(ev) {
      const speed = getSpeedScale(this.ui);
      const snap = snapshotUnit(ev.uid, ev.row);
      if (!snap) return;

      const entry = { snap, ev, delayExtra: 0 };
      this._pendingDeaths.set(ev.uid, entry);

      // 延迟一帧启动碎裂+流光入墓，以便若该单位触发「临终反击」可以先把反击演出播完！
      setTimeout(() => {
        this._pendingDeaths.delete(ev.uid);
        const fx = getFxLayer();
        const extraDelay = entry.delayExtra || 0;

        setTimeout(() => {
          // 幽灵残影碎裂消散
          if (snap.el) {
            const ghost = cloneCardGhost(snap.el, snap.rect);
            if (ghost) {
              ghost.classList.add('vfx-death-dissolve');
              fx.appendChild(ghost);
              setTimeout(() => ghost.remove(), 420);
            }
          }

          const streamColor = ev.isDerived ? '#34d399' : ev.rarity === 'legendary' ? '#fde047' : ev.rarity === 'epic' ? '#c084fc' : '#7dd3fc';
          const streamGlow = ev.isDerived ? '#10b981' : ev.rarity === 'legendary' ? '#f59e0b' : '#a855f7';
          spawnSparks(snap.x, snap.y, ev.isDerived ? 10 : 14, streamColor, 76, 520);
          spawnShockwave(snap.x, snap.y, ev.isDerived ? 'deploy' : 'death', 0.95);

          if (!ev.isDerived) {
            const grave = snapshotGraveyard();
            spawnSoulStream(
              { x: snap.x, y: snap.y },
              { x: grave.x, y: grave.y },
              {
                color: streamColor,
                glow: streamGlow,
                dur: Math.floor(580 * speed),
                onArrive: () => {
                  if (grave.el) pulseElementClass(grave.el, 'vfx-grave-pulse', 460);
                  spawnSparks(grave.x, grave.y, 7, streamColor, 42, 340);
                }
              }
            );
          }
        }, extraDelay);
      }, 24);
    }

    onSpellVfx(ev) {
      const speed = getSpeedScale(this.ui);
      const casterPos = snapshotHero(ev.caster) || { x: window.innerWidth / 2, y: ev.caster === 'player' ? window.innerHeight - 90 : 90 };

      if (ev.kind === 'orb') {
        const tgt = snapshotUnit(ev.targetUid, ev.targetRow);
        if (!tgt) return;
        this._combatBatchDelay.set(ev.targetUid, Math.floor(230 * speed));
        spawnProjectileArrow(casterPos, tgt, 'magic', Math.floor(240 * speed), () => {
          spawnShockwave(tgt.x, tgt.y, 'spell', 1.2);
          spawnSparks(tgt.x, tgt.y, 14, '#7dd3fc', 76, 420);
          shakeBoard('light');
        });
      } else if (ev.kind === 'lightning') {
        const tgt = snapshotUnit(ev.targetUid, ev.targetRow);
        if (!tgt) return;
        this._combatBatchDelay.set(ev.targetUid, Math.floor(90 * speed));
        spawnStormVeil('flash', 260);
        spawnLightningBolt(tgt.x, tgt.y, '#e0f2fe', '#38bdf8', 70, Math.floor(380 * speed));
        spawnShockwave(tgt.x, tgt.y, 'lightning', 1.3);
        spawnSparks(tgt.x, tgt.y, 16, '#7dd3fc', 88, 460);
        shakeBoard('heavy');
      } else if (ev.kind === 'thunderstorm') {
        spawnStormVeil('storm', Math.floor(720 * speed));
        shakeBoard('heavy');
        const targets = ev.targets || [];
        targets.forEach((t, idx) => {
          const snap = snapshotUnit(t.uid, t.row);
          if (!snap) return;
          const d = Math.floor(idx * 95 * speed);
          this._combatBatchDelay.set(t.uid, d + Math.floor(70 * speed));
          setTimeout(() => {
            spawnLightningBolt(snap.x, snap.y, '#e0f2fe', '#3b82f6', 68, Math.floor(360 * speed));
            spawnShockwave(snap.x, snap.y, 'lightning', 1.25);
            spawnSparks(snap.x, snap.y, 12, '#7dd3fc', 76, 420);
            if (idx % 2 === 0) shakeBoard('medium');
          }, d);
        });
      } else if (ev.kind === 'mana_surge') {
        spawnShockwave(casterPos.x, casterPos.y, 'mana', 1.3);
        spawnSparks(casterPos.x, casterPos.y, 12, '#38bdf8', 68, 480);
      } else if (ev.kind === 'terrain_wave') {
        const laneEl = document.querySelector(`.lane-row[data-row="${ev.row}"]`);
        if (laneEl) {
          pulseElementClass(laneEl, 'vfx-lane-wave', 600);
          const c = centerOf(laneEl);
          if (c) spawnSparks(c.x, c.y, 14, ev.terrain === 'forest' ? '#4ade80' : ev.terrain === 'mountain' ? '#cbd5e1' : '#fde047', 120, 500);
        }
      }
    }

    onHeroSkillVfx(ev) {
      const speed = getSpeedScale(this.ui);
      const casterPos = snapshotHero(ev.caster) || { x: window.innerWidth / 2, y: ev.caster === 'player' ? window.innerHeight - 90 : 90 };

      if (ev.kind === 'archmage_storm') {
        // 大魔法师·魔力风暴：全屏奥术风暴暗幕 + 多道巨型雷霆贯穿敌军
        spawnStormVeil('arcane', Math.floor(880 * speed));
        spawnShockwave(casterPos.x, casterPos.y, 'arcane', 1.8);
        shakeBoard('heavy');
        const targets = ev.targets || [];
        targets.forEach((t, idx) => {
          const snap = snapshotUnit(t.uid, t.row);
          if (!snap) return;
          const d = Math.floor((120 + idx * 105) * speed);
          this._combatBatchDelay.set(t.uid, d + Math.floor(70 * speed));
          setTimeout(() => {
            spawnLightningBolt(snap.x, snap.y, '#dbeafe', '#6366f1', 78, Math.floor(420 * speed));
            spawnShockwave(snap.x, snap.y, 'arcane', 1.35);
            spawnSparks(snap.x, snap.y, 16, '#93c5fd', 96, 480);
            shakeBoard('medium');
          }, d);
        });
      } else if (ev.kind === 'paladin_summon') {
        const tgt = snapshotUnit(ev.uid, ev.row);
        if (tgt) {
          const fx = getFxLayer();
          const beam = document.createElement('div');
          beam.className = 'vfx-holy-pillar';
          beam.style.left = `${tgt.x}px`;
          beam.style.top = `${tgt.y}px`;
          fx.appendChild(beam);
          setTimeout(() => beam.remove(), 680);
          spawnShockwave(tgt.x, tgt.y, 'judgment', 1.4);
          spawnSparks(tgt.x, tgt.y, 16, '#fde047', 90, 520);
        }
      } else if (ev.kind === 'emperor_order') {
        const unitSnap = snapshotUnit(ev.unitUid, null);
        if (unitSnap) {
          spawnSoulStream(casterPos, unitSnap, { color: '#fde047', glow: '#ef4444', dur: Math.floor(260 * speed), curveLift: -40 });
          spawnShockwave(unitSnap.x, unitSnap.y, 'charge', 1.15);
        }
      } else if (ev.kind === 'necro_revive') {
        const grave = snapshotGraveyard();
        const count = Math.max(1, ev.count || 1);
        for (let i = 0; i < count; i++) {
          setTimeout(() => {
            spawnSoulStream(grave, casterPos, { color: '#e9d5ff', glow: '#9333ea', dur: Math.floor(540 * speed), curveLift: -110 });
          }, i * 160);
        }
        if (grave.el) pulseElementClass(grave.el, 'vfx-grave-pulse', 560);
      }
    }

    onFloatUnit(ev) {
      const snap = snapshotUnit(ev.uid, ev.row);
      if (!snap) return;
      const delay = this._combatBatchDelay.get(ev.uid) || 0;
      if (this._combatBatchDelay.has(ev.uid)) {
        // 用完即清，避免后续无关漂字被延迟
        setTimeout(() => this._combatBatchDelay.delete(ev.uid), 20);
      }
      spawnFloatingNumber(snap.x, snap.y, ev.text, ev.kind || 'info', delay);
    }

    onFloatHero(ev) {
      const snap = snapshotHero(ev.pid);
      if (!snap) return;
      spawnFloatingNumber(snap.x, snap.y, ev.text, ev.kind || 'damage', 0);
    }
  }

  return { VFXController, classifyWeapon, spawnFloatingNumber, spawnShockwave };
})();
