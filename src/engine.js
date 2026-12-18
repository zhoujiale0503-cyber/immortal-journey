// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 核心规则引擎
// KARDS / 炉石式动态居中战线（紧凑有序队列，自动收拢与插入排布）
// ============================================================================

window.GameEngine = (function () {
  const {
    TERRAINS,
    TIER1_TERRAIN_IDS,
    HEROES,
    CARDS,
    STARTER_DECK_LIST,
    terrainActivates,
    resolveTier1Terrain
  } = window.GameData;

  const MAX_LANE_UNITS = 5;

  function isEn() {
    return !!(window.GameI18N && typeof window.GameI18N.isEn === 'function' && window.GameI18N.isEn());
  }
  function L(zh, en) {
    return isEn() ? en : zh;
  }

  let globalUid = 1;
  function nextUid(prefix) {
    return `${prefix}_${globalUid++}`;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function otherPlayer(pid) {
    return pid === 'player' ? 'ai' : 'player';
  }

  function reserveRowOf(pid) {
    return pid === 'player' ? 5 : 1;
  }

  function heroRowOf(pid) {
    return pid === 'player' ? 6 : 0;
  }

  class Engine {
    constructor(options = {}) {
      this.onEvent = options.onEvent || (() => {});
      this.reset(options);
    }

    reset({ playerHero = 'paladin', aiHero = 'archmage', aiDeckList = null, startOrder = 'random' } = {}) {
      globalUid = 1;
      this.phase = 'mulligan'; // 'mulligan' | 'playing' | 'gameover'
      this.winner = null; // 'player' | 'ai' | 'draw' | null
      this.endReason = '';
      this.round = 1;
      this.turnSlot = 0; // 0 = firstPlayer, 1 = secondPlayer
      this.reshuffleCount = 0;
      this.sharedGraveyard = []; // 栈顶在数组末尾（最新阵亡的在上方）
      this.logs = [];
      this.stats = {
        unitsKilled: { player: 0, ai: 0 },
        spellsCast: { player: 0, ai: 0 },
        cardsDiscarded: { player: 0, ai: 0 }
      };

      if (startOrder === 'player') {
        this.firstPlayer = 'player';
      } else if (startOrder === 'ai') {
        this.firstPlayer = 'ai';
      } else {
        this.firstPlayer = Math.random() < 0.5 ? 'player' : 'ai';
      }
      this.activePlayer = this.firstPlayer;

      // 5 条战线：Row 1 = 敌方预备线, Row 2 = 敌方攻击线, Row 3 = 争夺线, Row 4 = 己方攻击线, Row 5 = 己方预备线
      // 每条战线维护一个紧凑有序数组 units（最多 5 个单位），自动居中排布
      this.lanes = {};
      for (let r = 1; r <= 5; r++) {
        const baseT = TIER1_TERRAIN_IDS[Math.floor(Math.random() * TIER1_TERRAIN_IDS.length)];
        this.lanes[r] = {
          row: r,
          baseTerrain: baseT,
          currentTerrain: baseT,
          tier3Duration: 0,
          tier3AppliedRound: 0,
          units: []
        };
      }

      this.players = {
        player: this._createPlayer('player', playerHero),
        ai: this._createPlayer('ai', aiHero, aiDeckList)
      };

      // 准备双方的七选五起手调度
      this.mulliganPool = {
        player: this._drawMulliganPool('player'),
        ai: this._drawMulliganPool('ai')
      };

      this.log(`对局创建！我方【${HEROES[playerHero].name}】vs 敌方【${HEROES[aiHero].name}】`);
      this.log(`预先行动权归属：${this.firstPlayer === 'player' ? '我方先手' : '敌方先手'}`);
    }

    _createPlayer(id, heroId, customDeckList = null) {
      const h = HEROES[heroId];
      const deckList =
        id === 'player' && window.GameDeckBuilder
          ? window.GameDeckBuilder.getActiveDeckList()
          : Array.isArray(customDeckList) && customDeckList.length > 0
          ? customDeckList
          : STARTER_DECK_LIST;
      const deck = [];
      for (const [cardId, count] of deckList) {
        for (let i = 0; i < count; i++) {
          deck.push(this._makeCardInstance(cardId, false));
        }
      }
      return {
        id,
        heroId,
        heroName: h.name,
        hp: h.startHp,
        maxHp: h.maxHp,
        canHeal: h.canHeal,
        reserves: 0,
        mana: 0,
        heroCooldown: 0,
        ownTurnCount: 0,
        pendingManaCrystal: 0,
        deck: shuffle(deck),
        hand: []
      };
    }

    _makeCardInstance(cardId, isDerivedOverride) {
      const def = CARDS[cardId];
      return {
        uid: nextUid('card'),
        cardId,
        isDerived: isDerivedOverride !== undefined ? isDerivedOverride : !!def.isDerived,
        reservesDiscount: 0,
        manaDiscount: 0
      };
    }

    getCardDef(cardInstOrId) {
      const id = typeof cardInstOrId === 'string' ? cardInstOrId : cardInstOrId.cardId;
      return CARDS[id];
    }

    getCardCost(cardInst) {
      const def = CARDS[cardInst.cardId];
      return {
        reserves: Math.max(0, (def.reserves || 0) - (cardInst.reservesDiscount || 0)),
        mana: Math.max(0, (def.mana || 0) - (cardInst.manaDiscount || 0))
      };
    }

    _drawMulliganPool(pid) {
      const deck = this.players[pid].deck;
      const picked = [];
      const pickedUids = new Set();

      // 五选三：优先从 4 费及以下随机抽取 5 张
      const pickByPredicate = (pred) => {
        const candidates = shuffle(deck.filter((c) => !pickedUids.has(c.uid) && pred(c)));
        for (const c of candidates) {
          if (picked.length >= 5) break;
          picked.push(c);
          pickedUids.add(c.uid);
        }
      };

      pickByPredicate((c) => {
        const def = CARDS[c.cardId];
        return (def.reserves || 0) + (def.mana || 0) <= 4;
      });

      for (let cost = 5; picked.length < 5 && cost <= 20; cost++) {
        pickByPredicate((c) => {
          const def = CARDS[c.cardId];
          return (def.reserves || 0) + (def.mana || 0) === cost;
        });
      }

      this.players[pid].deck = deck.filter((c) => !pickedUids.has(c.uid));
      return picked;
    }

    completeMulligan(playerSelectedIndices, aiSelectedIndices) {
      const finalize = (pid, indices) => {
        const pool = this.mulliganPool[pid];
        const idxSet = new Set(indices);
        const kept = [];
        const returned = [];
        pool.forEach((c, i) => {
          if (idxSet.has(i)) kept.push(c);
          else returned.push(c);
        });
        this.players[pid].hand.push(...kept);
        this.players[pid].deck.push(...returned);
        this.players[pid].deck = shuffle(this.players[pid].deck);
        this.mulliganPool[pid] = [];
      };

      finalize('player', playerSelectedIndices);
      finalize('ai', aiSelectedIndices);

      this.phase = 'playing';
      this.log(`🃏 双方完成起手五选三调度，战局正式打响！`);
      this.startTurn(this.firstPlayer);
    }

    // =========================================================================
    // 日志与事件
    // =========================================================================
    log(msg, type = 'info') {
      this.logs.push({
        id: nextUid('log'),
        round: this.round,
        msg,
        type
      });
      if (this.logs.length > 200) this.logs.shift();
    }

    emit(type, payload = {}) {
      this.onEvent({ type, ...payload });
    }

    // =========================================================================
    // 回合开始与结束流程（严格按规则书结算顺序）
    // =========================================================================
    startTurn(pid) {
      if (this.phase === 'gameover') return;
      this.activePlayer = pid;
      const p = this.players[pid];
      const who = pid === 'player' ? '我方' : '敌方';

      p.ownTurnCount += 1;

      const isPrepRound = this.round % 3 === 0;
      this.emit('turn_start', {
        pid,
        round: this.round,
        isPrepRound,
        ownTurnCount: p.ownTurnCount
      });

      this.log(
        `━━ 第 ${this.round} 回合 · ${who}行动${isPrepRound ? '【预备攻击回合 · 抽2】' : ''} ━━`,
        'turn'
      );

      // 1. 冷却回合减少 1 点（及建筑修建时间减少 1 点）
      if (p.heroCooldown > 0) {
        p.heroCooldown -= 1;
      }
      for (const u of this.getUnitsByOwner(pid)) {
        if (u.buildTime > 0) {
          u.buildTime -= 1;
          if (u.buildTime === 0) {
            this.log(`${who}的【${u.name}】修建竣工，全部特效已激活！`, 'buff');
            this.emit('float_unit', { uid: u.uid, row: u.row, text: L('竣工!', 'Built!'), kind: 'buff' });
          }
        }
      }

      // 2. 获得本回合【预备兵】补给 + 回合开始类魔力触发
      const supply = Math.min(8, this.round + 1);
      const oldRes = p.reserves;
      p.reserves = Math.min(20, p.reserves + supply);
      this.log(`${who}获得 ${supply} 点预备兵补给（${oldRes} → ${p.reserves}）`);

      // 大魔法师被动：每第 3 个己方回合开始时获得 1 点魔力
      if (p.heroId === 'archmage' && p.ownTurnCount % 3 === 0) {
        this.gainMana(pid, 1, '【魔力恢复】');
      }
      if (p.pendingManaCrystal > 0) {
        const gain = p.pendingManaCrystal * 3;
        p.pendingManaCrystal = 0;
        this.gainMana(pid, gain, '【魔力水晶】');
      }

      // 3. 抽取卡牌（预备攻击回合抽 2，常规回合抽 1）
      const drawCount = isPrepRound ? 2 : 1;
      this.drawCards(pid, drawCount);
      if (this.phase === 'gameover') return;

      // 4. 解除己方场上原有单位的【部署疲惫】与过期状态
      for (const u of this.getAllUnits()) {
        u.berserkUsedThisTurn = false;
        if (u.owner === pid) {
          u.fatigued = false;
          u.actedThisTurn = false;
        }
      }

      // 4.5 己方场上单位“回合开始时”特效（堕落天使：堕落 / 光辉）
      const friendlySnapshot = this.getUnitsByOwner(pid).filter((u) => u.buildTime === 0);
      for (const u of friendlySnapshot) {
        if (!this.isUnitOnBoard(u)) continue;
        if (this.unitHasKeyword(u, 'fallen')) {
          const enemies = this.getUnitsByOwner(otherPlayer(pid));
          if (enemies.length > 0) {
            const target = enemies[Math.floor(Math.random() * enemies.length)];
            target.permMaxHp -= 1;
            target.hp -= 1;
            target.permAtk -= 2;
            this.recalcBoardStats();
            this.log(`【${u.name}·堕落】使【${target.name}】获得 -1/-2/-0！`, 'damage');
            this.emit('float_unit', { uid: target.uid, row: target.row, text: '-1/-2', kind: 'damage' });
            if (target.hp <= 0) {
              this._killUnit(target, u);
            }
          }
        }
        if (!this.isUnitOnBoard(u)) continue;
        if (this.unitHasKeyword(u, 'radiance')) {
          const allies = this.getUnitsByOwner(pid);
          if (allies.length > 0) {
            const target = allies[Math.floor(Math.random() * allies.length)];
            target.permMaxHp += 2;
            target.hp += 2;
            target.permAtk += 1;
            this.recalcBoardStats();
            this.log(`【${u.name}·光辉】使【${target.name}】获得 +2/+1/+0！`, 'buff');
            this.emit('float_unit', { uid: target.uid, row: target.row, text: '+2/+1', kind: 'buff' });
          }
        }
      }

      this.recalcBoardStats();
      this._checkWinOrDraw();
    }

    canEndTurn(pid) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) return false;
      return this.players[pid].hand.length <= 12;
    }

    endTurn(pid) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) return { ok: false, reason: '当前不是你的回合' };
      const p = this.players[pid];
      if (p.hand.length > 12) {
        return { ok: false, reason: `手牌超过上限（${p.hand.length}/12），请先弃置至 12 张再结束回合` };
      }

      // 己方回合结束英雄被动：圣骑士·圣光
      if (p.heroId === 'paladin') {
        this.healHero(pid, 1, '【圣光】');
      }

      if (this.turnSlot === 0) {
        this.turnSlot = 1;
        this.startTurn(otherPlayer(this.firstPlayer));
      } else {
        this._tickTier3Terrains();
        this.round += 1;

        if (this.round % 6 === 0) {
          this.firstPlayer = otherPlayer(this.firstPlayer);
          const newFirstLabel = this.firstPlayer === 'player' ? '我方' : '敌方';
          this.log(`【动态先后手轮转】第 ${this.round} 回合起先手永久切换为：${newFirstLabel}（获得双连动爆发窗）！`, 'special');
          this.emit('banner', {
            title: `⚡ 第 ${this.round} 回合 · 先后手轮转！`,
            subtitle: `先手永久切换为【${newFirstLabel}】，原后手方获得连续两回合爆发窗口！`,
            kind: 'flip'
          });
        }

        this.turnSlot = 0;
        this.startTurn(this.firstPlayer);
      }

      return { ok: true };
    }

    _tickTier3Terrains() {
      let changed = false;
      for (let r = 1; r <= 5; r++) {
        const lane = this.lanes[r];
        if (TERRAINS[lane.currentTerrain].tier === 3 && this.round > lane.tier3AppliedRound) {
          lane.tier3Duration -= 1;
          if (lane.tier3Duration <= 0) {
            const oldName = TERRAINS[lane.currentTerrain].name;
            lane.currentTerrain = lane.baseTerrain;
            lane.tier3Duration = 0;
            this.log(`第 ${r} 战线的【${oldName}】持续结束，回退为基础地形【${TERRAINS[lane.baseTerrain].name}】`);
            changed = true;
          }
        }
      }
      if (changed) this.recalcBoardStats();
    }

    // =========================================================================
    // 抽牌、资源、弃牌回血、公共墓地与二次洗牌
    // =========================================================================
    gainMana(pid, amount, sourceLabel = '') {
      const p = this.players[pid];
      const old = p.mana;
      p.mana = Math.min(5, p.mana + amount);
      const actual = p.mana - old;
      const who = pid === 'player' ? '我方' : '敌方';
      if (actual > 0) {
        this.log(`${who}${sourceLabel}获得 ${actual} 点魔力（${old} → ${p.mana}）`, 'mana');
        this.emit('sfx', { sound: 'mana' });
      } else if (amount > 0) {
        this.log(`${who}${sourceLabel}魔力已满（5/5）`);
      }
    }

    healHero(pid, amount, sourceLabel = '') {
      const p = this.players[pid];
      const who = pid === 'player' ? '我方' : '敌方';
      if (!p.canHeal) {
        this.log(`${who}英雄【${p.heroName}】受【死亡宠爱】限制，无法恢复生命`);
        return 0;
      }
      const old = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + amount);
      const healed = p.hp - old;
      if (healed > 0) {
        this.log(`${who}英雄${sourceLabel}恢复 ${healed} 点生命（${old} → ${p.hp}/${p.maxHp}）`, 'heal');
        this.emit('float_hero', { pid, text: `+${healed}`, kind: 'heal' });
        this.emit('sfx', { sound: 'heal' });
      }
      return healed;
    }

    dealHeroDamage(pid, rawAmount, sourceLabel = '') {
      if (rawAmount <= 0) return 0;
      const p = this.players[pid];
      const who = pid === 'player' ? '我方' : '敌方';
      const actual = p.heroId === 'necromancer' ? 1 : rawAmount;
      p.hp = Math.max(0, p.hp - actual);
      this.log(
        `💥 ${who}英雄【${p.heroName}】受到来自${sourceLabel}的 ${actual} 点伤害${
          p.heroId === 'necromancer' && rawAmount > 1 ? `（死亡宠爱锁伤 ${rawAmount}→1）` : ''
        }（剩余 ${p.hp} 血）`,
        'damage'
      );
      this.emit('float_hero', { pid, text: `-${actual}`, kind: 'damage' });
      this.emit('sfx', { sound: 'hit' });
      this._checkWinOrDraw();
      return actual;
    }

    countSpellsInHand(pid) {
      return this.players[pid].hand.filter((c) => CARDS[c.cardId].type === 'spell').length;
    }

    drawCards(pid, count) {
      const p = this.players[pid];
      const who = pid === 'player' ? '我方' : '敌方';
      let drawn = 0;
      for (let i = 0; i < count; i++) {
        if (p.deck.length === 0) {
          this.log(`${who}牌库为空，安全空过本次抽牌（无疲劳扣血）`);
          this._checkDeckExhaustion();
          if (this.phase === 'gameover') return drawn;
          break;
        }

        // 手牌法术保护：手上已有 4 张及以上法术牌时，不再获得法术牌（顺延抽取牌堆顶最近的非法术牌）
        const spellCapReached = this.countSpellsInHand(pid) >= 4;
        let card = null;
        if (spellCapReached && CARDS[p.deck[p.deck.length - 1].cardId].type === 'spell') {
          let nonSpellIdx = -1;
          for (let k = p.deck.length - 1; k >= 0; k--) {
            if (CARDS[p.deck[k].cardId].type !== 'spell') {
              nonSpellIdx = k;
              break;
            }
          }
          if (nonSpellIdx !== -1) {
            [card] = p.deck.splice(nonSpellIdx, 1);
            this.log(`${who}手牌已有 4 张法术，自动跳过法术顺延抽取部队/建筑牌`);
          } else {
            this.log(`${who}手牌已有 4 张法术且牌堆仅剩法术，跳过本次获得法术`);
            break;
          }
        } else {
          card = p.deck.pop();
        }

        p.hand.push(card);
        drawn += 1;
        this.emit('sfx', { sound: 'draw' });
        if (p.deck.length === 0) {
          this._checkDeckExhaustion();
          if (this.phase === 'gameover') return drawn;
        }
      }
      if (drawn > 0) {
        this.log(`🃏 ${who}抽取了 ${drawn} 张卡牌（手牌 ${p.hand.length} / 牌库 ${p.deck.length}）`);
      }
      return drawn;
    }

    discardFromHand(pid, cardUid) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) {
        return { ok: false, reason: '只能在己方行动阶段弃牌' };
      }
      const p = this.players[pid];
      const idx = p.hand.findIndex((c) => c.uid === cardUid);
      if (idx === -1) return { ok: false, reason: '手牌中未找到该卡牌' };

      const [card] = p.hand.splice(idx, 1);
      const def = CARDS[card.cardId];
      this.stats.cardsDiscarded[pid] += 1;
      const who = pid === 'player' ? '我方' : '敌方';

      if (def.type === 'spell') {
        this.log(`${who}弃置法术牌【${def.name}】（移出游戏）→ 回复 1 点魔力！`, 'mana');
        this.emit('sfx', { sound: 'discard' });
        this.gainMana(pid, 1, '弃法术回魔');
        if (pid === 'ai') {
          this.emit('ai_reveal', { cardInst: card, actionLabel: L('敌方弃法术回魔 (+1魔)', 'Enemy discards spell (+1 Mana)'), kind: 'mana' });
        }
      } else {
        this.log(`${who}弃置手牌【${def.name}】（移出游戏）→ 回复 1 点生命`);
        this.emit('sfx', { sound: 'discard' });
        this.healHero(pid, 1, '弃牌回血');
        if (pid === 'ai') {
          this.emit('ai_reveal', { cardInst: card, actionLabel: L('敌方弃牌回血 (+1血)', 'Enemy discards unit (+1 HP)'), kind: 'heal' });
        }
      }
      return { ok: true, isSpell: def.type === 'spell' };
    }

    _checkDeckExhaustion() {
      if (this.phase === 'gameover') return;
      if (this.players.player.deck.length > 0 || this.players.ai.deck.length > 0) return;

      if (this.reshuffleCount === 0) {
        if (this.sharedGraveyard.length === 0) {
          this.phase = 'gameover';
          this.winner = 'draw';
          this.endReason = L(
          '双方牌堆均已耗尽且公共墓地无牌可洗，本局判定为平局！',
          'Both decks are empty and the shared graveyard has no cards to reshuffle — Draw!'
        );
          this.log(`${this.endReason}`, 'special');
          this.emit('gameover', { winner: 'draw', reason: this.endReason });
          return;
        }

        const pool = shuffle(this.sharedGraveyard);
        this.sharedGraveyard = [];
        const first = this.firstPlayer;
        const second = otherPlayer(first);

        pool.forEach((card, idx) => {
          card.reservesDiscount = 0;
          card.manaDiscount = 0;
          if (idx % 2 === 0) this.players[first].deck.push(card);
          else this.players[second].deck.push(card);
        });

        this.reshuffleCount = 1;
        this.log(
          `🔄 【二次洗牌】双方牌库均已耗尽！公共墓地共 ${pool.length} 张牌已交替平均分配至双方牌库（${
            first === 'player' ? '我方' : '敌方'
          }先拿）！`,
          'special'
        );
        this.emit('banner', {
          title: '🔄 双方牌库耗尽 · 公共墓地二次洗牌！',
          subtitle: `公共墓地 ${pool.length} 张阵亡卡牌已混洗并交替分配给双方！`,
          kind: 'reshuffle'
        });
      } else {
        this.phase = 'gameover';
        this.winner = 'draw';
        this.endReason = L(
          '第二轮牌堆已全部打光仍未分出胜负，本局判定为平局！',
          'Both decks ran dry again after the reshuffle — Draw!'
        );
        this.log(`${this.endReason}`, 'special');
        this.emit('gameover', { winner: 'draw', reason: this.endReason });
      }
    }

    // =========================================================================
    // KARDS 式紧凑有序战线、单位状态与光环重算
    // =========================================================================
    _syncLaneIndices(row) {
      const lane = this.lanes[row];
      if (!lane) return;
      lane.units.forEach((u, idx) => {
        u.row = row;
        u.col = idx;
      });
    }

    getLaneOwner(row) {
      const lane = this.lanes[row];
      if (!lane || lane.units.length === 0) return null;
      return lane.units[0].owner;
    }

    getAllUnits() {
      const list = [];
      for (let r = 1; r <= 5; r++) {
        for (const u of this.lanes[r].units) {
          list.push(u);
        }
      }
      return list;
    }

    getUnitsByOwner(pid) {
      return this.getAllUnits().filter((u) => u.owner === pid);
    }

    getUnitAt(row, idx) {
      const lane = this.lanes[row];
      if (!lane || idx < 0 || idx >= lane.units.length) return null;
      return lane.units[idx];
    }

    isUnitOnBoard(unit) {
      if (!unit || !this.lanes[unit.row]) return false;
      return this.lanes[unit.row].units.includes(unit);
    }

    unitHasKeyword(unit, kw) {
      if (unit.buildTime > 0 && kw !== 'building') return false;
      return unit.keywords.includes(kw);
    }

    _createBoardUnit(cardInst, owner, row, col) {
      const def = CARDS[cardInst.cardId];
      const isBuilding = def.type === 'building';
      return {
        uid: nextUid('unit'),
        cardId: cardInst.cardId,
        isDerived: !!cardInst.isDerived,
        name: def.name,
        icon: def.icon,
        owner,
        isBuilding,
        row,
        col,
        baseMaxHp: def.hp,
        baseAtk: def.atk,
        baseRange: def.range,
        moveRange: def.moveRange || 0,
        permMaxHp: 0,
        permAtk: 0,
        permRange: 0,
        auraMaxHp: 0,
        auraAtk: 0,
        auraRange: 0,
        hp: def.hp,
        effectiveMaxHp: def.hp,
        effectiveAtk: def.atk,
        effectiveRange: def.range,
        buildTime: isBuilding ? (def.buildTime || 1) : 0,
        fatigued: !isBuilding,
        actedThisTurn: false,
        impactUsed: false,
        berserkUsedThisTurn: false,
        terrainTag: def.terrainTag || null,
        terrainActive: false,
        keywords: (def.keywords || []).slice()
      };
    }

    recalcBoardStats() {
      for (let r = 1; r <= 5; r++) {
        this._syncLaneIndices(r);
        const lane = this.lanes[r];
        const units = lane.units;
        for (let i = 0; i < units.length; i++) {
          const u = units[i];
          const prevAuraHp = u.auraMaxHp;
          let auraHp = 0;
          let auraAtk = 0;
          let auraRange = 0;
          let terrainActive = false;

          // 1. 地形标签增益
          if (u.buildTime === 0 && u.terrainTag && terrainActivates(lane.currentTerrain, u.terrainTag.terrain)) {
            terrainActive = true;
            auraHp += u.terrainTag.hp || 0;
            auraAtk += u.terrainTag.atk || 0;
            auraRange += u.terrainTag.range || 0;
          }

          // 2. 相邻已竣工【哨塔】的【警戒】光环 (+0/+1/+0)
          for (const di of [-1, 1]) {
            const adj = units[i + di];
            if (adj && adj.owner === u.owner && adj.buildTime === 0 && adj.keywords.includes('vigilance')) {
              auraAtk += 1;
            }
          }

          u.terrainActive = terrainActive;
          u.auraMaxHp = auraHp;
          u.auraAtk = auraAtk;
          u.auraRange = auraRange;

          u.effectiveMaxHp = Math.max(1, u.baseMaxHp + u.permMaxHp + u.auraMaxHp);
          u.effectiveAtk = Math.max(0, u.baseAtk + u.permAtk + u.auraAtk);
          u.effectiveRange = Math.max(1, u.baseRange + u.permRange + u.auraRange);

          const hpDelta = auraHp - prevAuraHp;
          if (hpDelta > 0) u.hp += hpDelta;
          else if (hpDelta < 0) u.hp = Math.min(u.hp, u.effectiveMaxHp);
          if (u.hp > u.effectiveMaxHp) u.hp = u.effectiveMaxHp;
        }
      }
    }

    // =========================================================================
    // 部署合法战线 & 动态插入部署
    // =========================================================================
    canAffordCard(pid, cardInst) {
      const p = this.players[pid];
      const cost = this.getCardCost(cardInst);
      return p.reserves >= cost.reserves && p.mana >= cost.mana;
    }

    getValidDeployLanes(pid, cardInst) {
      const def = CARDS[cardInst.cardId];
      if (def.type !== 'unit' && def.type !== 'building') return [];
      const rows = [];
      const myResRow = reserveRowOf(pid);

      if (def.type === 'building') {
        for (let r = 1; r <= 5; r++) {
          const owner = this.getLaneOwner(r);
          if ((owner === pid || (r === myResRow && owner === null)) && this.lanes[r].units.length < MAX_LANE_UNITS) {
            rows.push(r);
          }
        }
      } else {
        const owner = this.getLaneOwner(myResRow);
        if ((owner === null || owner === pid) && this.lanes[myResRow].units.length < MAX_LANE_UNITS) {
          rows.push(myResRow);
        }
      }
      return rows;
    }

    deployCard(pid, cardUid, row, insertIndex = null) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) {
        return { ok: false, reason: '非己方行动阶段' };
      }
      const p = this.players[pid];
      const idx = p.hand.findIndex((c) => c.uid === cardUid);
      if (idx === -1) return { ok: false, reason: '未找到该手牌' };
      const cardInst = p.hand[idx];
      const def = CARDS[cardInst.cardId];

      if (def.type !== 'unit' && def.type !== 'building') {
        return { ok: false, reason: '该卡牌不是部队或建筑' };
      }
      if (!this.canAffordCard(pid, cardInst)) {
        return { ok: false, reason: '预备兵或魔力不足' };
      }
      const validLanes = this.getValidDeployLanes(pid, cardInst);
      if (!validLanes.includes(row)) {
        return { ok: false, reason: '目标战线不可部署或已满员' };
      }

      const cost = this.getCardCost(cardInst);
      p.reserves -= cost.reserves;
      p.mana -= cost.mana;
      p.hand.splice(idx, 1);

      const lane = this.lanes[row];
      const targetIdx =
        insertIndex === null || insertIndex === undefined
          ? lane.units.length
          : Math.max(0, Math.min(lane.units.length, insertIndex));

      const unit = this._createBoardUnit(cardInst, pid, row, targetIdx);
      lane.units.splice(targetIdx, 0, unit);
      this._syncLaneIndices(row);
      this.recalcBoardStats();

      const who = pid === 'player' ? '我方' : '敌方';
      if (pid === 'ai') {
        this.emit('ai_reveal', {
          cardInst,
          actionLabel: unit.isBuilding
            ? L(`敌方修建建筑 · 第${row}战线`, `Enemy builds · Lane ${row}`)
            : L(`敌方部署部队 · 第${row}战线`, `Enemy deploys · Lane ${row}`),
          kind: 'deploy'
        });
      }
      this.log(
        `🚩 ${who}部署了【${unit.name}】至第 ${row} 战线${unit.isBuilding ? `（修建需 ${unit.buildTime} 回合）` : ''}`,
        'deploy'
      );
      this.emit('sfx', { sound: 'card', cardId: unit.cardId, phase: 'deploy' });
      this.emit('float_unit', { uid: unit.uid, row, text: unit.isBuilding ? L(`施工 ${unit.buildTime}T`, `Build ${unit.buildTime}T`) : L('登场', 'Deploy'), kind: 'info' });

      // 英雄被动：皇帝·军团
      if (p.heroId === 'emperor') {
        this.healHero(pid, 1, '【军团】');
      }

      // 登场特效：水精灵·治愈（恢复同战线相邻友方部队 1 点生命）
      if (unit.keywords.includes('healDeploy')) {
        const curIdx = unit.col;
        for (const di of [-1, 1]) {
          const adj = lane.units[curIdx + di];
          if (adj && adj.owner === pid && adj.hp < adj.effectiveMaxHp) {
            adj.hp = Math.min(adj.effectiveMaxHp, adj.hp + 1);
            this.log(`【水精灵·治愈】为【${adj.name}】恢复了 1 点生命`, 'heal');
            this.emit('float_unit', { uid: adj.uid, row: adj.row, text: '+1', kind: 'heal' });
          }
        }
      }

      return { ok: true, unit };
    }

    // =========================================================================
    // 底线反扑（强攻解线）：己方预备线被敌方占领时，部队牌可强行攻击底线敌军
    // =========================================================================
    canBreakoutStrike(pid, cardInst) {
      const def = CARDS[cardInst.cardId];
      if (!def || def.type !== 'unit' || (def.atk || 0) <= 0) return false;
      if (!this.canAffordCard(pid, cardInst)) return false;
      const myResRow = reserveRowOf(pid);
      return this.getLaneOwner(myResRow) === otherPlayer(pid);
    }

    getBreakoutTargets(pid, cardInst) {
      if (!this.canBreakoutStrike(pid, cardInst)) return [];
      const myResRow = reserveRowOf(pid);
      return this.lanes[myResRow].units.slice();
    }

    breakoutStrike(pid, cardUid, targetUnit) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) {
        return { ok: false, reason: '非己方行动阶段' };
      }
      const p = this.players[pid];
      const idx = p.hand.findIndex((c) => c.uid === cardUid);
      if (idx === -1) return { ok: false, reason: '未找到该手牌' };
      const cardInst = p.hand[idx];
      const def = CARDS[cardInst.cardId];

      if (!this.canBreakoutStrike(pid, cardInst)) {
        return { ok: false, reason: '当前不满足底线反扑条件' };
      }
      const myResRow = reserveRowOf(pid);
      if (!targetUnit || targetUnit.row !== myResRow || !this.isUnitOnBoard(targetUnit)) {
        return { ok: false, reason: '目标必须是占领己方预备线的敌方部队' };
      }

      const cost = this.getCardCost(cardInst);
      p.reserves -= cost.reserves;
      p.mana -= cost.mana;
      p.hand.splice(idx, 1);

      const who = pid === 'player' ? '我方' : '敌方';
      if (pid === 'ai') {
        this.emit('ai_reveal', {
          cardInst,
          actionLabel: L(`敌方发动底线反扑 → 【${targetUnit.name}】`, `Enemy Last Stand → [${targetUnit.name}]`),
          kind: 'breakout'
        });
      }
      let dmg = def.atk || 0;
      if ((def.keywords || []).includes('royal')) {
        dmg += 1;
      }
      if ((def.keywords || []).includes('judgment') && targetUnit.hp > def.hp) {
        dmg *= 2;
      }

      this.log(`${who}发动【底线反扑】！【${def.name}】强攻底线敌军【${targetUnit.name}】（${dmg} 点伤害，免还击）！`, 'special');
      this.emit('sfx', { sound: 'breakout' });
      this.emit('sfx', { sound: 'card', cardId: def.id, phase: 'attack' });
      this.emit('combat_clash', {
        phase: 'breakout',
        atkCardId: def.id,
        atkOwner: pid,
        atkUid: null,
        atkRow: myResRow,
        defUid: targetUnit.uid,
        defCardId: targetUnit.cardId,
        defOwner: targetUnit.owner,
        defRow: targetUnit.row,
        targetType: 'unit',
        dmg,
        isJudgment: (def.keywords || []).includes('judgment') && targetUnit.hp > def.hp
      });

      this._damageUnit(targetUnit, dmg, {
        sourceUnit: null,
        isSpell: false,
        sourceName: `${def.name}·底线反扑`
      });

      const targetKilled = !this.isUnitOnBoard(targetUnit);
      if (targetKilled && (def.keywords || []).includes('surge')) {
        this.gainMana(pid, 1, `【${def.name}·汇涌】`);
      }

      // 判断是否彻底清空己方预备线：清空则成功落位进场，否则直接消失（移出游戏）
      const lane = this.lanes[myResRow];
      let landedUnit = null;
      if (targetKilled && lane.units.length === 0) {
        landedUnit = this._createBoardUnit(cardInst, pid, myResRow, 0);
        if ((def.keywords || []).includes('royal')) {
          landedUnit.permMaxHp += 1;
          landedUnit.hp += 1;
          landedUnit.permAtk += 1;
        }
        lane.units.push(landedUnit);
        this._syncLaneIndices(myResRow);
        this.recalcBoardStats();
        this.log(`${who}【${def.name}】破阵清线成功，顺势部署进驻己方预备线！`, 'deploy');
        this.emit('sfx', { sound: 'deploy' });
        this.emit('float_unit', { uid: landedUnit.uid, row: myResRow, text: L('破阵落位!', 'Breakout!'), kind: 'buff' });

        if (p.heroId === 'emperor') {
          this.healHero(pid, 1, '【军团】');
        }
      } else {
        this.log(`底线敌军尚未肃清，【${def.name}】完成强攻后直接消失（移出游戏）！`, 'info');
      }

      this.recalcBoardStats();
      this._checkWinOrDraw();
      return { ok: true, landed: !!landedUnit, unit: landedUnit };
    }

    // =========================================================================
    // 法术释放与循环规则
    // =========================================================================
    castSpell(pid, cardUid, target = null) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) {
        return { ok: false, reason: '非己方行动阶段' };
      }
      const p = this.players[pid];
      const idx = p.hand.findIndex((c) => c.uid === cardUid);
      if (idx === -1) return { ok: false, reason: '未找到该手牌' };
      const cardInst = p.hand[idx];
      const def = CARDS[cardInst.cardId];
      if (def.type !== 'spell') return { ok: false, reason: '该卡牌不是法术' };
      if (!this.canAffordCard(pid, cardInst)) return { ok: false, reason: '魔力或预备兵不足' };

      if (def.targetType === 'any_unit') {
        if (!target || !target.unit || !this.isUnitOnBoard(target.unit)) {
          return { ok: false, reason: '请选择一个场上的有效部队目标' };
        }
      } else if (def.targetType === 'lane') {
        if (!target || !this.lanes[target.row]) {
          return { ok: false, reason: '请选择一条有效战线' };
        }
      }

      const cost = this.getCardCost(cardInst);
      p.reserves -= cost.reserves;
      p.mana -= cost.mana;
      p.hand.splice(idx, 1);
      this.stats.spellsCast[pid] += 1;

      const who = pid === 'player' ? '我方' : '敌方';
      if (pid === 'ai') {
        const tgtNote =
          target && target.unit
            ? ` → 【${target.unit.name}】`
            : target && target.row
            ? ` → 第${target.row}战线`
            : '';
        this.emit('ai_reveal', {
          cardInst,
          actionLabel: L(`敌方释放法术${tgtNote}`, `Enemy casts spell${tgtNote}`),
          kind: 'spell'
        });
      }
      this.log(`${who}释放了法术【${def.name}】`, 'spell');
      this.emit('sfx', { sound: 'card', cardId: def.id, phase: 'spell' });

      let extraResult = {};

      switch (def.id) {
        case 'spell_orb':
          this.emit('spell_vfx', {
            kind: 'orb',
            caster: pid,
            cardId: def.id,
            targetUid: target.unit.uid,
            targetRow: target.unit.row
          });
          this._damageUnit(target.unit, 2, { isSpell: true, sourceName: '法术球' });
          break;
        case 'lightning':
          this.emit('spell_vfx', {
            kind: 'lightning',
            caster: pid,
            cardId: def.id,
            targetUid: target.unit.uid,
            targetRow: target.unit.row
          });
          this._damageUnit(target.unit, 4, { isSpell: true, sourceName: '雷击' });
          break;
        case 'abundant':
          this.emit('spell_vfx', { kind: 'mana_surge', caster: pid, cardId: def.id });
          this.gainMana(pid, 1, '【充盈】');
          break;
        case 'mana_crystal':
          this.emit('spell_vfx', { kind: 'mana_surge', caster: pid, cardId: def.id });
          p.pendingManaCrystal += 1;
          this.log(`${who}下一回合开始时将额外补充 3 点魔力`, 'mana');
          break;
        case 'thunderstorm': {
          const enemies = this.getUnitsByOwner(otherPlayer(pid));
          this.emit('spell_vfx', {
            kind: 'thunderstorm',
            caster: pid,
            cardId: def.id,
            targets: enemies.map((u) => ({ uid: u.uid, row: u.row }))
          });
          for (const e of enemies) {
            if (this.isUnitOnBoard(e)) {
              this._damageUnit(e, 3, { isSpell: true, sourceName: '雷暴' });
            }
          }
          break;
        }
        case 'shape_terrain': {
          if (target && target.terrainChoice) {
            this.addDerivedTerrainCard(pid, target.terrainChoice);
          } else {
            extraResult.needsTerrainChoice = true;
          }
          break;
        }
        case 'terrain_mountain':
        case 'terrain_plains':
        case 'terrain_forest': {
          this.emit('spell_vfx', {
            kind: 'terrain_wave',
            caster: pid,
            cardId: def.id,
            row: target.row,
            terrain: def.applyTerrain
          });
          this.applyTier1Terrain(target.row, def.applyTerrain);
          break;
        }
      }

      if (!cardInst.isDerived) {
        if (p.deck.length > 0) {
          cardInst.reservesDiscount = 0;
          cardInst.manaDiscount = 0;
          const halfLimit = Math.floor(p.deck.length / 2);
          const insertIdx = Math.floor(Math.random() * (halfLimit + 1));
          p.deck.splice(insertIdx, 0, cardInst);
          this.log(`法术【${def.name}】已洗回${who}牌堆下半部分`);
        } else {
          this.log(`${who}牌堆为空，法术【${def.name}】结算后直接移出游戏`);
        }
      } else {
        this.log(`衍生法术【${def.name}】使用后直接消失`);
      }

      this.recalcBoardStats();
      this._checkWinOrDraw();
      return { ok: true, ...extraResult };
    }

    addDerivedTerrainCard(pid, terrainKey) {
      const map = {
        mountain: 'terrain_mountain',
        plains: 'terrain_plains',
        forest: 'terrain_forest'
      };
      const cardId = map[terrainKey];
      if (!cardId) return;
      const who = pid === 'player' ? '我方' : '敌方';
      if (this.countSpellsInHand(pid) >= 4) {
        this.log(`${who}手牌已有 4 张法术牌，不再获得衍生法术【${CARDS[cardId].name}】`);
        return;
      }
      const inst = this._makeCardInstance(cardId, true);
      this.players[pid].hand.push(inst);
      this.log(`${who}通过【塑造】获得了 0 费衍生牌【${CARDS[cardId].name}】`, 'spell');
    }

    applyTier1Terrain(row, appliedTier1) {
      const lane = this.lanes[row];
      if (!lane) return;
      const prevName = TERRAINS[lane.currentTerrain].name;

      if (TERRAINS[lane.currentTerrain].tier === 3) {
        lane.tier3Duration = 0;
        lane.tier3AppliedRound = 0;
      }

      const nextTerrain = resolveTier1Terrain(lane.baseTerrain, appliedTier1);
      lane.currentTerrain = nextTerrain;
      const nextName = TERRAINS[nextTerrain].name;
      const actionType = nextTerrain === lane.baseTerrain ? '还原为基础地形' : '合成新地形';
      this.log(
        `🗺️ 第 ${row} 战线施加【${TERRAINS[appliedTier1].name}】：${prevName} → ${actionType}【${nextName}】（基座：${
          TERRAINS[lane.baseTerrain].name
        }）`,
        'special'
      );
      this.emit('terrain_change', { row, terrain: nextTerrain });
      this.recalcBoardStats();
    }

    applyTier3Terrain(row, tier3Id, duration = 2) {
      const lane = this.lanes[row];
      if (!lane) return;
      lane.currentTerrain = tier3Id;
      lane.tier3Duration = duration;
      lane.tier3AppliedRound = this.round;
      this.log(`第 ${row} 战线被三类地形【${TERRAINS[tier3Id].name}】覆盖（持续 ${duration} 个完整回合）`, 'special');
      this.emit('terrain_change', { row, terrain: tier3Id });
      this.recalcBoardStats();
    }

    // =========================================================================
    // 英雄主动技能
    // =========================================================================
    canUseHeroSkill(pid) {
      if (this.phase !== 'playing' || this.activePlayer !== pid) return { ok: false, reason: '非己方回合' };
      const p = this.players[pid];
      const h = HEROES[p.heroId];
      if (p.heroCooldown > 0) return { ok: false, reason: `冷却中（剩余 ${p.heroCooldown} 回合）` };
      if (p.reserves < h.active.reserves || p.mana < h.active.mana) {
        return { ok: false, reason: '资源不足' };
      }
      if (p.heroId === 'necromancer' && this.sharedGraveyard.length === 0) {
        return { ok: false, reason: '公共墓地当前为空' };
      }
      if (p.heroId === 'emperor') {
        const readyUnits = this.getUnitsByOwner(pid).filter(
          (u) => u.buildTime === 0 && u.effectiveAtk > 0 && this.getValidAttackTargets(u, { ignoreFatigue: true }).length > 0
        );
        if (readyUnits.length === 0) {
          return { ok: false, reason: '没有可命中目标的已竣工部队' };
        }
      }
      return { ok: true };
    }

    useHeroSkill(pid, payload = {}) {
      const check = this.canUseHeroSkill(pid);
      if (!check.ok) return check;

      const p = this.players[pid];
      const h = HEROES[p.heroId];
      const who = pid === 'player' ? '我方' : '敌方';

      if (p.heroId === 'emperor') {
        const { unit, target } = payload;
        if (!unit || unit.owner !== pid || !this.isUnitOnBoard(unit) || unit.buildTime > 0) {
          return { ok: false, reason: '请选择一支已竣工的己方部队' };
        }
        const targets = this.getValidAttackTargets(unit, { ignoreFatigue: true });
        const matched = targets.find((t) =>
          target.type === 'hero' ? t.type === 'hero' : t.type === 'unit' && t.unit === target.unit
        );
        if (!matched) {
          return { ok: false, reason: '目标不在该部队的合法攻击范围内' };
        }

        p.reserves -= h.active.reserves;
        p.mana -= h.active.mana;
        p.heroCooldown = h.active.cooldown;
        this.log(`${who}发动【攻势组织】，命令【${unit.name}】发动突袭（免还击）！`, 'special');
        this.emit('sfx', { sound: 'hero_skill', heroId: p.heroId });
        this.emit('hero_skill_vfx', {
          kind: 'emperor_order',
          caster: pid,
          unitUid: unit.uid,
          targetUid: matched.type === 'unit' ? matched.unit.uid : null,
          targetOwner: matched.type === 'hero' ? matched.owner : null
        });
        this.performAttack(unit, matched, { ignoreFatigue: true, noCounter: true, consumeAction: false });
        return { ok: true };
      }

      p.reserves -= h.active.reserves;
      p.mana -= h.active.mana;
      p.heroCooldown = h.active.cooldown;
      this.emit('sfx', { sound: 'hero_skill', heroId: p.heroId });

      if (p.heroId === 'paladin') {
        const tokenInst = this._makeCardInstance('judgment_knight', true);
        const myResRow = reserveRowOf(pid);
        const owner = this.getLaneOwner(myResRow);
        const lane = this.lanes[myResRow];
        if ((owner === null || owner === pid) && lane.units.length < MAX_LANE_UNITS) {
          const unit = this._createBoardUnit(tokenInst, pid, myResRow, lane.units.length);
          lane.units.push(unit);
          this._syncLaneIndices(myResRow);
          this.recalcBoardStats();
          this.emit('hero_skill_vfx', { kind: 'paladin_summon', caster: pid, row: myResRow, uid: unit.uid });
          this.log(`${who}发动【审判骑士】，直接召唤【审判骑士】(6/5/1) 至己方预备线！`, 'special');
          this.emit('float_unit', { uid: unit.uid, row: myResRow, text: L('审判降临!', 'Judgment!'), kind: 'buff' });
        } else {
          p.hand.push(tokenInst);
          this.emit('hero_skill_vfx', { kind: 'paladin_summon', caster: pid, row: myResRow, uid: null });
          this.log(`${who}发动【审判骑士】，预备线已满/不可落位，已将【审判骑士】置入手牌！`, 'special');
        }
      } else if (p.heroId === 'archmage') {
        const enemyId = otherPlayer(pid);
        const enemy = this.players[enemyId];
        const dmg = 3 + enemy.hand.length;
        this.log(`${who}发动【魔力风暴】！全场敌军承受 ${dmg} 点法术伤害（3 + 敌方手牌 ${enemy.hand.length}）！`, 'special');
        const enemyUnits = this.getUnitsByOwner(enemyId);
        this.emit('hero_skill_vfx', {
          kind: 'archmage_storm',
          caster: pid,
          dmg,
          targets: enemyUnits.map((u) => ({ uid: u.uid, row: u.row }))
        });
        for (const u of enemyUnits) {
          if (this.isUnitOnBoard(u)) {
            this._damageUnit(u, dmg, { isSpell: true, sourceName: '魔力风暴' });
          }
        }
        const discardCount = Math.min(3, enemy.deck.length);
        const discardedNames = [];
        for (let i = 0; i < discardCount; i++) {
          const rIdx = Math.floor(Math.random() * enemy.deck.length);
          const [removed] = enemy.deck.splice(rIdx, 1);
          discardedNames.push(CARDS[removed.cardId].name);
        }
        if (discardCount > 0) {
          this.log(`【魔力风暴】随机焚毁了敌方牌库 ${discardCount} 张牌：${discardedNames.join('、')}`, 'damage');
        }
        this._checkDeckExhaustion();
      } else if (p.heroId === 'necromancer') {
        const taken = [];
        for (let i = 0; i < 2 && this.sharedGraveyard.length > 0; i++) {
          const card = this.sharedGraveyard.pop();
          card.reservesDiscount = (card.reservesDiscount || 0) + 2;
          card.manaDiscount = (card.manaDiscount || 0) + 1;
          p.hand.push(card);
          taken.push(CARDS[card.cardId].name);
        }
        this.emit('hero_skill_vfx', { kind: 'necro_revive', caster: pid, count: taken.length });
        this.log(`${who}发动【亡者归来】，从公共墓地上方回收了【${taken.join('】【')}】（-2预备兵/-1魔力）！`, 'special');
      }

      this.recalcBoardStats();
      this._checkWinOrDraw();
      return { ok: true };
    }

    // =========================================================================
    // 部队移动（KARDS 自动居中战线 + 跨线推进 + 同线换位）
    // =========================================================================
    getValidMoveLanes(unit) {
      if (!unit || !this.isUnitOnBoard(unit)) return { crossLanes: [], canSameLane: false };
      if (unit.isBuilding || unit.fatigued || unit.actedThisTurn || unit.moveRange <= 0) {
        return { crossLanes: [], canSameLane: false };
      }

      const crossLanes = [];
      const enemyId = otherPlayer(unit.owner);

      for (const dir of [-1, 1]) {
        for (let step = 1; step <= unit.moveRange; step++) {
          const targetRow = unit.row + dir * step;
          if (targetRow < 1 || targetRow > 5) break;
          const laneOwner = this.getLaneOwner(targetRow);
          if (laneOwner === enemyId) break; // 战线独占制

          if (this.lanes[targetRow].units.length < MAX_LANE_UNITS) {
            crossLanes.push(targetRow);
          }
        }
      }

      const canSameLane = this.lanes[unit.row].units.length >= 2;
      return { crossLanes, canSameLane };
    }

    canUnitMove(unit) {
      const m = this.getValidMoveLanes(unit);
      return m.crossLanes.length > 0 || m.canSameLane;
    }

    // gapIndex 为插入槽索引（0..lane.units.length）
    moveUnit(unit, targetRow, gapIndex = null) {
      if (this.phase !== 'playing' || this.activePlayer !== unit.owner) {
        return { ok: false, reason: '非己方行动阶段' };
      }
      const { crossLanes, canSameLane } = this.getValidMoveLanes(unit);
      const oldRow = unit.row;
      const oldIdx = this.lanes[oldRow].units.indexOf(unit);
      if (oldIdx === -1) return { ok: false, reason: '单位不在场上' };

      if (targetRow === oldRow) {
        if (!canSameLane) return { ok: false, reason: '同战线无法换位' };
        const lane = this.lanes[oldRow];
        const rawGap = gapIndex === null || gapIndex === undefined ? lane.units.length : gapIndex;
        if (rawGap === oldIdx || rawGap === oldIdx + 1) {
          return { ok: false, reason: '已在当前位置' };
        }
        lane.units.splice(oldIdx, 1);
        const finalIdx = Math.max(0, Math.min(lane.units.length, rawGap > oldIdx ? rawGap - 1 : rawGap));
        lane.units.splice(finalIdx, 0, unit);
        this._syncLaneIndices(oldRow);
        unit.actedThisTurn = true;
        this.recalcBoardStats();
        const who = unit.owner === 'player' ? '我方' : '敌方';
        this.log(`${who}【${unit.name}】在同战线调整了站位`);
        this.emit('sfx', { sound: 'move' });
        return { ok: true };
      }

      if (!crossLanes.includes(targetRow)) {
        return { ok: false, reason: '目标战线不可移动或已满员' };
      }

      const destLane = this.lanes[targetRow];
      const insertAt =
        gapIndex === null || gapIndex === undefined
          ? destLane.units.length
          : Math.max(0, Math.min(destLane.units.length, gapIndex));

      this.lanes[oldRow].units.splice(oldIdx, 1);
      destLane.units.splice(insertAt, 0, unit);
      this._syncLaneIndices(oldRow);
      this._syncLaneIndices(targetRow);
      unit.actedThisTurn = true;

      this.recalcBoardStats();
      const who = unit.owner === 'player' ? '我方' : '敌方';
      this.log(`${who}【${unit.name}】推进至第 ${targetRow} 战线`);
      this.emit('sfx', { sound: unit.moveRange >= 2 ? 'gallop' : 'move' });
      return { ok: true };
    }

    // =========================================================================
    // 攻击目标判定（直射 / 抛射 / 英雄受击条件）与战斗结算
    // =========================================================================
    hasLineOfFire(attacker, targetRow) {
      const dist = Math.abs(targetRow - attacker.row);
      if (dist < 1 || dist > attacker.effectiveRange) return false;
      if (this.unitHasKeyword(attacker, 'arcFire')) return true;

      const enemyId = otherPlayer(attacker.owner);
      const step = targetRow > attacker.row ? 1 : -1;
      for (let r = attacker.row + step; r !== targetRow; r += step) {
        if (this.getLaneOwner(r) === enemyId) {
          return false;
        }
      }
      return true;
    }

    getValidAttackTargets(unit, { ignoreFatigue = false } = {}) {
      if (!unit || !this.isUnitOnBoard(unit)) return [];
      if (unit.buildTime > 0) return [];
      if (!ignoreFatigue && (unit.fatigued || unit.actedThisTurn)) return [];
      if (unit.effectiveAtk <= 0) return [];

      const targets = [];
      const enemyId = otherPlayer(unit.owner);

      for (const e of this.getUnitsByOwner(enemyId)) {
        if (this.hasLineOfFire(unit, e.row)) {
          targets.push({ type: 'unit', unit: e });
        }
      }

      const enemyResRow = reserveRowOf(enemyId);
      if (unit.row === enemyResRow && this.getLaneOwner(enemyResRow) !== enemyId) {
        targets.push({ type: 'hero', owner: enemyId });
      }

      return targets;
    }

    performAttack(attacker, target, options = {}) {
      const { ignoreFatigue = false, noCounter = false, consumeAction = true } = options;
      if (this.phase !== 'playing') return { ok: false, reason: '对局已结束' };
      if (!this.isUnitOnBoard(attacker)) return { ok: false, reason: '攻击单位不在场上' };

      const valid = this.getValidAttackTargets(attacker, { ignoreFatigue });
      const matched = valid.find((t) =>
        target.type === 'hero' ? t.type === 'hero' : t.type === 'unit' && t.unit === target.unit
      );
      if (!matched) return { ok: false, reason: '目标不在合法攻击范围内' };

      if (consumeAction) {
        attacker.actedThisTurn = true;
      }

      const who = attacker.owner === 'player' ? '我方' : '敌方';

      // 特效·皇家
      if (this.unitHasKeyword(attacker, 'royal')) {
        attacker.permMaxHp += 1;
        attacker.hp += 1;
        attacker.permAtk += 1;
        this.recalcBoardStats();
        this.log(`【${attacker.name}·皇家】触发，获得 +1/+1/+0！`, 'buff');
        this.emit('float_unit', { uid: attacker.uid, row: attacker.row, text: L('皇家 +1/+1', 'Royal +1/+1'), kind: 'buff' });
      }

      if (matched.type === 'hero') {
        this.log(`${who}【${attacker.name}】直击敌方英雄！`, 'damage');
        this.emit('combat_clash', {
          phase: 'hero_strike',
          atkUid: attacker.uid,
          atkCardId: attacker.cardId,
          atkOwner: attacker.owner,
          atkRow: attacker.row,
          defUid: null,
          targetType: 'hero',
          targetOwner: matched.owner,
          dmg: attacker.effectiveAtk
        });
        this.dealHeroDamage(matched.owner, attacker.effectiveAtk, `【${attacker.name}】`);
        return { ok: true };
      }

      const defender = matched.unit;
      this.log(`${who}【${attacker.name}】攻击【${defender.name}】！`);
      this.emit('sfx', { sound: 'card', cardId: attacker.cardId, phase: 'attack' });

      // 特效·灵敏
      let preemptiveCountered = false;
      const canCounterNormally =
        !noCounter &&
        !this.unitHasKeyword(attacker, 'ambush') &&
        defender.buildTime === 0 &&
        defender.effectiveAtk > 0;

      if (
        canCounterNormally &&
        this.unitHasKeyword(defender, 'agile') &&
        this.hasLineOfFire(defender, attacker.row)
      ) {
        preemptiveCountered = true;
        this.log(`【${defender.name}·灵敏】触发，优先发起还击！`, 'special');
        this.emit('combat_clash', {
          phase: 'preemptive',
          atkUid: defender.uid,
          atkCardId: defender.cardId,
          atkOwner: defender.owner,
          atkRow: defender.row,
          defUid: attacker.uid,
          defCardId: attacker.cardId,
          defOwner: attacker.owner,
          defRow: attacker.row,
          targetType: 'unit',
          dmg: defender.effectiveAtk
        });
        this.emit('float_unit', { uid: defender.uid, row: defender.row, text: L('先手还击!', 'First Strike!'), kind: 'buff' });
        this._damageUnit(attacker, defender.effectiveAtk, {
          sourceUnit: defender,
          sourceName: `${defender.name}先手还击`
        });
        if (!this.isUnitOnBoard(attacker)) {
          this.log(`【${attacker.name}】在先手还击中阵亡，【${defender.name}】毫发无损！`);
          this.recalcBoardStats();
          this._checkWinOrDraw();
          return { ok: true };
        }
      }

      // 主攻击伤害（含审判）
      let dmg = attacker.effectiveAtk;
      const isJudgment = this.unitHasKeyword(attacker, 'judgment') && defender.hp > attacker.hp;
      if (isJudgment) {
        dmg *= 2;
        this.log(`【${attacker.name}·审判】触发，对高生命目标造成双倍伤害（${dmg}）！`, 'special');
        this.emit('float_unit', { uid: attacker.uid, row: attacker.row, text: L('双倍审判!', 'Double Strike!'), kind: 'buff' });
      }

      this.emit('combat_clash', {
        phase: 'main',
        atkUid: attacker.uid,
        atkCardId: attacker.cardId,
        atkOwner: attacker.owner,
        atkRow: attacker.row,
        defUid: defender.uid,
        defCardId: defender.cardId,
        defOwner: defender.owner,
        defRow: defender.row,
        targetType: 'unit',
        dmg,
        isJudgment,
        delayMs: preemptiveCountered ? 220 : 0
      });

      // 快照防御方阵亡前的反击面板与射程（即使主攻击将其消灭，仍会触发一次临终还击）
      const defCounterAtk = defender.effectiveAtk;
      const defHasLineOfFireBefore = this.hasLineOfFire(defender, attacker.row);

      this._damageUnit(defender, dmg, {
        sourceUnit: attacker,
        sourceName: attacker.name
      });

      // 特效·冲击：无法击退时不触发并保留次数
      if (
        this.isUnitOnBoard(defender) &&
        this.unitHasKeyword(attacker, 'impact') &&
        !attacker.impactUsed &&
        !defender.isBuilding
      ) {
        const backDir = defender.owner === 'player' ? 1 : -1;
        const backRow = defender.row + backDir;
        if (backRow >= 1 && backRow <= 5) {
          const backOwner = this.getLaneOwner(backRow);
          const backLane = this.lanes[backRow];
          if ((backOwner === null || backOwner === defender.owner) && backLane.units.length < MAX_LANE_UNITS) {
            attacker.impactUsed = true;
            const oldRow = defender.row;
            const oldIdx = this.lanes[oldRow].units.indexOf(defender);
            if (oldIdx !== -1) this.lanes[oldRow].units.splice(oldIdx, 1);
            const insertAt = Math.min(defender.col, backLane.units.length);
            backLane.units.splice(insertAt, 0, defender);
            this._syncLaneIndices(oldRow);
            this._syncLaneIndices(backRow);
            this.recalcBoardStats();
            this.log(`【${attacker.name}·冲击】触发，将【${defender.name}】击退至第 ${backRow} 战线！`, 'special');
            this.emit('sfx', { sound: 'knockback' });
            this.emit('float_unit', { uid: defender.uid, row: backRow, text: L('被击退!', 'Knockback!'), kind: 'damage' });
          }
        }
      }

      // 常规还击（同时结算：即使防御方在本次主攻击中阵亡，只要满足反击条件且攻击前在射程内，仍会还击一次）
      const defenderAliveAfter = this.isUnitOnBoard(defender);
      const canReachCounter = defenderAliveAfter
        ? this.hasLineOfFire(defender, attacker.row)
        : defHasLineOfFireBefore;
      const counterDmg = defenderAliveAfter ? defender.effectiveAtk : defCounterAtk;

      if (
        !preemptiveCountered &&
        this.isUnitOnBoard(attacker) &&
        canCounterNormally &&
        canReachCounter &&
        counterDmg > 0
      ) {
        this.log(
          `🛡️ 【${defender.name}】${defenderAliveAfter ? '发起还击' : '临终反击'}（${counterDmg} 点伤害）！`
        );
        this.emit('combat_clash', {
          phase: defenderAliveAfter ? 'counter' : 'final_counter',
          atkUid: defender.uid,
          atkCardId: defender.cardId,
          atkOwner: defender.owner,
          atkRow: defender.row,
          defUid: attacker.uid,
          defCardId: attacker.cardId,
          defOwner: attacker.owner,
          defRow: attacker.row,
          targetType: 'unit',
          dmg: counterDmg,
          delayMs: 240
        });
        this._damageUnit(attacker, counterDmg, {
          sourceUnit: defender,
          sourceName: defenderAliveAfter ? `${defender.name}还击` : `${defender.name}临终反击`
        });
      }

      this.recalcBoardStats();
      this._checkWinOrDraw();
      return { ok: true };
    }

    _damageUnit(target, rawDmg, { sourceUnit = null, isSpell = false, sourceName = '' } = {}) {
      if (!this.isUnitOnBoard(target) || rawDmg <= 0) return 0;

      let finalDmg = rawDmg;
      if (this.unitHasKeyword(target, 'heavyArmor2')) {
        finalDmg = Math.max(0, finalDmg - 2);
        this.emit('sfx', { sound: 'heavy_armor' });
        this.emit('float_unit', { uid: target.uid, row: target.row, text: L('重甲-2', 'Armor -2'), kind: 'info' });
      }

      target.hp -= finalDmg;
      const isFatal = target.hp <= 0;
      this.log(
        `💥 【${target.name}】受到 ${finalDmg} 点伤害${finalDmg !== rawDmg ? `（原 ${rawDmg}，重甲减免）` : ''}（剩余 ${Math.max(
          0,
          target.hp
        )} 血）`,
        'damage'
      );
      this.emit('float_unit', {
        uid: target.uid,
        row: target.row,
        text: `-${finalDmg}`,
        kind: isFatal ? 'fatal' : finalDmg >= 4 ? 'crit' : 'damage',
        isSpell,
        amount: finalDmg
      });
      this.emit('sfx', { sound: 'hit' });

      if (isFatal) {
        this._killUnit(target, sourceUnit);
      } else if (finalDmg > 0) {
        if (this.unitHasKeyword(target, 'berserk') && !target.berserkUsedThisTurn) {
          target.berserkUsedThisTurn = true;
          target.permMaxHp += 1;
          target.hp += 1;
          target.permAtk += 1;
          this.recalcBoardStats();
          this.log(`【${target.name}·狂暴】触发，获得 +1/+1/+0！`, 'buff');
          this.emit('sfx', { sound: 'berserk' });
          this.emit('float_unit', { uid: target.uid, row: target.row, text: L('狂暴 +1/+1', 'Berserk +1/+1'), kind: 'buff' });
        }
      }

      return finalDmg;
    }

    _killUnit(unit, killerUnit = null) {
      if (!this.isUnitOnBoard(unit)) return;
      const lane = this.lanes[unit.row];
      const idx = lane.units.indexOf(unit);
      if (idx !== -1) {
        lane.units.splice(idx, 1);
        this._syncLaneIndices(unit.row);
      }
      this.stats.unitsKilled[otherPlayer(unit.owner)] += 1;

      const def = CARDS[unit.cardId] || {};
      this.emit('unit_died', {
        uid: unit.uid,
        cardId: unit.cardId,
        name: unit.name,
        owner: unit.owner,
        row: unit.row,
        isDerived: !!unit.isDerived,
        rarity: def.rarity || 'common',
        image: def.image || ''
      });

      if (unit.isDerived) {
        this.log(`衍生单位【${unit.name}】阵亡，直接移出游戏`);
      } else {
        const graveCard = this._makeCardInstance(unit.cardId, false);
        this.sharedGraveyard.push(graveCard);
        this.log(`【${unit.name}】阵亡，进入公共墓地（墓地共 ${this.sharedGraveyard.length} 张）`);
      }

      if (killerUnit && this.unitHasKeyword(killerUnit, 'surge')) {
        this.gainMana(killerUnit.owner, 1, `【${killerUnit.name}·汇涌】`);
      }

      this.recalcBoardStats();
    }

    _checkWinOrDraw() {
      if (this.phase === 'gameover') return;
      const pDead = this.players.player.hp <= 0;
      const aDead = this.players.ai.hp <= 0;
      if (pDead && aDead) {
        this.phase = 'gameover';
        this.winner = 'draw';
        this.endReason = L('双方英雄生命值同时归零，本局判定为平局！', 'Both heroes fell simultaneously — Draw!');
      } else if (aDead) {
        this.phase = 'gameover';
        this.winner = 'player';
        this.endReason = L(`敌方英雄【${this.players.ai.heroName}】已倒下，我方获胜！`, `Enemy hero [${this.players.ai.heroName}] has fallen — Victory!`);
      } else if (pDead) {
        this.phase = 'gameover';
        this.winner = 'ai';
        this.endReason = L(`我方英雄【${this.players.player.heroName}】生命归零，敌方获胜！`, `Your hero [${this.players.player.heroName}] has fallen — Defeat.`);
      }
      if (this.phase === 'gameover') {
        this.log(`${this.endReason}`, 'special');
        this.emit('gameover', { winner: this.winner, reason: this.endReason });
      }
    }
  }

  return { Engine, otherPlayer, reserveRowOf, heroRowOf, MAX_LANE_UNITS };
})();
