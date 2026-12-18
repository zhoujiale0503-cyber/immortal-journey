// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 西幻写实风格专属矢量徽章图标库
// 全面替代默认系统 Emoji，提供统一鎏金/秘银/宝石/锻钢质感的战术图标
// ============================================================================

window.GameIcons = (function () {
  // 共享全局渐变定义（在文档初始化时注入隐藏 SVG defs，供所有徽章复用）
  const SHARED_DEFS = `
    <svg id="fi-shared-defs" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;">
      <defs>
        <linearGradient id="fi-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4b8"/>
          <stop offset="45%" stop-color="#e8b84b"/>
          <stop offset="100%" stop-color="#8c5a18"/>
        </linearGradient>
        <linearGradient id="fi-bronze" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f2cf88"/>
          <stop offset="50%" stop-color="#b87e34"/>
          <stop offset="100%" stop-color="#5c3912"/>
        </linearGradient>
        <linearGradient id="fi-mana" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="#e0f7ff"/>
          <stop offset="35%" stop-color="#38bdf8"/>
          <stop offset="80%" stop-color="#1d4ed8"/>
          <stop offset="100%" stop-color="#172554"/>
        </linearGradient>
        <linearGradient id="fi-ruby" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="#fecaca"/>
          <stop offset="40%" stop-color="#ef4444"/>
          <stop offset="100%" stop-color="#7f1d1d"/>
        </linearGradient>
        <linearGradient id="fi-steel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f8fafc"/>
          <stop offset="48%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
        <linearGradient id="fi-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#bbf7d0"/>
          <stop offset="50%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#064e3b"/>
        </linearGradient>
        <linearGradient id="fi-flame" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="45%" stop-color="#f97316"/>
          <stop offset="100%" stop-color="#b91c1c"/>
        </linearGradient>
        <linearGradient id="fi-violet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f3e8ff"/>
          <stop offset="50%" stop-color="#a855f7"/>
          <stop offset="100%" stop-color="#4c1d95"/>
        </linearGradient>
        <linearGradient id="fi-stone" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#cbd5e1"/>
          <stop offset="55%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
      </defs>
    </svg>
  `;

  // 每个图标均为 24x24 精雕西幻纹章 SVG
  const PATHS = {
    // 预备兵：鎏金军备徽盾 + 交叉长矛战旗
    reserves: `
      <path d="M12 2.2L20 5.4V11.8C20 16.9 16.5 20.5 12 22.2C7.5 20.5 4 16.9 4 11.8V5.4L12 2.2Z" fill="url(#fi-bronze)" stroke="#fde68a" stroke-width="1.35"/>
      <path d="M12 4.5L17.6 6.8V11.7C17.6 15.4 15.1 18.2 12 19.6C8.9 18.2 6.4 15.4 6.4 11.7V6.8L12 4.5Z" fill="#2c1d10" opacity="0.82"/>
      <path d="M12 6.4L13.7 10.6L16.5 11.5L13.7 12.6L12 17.4L10.3 12.6L7.5 11.5L10.3 10.6Z" fill="url(#fi-gold)"/>
      <circle cx="12" cy="11.6" r="1.4" fill="#fffbeb"/>
    `,
    // 魔力：切面蔚蓝奥术魔晶 + 鎏金托座
    mana: `
      <polygon points="12,1.6 18.6,9.2 15.8,21.2 12,22.6 8.2,21.2 5.4,9.2" fill="url(#fi-mana)" stroke="#bae6fd" stroke-width="1.25" stroke-linejoin="round"/>
      <polygon points="12,1.6 15.6,9.4 12,17.2 8.4,9.4" fill="#e0f2fe" opacity="0.52"/>
      <path d="M12 1.6V22.6M5.4 9.2H18.6" stroke="#e0f7ff" stroke-width="0.7" opacity="0.55"/>
      <path d="M8.6 19.4L12 22.4L15.4 19.4" fill="none" stroke="url(#fi-gold)" stroke-width="1.6" stroke-linecap="round"/>
    `,
    // 攻击力：锻钢西幻长剑
    atk: `
      <path d="M19.8 3.2L14.2 5.2L7.8 11.6L12.4 16.2L18.8 9.8L20.8 4.2Z" fill="url(#fi-steel)" stroke="#1e293b" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M18.6 5.4L10.4 13.6" stroke="#ffffff" stroke-width="1.1" opacity="0.75"/>
      <path d="M6.4 10.2L13.8 17.6" stroke="url(#fi-gold)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M8.5 15.5L4.6 19.4" stroke="url(#fi-bronze)" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="4.2" cy="19.8" r="1.7" fill="url(#fi-gold)" stroke="#5c3912" stroke-width="0.8"/>
    `,
    // 生命值：红宝石心形纹章
    hp: `
      <path d="M12 21.4C12 21.4 3.4 15.8 3.4 9.2C3.4 5.9 5.9 3.6 8.8 3.6C10.5 3.6 11.4 4.5 12 5.6C12.6 4.5 13.5 3.6 15.2 3.6C18.1 3.6 20.6 5.9 20.6 9.2C20.6 15.8 12 21.4 12 21.4Z" fill="url(#fi-ruby)" stroke="#fde68a" stroke-width="1.25"/>
      <path d="M7.2 7.2C8 6.2 9.4 6.2 10.2 7.2" fill="none" stroke="#fff1f2" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/>
    `,
    // 射程：鎏金反曲弓与羽箭
    range: `
      <path d="M7.5 3.4C14.8 4.4 18.8 9.2 17.6 18.2" fill="none" stroke="url(#fi-gold)" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="7.5" y1="3.4" x2="17.6" y2="18.2" stroke="#e2e8f0" stroke-width="0.9" opacity="0.75"/>
      <line x1="4.4" y1="19.6" x2="19.4" y2="4.6" stroke="url(#fi-steel)" stroke-width="1.8" stroke-linecap="round"/>
      <polygon points="20.6,3.4 15.6,4.5 19.5,8.4" fill="url(#fi-gold)"/>
      <path d="M4.2 16.8L4.4 19.6L7.2 19.8" fill="none" stroke="#ef4444" stroke-width="1.5" stroke-linecap="round"/>
    `,
    // 行动力：青铜飞翼战靴
    move: `
      <path d="M8.5 5.2H14V12.8L18.8 15.2C19.8 15.7 20.2 16.8 19.8 18H6.5V15.4L8.5 13.2V5.2Z" fill="url(#fi-bronze)" stroke="#fde68a" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="M8.5 8.2C5.2 7.4 3.4 5.5 3 3.6C5.6 4 7.6 5.2 9 6.6Z" fill="url(#fi-gold)"/>
      <path d="M8.2 11C5.4 10.6 3.8 9.4 3.4 7.8C5.6 8.2 7.4 9 8.6 9.8Z" fill="#fde68a"/>
    `,
    // 英雄技能：奥术雷霆星徽
    skill: `
      <polygon points="13.8,2 5.4,13.2 11.4,13.2 10.2,22 18.6,10.8 12.6,10.8" fill="url(#fi-gold)" stroke="#fffbeb" stroke-width="1.1" stroke-linejoin="round"/>
    `,
    // 牌库 / 手牌：鎏金铜扣魔法典籍
    deck: `
      <rect x="4.6" y="3" width="14.8" height="18" rx="2.2" fill="#451a03" stroke="url(#fi-gold)" stroke-width="1.5"/>
      <line x1="7.8" y1="3.4" x2="7.8" y2="20.6" stroke="url(#fi-gold)" stroke-width="1.2"/>
      <polygon points="13.6,7.6 15.2,11.6 13.6,15.6 12,11.6" fill="url(#fi-mana)" stroke="#fde68a" stroke-width="0.9"/>
    `,
    // 公共墓地：哥特石碑与幽蓝魂火
    grave: `
      <path d="M6.4 19.5V10.5C6.4 6.4 8.9 3.6 12 3.6C15.1 3.6 17.6 6.4 17.6 10.5V19.5Z" fill="url(#fi-stone)" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="4.2" y="19" width="15.6" height="2.4" rx="1" fill="#475569" stroke="#94a3b8" stroke-width="0.9"/>
      <path d="M12 7.5V14.2M9.5 10.2H14.5" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="12" cy="10.2" r="1.4" fill="#38bdf8"/>
    `,
    // 规则书 / 战报：皇家火漆卷轴
    rules: `
      <path d="M6.2 4.2H17.8C19 4.2 19.8 5 19.8 6.2V17.8C19.8 19 19 19.8 17.8 19.8H6.2C5 19.8 4.2 19 4.2 17.8V6.2C4.2 5 5 4.2 6.2 4.2Z" fill="#e7d3a8" stroke="url(#fi-bronze)" stroke-width="1.5"/>
      <line x1="7.8" y1="8.4" x2="16.2" y2="8.4" stroke="#5c3912" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="7.8" y1="11.8" x2="16.2" y2="11.8" stroke="#5c3912" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="7.8" y1="15.2" x2="12.8" y2="15.2" stroke="#5c3912" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="15.8" cy="15.6" r="2.3" fill="url(#fi-ruby)" stroke="#fde68a" stroke-width="0.9"/>
    `,
    // 卡组构筑：符文战锤锻造徽
    builder: `
      <path d="M14.2 4.2L19.8 9.8L16.6 13L11 7.4Z" fill="url(#fi-steel)" stroke="url(#fi-gold)" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M13.5 10.5L5.2 18.8" stroke="url(#fi-bronze)" stroke-width="3" stroke-linecap="round"/>
      <circle cx="15.4" cy="8.6" r="1.3" fill="#fde047"/>
    `,
    // 全卡图鉴：鎏金肖像画框
    gallery: `
      <rect x="3.8" y="4.2" width="16.4" height="15.6" rx="2.2" fill="#1e1510" stroke="url(#fi-gold)" stroke-width="1.8"/>
      <path d="M6.2 16.5L10.4 11.4L13.8 14.8L16 12.6L18 16.5Z" fill="url(#fi-emerald)"/>
      <circle cx="15.2" cy="8.6" r="1.8" fill="#fde047"/>
    `,
    // 新手教程：大魔法师星芒法杖
    tutorial: `
      <line x1="6.4" y1="20.4" x2="15.2" y2="9.8" stroke="url(#fi-bronze)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M16.2 3.2L17.4 6.6L21 7.6L17.4 8.8L16.2 12.2L15 8.8L11.4 7.6L15 6.6Z" fill="url(#fi-mana)" stroke="#e0f2fe" stroke-width="0.9"/>
    `,
    // 设置：黄铜星盘齿轮
    settings: `
      <circle cx="12" cy="12" r="7.4" fill="none" stroke="url(#fi-gold)" stroke-width="2.6" stroke-dasharray="3.2 2.6"/>
      <circle cx="12" cy="12" r="4.4" fill="#2c1d10" stroke="url(#fi-gold)" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="1.7" fill="#fde68a"/>
    `,
    // 音乐：中世纪鎏金竖琴
    music: `
      <path d="M7.2 19.6V5.2C11.5 5.2 14.5 7.4 17.4 6.2C18.6 11.6 15.6 16.4 11.8 19.6Z" fill="none" stroke="url(#fi-gold)" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="10" y1="6.6" x2="10" y2="18.6" stroke="#fef08a" stroke-width="0.95"/>
      <line x1="12.6" y1="7.4" x2="12.6" y2="17.8" stroke="#fef08a" stroke-width="0.95"/>
      <line x1="15" y1="7.2" x2="15" y2="15.2" stroke="#fef08a" stroke-width="0.95"/>
      <line x1="5.8" y1="19.8" x2="13.8" y2="19.8" stroke="url(#fi-gold)" stroke-width="2.2" stroke-linecap="round"/>
    `,
    // 弃牌转化：炼金圣杯烈焰
    discard: `
      <path d="M12 2.6C14.8 5.8 16.6 8.2 16.6 11.4C16.6 14 14.6 16 12 16C9.4 16 7.4 14 7.4 11.4C7.4 9.5 8.5 7.5 10 5.8C10 7.4 10.8 8.4 11.8 8.8C11.2 6.8 11.3 4.6 12 2.6Z" fill="url(#fi-flame)"/>
      <path d="M6.4 16.4H17.6L15.4 20.8H8.6Z" fill="url(#fi-bronze)" stroke="#fde68a" stroke-width="1.1"/>
    `,
    // 结束回合：黄铜时间沙漏
    endturn: `
      <line x1="6.4" y1="3.4" x2="17.6" y2="3.4" stroke="url(#fi-gold)" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="6.4" y1="20.6" x2="17.6" y2="20.6" stroke="url(#fi-gold)" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M7.6 4.4H16.4L12 12L7.6 4.4Z" fill="#fde68a" opacity="0.85" stroke="url(#fi-bronze)" stroke-width="1.1"/>
      <path d="M12 12L16.4 19.6H7.6L12 12Z" fill="url(#fi-flame)" opacity="0.82" stroke="url(#fi-bronze)" stroke-width="1.1"/>
    `,
    // 皇冠（先手/皇帝）
    crown: `
      <path d="M3.6 18.2L5.2 7.4L9.6 11.4L12 5.4L14.4 11.4L18.8 7.4L20.4 18.2Z" fill="url(#fi-gold)" stroke="#713f12" stroke-width="1.1" stroke-linejoin="round"/>
      <circle cx="12" cy="14.5" r="1.5" fill="url(#fi-ruby)"/>
      <rect x="4" y="18.2" width="16" height="2.4" rx="1" fill="url(#fi-bronze)"/>
    `,
    // 战火 / 预备攻击
    fire: `
      <path d="M12.4 2.2C16.2 6.2 18.6 9.6 18.6 13.8C18.6 17.8 15.6 21 12 21C8.2 21 5.4 17.8 5.4 13.8C5.4 10.6 7.4 8 9.2 6C9.1 8.2 10.2 9.6 11.5 10.2C10.9 7.6 11.2 4.8 12.4 2.2Z" fill="url(#fi-flame)" stroke="#fef08a" stroke-width="1"/>
    `,
    // 动态轮转：双弧星盘
    flip: `
      <path d="M6.2 9.2A7 7 0 0 1 17.8 7.6" fill="none" stroke="url(#fi-gold)" stroke-width="2.1" stroke-linecap="round"/>
      <polygon points="19.6,9.8 18.8,4.6 14.8,8.4" fill="url(#fi-gold)"/>
      <path d="M17.8 14.8A7 7 0 0 1 6.2 16.4" fill="none" stroke="url(#fi-mana)" stroke-width="2.1" stroke-linecap="round"/>
      <polygon points="4.4,14.2 5.2,19.4 9.2,15.6" fill="url(#fi-mana)"/>
    `,
    // 主界面：城堡塔楼徽章
    home: `
      <path d="M5.2 20V9.5L12 3.8L18.8 9.5V20H14.4V14.4H9.6V20Z" fill="url(#fi-bronze)" stroke="#fde68a" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M3.4 10.6L12 3.4L20.6 10.6" fill="none" stroke="url(#fi-gold)" stroke-width="2" stroke-linecap="round"/>
    `,
    // 地形徽章
    plains: `
      <path d="M3.4 16.6C7.5 13.4 16.5 13.4 20.6 16.6V19.6H3.4Z" fill="url(#fi-gold)"/>
      <path d="M12 5.2V14.4M12 7.4L9.2 5.8M12 9.8L14.8 8.2M12 11.8L9.2 10.4" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round"/>
    `,
    mountain: `
      <polygon points="2.8,19.4 9.6,6.2 14.6,14.8 17,10.6 21.2,19.4" fill="url(#fi-stone)" stroke="#e2e8f0" stroke-width="1.1" stroke-linejoin="round"/>
      <polygon points="9.6,6.2 7.4,10.4 9.8,9.4 11.6,10.6" fill="#f8fafc"/>
    `,
    forest: `
      <polygon points="12,3 6.2,11.6 9.4,11.6 5.4,17.2 18.6,17.2 14.6,11.6 17.8,11.6" fill="url(#fi-emerald)" stroke="#bbf7d0" stroke-width="1" stroke-linejoin="round"/>
      <rect x="10.7" y="17.2" width="2.6" height="3.6" fill="url(#fi-bronze)"/>
    `
  };

  function ensureDefs() {
    if (document.getElementById('fi-shared-defs')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = SHARED_DEFS;
    if (document.body && wrap.firstElementChild) {
      document.body.prepend(wrap.firstElementChild);
    }
  }

  function svg(name, sizeClass = 'fi-sm') {
    const body = PATHS[name] || PATHS.atk;
    return `<span class="fi ${sizeClass}" aria-hidden="true"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${body}</svg></span>`;
  }

  // 自动将页面静态 HTML 中所有 <i data-fi="xxx"></i> 替换为西幻矢量徽章
  function hydrateStaticIcons(root = document) {
    ensureDefs();
    root.querySelectorAll('i[data-fi]').forEach((el) => {
      const name = el.dataset.fi;
      const sz = el.dataset.fiSize || 'fi-sm';
      el.outerHTML = svg(name, sz);
    });
  }

  // 便捷地形图标映射
  function terrainSvg(terrainId, sizeClass = 'fi-xs') {
    if (terrainId === 'mountain' || terrainId === 'hills') return svg('mountain', sizeClass);
    if (terrainId === 'forest' || terrainId === 'woodland' || terrainId === 'mountain_forest') return svg('forest', sizeClass);
    return svg('plains', sizeClass);
  }

  return { svg, hydrateStaticIcons, terrainSvg, ensureDefs };
})();
