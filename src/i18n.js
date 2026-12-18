// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 中英文双语离线本地化引擎 (i18n)
// 纯原生 JS，零构建、零 ES Module、100% 兼容双击 index.html 与 file:///
// ============================================================================

window.GameI18N = (function () {
  const STORAGE_KEY = 'immortal_journey_lang_v1';
  let currentLang = loadLang();

  function loadLang() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === 'en' || v === 'zh') return v;
    } catch (_) {}
    return 'zh';
  }

  function saveLang(lang) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
  }

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  const UI = {
    zh: {
      // 大厅与战旗
      gameTitle: '不朽之旅',
      gameSub: 'IMMORTAL JOURNEY',
      btnPlay: '开始对战',
      btnTutorial: '新手教程',
      btnBuilder: '卡组构筑',
      btnGallery: '全卡图鉴',
      btnRules: '规则书',
      btnSettings: '设置',
      bulletinTabLabel: '皇家战报',
      bulletinTitle: '皇家战报 · 游戏公告',
      bulletinVer: 'v1.0.0 基创版',
      bulletinClose: '收起',
      bulletinDontShow: '本次更新不再自动弹出（下次更新恢复）',
      btabNews: '最新更新',
      btabBalance: '规则与平衡',
      btabTips: '制胜贴士',
      newsHighlight: '欢迎来到《不朽之旅》v1.0.0 基创版！',
      newsL1: '<strong>全卡写实油画卡面</strong>：22 张写实奇幻卡面原画与四档黄铜/宝石/雕花/黄金稀有度边框全部实装。',
      newsL2: '<strong>写实奇幻沙盘</strong>：橡木战棋桌面、6 种随机写实地形、4 位英雄盾徽立绘与古罗马军团战旗主界面。',
      newsL3: '<strong>动态居中战线与全屏缩放</strong>：支持自由插入相邻位、扇形握牌、飞牌突刺及全屏卡牌等比放大。',
      newsL4: '<strong>中英双语 & 扩展设置</strong>：新增右上角即时中英文切换、音量滑块、卡牌尺寸预设与快捷键支持。',
      balHighlight: '1.0.0 核心规则与平衡定档',
      balL1: '<strong>弃法术回魔 / 弃部队回血</strong>：弃置法术手牌回复 <strong>1 点魔力</strong>（上限 5），弃置部队/建筑回 1 血；手牌已有 <strong>4 张法术</strong>时不再抽获法术牌！',
      balL2: '<strong>五选三 & 进攻回合抽 2</strong>：开局改为 4 费优先【五选三】，每第 3 回合【预备攻击回合】抽 2 张。',
      balL3: '<strong>【底线反扑】</strong>：己方底线被敌占时，部队牌可发动免还击强攻，清线即顺势落位。',
      balL4: '<strong>大魔法师 & 投石机</strong>：大魔法师每 3 个己方回合回 1 魔；投石机实装【抛射】。',
      tipsHighlight: '新指挥官必看 4 条铁律',
      tipsL1: '<strong>拖拽出牌与红线瞄准</strong>：手牌向上拖出或按住部队拖出瞄准箭头，松手即出击（亦支持点选）。',
      tipsL2: '<strong>双节奏爆发窗</strong>：每第 3 回合抽 2 张；第 6 / 12 / 18 回合先后手永久轮转，后手方连动两回合！',
      tipsL3: '<strong>灵活弃牌转化</strong>：法术卡手就弃掉回 1 魔，缺血就弃部队回 1 血！',
      tipsL4: '<strong>卡组构筑与快捷键</strong>：按 <code>F</code> 切换全屏、<code>M</code> 静音、<code>Esc</code> 取消或关闭弹窗。',
      // 顶栏与局内
      backHome: '主界面',
      defaultPrompt: '请选择参战英雄，开启战局。',
      confirmCast: '确认释放法术',
      cancelAction: '取消',
      musicOn: '音乐: 开',
      musicOff: '音乐: 关',
      restart: '重开',
      fullscreenEnter: '全屏',
      fullscreenExit: '退出全屏',
      tutorName: '大魔法师导师',
      exitTutorial: '退出教程',
      // 左右信息牌
      plaqueDeck: '双方牌堆',
      enemyDeck: '敌方牌库',
      enemyHand: '敌方手牌',
      myDeck: '我方牌库',
      myHand: '我方手牌',
      reshuffleNote: '首轮牌库进行中',
      plaqueGrave: '公共墓地',
      graveFoot: '点击检视阵亡牌',
      turnPrefix: '第',
      turnSuffix: '回合',
      statusInit: '准备开局',
      prepBadgeInit: '预备攻击(抽2): 2回合',
      flipBadgeInit: '动态轮转: 5回合',
      skillReady: '技能就绪',
      heroSkill: '英雄技能',
      discardMode: '弃牌转化',
      endTurn: '结束回合',
      plaqueReserves: '预备兵',
      resNextInit: '下回合补给 +2（不清空）',
      plaqueMana: '魔力',
      manaPendingInit: '通过卡牌与特效获取',
      tabInspector: '详情',
      tabLog: '战报',
      inspectorEmpty: '悬停或点击任意卡牌、场上单位、战线地形或英雄查看详细规则与数值。',
      // 弹窗标题与按钮
      close: '关闭',
      back: '返回',
      cancel: '取消',
      mobileLogTitle: '实时战报与详情',
      setupTitle: '匹配设置 · 选择出战卡组',
      setupSub: '英雄已绑定至每套卡组中；点击【编辑卡组与英雄】可随时切换英雄或调整 60 张卡表。单机对手英雄与卡组（3 套默认预设之一）将随机生成。',
      setupDeckSection: '1. 选择出战卡组（自动携带对应绑定英雄）',
      setupAiRandTitle: '单机对手：随机英雄 × 随机默认卡组',
      setupAiRandDesc: '开战时随机抽取 4 位英雄之一，并从 3 套官方默认 60 张卡组中任选一套迎战。',
      setupDiffSection: '2. 选择 AI 对手爵位难度',
      setupOrderSection: '3. 预先行动权（开局先手）',
      orderRandom: '随机掷硬币',
      orderPlayer: '我方先手',
      orderAi: '敌方先手',
      setupOpenBuilder: '编辑卡组与英雄',
      startMatch: '进入起手调度（五选三）',
      mulliganTitle: '初始手牌调度（五选三）',
      mulliganSelected: '已选：',
      mulliganConfirm: '确认起手并开战（剩余 2 张洗回牌堆）',
      shapeTitle: '【塑造】选择一张 0 费衍生地形牌',
      shapeSub: '选中的地形牌消耗为 0 魔力，加入手牌后可施加至任意战线（按开局基座自动合成二类地形或还原），使用后直接消失。',
      shapeMtn: '山地',
      shapeMtnHint: '+平原=丘陵<br />+森林=山林',
      shapePln: '平原',
      shapePlnHint: '+山地=丘陵<br />+森林=林地',
      shapeFor: '森林',
      shapeForHint: '+平原=林地<br />+山地=山林',
      graveTitle: '公共墓地',
      rulesTitle: '《不朽之旅》1.0.0 完整规则书',
      galleryTitle: '《不朽之旅》1.0.0 全卡图鉴',
      builderTitle: '60 张自定义卡组构筑器',
      detailTitle: '卡牌详情鉴赏',
      returnGallery: '返回图鉴',
      profileTitle: '指挥官档案 · 爵位挑战与账号登录',
      quickInspectTitle: '卡牌详情',
      // 设置面板
      settingsTitle: '游戏设置',
      setTabDisplay: '显示与语言',
      setTabAudio: '音频调节',
      setTabPlay: '对战与手感',
      setTabHelp: '辅助与数据',
      setLangLabel: '界面语言 / Language',
      setLangDesc: '即时切换中文简体与英文界面（包含卡牌、英雄与地形说明）',
      setFsLabel: '全屏模式（推荐桌面端）',
      setFsDesc: '全屏后场地与所有卡牌将等比放大，也可按快捷键 F 切换',
      setCardSizeLabel: '战场与手牌尺寸倍率',
      setCardSizeDesc: '自由调整场上与手牌卡牌的视觉放大比例（全屏下推荐宽大或巨幅）',
      sizeStandard: '标准',
      sizeLarge: '宽大',
      sizeHuge: '巨幅',
      setTableLabel: '对局牌桌风格',
      setTableDesc: '切换 2K 高清对战桌面：酒馆木桌、贵族议会桌或粗犷石板',
      tableTavern: '酒馆木桌',
      tableCouncil: '议会桌',
      tableStone: '粗犷石板',
      setEmbersLabel: '大厅余烬与微尘特效',
      setEmbersDesc: '关闭可略微节省移动端电量与 GPU 开销',
      setBannerAnimLabel: '战旗开场滚展动画',
      setBannerAnimDesc: '控制回到主界面时是否播放古罗马军团旗向下滚展动画',
      setBulletinLabel: '本次更新自动弹出皇家战报',
      setBulletinDesc: '开启后每次打开游戏将自动展示当前版本公告',
      setBgmLabel: '背景音乐（大厅 / 战斗）',
      setBgmDesc: '控制 4 首管弦配乐开关与音量大小（快捷键 M 一键静音）',
      setBgmVol: '音乐音量',
      setSfxLabel: '卡牌、技能与按钮音效',
      setSfxDesc: '控制真实兵器拟音、法术轰鸣与 UI 反馈声',
      setSfxVol: '音效音量',
      setSpeedLabel: '动画与 AI 出牌展示速度',
      setSpeedDesc: '调节 AI 亮牌停留、飞牌与攻击动画的播放节奏',
      speedSlow: '慢速',
      speedMedium: '中速',
      speedFast: '快速',
      setAimGuideLabel: '动态弯曲瞄准箭头',
      setAimGuideDesc: '拖拽出牌或攻击时显示西幻鎏金瞄准轨迹与锁定准星',
      setReducedMotionLabel: '减少动态晃动',
      setReducedMotionDesc: '关闭屏幕震动与战旗微摆，适合低晕动或省电场景',
      setTutLabel: '实战新手教程',
      setTutDesc: '随时重温 9 步基础规则实战教学关卡',
      setTutBtn: '开始教程',
      setShortcutsLabel: '桌面端快捷键速查',
      setShortcutsDesc: '<code>F</code> 全屏切换 · <code>M</code> 音乐开关 · <code>Esc</code> 取消选择/关闭弹窗 · <code>E</code> 结束回合',
      setResetLabel: '恢复默认设置',
      setResetDesc: '将语言、音量、速度、特效等恢复为出厂推荐值',
      setResetBtn: '恢复默认',
      setOpenBulletinLabel: '立即查看皇家战报',
      setReplayIntroLabel: '重播开场动画',
      setReplayIntroDesc: '重新观看带英文配音与原创交响乐的 6 幕史诗序幕',
      setReplayIntroBtn: '重播序幕',
      setOpenBulletinDesc: '重新打开当前版本的更新内容与制胜贴士',
      setOpenBulletinBtn: '打开战报',
      enabledText: '已开启',
      disabledText: '已关闭',
      // 结算
      gameOverTitle: '对局结束',
      returnHome: '返回主界面',
      playAgain: '开启新对局',
      // 杂项
      langBtnText: 'EN',
      langBtnTitle: 'Switch to English',
      bgBtnLabel: '画卷',
      introBtnLabel: '序幕',
      bgDrawerTitle: '背景画卷 · 切换与轮换',
      bgPrev: '上一幅',
      bgNext: '下一幅',
      bgAutoOn: '自动轮换: 开',
      bgAutoOff: '自动轮换: 关',
      tavernBtnLabel: '酒馆',
      tavernTitle: '炉火酒馆 · 卡包招募（预留）',
      tavernSoon: '即将开放',
      tavernHeading: '旅店老板正在清点新一批卡包',
      tavernSub: '未来接入联机服务端后，可在此开启卡包、招募传说单位与领取每日悬赏。当前 v1.0.0 单机版已免费解锁全部基创卡牌。',
      packCore: '基创卡包',
      packArcane: '奥术秘匣',
      packImperial: '帝国军需箱',
      packLocked: '联机阶段开放'
    },
    en: {
      gameTitle: 'Immortal Journey',
      gameSub: 'FIVE-LANE TACTICS',
      btnPlay: 'PLAY',
      btnTutorial: 'TUTORIAL',
      btnBuilder: 'DECKS',
      btnGallery: 'GALLERY',
      btnRules: 'RULES',
      btnSettings: 'SETTINGS',
      bulletinTabLabel: 'HERALD',
      bulletinTitle: 'Royal Herald · Patch Notes',
      bulletinVer: 'v1.0.0 Core',
      bulletinClose: 'Close',
      bulletinDontShow: 'Do not auto-show until next update',
      btabNews: 'Updates',
      btabBalance: 'Rules & Balance',
      btabTips: 'Strategy Tips',
      newsHighlight: 'Welcome to Immortal Journey v1.0.0 Core!',
      newsL1: '<strong>Realistic Fantasy Oil Art</strong>: All 22 card paintings and 4 rarity brass/gem frames are live.',
      newsL2: '<strong>Tactile War Table</strong>: Oak tabletop, 6 realistic terrains, 4 hero crests & Roman vexillum menu.',
      newsL3: '<strong>Dynamic Lanes & Fullscreen Scale</strong>: Free slot insertion, fanned hand, and responsive fullscreen card scaling.',
      newsL4: '<strong>Bilingual & Rich Settings</strong>: Instant CN/EN toggle, volume sliders, card scale presets, and hotkeys.',
      balHighlight: '1.0.0 Core Rules & Balance',
      balL1: '<strong>Discard for Mana / HP</strong>: Discard a spell to gain <strong>+1 Mana</strong> (cap 5), or discard a unit/building to heal +1 HP. No spells drawn when holding <strong>4+ spells</strong>.',
      balL2: '<strong>Pick 3 of 5 & Draw 2</strong>: Opening mulligan favors cards ≤4 cost; every 3rd round draws 2 cards.',
      balL3: '<strong>Last Stand Strike</strong>: When your reserve line is breached, units in hand can strike free of counterattack.',
      balL4: '<strong>Archmage & Catapult</strong>: Archmage restores +1 Mana every 3 own turns; Catapult features [Arc Fire].',
      tipsHighlight: '4 Golden Rules for Commanders',
      tipsL1: '<strong>Drag & Aim</strong>: Drag cards upward or hold a ready unit to pull the gilded targeting arrow (click also works).',
      tipsL2: '<strong>Dual Tempo Windows</strong>: Draw 2 every 3rd round; turn order swaps permanently on rounds 6 / 12 / 18.',
      tipsL3: '<strong>Adaptive Discard</strong>: Burn excess spells for Mana, or spare units to patch up HP!',
      tipsL4: '<strong>Shortcuts</strong>: Press <code>F</code> for Fullscreen, <code>M</code> to Mute, <code>Esc</code> to cancel/close, <code>E</code> to end turn.',
      backHome: 'Home',
      defaultPrompt: 'Choose your heroes to begin the battle.',
      confirmCast: 'Cast Spell',
      cancelAction: 'Cancel',
      musicOn: 'Music: On',
      musicOff: 'Music: Off',
      restart: 'Restart',
      fullscreenEnter: 'Fullscreen',
      fullscreenExit: 'Exit Fullscreen',
      tutorName: 'Archmage Mentor',
      exitTutorial: 'Exit Tutorial',
      plaqueDeck: 'Decks',
      enemyDeck: 'Enemy Deck',
      enemyHand: 'Enemy Hand',
      myDeck: 'Your Deck',
      myHand: 'Your Hand',
      reshuffleNote: 'First deck cycle active',
      plaqueGrave: 'Graveyard',
      graveFoot: 'Inspect fallen cards',
      turnPrefix: 'Round ',
      turnSuffix: '',
      statusInit: 'Preparing',
      prepBadgeInit: 'Assault (Draw 2): 2T',
      flipBadgeInit: 'Order Swap: 5T',
      skillReady: 'Skill Ready',
      heroSkill: 'Hero Power',
      discardMode: 'Discard',
      endTurn: 'End Turn',
      plaqueReserves: 'Reserves',
      resNextInit: 'Next turn +2 (persists)',
      plaqueMana: 'Mana',
      manaPendingInit: 'Gained via cards & effects',
      tabInspector: 'Inspect',
      tabLog: 'Log',
      inspectorEmpty: 'Hover or click any card, unit, lane terrain, or hero to inspect stats and rules.',
      close: 'Close',
      back: 'Back',
      cancel: 'Cancel',
      mobileLogTitle: 'Battle Log & Details',
      orderRandom: 'Coin Flip',
      orderPlayer: 'Go First',
      orderAi: 'AI First',
      setupTitle: 'Match Setup · Select Deck',
      setupSub: 'Heroes are bound to each deck slot. Click [Edit Deck & Hero] to change hero or 60 cards. Single-player AI picks a random hero and 1 of 3 default preset decks.',
      setupDeckSection: '1. Choose Active Deck (Includes Bound Hero)',
      setupAiRandTitle: 'Solo AI: Random Hero × Random Preset Deck',
      setupAiRandDesc: 'Picks 1 of 4 heroes and 1 of 3 official 60-card preset decks at random each match.',
      setupDiffSection: '2. AI Noble Rank Difficulty',
      setupOrderSection: '3. Turn Order Initiative',
      setupOpenBuilder: 'Edit Deck & Hero',
      startMatch: 'Enter Mulligan (3 of 5)',
      mulliganTitle: 'Opening Mulligan (Pick 3 of 5)',
      mulliganSelected: 'Selected: ',
      mulliganConfirm: 'Confirm Hand & Fight (2 shuffled back)',
      shapeTitle: '[Shape] Pick a 0-Cost Terrain Spell',
      shapeSub: 'Costs 0 Mana. Apply to any lane to synthesize a Tier-2 terrain or restore its base; vanishes after use.',
      shapeMtn: 'Mountain',
      shapeMtnHint: '+Plains=Hills<br />+Forest=Cragwood',
      shapePln: 'Plains',
      shapePlnHint: '+Mountain=Hills<br />+Forest=Woodland',
      shapeFor: 'Forest',
      shapeForHint: '+Plains=Woodland<br />+Mountain=Cragwood',
      graveTitle: 'Shared Graveyard',
      rulesTitle: 'Immortal Journey v1.0.0 Rulebook',
      galleryTitle: 'Immortal Journey v1.0.0 Card Gallery',
      builderTitle: '60-Card Deck Builder',
      detailTitle: 'Card Artwork & Details',
      returnGallery: 'Back to Gallery',
      profileTitle: 'Commander Profile · Noble Ladder & Account',
      quickInspectTitle: 'Card Details',
      settingsTitle: 'Game Settings',
      setTabDisplay: 'Display & Lang',
      setTabAudio: 'Audio',
      setTabPlay: 'Gameplay',
      setTabHelp: 'Help & Data',
      setLangLabel: 'Language / 界面语言',
      setLangDesc: 'Instantly switch between English and Simplified Chinese (including cards, heroes & terrains)',
      setFsLabel: 'Fullscreen Mode',
      setFsDesc: 'Scales the war table and all cards proportionally. Hotkey: F',
      setCardSizeLabel: 'Card Size Scale',
      setCardSizeDesc: 'Adjust battlefield and hand card magnification (Large/Huge recommended in fullscreen)',
      sizeStandard: 'Normal',
      sizeLarge: 'Large',
      sizeHuge: 'Huge',
      setTableLabel: 'War Table Style',
      setTableDesc: 'Switch 2K tabletop: Tavern Oak, Royal Council, or Ancient Stone Slab',
      tableTavern: 'Tavern',
      tableCouncil: 'Council',
      tableStone: 'Stone',
      setEmbersLabel: 'Ambient Embers & Dust',
      setEmbersDesc: 'Disable to reduce mobile battery and GPU usage',
      setBannerAnimLabel: 'Banner Unroll Animation',
      setBannerAnimDesc: 'Play the Roman vexillum unrolling intro when returning to title screen',
      setBulletinLabel: 'Auto-Show Royal Herald on Update',
      setBulletinDesc: 'Automatically opens patch notes on startup for new versions',
      setBgmLabel: 'Background Music',
      setBgmDesc: 'Toggle 4 dynamic orchestral tracks (Hotkey: M)',
      setBgmVol: 'Music Volume',
      setSfxLabel: 'Sound Effects',
      setSfxDesc: 'Toggle foley, weapons, spells, and UI sounds',
      setSfxVol: 'SFX Volume',
      setSpeedLabel: 'Animation & AI Speed',
      setSpeedDesc: 'Adjust AI reveal hold, projectile, and combat pace',
      speedSlow: 'Slow',
      speedMedium: 'Normal',
      speedFast: 'Fast',
      setAimGuideLabel: 'Gilded Aim Arrow',
      setAimGuideDesc: 'Show curved aiming arrow and reticle when dragging cards/units',
      setReducedMotionLabel: 'Reduced Motion',
      setReducedMotionDesc: 'Disables screen shake and banner sway',
      setTutLabel: 'Interactive Tutorial',
      setTutDesc: 'Replay the 9-step core rules training scenario anytime',
      setTutBtn: 'Launch',
      setShortcutsLabel: 'Desktop Hotkeys',
      setShortcutsDesc: '<code>F</code> Fullscreen · <code>M</code> Mute BGM · <code>Esc</code> Cancel/Close · <code>E</code> End Turn',
      setResetLabel: 'Reset Settings',
      setResetDesc: 'Restore language, audio, speed, and display preferences to defaults',
      setResetBtn: 'Reset',
      setOpenBulletinLabel: 'Open Royal Herald',
      setReplayIntroLabel: 'Replay Opening Cinematic',
      setReplayIntroDesc: 'Watch the 6-act narrated prologue with original orchestral score again',
      setReplayIntroBtn: 'Replay Intro',
      setOpenBulletinDesc: 'View current version patch notes and strategy tips',
      setOpenBulletinBtn: 'View',
      enabledText: 'On',
      disabledText: 'Off',
      gameOverTitle: 'Match Ended',
      returnHome: 'Main Menu',
      playAgain: 'New Match',
      langBtnText: '中',
      langBtnTitle: '切换为中文',
      bgBtnLabel: 'Scenes',
      introBtnLabel: 'Intro',
      bgDrawerTitle: 'Backdrop Gallery · Rotate',
      bgPrev: 'Prev',
      bgNext: 'Next',
      bgAutoOn: 'Rotate: On',
      bgAutoOff: 'Rotate: Off',
      tavernBtnLabel: 'Tavern',
      tavernTitle: 'Hearth Tavern · Card Packs (Reserved)',
      tavernSoon: 'Coming Soon',
      tavernHeading: 'The Innkeeper Is Preparing Fresh Packs',
      tavernSub: 'Once online servers launch, open packs, summon legends, and claim daily bounties here. All core cards are free in v1.0.0.',
      packCore: 'Core Pack',
      packArcane: 'Arcane Reliquary',
      packImperial: 'Imperial Chest',
      packLocked: 'Opens Online'
    }
  };

  const HERO_EN = {
    paladin: {
      name: 'Paladin',
      title: 'Lightbringer',
      activeName: 'Judgment Knight',
      activeDesc: 'Summon a [Judgment Knight] (6/5/1, Move 2) to your reserve line; added to hand if full.',
      passiveName: 'Holy Light',
      passiveDesc: 'Restore 1 HP at the end of your turn (cap 30).'
    },
    archmage: {
      name: 'Archmage',
      title: 'Arcane Sovereign',
      activeName: 'Mana Storm',
      activeDesc: 'Deal (3 + enemy hand size) spell damage to all enemy units and mill up to 3 enemy deck cards.',
      passiveName: 'Arcane Flow',
      passiveDesc: 'Gain 1 Mana at the start of every 3rd own turn.'
    },
    emperor: {
      name: 'Emperor',
      title: 'Legion Commander',
      activeName: 'Marshal Order',
      activeDesc: 'Order a completed friendly unit to strike a valid target immediately with no fatigue and no counterattack.',
      passiveName: 'Imperial Levy',
      passiveDesc: 'Restore 1 HP whenever you deploy a unit (cap 25).'
    },
    necromancer: {
      name: 'Necromancer',
      title: 'Lord of Death',
      activeName: 'Raise the Dead',
      activeDesc: 'Return the top 2 cards from the shared graveyard to hand with -2 Reserves / -1 Mana cost.',
      passiveName: 'Death’s Favor',
      passiveDesc: 'All damage taken is fixed to 1 HP. Cannot heal by any means.'
    }
  };

  const CARD_EN = {
    conscript: { name: 'Conscript', desc: 'Basic infantry for low-cost line control.', review: 'Cheap frontline filler to claim empty lanes or make emergency Last Stand trades.' },
    archer: { name: 'Archer', desc: 'Range-2 direct fire support unit.', review: 'Solid early poke unit; scales well beside a Watchtower.' },
    spell_orb: { name: 'Arcane Orb', desc: 'Deal 2 spell damage to target unit.', review: 'Flexible removal that snipes rangers and unfinished towers, then reshuffles.' },
    abundant: { name: 'Surge', desc: 'Restore 1 Mana (cap 5).', review: 'Zero-cost tempo lubricant for spell decks and the Archmage.' },
    guard: { name: 'Footman', desc: 'Sturdy melee frontline unit.', review: 'Reliable 2-cost 2/2 anchor to contest the central lane.' },
    watchtower: { name: 'Watchtower', desc: '[Building·1T] [Vigilance] Adjacent allies gain +0/+1/+0.', review: 'Place between two allies for double aura value, though fragile while building.' },
    knight: { name: 'Knight', desc: '[Plains] +0/+1/+0. [Impact] Pushes non-building foe back on first eligible strike.', review: 'Fast Move-2 vanguard that knocks melee defenders out of counterattack range.' },
    crossbowman: { name: 'Crossbowman', desc: 'Range-2 elite direct-fire marksman.', review: 'Midgame backbone: 3 ATK cleanly removes light foes while 3 HP resists Arcane Orb.' },
    orc_berserker: { name: 'Orc Berserker', desc: '[Berserk] Gains +1/+1/+0 when surviving damage (once per turn).', review: 'Snowballs rapidly with Water Sprite healing or favorable skirmishes.' },
    lightning: { name: 'Lightning', desc: 'Deal 4 spell damage to target unit.', review: 'Hard single-target removal that deletes Mage Corps or dents Knights.' },
    elf_ranger: { name: 'Elf Ranger', desc: '[Forest] +1/+0/+0. [Agile] Counterattacks first against in-range foes.', review: 'Hard counter to light melee; virtually unkillable by 1-HP attackers in Forests.' },
    catapult: { name: 'Catapult', desc: '[Arc Fire] Ignores frontline blockers within Range 3.', review: 'Long-range siege engine that snipes backline Watchtowers and Mage Corps.' },
    water_sprite: { name: 'Water Sprite', desc: '[Mend] Restores 1 HP to adjacent allies on deploy.', review: 'Great tempo 3/2 body with dual-adjacent healing; pairs wonderfully with Berserkers.' },
    mana_crystal: { name: 'Mana Crystal', desc: 'Gain +3 Mana at the start of your next turn (cap 5).', review: '1-Mana investment fueling explosive Mana Storm or legendary plays next turn.' },
    royal_knight: { name: 'Royal Knight', desc: '[Plains] +0/+1/+0. [Impact] Knockback. [Royal] +1/+1/+0 when attacking.', review: 'Imperial spearhead that grows stronger with every charge.' },
    castle: { name: 'Citadel', desc: '[Building·2T] [Heavy Armor II] Reduces all incoming damage by 2.', review: 'Fortress with 4 ATK / Range 2 once built; shrugs off weak pokes completely.' },
    thunderstorm: { name: 'Thunderstorm', desc: 'Deal 3 spell damage to all enemy units.', review: 'Devastating board wipe against wide deployments; reshuffles into deck.' },
    goblin_musketeer: { name: 'Goblin Musketeer', desc: '[Cragwood] +1/+2/+0. [Ambush] Takes no counterattack when attacking.', review: 'Fragile but grants free poke; becomes a lethal 2/3 assassin on Cragwood.' },
    shape_terrain: { name: 'Terraform', desc: 'Create a 0-cost Mountain, Plains, or Forest spell (vanishes after use).', review: 'High-skill flex card to synthesize combos or wipe out enemy terrain bonuses.' },
    mage_corps: { name: 'Mage Corps', desc: '[Conflux] Gain 1 Mana when destroying an enemy unit.', review: 'Huge 7 ATK / Range 2 battery that refunds Mana on kills.' },
    fallen_angel: { name: 'Fallen Angel', desc: '[Decay] Random foe -1/-2/-0. [Radiance] Random ally +2/+1/+0 each turn.', review: '10/10 Range-2 finisher whose twin auras bury opponents quickly.' },
    judgment_knight: { name: 'Judgment Knight', desc: '[Token] [Judgment] Deals 2x damage to units with higher HP. Vanishes on death.', review: 'Paladin’s elite cavalry; swings for 10 damage against giants like Citadel.' },
    terrain_mountain: { name: 'Shape Mountain', desc: '[Token] Apply [Mountain] terrain to a lane. Vanishes after use.', review: '' },
    terrain_plains: { name: 'Shape Plains', desc: '[Token] Apply [Plains] terrain to a lane. Vanishes after use.', review: '' },
    terrain_forest: { name: 'Shape Forest', desc: '[Token] Apply [Forest] terrain to a lane. Vanishes after use.', review: '' }
  };

  const TERRAIN_EN = {
    plains: { name: 'Plains', desc: 'Tier-1 terrain. Activates [Plains] unit bonuses.' },
    mountain: { name: 'Mountain', desc: 'Tier-1 terrain. Activates [Mountain] unit bonuses.' },
    forest: { name: 'Forest', desc: 'Tier-1 terrain. Activates [Forest] unit bonuses.' },
    hills: { name: 'Hills', desc: 'Tier-2 (Plains+Mountain). Activates [Hills], [Plains], and [Mountain].' },
    mountain_forest: { name: 'Cragwood', desc: 'Tier-2 (Mountain+Forest). Activates [Cragwood], [Mountain], and [Forest].' },
    woodland: { name: 'Woodland', desc: 'Tier-2 (Plains+Forest). Activates [Woodland], [Plains], and [Forest].' },
    snow: { name: 'Tundra', desc: 'Tier-3 special terrain. Reverts to base after duration.' },
    desert: { name: 'Desert', desc: 'Tier-3 special terrain. Reverts to base after duration.' },
    swamp: { name: 'Swamp', desc: 'Tier-3 special terrain. Reverts to base after duration.' }
  };

  const KW_EN = {
    vigilance: { name: 'Vigilance', desc: 'Adjacent allies in the same lane gain +0/+1/+0.' },
    impact: { name: 'Impact', desc: 'First eligible strike knocks a non-building foe back one lane.' },
    berserk: { name: 'Berserk', desc: 'Gains +1/+1/+0 when taking non-lethal damage (once per turn).' },
    agile: { name: 'Agile', desc: 'Counterattacks first when attacked in range; avoids damage on kill.' },
    arcFire: { name: 'Arc Fire', desc: 'Ignores frontline blockers to hit any target in range (not heroes).' },
    healDeploy: { name: 'Mend', desc: 'On deploy, heals adjacent friendly units by 1 HP.' },
    royal: { name: 'Royal', desc: 'Gains +1/+1/+0 whenever initiating an attack.' },
    heavyArmor2: { name: 'Heavy Armor II', desc: 'Reduces all incoming damage by 2 once constructed.' },
    ambush: { name: 'Ambush', desc: 'Receives no counterattack when initiating an attack.' },
    surge: { name: 'Conflux', desc: 'Gain 1 Mana when killing an enemy unit (cap 5).' },
    fallen: { name: 'Decay', desc: 'Start of turn: random enemy unit gets -1/-2/-0.' },
    radiance: { name: 'Radiance', desc: 'Start of turn: random friendly unit gets +2/+1/+0.' },
    judgment: { name: 'Judgment', desc: 'Deals double damage to enemies with higher current HP.' },
    building: { name: 'Building', desc: 'Deploy to any owned lane; immobile, immune to knockback, must finish building.' }
  };

  const DIFF_EN = {
    knight: { name: 'Knight', tierLabel: 'Novice', desc: 'Casual sparring partner: plays freely and occasionally misses armor/lethal math.' },
    baron: { name: 'Baron', tierLabel: 'Normal', desc: 'Steady opponent: pushes lanes and casts basic spells without heavy sniping.' },
    count: { name: 'Count', tierLabel: 'Standard', desc: 'Balanced commander (Recommended): trades smartly, discards spells for mana, uses Last Stand.' },
    duke: { name: 'Duke', tierLabel: 'Hard', desc: 'Tactician: calculates armor/agile/impact accurately, snipes cores, and focuses fire.' },
    emperor: { name: 'Emperor', tierLabel: 'Master', desc: 'Grand Marshal: masters sequencing, spell finishers, mana burning, and multi-unit lethals.' }
  };

  const RARITY_EN = {
    common: 'Common',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
    token: 'Token'
  };

  const LANE_NAMES_EN = {
    1: 'Enemy Reserve',
    2: 'Enemy Front',
    3: 'Contested Line',
    4: 'Your Front',
    5: 'Your Reserve'
  };

  function t(key, fallback) {
    const dict = UI[currentLang] || UI.zh;
    if (dict[key] !== undefined) return dict[key];
    if (UI.zh[key] !== undefined) return UI.zh[key];
    return fallback !== undefined ? fallback : key;
  }

  function applyDOM(root = document) {
    root.documentElement && root.documentElement.setAttribute('lang', currentLang === 'en' ? 'en' : 'zh-CN');
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n, el.textContent);
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml, el.innerHTML);
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle, el.title);
    });
    if (window.GameIcons) {
      window.GameIcons.hydrateStaticIcons(root);
    }
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    saveLang(currentLang);
    applyDOM(document);
    window.dispatchEvent(new CustomEvent('ij-lang-changed', { detail: { lang: currentLang } }));
  }

  function cardName(defOrId) {
    const id = typeof defOrId === 'string' ? defOrId : defOrId && defOrId.id;
    if (currentLang === 'en' && CARD_EN[id]) return CARD_EN[id].name;
    if (typeof defOrId === 'object' && defOrId) return defOrId.name;
    const c = window.GameData && window.GameData.CARDS[id];
    return c ? c.name : id || '';
  }

  function cardDesc(def) {
    if (!def) return '';
    if (currentLang === 'en' && CARD_EN[def.id]) return CARD_EN[def.id].desc;
    return def.desc || '';
  }

  function cardReview(def) {
    if (!def) return '';
    if (currentLang === 'en' && CARD_EN[def.id] && CARD_EN[def.id].review) return CARD_EN[def.id].review;
    return def.review || '';
  }

  function heroName(defOrId) {
    const id = typeof defOrId === 'string' ? defOrId : defOrId && defOrId.id;
    if (currentLang === 'en' && HERO_EN[id]) return HERO_EN[id].name;
    if (typeof defOrId === 'object' && defOrId) return defOrId.name;
    const h = window.GameData && window.GameData.HEROES[id];
    return h ? h.name : id || '';
  }

  function heroTitle(def) {
    if (!def) return '';
    if (currentLang === 'en' && HERO_EN[def.id]) return HERO_EN[def.id].title;
    return def.title || '';
  }

  function heroActive(def) {
    if (!def) return { name: '', desc: '' };
    if (currentLang === 'en' && HERO_EN[def.id]) {
      return { name: HERO_EN[def.id].activeName, desc: HERO_EN[def.id].activeDesc };
    }
    return { name: def.active.name, desc: def.active.desc };
  }

  function heroPassive(def) {
    if (!def) return { name: '', desc: '' };
    if (currentLang === 'en' && HERO_EN[def.id]) {
      return { name: HERO_EN[def.id].passiveName, desc: HERO_EN[def.id].passiveDesc };
    }
    return { name: def.passive.name, desc: def.passive.desc };
  }

  function terrainName(defOrId) {
    const id = typeof defOrId === 'string' ? defOrId : defOrId && defOrId.id;
    if (currentLang === 'en' && TERRAIN_EN[id]) return TERRAIN_EN[id].name;
    if (typeof defOrId === 'object' && defOrId) return defOrId.name;
    const tr = window.GameData && window.GameData.TERRAINS[id];
    return tr ? tr.name : id || '';
  }

  function terrainDesc(def) {
    if (!def) return '';
    if (currentLang === 'en' && TERRAIN_EN[def.id]) return TERRAIN_EN[def.id].desc;
    return def.desc || '';
  }

  function kwName(id) {
    if (currentLang === 'en' && KW_EN[id]) return KW_EN[id].name;
    const k = window.GameData && window.GameData.KEYWORDS[id];
    return k ? k.name : id || '';
  }

  function kwDesc(id) {
    if (currentLang === 'en' && KW_EN[id]) return KW_EN[id].desc;
    const k = window.GameData && window.GameData.KEYWORDS[id];
    return k ? k.desc : '';
  }

  function diffInfo(id) {
    const d = window.GameAI && window.GameAI.AI_DIFFICULTIES[id];
    if (currentLang === 'en' && DIFF_EN[id]) {
      return { ...d, ...DIFF_EN[id] };
    }
    return d || { id, name: id, tierLabel: '', desc: '' };
  }

  function rarityName(id) {
    if (currentLang === 'en' && RARITY_EN[id]) return RARITY_EN[id];
    const r = window.GameData && window.GameData.RARITIES[id];
    return r ? r.name : id || '';
  }

  function laneName(row) {
    if (currentLang === 'en') return LANE_NAMES_EN[row] || `Lane ${row}`;
    const zh = { 1: '敌方预备线', 2: '敌方攻击线', 3: '争夺线', 4: '己方攻击线', 5: '己方预备线' };
    return zh[row] || `第${row}线`;
  }

  return {
    getLang,
    setLang,
    isEn,
    t,
    applyDOM,
    cardName,
    cardDesc,
    cardReview,
    heroName,
    heroTitle,
    heroActive,
    heroPassive,
    terrainName,
    terrainDesc,
    kwName,
    kwDesc,
    diffInfo,
    rarityName,
    laneName
  };
})();
