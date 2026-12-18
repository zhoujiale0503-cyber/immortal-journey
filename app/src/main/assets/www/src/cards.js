// ============================================================================
// 前线纪元 (Frontline Chronicles) v1.0.0 - 基创数据定义
// 严格遵循规则书与 1.0.0 基创包（4 英雄 + 60 张新手卡组 + 地形与词条）
// ============================================================================

window.GameData = (function () {
  const TERRAINS = {
    plains: {
      id: 'plains',
      name: '平原',
      tier: 1,
      icon: '🌾',
      image: 'assets/terrain-plains.jpg',
      activates: ['plains'],
      desc: '一类基础地形。激活拥有【平原】标签的部队特效。',
      colorClass: 'terrain-plains'
    },
    mountain: {
      id: 'mountain',
      name: '山地',
      tier: 1,
      icon: '⛰️',
      image: 'assets/terrain-mountain.jpg',
      activates: ['mountain'],
      desc: '一类基础地形。激活拥有【山地】标签的部队特效。',
      colorClass: 'terrain-mountain'
    },
    forest: {
      id: 'forest',
      name: '森林',
      tier: 1,
      icon: '🌲',
      image: 'assets/terrain-forest.jpg',
      activates: ['forest'],
      desc: '一类基础地形。激活拥有【森林】标签的部队特效。',
      colorClass: 'terrain-forest'
    },
    hills: {
      id: 'hills',
      name: '丘陵',
      tier: 2,
      icon: '⛰️🌾',
      image: 'assets/terrain-hills.jpg',
      activates: ['hills', 'plains', 'mountain'],
      desc: '二类合成地形（平原+山地）。同时激活【丘陵】【平原】【山地】标签。',
      colorClass: 'terrain-hills'
    },
    mountain_forest: {
      id: 'mountain_forest',
      name: '山林',
      tier: 2,
      icon: '🏔️🌲',
      image: 'assets/terrain-mountain_forest.jpg',
      activates: ['mountain_forest', 'mountain', 'forest'],
      desc: '二类合成地形（山地+森林）。同时激活【山林】【山地】【森林】标签。',
      colorClass: 'terrain-mountain-forest'
    },
    woodland: {
      id: 'woodland',
      name: '林地',
      tier: 2,
      icon: '🌾🌲',
      image: 'assets/terrain-woodland.jpg',
      activates: ['woodland', 'plains', 'forest'],
      desc: '二类合成地形（平原+森林）。同时激活【林地】【平原】【森林】标签。',
      colorClass: 'terrain-woodland'
    },
    snow: {
      id: 'snow',
      name: '雪原',
      tier: 3,
      icon: '❄️',
      activates: ['snow'],
      desc: '三类特殊地形。覆盖一/二类地形，仅激活【雪原】标签，持续回合结束后回退为基础地形。',
      colorClass: 'terrain-snow'
    },
    desert: {
      id: 'desert',
      name: '荒漠',
      tier: 3,
      icon: '🏜️',
      activates: ['desert'],
      desc: '三类特殊地形。覆盖一/二类地形，仅激活【荒漠】标签，持续回合结束后回退为基础地形。',
      colorClass: 'terrain-desert'
    },
    swamp: {
      id: 'swamp',
      name: '沼泽',
      tier: 3,
      icon: '🪷',
      activates: ['swamp'],
      desc: '三类特殊地形。覆盖一/二类地形，仅激活【沼泽】标签，持续回合结束后回退为基础地形。',
      colorClass: 'terrain-swamp'
    }
  };

  const TIER1_TERRAIN_IDS = ['plains', 'mountain', 'forest'];

  // 一类地形合成表：基座地形 + 施加的一类地形 -> 二类地形
  const SYNTHESIS_MAP = {
    plains: { mountain: 'hills', forest: 'woodland' },
    mountain: { plains: 'hills', forest: 'mountain_forest' },
    forest: { plains: 'woodland', mountain: 'mountain_forest' }
  };

  function terrainActivates(terrainId, requiredTag) {
    const t = TERRAINS[terrainId];
    return t ? t.activates.includes(requiredTag) : false;
  }

  function resolveTier1Terrain(baseTerrainId, appliedTier1Id) {
    if (appliedTier1Id === baseTerrainId) {
      return baseTerrainId; // 还原覆盖
    }
    return (SYNTHESIS_MAP[baseTerrainId] && SYNTHESIS_MAP[baseTerrainId][appliedTier1Id]) || baseTerrainId;
  }

  const KEYWORDS = {
    vigilance: { name: '警戒', desc: '为同战线相邻友方单位增幅 +0/+1/+0，离开战线或自身被消灭后失效。' },
    impact: { name: '冲击', desc: '首次可击退攻击时，造成伤害并将非建筑敌方部队击退至后方战线；若无法击退则不触发且保留次数。' },
    berserk: { name: '狂暴', desc: '受到伤害且存活时获得 +1/+1/+0，每回合限一次。' },
    agile: { name: '灵敏', desc: '被射程内敌方部队攻击时优先还击，若还击消灭敌人则自身不受到伤害。' },
    arcFire: { name: '抛射', desc: '可跨越前排阻挡，攻击攻击范围内的任意敌方部队或建筑（不可越线直击英雄）。' },
    healDeploy: { name: '治愈', desc: '从手牌登场时，为相邻友方部队恢复 1 点生命。' },
    royal: { name: '皇家', desc: '主动攻击时获得 +1/+1/+0。' },
    heavyArmor2: { name: '重甲Ⅱ', desc: '竣工后，所受的任意伤害优先减免 2 点后计算。' },
    ambush: { name: '袭击', desc: '主动攻击时不会被还击。' },
    surge: { name: '汇涌', desc: '消灭部队时，获得 1 点魔力（上限 5）。' },
    fallen: { name: '堕落', desc: '每己方回合开始时，随机使一支敌方部队 -1/-2/-0。' },
    radiance: { name: '光辉', desc: '每己方回合开始时，随机使一支友方部队 +2/+1/+0。' },
    judgment: { name: '审判', desc: '攻击时对当前生命值高于自身的敌方部队造成双倍伤害。' },
    building: { name: '建筑', desc: '可部署至任意己方占领战线，无法移动且免疫击退；须完成修建后方可攻击、还击及生效特效。' }
  };

  const RARITIES = {
    common: { name: '普通', limit: 4, color: '#9ca3af' },
    rare: { name: '稀有', limit: 3, color: '#38bdf8' },
    epic: { name: '史诗', limit: 2, color: '#c084fc' },
    legendary: { name: '传说', limit: 1, color: '#f59e0b' },
    token: { name: '衍生', limit: 0, color: '#34d399' }
  };

  const HEROES = {
    paladin: {
      id: 'paladin',
      name: '圣骑士',
      title: '圣光庇护者',
      icon: '🛡️',
      portrait: 'assets/hero-paladin.jpg',
      accent: '#eab308',
      startHp: 20,
      maxHp: 30,
      canHeal: true,
      active: {
        name: '审判骑士',
        reserves: 9,
        mana: 0,
        cooldown: 4,
        needsTarget: false,
        desc: '召唤一支【审判骑士】(6/5/1, 移2) 到己方预备线；若预备线已满，则将其置入手牌。'
      },
      passive: {
        name: '圣光',
        desc: '己方回合结束时，恢复自身 1 点生命（上限 30）。'
      }
    },
    archmage: {
      id: 'archmage',
      name: '大魔法师',
      title: '奥术风暴主宰',
      icon: '🧙‍♂️',
      portrait: 'assets/hero-archmage.jpg',
      accent: '#38bdf8',
      startHp: 20,
      maxHp: 20,
      canHeal: true,
      active: {
        name: '魔力风暴',
        reserves: 0,
        mana: 5,
        cooldown: 6,
        needsTarget: false,
        desc: '对地图上所有敌方部队造成（3 + 敌方手牌数）点法术伤害，并随机弃置敌方牌库最多 3 张牌。'
      },
      passive: {
        name: '魔力恢复',
        desc: '每第 3 个己方回合开始时，获得 1 点魔力。'
      }
    },
    emperor: {
      id: 'emperor',
      name: '皇帝',
      title: '帝国军团统帅',
      icon: '👑',
      portrait: 'assets/hero-emperor.jpg',
      accent: '#ef4444',
      startHp: 15,
      maxHp: 25,
      canHeal: true,
      active: {
        name: '攻势组织',
        reserves: 0,
        mana: 1,
        cooldown: 3,
        needsTarget: 'emperor_order',
        desc: '选择一支已竣工的己方部队，无视部署疲惫与已行动状态，立刻对其射程内指定目标造成一次伤害且不会被还击。'
      },
      passive: {
        name: '军团',
        desc: '部署部队时，恢复自身 1 点生命（上限 25）。'
      }
    },
    necromancer: {
      id: 'necromancer',
      name: '死灵法师',
      title: '永夜唤亡者',
      icon: '💀',
      portrait: 'assets/hero-necromancer.jpg',
      accent: '#a855f7',
      startHp: 7,
      maxHp: 7,
      canHeal: false,
      active: {
        name: '亡者归来',
        reserves: 0,
        mana: 3,
        cooldown: 6,
        needsTarget: false,
        desc: '将位于公共墓地上方的两张牌回收进手牌，并使其消耗减少 2 预备兵 / 1 魔力。'
      },
      passive: {
        name: '死亡宠爱',
        desc: '受击时无论受到多少伤害，固定扣除 1 点生命；无法通过任何手段恢复生命。'
      }
    }
  };

  // 卡牌总库（21 张基创牌 + 1 衍生随从 + 3 衍生地形法术）
  const CARDS = {
    // --- 普通 (8种 × 4 = 32张) ---
    conscript: {
      id: 'conscript',
      name: '征召兵',
      type: 'unit',
      rarity: 'common',
      icon: '🗡️',
      image: 'assets/card-conscript.jpg',
      reserves: 1,
      mana: 0,
      hp: 1,
      atk: 1,
      range: 1,
      moveRange: 1,
      keywords: [],
      desc: '基础步兵，低费填线与占领战线的可靠力量。',
      review: '最廉价的 1 费前线先锋，既能抢占空白战线，也能在危急时当作低成本底线反扑补刀牌。'
    },
    archer: {
      id: 'archer',
      name: '人类射手',
      type: 'unit',
      rarity: 'common',
      icon: '🏹',
      image: 'assets/card-archer.jpg',
      reserves: 2,
      mana: 0,
      hp: 1,
      atk: 1,
      range: 2,
      moveRange: 1,
      keywords: [],
      desc: '射程 2 的常规直射弓兵，可在后排提供火力支援。',
      review: '前期性价比不错的后排蹭血单位，配合哨塔警戒增幅后能打出超模远程输出。'
    },
    spell_orb: {
      id: 'spell_orb',
      name: '法术球',
      type: 'spell',
      rarity: 'common',
      icon: '🔮',
      image: 'assets/card-spell_orb.jpg',
      reserves: 0,
      mana: 1,
      targetType: 'any_unit',
      desc: '对指定单体部队造成 2 点法术伤害。',
      review: '灵活的低费补刀法术，能无视前排精准点杀精灵游侠与施工中的哨塔，用完还能循环洗回牌库。'
    },
    abundant: {
      id: 'abundant',
      name: '充盈',
      type: 'spell',
      rarity: 'common',
      icon: '💧',
      image: 'assets/card-abundant.jpg',
      reserves: 0,
      mana: 0,
      targetType: 'none',
      desc: '补充 1 点魔力（上限 5）。',
      review: '零费白嫖魔力的核心润滑剂，法术流派与大魔法师开局必留的节奏引擎。'
    },
    guard: {
      id: 'guard',
      name: '卫兵',
      type: 'unit',
      rarity: 'common',
      icon: '🛡️',
      image: 'assets/card-guard.jpg',
      reserves: 2,
      mana: 0,
      hp: 2,
      atk: 2,
      range: 1,
      moveRange: 1,
      keywords: [],
      desc: '扎实的近战前排单位。',
      review: '标准 2 费 2/2 扎实战力，攻守均衡，是前期争夺中线与掩护后排的中流砥柱。'
    },
    watchtower: {
      id: 'watchtower',
      name: '哨塔',
      type: 'building',
      rarity: 'common',
      icon: '🗼',
      image: 'assets/card-watchtower.jpg',
      reserves: 2,
      mana: 0,
      buildTime: 1,
      hp: 2,
      atk: 0,
      range: 1,
      moveRange: 0,
      keywords: ['building', 'vigilance'],
      desc: '【建筑·修建1回合】【警戒】竣工后为相邻友方单位增幅 +0/+1/+0。',
      review: '插入两位友军正中间可同时提供双倍攻击光环，但要注意施工期脆弱易被法术点拆。'
    },
    knight: {
      id: 'knight',
      name: '骑士',
      type: 'unit',
      rarity: 'common',
      icon: '🐴',
      image: 'assets/card-knight.jpg',
      reserves: 7,
      mana: 0,
      hp: 6,
      atk: 4,
      range: 1,
      moveRange: 2,
      terrainTag: { terrain: 'plains', hp: 0, atk: 1, range: 0, label: '平原 +0/+1/+0' },
      keywords: ['impact'],
      desc: '【平原】+0/+1/+0。【冲击】首次可击退攻击时造成伤害并击退目标至后方战线。',
      review: '2 格高机动破阵尖兵，撞飞敌方近战的同时还能借机避开还击，在平原地形尤为凶猛。'
    },
    crossbowman: {
      id: 'crossbowman',
      name: '弩手',
      type: 'unit',
      rarity: 'common',
      icon: '🎯',
      image: 'assets/card-crossbowman.jpg',
      reserves: 4,
      mana: 0,
      hp: 3,
      atk: 3,
      range: 2,
      moveRange: 1,
      keywords: [],
      desc: '射程 2 的精锐远程直射部队。',
      review: '中期中坚火力点，3 点攻击力足以一箭秒杀多数低费前排，3 点血量也让他没那么容易被法术球带走。'
    },

    // --- 稀有 (6种 × 3 = 18张) ---
    orc_berserker: {
      id: 'orc_berserker',
      name: '半兽人狂战士',
      type: 'unit',
      rarity: 'rare',
      icon: '🪓',
      image: 'assets/card-orc_berserker.jpg',
      reserves: 3,
      mana: 0,
      hp: 2,
      atk: 2,
      range: 1,
      moveRange: 1,
      keywords: ['berserk'],
      desc: '【狂暴】受到伤害且存活时获得 +1/+1/+0（每回合限一次）。',
      review: '越打越强的滚雪球斗士，搭配水精灵治愈或低攻换血可以迅速养成令对手头疼的巨兽。'
    },
    lightning: {
      id: 'lightning',
      name: '雷击',
      type: 'spell',
      rarity: 'rare',
      icon: '⚡',
      image: 'assets/card-lightning.jpg',
      reserves: 0,
      mana: 2,
      targetType: 'any_unit',
      desc: '对指定单体部队造成 4 点法术伤害。',
      review: '强力单体硬解，能一击秒杀满血法师团或重创骑士，是保命与抢节奏的王牌法术。'
    },
    elf_ranger: {
      id: 'elf_ranger',
      name: '精灵游侠',
      type: 'unit',
      rarity: 'rare',
      icon: '🧝',
      image: 'assets/card-elf_ranger.jpg',
      reserves: 2,
      mana: 0,
      hp: 1,
      atk: 2,
      range: 1,
      moveRange: 1,
      terrainTag: { terrain: 'forest', hp: 1, atk: 0, range: 0, label: '森林 +1/+0/+0' },
      keywords: ['agile'],
      desc: '【森林】+1/+0/+0。【灵敏】被射程内敌人攻击时优先还击，若消灭敌人则不受伤。',
      review: '近战杂兵的绝对克星，站在森林里拥有 2 血配合先手还击，能让对方低血前排完全不敢主动碰瓷。'
    },
    catapult: {
      id: 'catapult',
      name: '投石机',
      type: 'unit',
      rarity: 'rare',
      icon: '☄️',
      image: 'assets/card-catapult.jpg',
      reserves: 9,
      mana: 0,
      hp: 6,
      atk: 3,
      range: 3,
      moveRange: 1,
      keywords: ['arcFire'],
      desc: '【抛射】可以跨越前排阻挡，攻击射程 3 内的任意敌方部队或建筑。',
      review: '九费抛射攻城巨兽，无视前排肉盾精准拔除敌方后排哨塔与法师团，但机动偏慢需要友军护卫。'
    },
    water_sprite: {
      id: 'water_sprite',
      name: '水精灵',
      type: 'unit',
      rarity: 'rare',
      icon: '🧜',
      image: 'assets/card-water_sprite.jpg',
      reserves: 1,
      mana: 1,
      hp: 3,
      atk: 2,
      range: 1,
      moveRange: 1,
      keywords: ['healDeploy'],
      desc: '【治愈】登场时恢复同战线相邻友方部队 1 点生命。',
      review: '1 预备兵 1 魔力换来 3/2 优质身材与双相邻回血，前期节奏极强，还能完美配合狂战士刷身材。'
    },
    mana_crystal: {
      id: 'mana_crystal',
      name: '魔力水晶',
      type: 'spell',
      rarity: 'rare',
      icon: '💎',
      image: 'assets/card-mana_crystal.jpg',
      reserves: 0,
      mana: 1,
      targetType: 'none',
      desc: '下一己方回合开始时，补充 3 点魔力（上限 5）。',
      review: '用 1 魔换下回合 3 魔的蓄力跳板，是大魔法师凑齐 5 魔释放【魔力风暴】或拍出传说大怪的关键。'
    },

    // --- 史诗 (3种×2 + 2种×1 = 8张) ---
    royal_knight: {
      id: 'royal_knight',
      name: '皇家骑士',
      type: 'unit',
      rarity: 'epic',
      icon: '⚜️',
      image: 'assets/card-royal_knight.jpg',
      reserves: 10,
      mana: 0,
      hp: 8,
      atk: 6,
      range: 1,
      moveRange: 2,
      terrainTag: { terrain: 'plains', hp: 0, atk: 1, range: 0, label: '平原 +0/+1/+0' },
      keywords: ['impact', 'royal'],
      desc: '【平原】+0/+1/+0。【冲击】首次可击退攻击击退敌军。【皇家】主动攻击时获得 +1/+1/+0。',
      review: '帝国冲锋的终极王牌，高移速加冲击破阵，越打越肉越打越痛，配合皇帝攻势组织能打出毁灭性连击。'
    },
    castle: {
      id: 'castle',
      name: '城堡',
      type: 'building',
      rarity: 'epic',
      icon: '🏰',
      image: 'assets/card-castle.jpg',
      reserves: 10,
      mana: 0,
      buildTime: 2,
      hp: 10,
      atk: 4,
      range: 2,
      moveRange: 0,
      keywords: ['building', 'heavyArmor2'],
      desc: '【建筑·修建2回合】【重甲Ⅱ】竣工后任意所受伤害优先减免 2 点。',
      review: '一旦度过 2 回合施工期就是铜墙铁壁，彻底免疫 2 攻以下刮痧并自带 4 攻 2 射程火力压制。'
    },
    thunderstorm: {
      id: 'thunderstorm',
      name: '雷暴',
      type: 'spell',
      rarity: 'epic',
      icon: '⛈️',
      image: 'assets/card-thunderstorm.jpg',
      reserves: 0,
      mana: 3,
      targetType: 'none',
      desc: '对场上全体敌方部队造成 3 点法术伤害。',
      review: '一锤定音的全场清场神器，专治对手攒满预备兵一波铺场，释放后还能洗回牌堆带来持续威慑。'
    },
    goblin_musketeer: {
      id: 'goblin_musketeer',
      name: '地精火枪手',
      type: 'unit',
      rarity: 'epic',
      icon: '🔫',
      image: 'assets/card-goblin_musketeer.jpg',
      reserves: 2,
      mana: 0,
      hp: 1,
      atk: 1,
      range: 1,
      moveRange: 1,
      terrainTag: { terrain: 'mountain_forest', hp: 1, atk: 2, range: 0, label: '山林 +1/+2/+0' },
      keywords: ['ambush'],
      desc: '【山林】+1/+2/+0。【袭击】主动攻击时不会被还击。',
      review: '身板虽脆却拥有珍贵的免反击偷袭能力，一旦踩上山林合成地形瞬间变身 2 费 2/3 无伤杀手！'
    },
    shape_terrain: {
      id: 'shape_terrain',
      name: '塑造',
      type: 'spell',
      rarity: 'epic',
      icon: '🗺️',
      image: 'assets/card-shape_terrain.jpg',
      reserves: 0,
      mana: 2,
      targetType: 'none',
      desc: '从【山地】【平原】【森林】中选择一张 0 费衍生法术加入手牌（使用后直接消失）。',
      review: '高上限战术牌：既能帮己方合成山林/丘陵触发爆发，也能还原覆盖地形精准废掉对手的地形标签。'
    },

    // --- 传说 (2种 × 1 = 2张) ---
    mage_corps: {
      id: 'mage_corps',
      name: '法师团',
      type: 'unit',
      rarity: 'legendary',
      icon: '✨',
      image: 'assets/card-mage_corps.jpg',
      reserves: 6,
      mana: 2,
      hp: 4,
      atk: 7,
      range: 2,
      moveRange: 1,
      keywords: ['surge'],
      desc: '【汇涌】消灭敌方部队时，获得 1 点魔力。',
      review: '高达 7 攻 2 射程的恐怖炮台，每次补刀都能凭空回魔，但 4 血身板惧怕雷击与抛射狙击。'
    },
    fallen_angel: {
      id: 'fallen_angel',
      name: '堕落天使',
      type: 'unit',
      rarity: 'legendary',
      icon: '🪽',
      image: 'assets/card-fallen_angel.jpg',
      reserves: 12,
      mana: 3,
      hp: 10,
      atk: 10,
      range: 2,
      moveRange: 1,
      keywords: ['fallen', 'radiance'],
      desc: '【堕落】己方回合开始随机使一支敌军 -1/-2/-0。【光辉】己方回合开始随机使一支友军 +2/+1/+0。',
      review: '10/10 射程 2 的战场终极统治者，只要站稳一回合，此消彼长的光暗双光环便足以滚雪球碾碎战局。'
    },

    // --- 衍生牌（阵亡或使用后直接移出游戏） ---
    judgment_knight: {
      id: 'judgment_knight',
      name: '审判骑士',
      type: 'unit',
      rarity: 'token',
      isDerived: true,
      icon: '⚔️',
      image: 'assets/card-judgment_knight.jpg',
      reserves: 0,
      mana: 0,
      hp: 6,
      atk: 5,
      range: 1,
      moveRange: 2,
      keywords: ['judgment'],
      desc: '【英雄随从·衍生】【审判】攻击当前生命值高于自身的敌方部队时造成双倍伤害。阵亡直接移出游戏。',
      review: '圣骑士专属王牌骑兵，自带 2 格疾驰与专砍大怪的双倍审判，一刀 10 伤连城堡和堕落天使都扛不住！'
    },
    terrain_mountain: {
      id: 'terrain_mountain',
      name: '山地塑形',
      type: 'spell',
      rarity: 'token',
      isDerived: true,
      icon: '⛰️',
      image: 'assets/terrain-mountain.jpg',
      reserves: 0,
      mana: 0,
      targetType: 'lane',
      applyTerrain: 'mountain',
      desc: '【衍生法术】对指定战线施加【山地】地形（按地形合成/还原规则结算），使用后直接消失。'
    },
    terrain_plains: {
      id: 'terrain_plains',
      name: '平原塑形',
      type: 'spell',
      rarity: 'token',
      isDerived: true,
      icon: '🌾',
      image: 'assets/terrain-plains.jpg',
      reserves: 0,
      mana: 0,
      targetType: 'lane',
      applyTerrain: 'plains',
      desc: '【衍生法术】对指定战线施加【平原】地形（按地形合成/还原规则结算），使用后直接消失。'
    },
    terrain_forest: {
      id: 'terrain_forest',
      name: '森林塑形',
      type: 'spell',
      rarity: 'token',
      isDerived: true,
      icon: '🌲',
      image: 'assets/terrain-forest.jpg',
      reserves: 0,
      mana: 0,
      targetType: 'lane',
      applyTerrain: 'forest',
      desc: '【衍生法术】对指定战线施加【森林】地形（按地形合成/还原规则结算），使用后直接消失。'
    }
  };

  // 严格 60 张新手卡组配置
  const STARTER_DECK_LIST = [
    ['conscript', 4],
    ['archer', 4],
    ['spell_orb', 4],
    ['abundant', 4],
    ['guard', 4],
    ['watchtower', 4],
    ['knight', 4],
    ['crossbowman', 4],
    ['orc_berserker', 3],
    ['lightning', 3],
    ['elf_ranger', 3],
    ['catapult', 3],
    ['water_sprite', 3],
    ['mana_crystal', 3],
    ['royal_knight', 2],
    ['castle', 2],
    ['thunderstorm', 1],
    ['goblin_musketeer', 2],
    ['shape_terrain', 1],
    ['mage_corps', 1],
    ['fallen_angel', 1]
  ];

  // 自检：确保恰好 60 张
  const totalDeckCount = STARTER_DECK_LIST.reduce((sum, [, count]) => sum + count, 0);
  if (totalDeckCount !== 60) {
    console.error('Starter deck count mismatch:', totalDeckCount);
  }

  return {
    TERRAINS,
    TIER1_TERRAIN_IDS,
    SYNTHESIS_MAP,
    KEYWORDS,
    RARITIES,
    HEROES,
    CARDS,
    STARTER_DECK_LIST,
    terrainActivates,
    resolveTier1Terrain
  };
})();
