// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 大魔法师互动新手教程（9 步基础规则实战演练）
// 重点覆盖：双资源（预备兵自然增长 vs 魔力特定获取）、部署与建筑修建、法术施放与循环、
// 回合交替与苏醒、射程与无反击配合（弓手+征召兵打卫兵）、2格移动奔袭（骑士斩投石机）、
// 主动弃牌分流（弃法术回魔/弃部队回血）、底线反扑强攻、占领底线直击英雄斩杀！
// ============================================================================

window.GameTutorial = (function () {
  function en() {
    return window.GameI18N && window.GameI18N.isEn();
  }

  class TutorialController {
    constructor(ui) {
      this.ui = ui;
      this.active = false;
      this.step = 0;
      this.subState = {};
    }

    start() {
      const ui = this.ui;
      if (ui.aiRunner) ui.aiRunner.cancel();
      this.active = true;
      this.step = 1;
      this.subState = {
        castAbundant: false,
        archerShot: false,
        knightDashed: false,
        discardedSpell: false
      };

      ui.engine = new window.GameEngine.Engine({
        playerHero: 'paladin',
        aiHero: 'emperor',
        startOrder: 'player',
        onEvent: (ev) => ui._handleEngineEvent(ev)
      });
      ui.aiRunner = null;

      const eng = ui.engine;
      eng.phase = 'playing';
      eng.round = 1;
      eng.turnSlot = 0;
      eng.firstPlayer = 'player';
      eng.activePlayer = 'player';

      // 固定明亮清晰的五线地形
      const presetTerrains = { 1: 'plains', 2: 'mountain', 3: 'plains', 4: 'forest', 5: 'plains' };
      for (let r = 1; r <= 5; r++) {
        eng.lanes[r].baseTerrain = presetTerrains[r];
        eng.lanes[r].currentTerrain = presetTerrains[r];
        eng.lanes[r].units = [];
      }

      const p = eng.players.player;
      const ai = eng.players.ai;
      p.hp = 18;
      p.reserves = 4; // 足够部署 1费征召兵 + 2费哨塔
      p.mana = 0; // 刻意展示 0 魔力无法自然获得
      p.ownTurnCount = 1;
      ai.hp = 10;
      ai.reserves = 2;
      ai.mana = 0;

      // 教学第 1~3 步起手：部队 + 建筑 + 0费回魔 + 1费法术球
      p.hand = [
        eng._makeCardInstance('conscript', false),
        eng._makeCardInstance('watchtower', false),
        eng._makeCardInstance('abundant', false),
        eng._makeCardInstance('spell_orb', false)
      ];
      ai.hand = [];

      // 第 3 行放一个 2血 敌方征召兵作为法术球靶子
      const targetCard = eng._makeCardInstance('conscript', false);
      const targetDummy = eng._createBoardUnit(targetCard, 'ai', 3, 0);
      targetDummy.baseMaxHp = 2;
      targetDummy.hp = 2;
      targetDummy.effectiveMaxHp = 2;
      targetDummy.fatigued = false;
      eng.lanes[3].units.push(targetDummy);
      eng._syncLaneIndices(3);
      eng.recalcBoardStats();

      eng.log(
        en()
          ? '[Tutorial] Welcome! Learn all core rules in 9 hands-on steps (card traits can be explored in matches).'
          : '【新手实战教程】欢迎来到《不朽之旅》！9 步实战掌握全部基础规则（卡牌特效可在实战中自由摸索）。',
        'special'
      );

      ui.knownHandUids.clear();
      ui._clearSelection();
      ui._hideModal('setup-modal');
      ui._hideModal('mulligan-modal');
      ui._hideModal('gameover-modal');
      ui.showGameView();
      ui.render();
    }

    stop() {
      this.active = false;
      this.step = 0;
      this.subState = {};
    }

    getGuide() {
      if (!this.active) return null;
      const isEn = en();

      switch (this.step) {
        case 1:
          return isEn
            ? {
                stepLabel: 'Step 1 / 9 · Dual Resources & Deploy',
                title: 'Drag [Conscript] (1 Reserve) to Lane 5 (Your Reserve Line)',
                detail: '[Reserves] grow naturally every turn and persist (cap 20). [Mana] does NOT auto-refill—it comes from cards or discarding spells (cap 5).',
                highlightCardId: 'conscript'
              }
            : {
                stepLabel: '步骤 1 / 9 · 认识双资源与部署部队',
                title: '按住手牌【征召兵】(1预备兵)，拖到第 5 行【己方预备线】',
                detail: '先分清两种资源：【预备兵】每回合自然增长且不清空（上限20）；【魔力】不会自动回复，只能靠特定卡牌或弃法术获得（上限5）！',
                highlightCardId: 'conscript'
              };

        case 2:
          return isEn
            ? {
                stepLabel: 'Step 2 / 9 · Buildings & Build Time',
                title: 'Deploy [Watchtower] (2 Reserves) beside [Conscript] on Lane 5',
                detail: 'Buildings can be placed on ANY owned lane. They are immobile and inactive during their build timer (1–2 turns) before activating.',
                highlightCardId: 'watchtower'
              }
            : {
                stepLabel: '步骤 2 / 9 · 建筑牌与施工时间',
                title: '拖出【哨塔】(2预备兵)，插入到第 5 行【征召兵】身旁的【＋】槽',
                detail: '【建筑】可部署在任意己方占领线，无法移动。刚放下时有施工期（1~2回合），施工期间无法攻击/还击，竣工后才生效！',
                highlightCardId: 'watchtower'
              };

        case 3:
          if (!this.subState.castAbundant) {
            return isEn
              ? {
                  stepLabel: 'Step 3 / 9 · Gaining Mana & Spells',
                  title: 'You have 0 Mana! Cast [Surge] (0 Mana) onto the board to gain +1 Mana',
                  detail: 'Mana only increases via specific effects. Regular spells shuffle back into the bottom half of your deck after use.',
                  highlightCardId: 'abundant'
                }
              : {
                  stepLabel: '步骤 3 / 9 · 魔力获取与法术牌',
                  title: '目前 0 魔力！将 0 费法术【充盈】向上拖至战场松手，获得 +1 魔力',
                  detail: '【魔力】不会随回合自动增长，必须靠【充盈】这类牌或弃法术获取。常规法术用完会洗回牌库下半部分循环使用！',
                  highlightCardId: 'abundant'
                };
          }
          return isEn
            ? {
                stepLabel: 'Step 3 / 9 · Cast Damage Spell',
                title: 'Now cast [Arcane Orb] (1 Mana, 2 dmg) at the enemy on Lane 3!',
                detail: 'Spells ignore frontline blockers and deal no counterattack. Destroyed deck units go to the shared Graveyard on the left.',
                highlightCardId: 'spell_orb'
              }
            : {
                stepLabel: '步骤 3 / 9 · 施放法术精准解场',
                title: '现在有 1 魔力了！按住【法术球】(2伤) 拉向第 3 行敌军将其消灭！',
                detail: '法术无视阻挡且不会受到反击！被消灭的卡组部队会进入左侧【公共墓地】，双方牌库抽空时会触发二次洗牌。',
                highlightCardId: 'spell_orb'
              };

        case 4:
          return isEn
            ? {
                stepLabel: 'Step 4 / 9 · Turn Start & Natural Growth',
                title: 'Click [End Turn] to enter Round 2 and watch Reserves grow automatically!',
                detail: 'Notice how Reserves climb naturally every turn while Mana stays at 0. Every 3rd round draws 2 cards; every 6th swaps turn order!',
                highlightSelector: '#btn-end-turn'
              }
            : {
                stepLabel: '步骤 4 / 9 · 回合交替与自然增长',
                title: '点击右下方【结束回合】进入第 2 回合，观察【预备兵】自然增长！',
                detail: '进入新回合时：预备兵自动递增、建筑施工 -1、疲劳单位苏醒发光。记住两个节奏点：每 3 回合抽 2 张，每 6 回合互换先后手！',
                highlightSelector: '#btn-end-turn'
              };

        case 5:
          if (!this.subState.archerShot) {
            return isEn
              ? {
                  stepLabel: 'Step 5 / 9 · Range & No Counterattack',
                  title: 'Enemy [Footman] (2/2) blocks Lane 3! Use backline [Archer] (Range 2) to shoot it FIRST!',
                  detail: 'A 1/1 Conscript loses to a 2/2 Footman in a fair duel. Shooting from Range 2 hits safely because melee Range 1 cannot counterattack!',
                  highlightUnitCardId: 'archer'
                }
              : {
                  stepLabel: '步骤 5 / 9 · 射程与无反击配合',
                  title: '前方【卫兵】是 2/2，【征召兵】1/1 单挑打不过！先用后排【人类射手】(射程2) 射它一箭！',
                  detail: '近战射程只有 1，打不到后排的【人类射手】！所以射手远程白嫖伤害【不会受到反击】，先削弱敌人血量！',
                  highlightUnitCardId: 'archer'
                };
          }
          return isEn
            ? {
                stepLabel: 'Step 5 / 9 · Finish & Mutual Counterattack',
                title: 'Footman is down to 1 HP! Finish it off with your [Conscript]!',
                detail: 'Remember: defenders counterattack even when killed! Your Conscript takes the final blow, trading a 1-cost for a 2-cost while Archer stays safe.',
                highlightUnitCardId: 'conscript'
              }
            : {
                stepLabel: '步骤 5 / 9 · 补刀与临终反击',
                title: '敌方【卫兵】只剩 1 血了！拉起前排【征召兵】的箭头补刀换掉它！',
                detail: '注意：即使一击消灭对手，对方仍会触发一次临终反击！所以【征召兵】会与【卫兵】同归于尽，但后排射手全程零伤亡，完成以小换大。',
                highlightUnitCardId: 'conscript'
              };

        case 6:
          if (!this.subState.knightDashed) {
            return isEn
              ? {
                  stepLabel: 'Step 6 / 9 · Move Range (2 Lanes!)',
                  title: 'An annoying [Catapult] hides on Lane 2! Drag [Royal Knight] (Move 2) straight onto Lane 3!',
                  detail: 'Most units move 1 lane per turn, while cavalry with Move 2 can cross TWO empty/friendly lanes in a single march to close distance fast!',
                  highlightUnitCardId: 'royal_knight'
                }
              : {
                  stepLabel: '步骤 6 / 9 · 移动距离（奔袭两格！）',
                  title: '对面第 2 行的【投石机】很烦！拖住第 5 行【皇家骑士】(移2)，一步直接奔袭冲到第 3 行【争夺线】！',
                  detail: '普通步兵每回合只能走 1 格；拥有【移动距离 2】的骑兵一次就能跨越两条空置或友方战线，迅速贴脸威胁敌方后排！',
                  highlightUnitCardId: 'royal_knight'
                };
          }
          return isEn
            ? {
                stepLabel: 'Step 6 / 9 · Take Out the Backline',
                title: 'In range now! Pull the arrow from [Royal Knight] to crush the [Catapult] on Lane 2!',
                detail: 'High-mobility units excel at hunting fragile backline ranged and siege engines.',
                highlightUnitCardId: 'royal_knight'
              }
            : {
                stepLabel: '步骤 6 / 9 · 快速拔除敌方后排',
                title: '已冲到敌军脸上！拉起【皇家骑士】的箭头，一举消灭第 2 行的【投石机】！',
                detail: '骑兵奔袭贴脸后就能压制敌方远程与攻城器（教程此处额外重置一次行动，方便你立刻体验斩杀手感）。',
                highlightUnitCardId: 'royal_knight'
              };

        case 7:
          if (!this.subState.discardedSpell) {
            return isEn
              ? {
                  stepLabel: 'Step 7 / 9 · Discard Rules (Spell -> +1 Mana)',
                  title: 'Click [Discard], then discard [Arcane Orb] to gain +1 Mana immediately!',
                  detail: 'Hand cap is 12. Discarding a SPELL always grants +1 Mana (cap 5). Also, you cannot draw more spells when holding 4+ spells!',
                  highlightSelector: '#btn-discard-mode'
                }
              : {
                  stepLabel: '步骤 7 / 9 · 主动弃牌分流（弃法术回魔）',
                  title: '点【弃牌转化】，再点手牌【法术球】弃掉，立刻回复 +1 点魔力！',
                  detail: '手牌上限 12 张，随时可主动弃牌转化：弃置【法术牌】固定回 1 点魔力（上限 5，全英雄通用），卡手也不浪费！',
                  highlightSelector: '#btn-discard-mode'
                };
          }
          return isEn
            ? {
                stepLabel: 'Step 7 / 9 · Discard Rules (Unit -> +1 HP)',
                title: 'Click [Discard], then discard [Conscript] to heal your hero for +1 HP!',
                detail: 'Discarding a UNIT or BUILDING restores +1 HP (except Necromancer, who cannot heal).',
                highlightSelector: '#btn-discard-mode'
              }
            : {
                stepLabel: '步骤 7 / 9 · 主动弃牌分流（弃部队回血）',
                title: '再点【弃牌转化】，弃掉手牌【征召兵】，为我方英雄回复 +1 点生命！',
                detail: '对比记忆：弃【法术】回 1 魔，弃【部队/建筑】回 1 血（死灵法师禁疗除外）。所有被弃的牌直接移出游戏，不进墓地。',
                highlightSelector: '#btn-discard-mode'
              };

        case 8:
          return isEn
            ? {
                stepLabel: 'Step 8 / 9 · Lane Control & Last Stand',
                title: 'Enemy breached Lane 5! Drag the glowing orange [Footman] onto the raider to strike free of counterattack!',
                detail: 'When your Reserve Line is occupied, units in hand can trigger [Last Stand]: if they clear the lane, they deploy onto it; otherwise they vanish!',
                highlightCardId: 'guard'
              }
            : {
                stepLabel: '步骤 8 / 9 · 战线独占与【底线反扑】',
                title: '敌军强占了我方第 5 行底线！拖出亮橙光的【卫兵】直接撞向敌军发动强攻！',
                detail: '同一战线仅限一方占领！底线被占时无法常规部署，但部队牌可发动免还击【底线反扑】：彻底清线就顺势落位，未清线则消失！',
                highlightCardId: 'guard'
              };

        case 9:
          return isEn
            ? {
                stepLabel: 'Step 9 / 9 · Victory Strike!',
                title: 'Your [Knight] holds Lane 1! Drag the gilded arrow onto the top Enemy Hero to win!',
                detail: 'Enemy heroes are shielded while allies stand on their Reserve Line. Clear Lane 1 and push in to claim victory!',
                highlightUnitCardId: 'knight'
              }
            : {
                stepLabel: '步骤 9 / 9 · 占领底线，直击英雄斩杀！',
                title: '我方【骑士】已占领敌方第 1 行！拉出瞄准箭头锁定顶部【敌方英雄】，拿下胜利！',
                detail: '只要敌方预备线没有敌军阻挡，我方就能直击敌方英雄。恭喜你掌握全部核心规则，祝你在《不朽之旅》战无不胜！',
                highlightUnitCardId: 'knight'
              };

        default:
          return null;
      }
    }

    onAfterPlayerAction(actionKind, meta = {}) {
      if (!this.active) return;
      const eng = this.ui.engine;
      if (eng.phase === 'gameover') return;
      const isEn = en();

      if (this.step === 1 && actionKind === 'deploy' && meta.cardId === 'conscript') {
        this.step = 2;
        this.ui._showBanner(
          isEn ? 'Deployed!' : '部署成功！',
          isEn ? 'Now place [Watchtower] beside your Conscript!' : '接下来把建筑【哨塔】插到【征召兵】身旁！',
          'player-turn'
        );
      } else if (this.step === 2 && actionKind === 'deploy' && meta.cardId === 'watchtower') {
        this.step = 3;
        this.ui._showBanner(
          isEn ? 'Construction Started!' : '哨塔开工！',
          isEn ? 'Cast [Surge] (0 Mana) to gain +1 Mana!' : '接下来试试魔力与法术：释放【充盈】获取 1 魔！',
          'player-turn'
        );
      } else if (this.step === 3) {
        if (actionKind === 'spell' && meta.cardId === 'abundant') {
          this.subState.castAbundant = true;
          this.ui._showBanner(
            isEn ? '+1 Mana!' : '获得 1 点魔力！',
            isEn ? 'Cast [Arcane Orb] on the Lane 3 enemy!' : '现在拖动【法术球】劈掉第 3 行的敌军！',
            'player-turn'
          );
        } else if (actionKind === 'spell' && meta.cardId === 'spell_orb') {
          this.step = 4;
          this.ui._showBanner(
            isEn ? 'Clean Spell Kill!' : '法术解场成功！',
            isEn ? 'Click [End Turn] to see Reserves grow automatically!' : '点击【结束回合】，观察预备兵自动增长与魔力区别！',
            'player-turn'
          );
        }
      } else if (this.step === 5) {
        if (actionKind === 'attack' && meta.cardId === 'archer') {
          this.subState.archerShot = true;
          this.ui._showBanner(
            isEn ? 'No Counterattack!' : '远程白嫖无反击！',
            isEn ? 'Now finish the 1-HP Footman with your Conscript (mutual kill)!' : '对面只剩 1 血，让【征召兵】补刀换掉卫兵（注意会有临终反击）！',
            'player-turn'
          );
        } else if (actionKind === 'attack' && eng.lanes[3].units.filter((u) => u.owner === 'ai').length === 0) {
          this._setupMoveRangeStage();
          this.step = 6;
        }
      } else if (this.step === 6) {
        if (!this.subState.knightDashed && actionKind === 'move' && meta.cardId === 'royal_knight') {
          this.subState.knightDashed = true;
          // 教学演示 convenience：刷新骑士行动力使其立刻演示击杀投石机
          const rk = eng.getUnitsByOwner('player').find((u) => u.cardId === 'royal_knight');
          if (rk) {
            rk.actedThisTurn = false;
            rk.fatigued = false;
          }
          this.ui._showBanner(
            isEn ? '2-Lane Dash!' : '奔袭两格贴脸！',
            isEn ? 'Now crush the [Catapult] on Lane 2!' : '立刻拉起【皇家骑士】的箭头消灭第 2 行【投石机】！',
            'player-turn'
          );
          this.ui.render();
        } else if (this.subState.knightDashed && actionKind === 'attack' && eng.lanes[2].units.filter((u) => u.owner === 'ai').length === 0) {
          this._setupDiscardStage();
          this.step = 7;
        }
      } else if (this.step === 7 && actionKind === 'discard') {
        const p = eng.players.player;
        if (!this.subState.discardedSpell) {
          if (meta.cardType === 'spell') {
            this.subState.discardedSpell = true;
            if (!p.hand.some((c) => c.cardId === 'conscript')) p.hand.push(eng._makeCardInstance('conscript', false));
            this.ui._showBanner(
              isEn ? 'Spell Discarded: +1 Mana!' : '弃法术回魔 +1！',
              isEn ? 'Now discard [Conscript] to heal +1 HP!' : '接着弃置部队牌【征召兵】体验回 1 血！',
              'player-turn'
            );
          } else {
            if (!p.hand.some((c) => c.cardId === 'spell_orb')) p.hand.push(eng._makeCardInstance('spell_orb', false));
            this.ui._showBanner(
              isEn ? 'Discard a Spell first!' : '请先弃置法术牌',
              isEn ? 'That healed HP. Try discarding [Arcane Orb] for Mana!' : '请点【弃牌转化】再弃【法术球】体验回魔！',
              'warn'
            );
          }
        } else {
          if (meta.cardType !== 'spell') {
            this._setupBreakoutStage();
            this.step = 8;
          } else {
            if (!p.hand.some((c) => c.cardId === 'conscript')) p.hand.push(eng._makeCardInstance('conscript', false));
            this.ui._showBanner(
              isEn ? 'Discard a Unit now!' : '请弃置部队牌【征召兵】',
              isEn ? 'Try discarding [Conscript] to heal +1 HP!' : '这次请弃【征召兵】体验英雄回血！',
              'warn'
            );
          }
        }
      } else if (this.step === 8 && actionKind === 'breakout') {
        this._setupFinalLethalStage();
        this.step = 9;
      }
    }

    handleTutorialEndTurn() {
      const eng = this.ui.engine;
      const isEn = en();
      if (this.step !== 4) {
        this.ui._showBanner(
          isEn ? 'Follow the current step first' : '请先完成当前教学步骤',
          isEn ? 'Follow the mentor bubble or exit tutorial.' : '请按大魔法师气泡提示操作，或点击右上角退出教程。',
          'warn'
        );
        return;
      }
      this.ui._clearSelection();
      eng.endTurn('player');
      this.ui.render();

      setTimeout(() => {
        if (!this.active || !this.ui.engine) return;
        eng.endTurn('ai');
        this._setupRangeDuelStage();
        this.step = 5;
        this.ui._showBanner(
          isEn ? 'Round 2: Reserves Grew!' : '第 2 回合：预备兵自然增长！',
          isEn ? 'Now learn Range & No Counterattack: shoot Footman with Archer first!' : '下面体验【射程与无反击】：先用后排射手白嫖卫兵！',
          'player-turn'
        );
        this.ui.render();
      }, 650);
    }

    _clearBoard(eng) {
      for (let r = 1; r <= 5; r++) {
        eng.lanes[r].units = [];
      }
    }

    _spawnUnit(eng, cardId, owner, row, overrides = {}) {
      const c = eng._makeCardInstance(cardId, false);
      const u = eng._createBoardUnit(c, owner, row, eng.lanes[row].units.length);
      u.fatigued = false;
      u.actedThisTurn = false;
      Object.assign(u, overrides);
      eng.lanes[row].units.push(u);
      eng._syncLaneIndices(row);
      return u;
    }

    _setupRangeDuelStage() {
      const eng = this.ui.engine;
      this._clearBoard(eng);
      // 敌方 2/2 卫兵站在第 3 行
      this._spawnUnit(eng, 'guard', 'ai', 3, { baseMaxHp: 2, hp: 2, effectiveMaxHp: 2 });
      // 我方 1/1 征召兵在第 4 行，后排人类射手（射程2）在第 5 行
      this._spawnUnit(eng, 'conscript', 'player', 4);
      this._spawnUnit(eng, 'archer', 'player', 5);
      eng.recalcBoardStats();
    }

    _setupMoveRangeStage() {
      const eng = this.ui.engine;
      this._clearBoard(eng);
      // 敌方投石机在第 2 行
      this._spawnUnit(eng, 'catapult', 'ai', 2, { baseMaxHp: 5, hp: 5, effectiveMaxHp: 5 });
      // 我方皇家骑士（移速2）在第 5 行
      this._spawnUnit(eng, 'royal_knight', 'player', 5);
      eng.recalcBoardStats();
      this.ui._showBanner(
        en() ? 'Great Trade!' : '以小换大成功！',
        en() ? 'Next: Move Range — dash [Royal Knight] 2 lanes to Lane 3!' : '下一步学习【移动距离】：让第 5 行【皇家骑士】一步奔袭到第 3 行！',
        'player-turn'
      );
      this.ui.render();
    }

    _setupDiscardStage() {
      const eng = this.ui.engine;
      this._clearBoard(eng);
      const p = eng.players.player;
      p.hp = 15;
      p.mana = 0;
      p.hand = [
        eng._makeCardInstance('spell_orb', false),
        eng._makeCardInstance('conscript', false)
      ];
      eng.recalcBoardStats();
      this.ui._showBanner(
        en() ? 'Catapult Eliminated!' : '成功拔除投石机！',
        en() ? 'Next: Discard rules — burn [Arcane Orb] for +1 Mana!' : '下一步学习【主动弃牌】：先弃置【法术球】回 1 魔！',
        'player-turn'
      );
      this.ui.render();
    }

    _setupBreakoutStage() {
      const eng = this.ui.engine;
      this._clearBoard(eng);
      const p = eng.players.player;
      this._spawnUnit(eng, 'conscript', 'ai', 5, { baseMaxHp: 2, hp: 2, effectiveMaxHp: 2 });
      p.hand = [eng._makeCardInstance('guard', false)];
      p.reserves = Math.max(p.reserves, 4);
      eng.recalcBoardStats();
      this.ui._showBanner(
        en() ? 'Reserve Line Breached!' : '敌军强占我方底线！',
        en() ? 'Drag glowing orange [Footman] onto the raider for [Last Stand]!' : '快把亮橙光的【卫兵】拖向第 5 行敌军发动【底线反扑】！',
        'warn'
      );
      this.ui.render();
    }

    _setupFinalLethalStage() {
      const eng = this.ui.engine;
      this._clearBoard(eng);
      this._spawnUnit(eng, 'knight', 'player', 1);
      eng.players.ai.hp = 4;
      eng.recalcBoardStats();
      this.ui._showBanner(
        en() ? 'Final Blow!' : '破阵夺线！最后一击！',
        en() ? 'Pull the arrow from [Knight] onto the Enemy Hero to win!' : '拉起第 1 行【骑士】的箭头直击顶部敌方英雄！',
        'flip'
      );
      this.ui.render();
    }
  }

  return { TutorialController };
})();
