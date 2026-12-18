// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - AI 战术对手
// ============================================================================

window.GameAI = (function () {
  const { CARDS, TERRAINS, terrainActivates, resolveTier1Terrain } = window.GameData;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // 五档中世纪爵位 AI 难度配置（骑士 → 男爵 → 伯爵 → 公爵 → 皇帝）
  const AI_DIFFICULTIES = {
    knight: {
      id: 'knight',
      name: '骑士',
      badge: '骑士',
      iconKey: 'medal_bronze',
      tierLabel: '入门',
      desc: '休闲磨刀石：出牌随性，不会用法术点杀你的核心，偶尔忽略重甲/灵敏与斩杀。',
      mulliganMode: 'random',
      damageSpellChance: 0.25,
      snipeCore: false,
      useShapeTerrain: false,
      useManaDiscard: false,
      heroSkillChance: 0.3,
      useBreakout: false,
      combatNoise: 18,
      ignoreCounterMath: true,
      deployNoise: 14,
      focusFire: false,
      masterSequencing: false
    },
    baron: {
      id: 'baron',
      name: '男爵',
      badge: '男爵',
      iconKey: 'atk',
      tierLabel: '普通',
      desc: '常规对手：懂得推进战线与施放基础法术，较少刻意点杀核心或做地形配合。',
      mulliganMode: 'basic',
      damageSpellChance: 0.68,
      snipeCore: false,
      useShapeTerrain: false,
      useManaDiscard: false,
      heroSkillChance: 0.68,
      useBreakout: true,
      combatNoise: 7.5,
      ignoreCounterMath: false,
      deployNoise: 5.5,
      focusFire: false,
      masterSequencing: false
    },
    count: {
      id: 'count',
      name: '伯爵',
      badge: '伯爵',
      iconKey: 'shield',
      tierLabel: '标准',
      desc: '均衡战将（推荐）：懂攻防交换、会留法术解威胁、会弃法术回魔与底线反扑。',
      mulliganMode: 'smart',
      damageSpellChance: 1.0,
      snipeCore: false,
      useShapeTerrain: true,
      useManaDiscard: true,
      heroSkillChance: 1.0,
      useBreakout: true,
      combatNoise: 2.2,
      ignoreCounterMath: false,
      deployNoise: 1.2,
      focusFire: false,
      masterSequencing: false
    },
    duke: {
      id: 'duke',
      name: '公爵',
      badge: '公爵',
      iconKey: 'crown',
      tierLabel: '困难',
      desc: '战术名将：零失误精算重甲/灵敏/冲击，法术狠盯你的核心卡，主动集火斩杀与控地形。',
      mulliganMode: 'optimal',
      damageSpellChance: 1.0,
      snipeCore: true,
      useShapeTerrain: true,
      useManaDiscard: true,
      heroSkillChance: 1.0,
      useBreakout: true,
      combatNoise: 0,
      ignoreCounterMath: false,
      deployNoise: 0,
      focusFire: true,
      masterSequencing: false
    },
    emperor: {
      id: 'emperor',
      name: '皇帝',
      badge: '皇帝',
      iconKey: 'fire',
      tierLabel: '大师',
      desc: '终极统帅：精通先手清障破防、二段法术补刀、弃法术凑费斩杀与多单位集火连招！',
      mulliganMode: 'optimal',
      damageSpellChance: 1.0,
      snipeCore: true,
      useShapeTerrain: true,
      useManaDiscard: true,
      heroSkillChance: 1.0,
      useBreakout: true,
      combatNoise: 0,
      ignoreCounterMath: false,
      deployNoise: 0,
      focusFire: true,
      masterSequencing: true
    }
  };

  function getDifficultyProfile(diffId) {
    return AI_DIFFICULTIES[diffId] || AI_DIFFICULTIES.count;
  }

  // AI 五选三起手调度（随爵位难度变化）
  function chooseMulliganIndices(pool, diffId = 'count') {
    const prof = getDifficultyProfile(diffId);
    if (prof.mulliganMode === 'random') {
      const idxs = pool.map((_, i) => i).sort(() => Math.random() - 0.5);
      return idxs.slice(0, 3);
    }
    const scored = pool.map((cardInst, idx) => {
      const def = CARDS[cardInst.cardId];
      let score = 0;
      const totalCost = (def.reserves || 0) + (def.mana || 0);
      if (prof.mulliganMode === 'basic') {
        score = 10 - totalCost * 1.4 + Math.random() * 2.5;
        return { idx, score };
      }
      if (cardInst.cardId === 'abundant') score += 9;
      if (cardInst.cardId === 'mana_crystal') score += 8.5;
      if (cardInst.cardId === 'guard') score += 8;
      if (cardInst.cardId === 'elf_ranger') score += 8;
      if (cardInst.cardId === 'orc_berserker') score += 7.5;
      if (cardInst.cardId === 'water_sprite') score += 7;
      if (cardInst.cardId === 'crossbowman') score += 7;
      if (cardInst.cardId === 'watchtower') score += 6.5;
      if (cardInst.cardId === 'conscript') score += 6;
      if (cardInst.cardId === 'archer') score += 5.5;
      if (cardInst.cardId === 'spell_orb' || cardInst.cardId === 'lightning') {
        score += prof.mulliganMode === 'optimal' ? 7.2 : 5;
      }
      if (totalCost <= 3) score += 2.2;
      if (totalCost >= 7) score -= 4.5;
      score += prof.mulliganMode === 'optimal' ? Math.random() * 0.15 : Math.random() * 0.8;
      return { idx, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((x) => x.idx);
  }

  // 评估单位威胁值（用于集火/解场）
  function unitThreatScore(u, snipeCore = false) {
    let s = u.effectiveAtk * 2.2 + u.hp * 0.8 + u.effectiveRange * 1.5;
    const coreMul = snipeCore ? 1.8 : 1.0;
    if (u.keywords.includes('surge')) s += 5.5 * coreMul;
    if (u.keywords.includes('fallen') || u.keywords.includes('radiance')) s += 9 * coreMul;
    if (u.keywords.includes('arcFire')) s += 4.5 * coreMul;
    if (u.keywords.includes('vigilance')) s += 4 * coreMul;
    if (u.keywords.includes('royal')) s += 3.5 * coreMul;
    if (u.cardId === 'castle' || u.cardId === 'mage_corps') s += 5 * coreMul;
    if (u.buildTime > 0) s += 2.5 * coreMul; // 趁施工期拆建筑很赚！
    return s;
  }

  // 预估单次战斗收益（攻击方为 AI 单位）
  function evaluateAttack(engine, attacker, target, prof = AI_DIFFICULTIES.count) {
    if (target.type === 'hero') {
      const playerHp = engine.players.player.hp;
      const dmg = engine.players.player.heroId === 'necromancer' ? 1 : attacker.effectiveAtk;
      if (dmg >= playerHp) return prof.id === 'knight' ? 40 : 1000; // 骑士偶尔忽略直接斩杀
      return 25 + dmg * (prof.snipeCore ? 4.6 : 4);
    }

    const def = target.unit;
    let dmgToDef = attacker.effectiveAtk;
    if (engine.unitHasKeyword(attacker, 'royal')) dmgToDef += 1;
    if (engine.unitHasKeyword(attacker, 'judgment') && def.hp > attacker.hp) dmgToDef *= 2;
    if (engine.unitHasKeyword(def, 'heavyArmor2')) dmgToDef = Math.max(0, dmgToDef - 2);

    const killsDef = dmgToDef >= def.hp;
    if (dmgToDef === 0) return prof.ignoreCounterMath ? -4 : -35;

    // 骑士级不精算反击、灵敏与重甲陷阱
    if (prof.ignoreCounterMath) {
      return dmgToDef * 2 + (killsDef ? 8 : 0);
    }

    const willBeCountered =
      !engine.unitHasKeyword(attacker, 'ambush') &&
      def.buildTime === 0 &&
      def.effectiveAtk > 0 &&
      engine.hasLineOfFire(def, attacker.row);

    // 灵敏先手还击风险
    if (willBeCountered && engine.unitHasKeyword(def, 'agile')) {
      let counterDmg = def.effectiveAtk;
      if (engine.unitHasKeyword(attacker, 'heavyArmor2')) counterDmg = Math.max(0, counterDmg - 2);
      if (counterDmg >= attacker.hp) {
        return -55; // 白给
      }
    }

    let score = dmgToDef * 2.5;
    if (killsDef) score += 12 + unitThreatScore(def, prof.snipeCore);

    // 冲击免反评估（仅在防御方存活并被击退时才免反击；若直接击杀则对方仍会临终反击）
    let counterAfter = willBeCountered;
    if (
      counterAfter &&
      !killsDef &&
      engine.unitHasKeyword(attacker, 'impact') &&
      !attacker.impactUsed &&
      !def.isBuilding &&
      def.row < 5 &&
      def.effectiveRange === 1
    ) {
      counterAfter = false; // 击退后近战反击不到
      score += 5;
    }

    if (counterAfter) {
      let cDmg = def.effectiveAtk;
      if (engine.unitHasKeyword(attacker, 'heavyArmor2')) cDmg = Math.max(0, cDmg - 2);
      const attackerDies = cDmg >= attacker.hp;
      score -= cDmg * 1.8;
      if (attackerDies) score -= unitThreatScore(attacker, prof.snipeCore) * 0.9;
    }

    // 汇涌额外加分
    if (killsDef && engine.unitHasKeyword(attacker, 'surge') && engine.players.ai.mana < 5) {
      score += 6.5;
    }

    return score;
  }

  class AIRunner {
    constructor(engine, onRender, getStepDelayMs = null, difficulty = 'count') {
      this.engine = engine;
      this.onRender = onRender;
      this.getStepDelayMs = typeof getStepDelayMs === 'function' ? getStepDelayMs : () => 650;
      this.difficulty = difficulty || 'count';
      this.profile = getDifficultyProfile(this.difficulty);
      this.running = false;
      this.sessionToken = 0;
    }

    cancel() {
      this.sessionToken += 1;
      this.running = false;
    }

    async runTurn() {
      const token = ++this.sessionToken;
      this.running = true;
      const isCancelled = () =>
        token !== this.sessionToken ||
        this.engine.phase !== 'playing' ||
        this.engine.activePlayer !== 'ai';

      const stepDelay = async (ms = null) => {
        this.onRender();
        const base = this.getStepDelayMs();
        const waitMs = ms === null ? base : Math.round(base * (ms / 620));
        await sleep(Math.max(140, waitMs));
      };

      await stepDelay(460);
      if (isCancelled()) return;

      // 1. 优先使用魔力补充法术（充盈、魔力水晶）
      let acted = true;
      let safety = 0;
      while (acted && safety++ < 25 && !isCancelled()) {
        acted = false;
        const ai = this.engine.players.ai;

        // 1a. 充盈（0魔力补1魔力）
        const abundant = ai.hand.find((c) => c.cardId === 'abundant' && this.engine.canAffordCard('ai', c));
        if (abundant && ai.mana < 5) {
          this.engine.castSpell('ai', abundant.uid);
          acted = true;
          await stepDelay(360);
          continue;
        }

        // 1b. 魔力水晶（1魔力下回合+3魔力）
        const crystal = ai.hand.find((c) => c.cardId === 'mana_crystal' && this.engine.canAffordCard('ai', c));
        if (crystal && ai.pendingManaCrystal === 0) {
          this.engine.castSpell('ai', crystal.uid);
          acted = true;
          await stepDelay(360);
          continue;
        }

        // 1c. 塑造：根据手牌和场上有地形标签的单位选地形（伯爵及以上开启）
        if (this.profile.useShapeTerrain) {
          const shape = ai.hand.find((c) => c.cardId === 'shape_terrain' && this.engine.canAffordCard('ai', c));
          if (shape) {
            const choice = this._chooseShapeTerrain();
            this.engine.castSpell('ai', shape.uid, { terrainChoice: choice });
            acted = true;
            await stepDelay(380);
            continue;
          }
        }

        // 1d. 衍生地形法术（0费，直接施放到最优战线）
        const terrainSpell = ai.hand.find((c) => {
          const d = CARDS[c.cardId];
          return d.type === 'spell' && d.targetType === 'lane' && this.engine.canAffordCard('ai', c);
        });
        if (terrainSpell) {
          const bestRow = this._chooseTerrainTargetLane(CARDS[terrainSpell.cardId].applyTerrain);
          this.engine.castSpell('ai', terrainSpell.uid, { row: bestRow });
          acted = true;
          await stepDelay(380);
          continue;
        }
      }
      if (isCancelled()) return;

      // 1.5 弃冗余法术回魔（伯爵及以上；皇帝还会主动凑关键斩杀/大法术魔力阈值！）
      if (!isCancelled() && this.profile.useManaDiscard) {
        const ai = this.engine.players.ai;
        const spellsInHand = ai.hand.filter((c) => CARDS[c.cardId].type === 'spell' && c.cardId !== 'abundant');
        const needsManaBurst =
          (ai.mana === 0 && spellsInHand.length >= (this.profile.snipeCore ? 2 : 3)) ||
          (this.profile.masterSequencing &&
            ai.mana < 5 &&
            spellsInHand.length >= 3 &&
            ai.hand.some((c) => {
              const cost = this.engine.getCardCost(c);
              return cost.mana === ai.mana + 1 && ai.reserves >= cost.reserves;
            }));
        if (needsManaBurst) {
          const toBurn =
            spellsInHand.find((c) => c.cardId === 'shape_terrain' || c.cardId === 'spell_orb') || spellsInHand[0];
          if (toBurn) {
            this.engine.discardFromHand('ai', toBurn.uid);
            await stepDelay(580);
          }
        }
      }
      if (isCancelled()) return;

      // 2. 尝试发动英雄技能（随爵位难度触发概率）
      if (Math.random() <= this.profile.heroSkillChance && this._tryUseNonEmperorHeroSkill()) {
        await stepDelay(520);
        if (isCancelled()) return;
      }

      // 3. 伤害法术清场 / 点杀核心威胁
      safety = 0;
      while (safety++ < 10 && !isCancelled()) {
        if (!this._tryCastDamageSpell()) break;
        await stepDelay(420);
      }
      if (isCancelled()) return;

      // 4. 场上已就绪部队行动（进攻优先于推进；公爵/皇帝具备多单位集火斩杀计算）
      safety = 0;
      while (safety++ < 25 && !isCancelled()) {
        const didUnitAction = this._doBestUnitAction();
        if (!didUnitAction) break;
        await stepDelay(450);
      }
      if (isCancelled()) return;

      // 4.5 皇帝级专属二段连招：部队先破甲压血后，补放伤害法术收割残血核心，再把刚清空战线的部队压上！
      if (this.profile.masterSequencing && !isCancelled()) {
        let postSafety = 0;
        while (postSafety++ < 6 && !isCancelled()) {
          if (!this._tryCastDamageSpell()) break;
          await stepDelay(420);
        }
        postSafety = 0;
        while (postSafety++ < 10 && !isCancelled()) {
          if (!this._doBestUnitAction()) break;
          await stepDelay(420);
        }
      }
      if (isCancelled()) return;

      // 5. 部署手牌中的建筑与部队（若 AI 底线被玩家占领，则评估发动【底线反扑】强攻解线）
      safety = 0;
      while (safety++ < 12 && !isCancelled()) {
        const didDeploy = this._tryDeployBestCard();
        if (!didDeploy) {
          const didBreakout = this.profile.useBreakout ? this._tryBreakoutStrike() : false;
          if (!didBreakout) break;
        }
        await stepDelay(450);
      }
      if (isCancelled()) return;

      // 6. 皇帝主动技能：攻势组织（可作用在刚部署的疲惫单位或已行动高攻单位上！）
      if (this.engine.players.ai.heroId === 'emperor' && Math.random() <= this.profile.heroSkillChance) {
        if (this._tryUseEmperorSkill()) {
          await stepDelay(480);
          if (isCancelled()) return;
        }
      }

      // 7. 圣骑士如果此时预备兵凑够 9 点，再检查一次英雄技能
      if (this.engine.players.ai.heroId === 'paladin' && this._tryUseNonEmperorHeroSkill()) {
        await stepDelay(450);
        if (isCancelled()) return;
      }

      // 8. 弃牌回血（手牌超上限必须弃至 12；或者血量危险且手牌富裕时主动弃冗余牌回血）
      while (!isCancelled()) {
        const ai = this.engine.players.ai;
        const mustDiscard = ai.hand.length > 12;
        const wantHealDiscard =
          ai.canHeal && ai.hp <= Math.floor(ai.maxHp * 0.45) && ai.hand.length >= 9;
        if (!mustDiscard && !wantHealDiscard) break;
        const worst = this._pickWorstHandCard(ai.hand);
        if (!worst) break;
        this.engine.discardFromHand('ai', worst.uid);
        await stepDelay(300);
      }
      if (isCancelled()) return;

      // 9. 结束 AI 回合
      this.engine.endTurn('ai');
      this.onRender();

      // 若触发第 6/12/18... 回合【动态先后手轮转】且 AI 获得双连动爆发窗，暂停展示横幅后自动执行下一回合
      if (
        token === this.sessionToken &&
        this.engine.phase === 'playing' &&
        this.engine.activePlayer === 'ai'
      ) {
        await sleep(1300);
        if (token === this.sessionToken && this.engine.phase === 'playing' && this.engine.activePlayer === 'ai') {
          return this.runTurn();
        }
      }

      this.running = false;
      this.onRender();
    }

    _chooseShapeTerrain() {
      const ai = this.engine.players.ai;
      const hasKnight =
        ai.hand.some((c) => c.cardId === 'knight' || c.cardId === 'royal_knight') ||
        this.engine.getUnitsByOwner('ai').some((u) => u.cardId === 'knight' || u.cardId === 'royal_knight');
      if (hasKnight) return 'plains';

      const hasElf =
        ai.hand.some((c) => c.cardId === 'elf_ranger') ||
        this.engine.getUnitsByOwner('ai').some((u) => u.cardId === 'elf_ranger');
      if (hasElf) return 'forest';

      return 'mountain';
    }

    _chooseTerrainTargetLane(tier1Id) {
      let bestRow = 3;
      let bestScore = -999;
      for (let r = 1; r <= 5; r++) {
        const lane = this.engine.lanes[r];
        const nextT = resolveTier1Terrain(lane.baseTerrain, tier1Id);
        let score = r === 3 ? 2 : 0;
        for (const u of lane.units) {
          if (!u.terrainTag) continue;
          const willActive = terrainActivates(nextT, u.terrainTag.terrain);
          const wasActive = u.terrainActive;
          if (u.owner === 'ai') {
            if (willActive && !wasActive) score += 8;
            if (!willActive && wasActive) score -= 8;
          } else {
            if (!willActive && wasActive) score += 6;
            if (willActive && !wasActive) score -= 6;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestRow = r;
        }
      }
      return bestRow;
    }

    _tryUseNonEmperorHeroSkill() {
      const ai = this.engine.players.ai;
      if (ai.heroId === 'emperor') return false;
      if (!this.engine.canUseHeroSkill('ai').ok) return false;

      if (ai.heroId === 'paladin') {
        this.engine.useHeroSkill('ai');
        return true;
      }
      if (ai.heroId === 'archmage') {
        const enemyUnits = this.engine.getUnitsByOwner('player');
        if (enemyUnits.length >= 2 || (enemyUnits.length === 1 && enemyUnits[0].hp >= 4)) {
          this.engine.useHeroSkill('ai');
          return true;
        }
        return false;
      }
      if (ai.heroId === 'necromancer') {
        if (this.engine.sharedGraveyard.length >= 2 && ai.hand.length <= 10) {
          this.engine.useHeroSkill('ai');
          return true;
        }
        if (this.engine.sharedGraveyard.length >= 1 && ai.hand.length <= 5) {
          this.engine.useHeroSkill('ai');
          return true;
        }
        return false;
      }
      return false;
    }

    _tryUseEmperorSkill() {
      if (!this.engine.canUseHeroSkill('ai').ok) return false;
      const units = this.engine
        .getUnitsByOwner('ai')
        .filter((u) => u.buildTime === 0 && u.effectiveAtk > 0);
      let bestPair = null;
      let bestScore = 5;

      for (const u of units) {
        const targets = this.engine.getValidAttackTargets(u, { ignoreFatigue: true });
        for (const t of targets) {
          let score = 0;
          if (t.type === 'hero') {
            const dmg = this.engine.players.player.heroId === 'necromancer' ? 1 : u.effectiveAtk;
            score = dmg >= this.engine.players.player.hp ? 1000 : 20 + dmg * 4;
          } else {
            let dmg = u.effectiveAtk;
            if (this.engine.unitHasKeyword(t.unit, 'heavyArmor2')) dmg = Math.max(0, dmg - 2);
            if (dmg === 0) continue;
            score = dmg * 3 + (dmg >= t.unit.hp ? 12 + unitThreatScore(t.unit) : 0);
          }
          if (score > bestScore) {
            bestScore = score;
            bestPair = { unit: u, target: t };
          }
        }
      }

      if (bestPair) {
        this.engine.useHeroSkill('ai', bestPair);
        return true;
      }
      return false;
    }

    _tryCastDamageSpell() {
      const prof = this.profile;
      const ai = this.engine.players.ai;
      const enemies = this.engine.getUnitsByOwner('player');
      if (enemies.length === 0) return false;
      if (Math.random() > prof.damageSpellChance) return false;

      // 雷暴（全体 3 伤）
      const storm = ai.hand.find((c) => c.cardId === 'thunderstorm' && this.engine.canAffordCard('ai', c));
      if (storm && enemies.length >= (prof.snipeCore ? 2 : 3)) {
        this.engine.castSpell('ai', storm.uid);
        return true;
      }

      // 单体伤害法术（雷击 4 伤 / 法术球 2 伤）
      for (const spellId of ['lightning', 'spell_orb']) {
        const dmgVal = spellId === 'lightning' ? 4 : 2;
        const card = ai.hand.find((c) => c.cardId === spellId && this.engine.canAffordCard('ai', c));
        if (!card) continue;

        // 骑士级：不会点杀关键核心，只随便打一个非核心小兵（甚至直接跳过核心）
        if (prof.id === 'knight') {
          const nonCores = enemies.filter(
            (e) => !e.keywords.includes('fallen') && !e.keywords.includes('radiance') && !e.keywords.includes('surge') && !e.keywords.includes('arcFire')
          );
          const pool = nonCores.length > 0 ? nonCores : enemies;
          const randTarget = pool[Math.floor(Math.random() * pool.length)];
          if (randTarget) {
            this.engine.castSpell('ai', card.uid, { unit: randTarget });
            return true;
          }
          continue;
        }

        let bestTarget = null;
        let bestScore = prof.snipeCore ? 8 : 5;
        for (const e of enemies) {
          const actual = this.engine.unitHasKeyword(e, 'heavyArmor2') ? Math.max(0, dmgVal - 2) : dmgVal;
          if (actual === 0) continue;
          const threat = unitThreatScore(e, prof.snipeCore);
          let s = actual * 2 + (actual >= e.hp ? 10 + threat : prof.snipeCore && threat >= 14 ? threat * 0.45 : 0);
          // 避免用 4 伤雷击去砸 1 血征召兵，除非实在威胁很大
          if (spellId === 'lightning' && e.hp <= 1 && threat < 8) s -= 12;
          if (prof.id === 'baron') s += (Math.random() - 0.5) * 8;
          if (s > bestScore) {
            bestScore = s;
            bestTarget = e;
          }
        }
        if (bestTarget) {
          this.engine.castSpell('ai', card.uid, { unit: bestTarget });
          return true;
        }
      }

      return false;
    }

    _doBestUnitAction() {
      const prof = this.profile;
      const readyUnits = this.engine
        .getUnitsByOwner('ai')
        .filter((u) => !u.fatigued && !u.actedThisTurn && u.buildTime === 0);

      if (readyUnits.length === 0) return false;

      // 公爵 / 皇帝级：检测多单位联合直伤英雄斩杀！
      if (prof.focusFire) {
        const heroHitters = readyUnits.filter((u) =>
          this.engine.getValidAttackTargets(u).some((t) => t.type === 'hero')
        );
        const totalHeroDmg = heroHitters.reduce(
          (sum, u) => sum + (this.engine.players.player.heroId === 'necromancer' ? 1 : u.effectiveAtk),
          0
        );
        if (heroHitters.length > 0 && totalHeroDmg >= this.engine.players.player.hp) {
          this.engine.performAttack(heroHitters[0], { type: 'hero', owner: 'player' });
          return true;
        }
      }

      let bestAction = null;
      let bestScore = -999;

      for (const u of readyUnits) {
        // 评估所有攻击选项
        const attacks = this.engine.getValidAttackTargets(u);
        for (const t of attacks) {
          let score = evaluateAttack(this.engine, u, t, prof);
          if (prof.combatNoise > 0) {
            score += (Math.random() - 0.5) * prof.combatNoise;
          }
          if (score > bestScore) {
            bestScore = score;
            bestAction = { kind: 'attack', unit: u, target: t };
          }
        }

        // 评估跨战线移动（选择最佳推进战线与最佳插入位置）
        const { crossLanes } = this.engine.getValidMoveLanes(u);
        if (crossLanes.length > 0) {
          const isArtillery = u.effectiveRange >= 3 || u.cardId === 'mage_corps';
          const desiredRow = isArtillery ? 3 : 5;
          for (const targetRow of crossLanes) {
            const advance = targetRow - u.row;
            if (advance <= 0) continue;

            const destUnits = this.engine.lanes[targetRow].units;
            for (let gap = 0; gap <= destUnits.length; gap++) {
              let moveScore = advance * 6;
              if (targetRow === 5) moveScore += prof.snipeCore ? 18 : 14;
              if (isArtillery && targetRow > desiredRow && this.engine.getUnitsByOwner('player').length > 0) {
                moveScore -= 8;
              }
              if (u.terrainTag) {
                const tId = this.engine.lanes[targetRow].currentTerrain;
                if (terrainActivates(tId, u.terrainTag.terrain)) moveScore += prof.snipeCore ? 6 : 4;
              }
              // 检查插入该槽位后左右相邻是否有已竣工哨塔
              const leftAdj = destUnits[gap - 1];
              const rightAdj = destUnits[gap];
              if (leftAdj && leftAdj.owner === 'ai' && leftAdj.buildTime === 0 && leftAdj.keywords.includes('vigilance')) {
                moveScore += 3;
              }
              if (rightAdj && rightAdj.owner === 'ai' && rightAdj.buildTime === 0 && rightAdj.keywords.includes('vigilance')) {
                moveScore += 3;
              }
              if (prof.combatNoise > 0) {
                moveScore += (Math.random() - 0.5) * (prof.combatNoise * 0.7);
              }

              if (moveScore > bestScore) {
                bestScore = moveScore;
                bestAction = { kind: 'move', unit: u, row: targetRow, gap };
              }
            }
          }
        }
      }

      if (!bestAction || bestScore < 0) return false;

      if (bestAction.kind === 'attack') {
        this.engine.performAttack(bestAction.unit, bestAction.target);
      } else {
        this.engine.moveUnit(bestAction.unit, bestAction.row, bestAction.gap);
      }
      return true;
    }

    _tryDeployBestCard() {
      const prof = this.profile;
      const ai = this.engine.players.ai;
      const deployable = ai.hand.filter((c) => {
        const def = CARDS[c.cardId];
        return (
          (def.type === 'unit' || def.type === 'building') &&
          this.engine.canAffordCard('ai', c) &&
          this.engine.getValidDeployLanes('ai', c).length > 0
        );
      });

      if (deployable.length === 0) return false;

      const aiUnitsCount = this.engine.getUnitsByOwner('ai').length;
      if (
        prof.tierLabel !== '入门' &&
        ai.heroId === 'paladin' &&
        ai.heroCooldown === 0 &&
        ai.reserves >= 6 &&
        ai.reserves < 9 &&
        aiUnitsCount >= 2
      ) {
        return false;
      }

      const scored = deployable.map((c) => {
        const def = CARDS[c.cardId];
        const cost = this.engine.getCardCost(c);
        let s = (def.hp || 0) + (def.atk || 0) * 1.8 + (def.range || 1) * 1.2 + cost.reserves * 0.6;
        if (def.id === 'judgment_knight') s += 15;
        if (def.id === 'fallen_angel') s += 20;
        if (def.id === 'mage_corps') s += 12;
        if (def.id === 'royal_knight' || def.id === 'knight') s += 8;
        if (def.id === 'catapult') s += 10;
        if (def.id === 'castle') s += aiUnitsCount >= 1 ? 10 : 4;
        if (def.id === 'watchtower') s += aiUnitsCount >= 1 ? 6 : -3;
        if (prof.deployNoise > 0) s += (Math.random() - 0.5) * prof.deployNoise;
        return { card: c, score: s };
      });
      scored.sort((a, b) => b.score - a.score);

      const pick = scored[0].card;
      const def = CARDS[pick.cardId];
      const lanes = this.engine.getValidDeployLanes('ai', pick);
      const bestSlot = this._chooseDeploySlot(def, lanes);
      this.engine.deployCard('ai', pick.uid, bestSlot.row, bestSlot.gap);
      return true;
    }

    _tryBreakoutStrike() {
      if (this.engine.getLaneOwner(1) !== 'player') return false;
      const ai = this.engine.players.ai;
      const enemiesOnBase = this.engine.lanes[1].units;
      if (enemiesOnBase.length === 0) return false;

      const strikers = ai.hand.filter((c) => this.engine.canBreakoutStrike('ai', c));
      if (strikers.length === 0) return false;

      let bestMove = null;
      let bestScore = -999;

      for (const c of strikers) {
        const def = CARDS[c.cardId];
        const cost = this.engine.getCardCost(c);
        for (const target of enemiesOnBase) {
          let dmg = def.atk || 0;
          if ((def.keywords || []).includes('royal')) dmg += 1;
          if ((def.keywords || []).includes('judgment') && target.hp > def.hp) dmg *= 2;
          if (this.engine.unitHasKeyword(target, 'heavyArmor2')) dmg = Math.max(0, dmg - 2);
          if (dmg <= 0) continue;

          const kills = dmg >= target.hp;
          const clearsLane = kills && enemiesOnBase.length === 1;
          let score = dmg * 2.5 - cost.reserves * 0.8 - cost.mana * 2;
          if (kills) score += 12 + unitThreatScore(target);
          if (clearsLane) score += 28; // 清线且单位免费落地！
          if (ai.hp <= 8) score += 10; // 残血保命优先解底线

          if (score > bestScore) {
            bestScore = score;
            bestMove = { card: c, target };
          }
        }
      }

      if (bestMove && bestScore > 2) {
        this.engine.breakoutStrike('ai', bestMove.card.uid, bestMove.target);
        return true;
      }
      return false;
    }

    _chooseDeploySlot(def, validRows) {
      let best = { row: validRows[0], gap: this.engine.lanes[validRows[0]].units.length };
      let bestScore = -999;

      for (const row of validRows) {
        const units = this.engine.lanes[row].units;
        for (let gap = 0; gap <= units.length; gap++) {
          let s = 0;
          const leftAdj = units[gap - 1];
          const rightAdj = units[gap];

          if (def.id === 'castle') s += row * 4;
          if (def.id === 'watchtower') {
            if (leftAdj && leftAdj.owner === 'ai' && !leftAdj.isBuilding) s += 8;
            if (rightAdj && rightAdj.owner === 'ai' && !rightAdj.isBuilding) s += 8;
            s += row * 2;
          }
          if (def.id === 'water_sprite') {
            if (leftAdj && leftAdj.owner === 'ai' && leftAdj.hp < leftAdj.effectiveMaxHp) s += 10;
            if (rightAdj && rightAdj.owner === 'ai' && rightAdj.hp < rightAdj.effectiveMaxHp) s += 10;
          }
          if (def.type === 'unit') {
            if (leftAdj && leftAdj.owner === 'ai' && leftAdj.keywords.includes('vigilance')) s += 6;
            if (rightAdj && rightAdj.owner === 'ai' && rightAdj.keywords.includes('vigilance')) s += 6;
          }

          if (s > bestScore) {
            bestScore = s;
            best = { row, gap };
          }
        }
      }
      return best;
    }

    _pickWorstHandCard(hand) {
      if (hand.length === 0) return null;
      let worst = hand[0];
      let lowestScore = Infinity;
      for (const c of hand) {
        const def = CARDS[c.cardId];
        let s = (def.hp || 0) + (def.atk || 0) * 1.5;
        if (def.type === 'spell') s = 5 + (def.mana || 0) * 2;
        if (def.rarity === 'legendary') s += 15;
        if (def.rarity === 'epic') s += 8;
        if (s < lowestScore) {
          lowestScore = s;
          worst = c;
        }
      }
      return worst;
    }
  }

  return { AIRunner, chooseMulliganIndices, AI_DIFFICULTIES, getDifficultyProfile };
})();
