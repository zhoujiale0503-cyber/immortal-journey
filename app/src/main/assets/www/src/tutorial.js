// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 大魔法师互动新手教程（7步气泡引导）
// ============================================================================

window.GameTutorial = (function () {
  const { CARDS } = window.GameData;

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
        movedGuard: false,
        killedMidEnemy: false,
        discardedOnce: false,
        breakoutTriggered: false
      };

      // 构建确定性实战教学局面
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

      // 固定五线地形以便教学清晰
      const presetTerrains = { 1: 'plains', 2: 'forest', 3: 'mountain', 4: 'plains', 5: 'plains' };
      for (let r = 1; r <= 5; r++) {
        eng.lanes[r].baseTerrain = presetTerrains[r];
        eng.lanes[r].currentTerrain = presetTerrains[r];
        eng.lanes[r].units = [];
      }

      const p = eng.players.player;
      const ai = eng.players.ai;
      p.hp = 18;
      p.reserves = 6;
      p.mana = 0;
      p.ownTurnCount = 1;
      ai.hp = 5;
      ai.reserves = 2;
      ai.mana = 0;

      // 教学专属手牌
      p.hand = [
        eng._makeCardInstance('guard', false),
        eng._makeCardInstance('watchtower', false),
        eng._makeCardInstance('abundant', false),
        eng._makeCardInstance('spell_orb', false),
        eng._makeCardInstance('conscript', false)
      ];
      ai.hand = [];

      // 争夺线（第3行）放一只 2/2 敌方卫兵作为靶子
      const dummyCard = eng._makeCardInstance('guard', false);
      const enemyGuard = eng._createBoardUnit(dummyCard, 'ai', 3, 0);
      enemyGuard.fatigued = false;
      eng.lanes[3].units.push(enemyGuard);
      eng._syncLaneIndices(3);
      eng.recalcBoardStats();

      eng.log('🎓 【新手实战教程】欢迎来到《不朽之旅》！大魔法师将亲自指导你完成 7 步实战演练。', 'special');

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

    // 返回当前步骤的指引内容与高亮目标标识
    getGuide() {
      if (!this.active) return null;
      const eng = this.ui.engine;
      const p = eng.players.player;

      switch (this.step) {
        case 1:
          return {
            stepLabel: '步骤 1 / 7 · 部署部队',
            title: '点击手牌【卫兵】(2预备兵)，部署到第 5 行【己方预备线】',
            detail: '每回合获得的【预备兵】不会清空（上限 20）。常规部队只能部署在己方预备线，自动居中排布！',
            highlightCardId: 'guard'
          };
        case 2:
          return {
            stepLabel: '步骤 2 / 7 · 建筑与相邻插入',
            title: '点击手牌【哨塔】(2预备兵)，点击【卫兵】旁边的【＋】插入槽',
            detail: '【建筑】可部署在任意己方占领战线，有 1 回合施工期。竣工后【哨塔】会给左右相邻队友提供 +0/+1/+0 攻击增益！',
            highlightCardId: 'watchtower'
          };
        case 3:
          return {
            stepLabel: '步骤 3 / 7 · 魔力与法术循环',
            title: '点击手牌【充盈】(0魔力) 并再次点击确认释放，获得 1 点魔力',
            detail: '【魔力】不会每回合自动恢复（上限 5）。常规法术释放后会洗回己方牌堆下半部分循环使用！',
            highlightCardId: 'abundant'
          };
        case 4:
          return {
            stepLabel: '步骤 4 / 7 · 回合交替与建筑竣工',
            title: '点击下方右侧的【⏭️ 结束回合】按钮，进入第 2 回合',
            detail: '下回合开始时，【卫兵】会解除部署疲惫，【哨塔】施工竣工并立刻给身旁的【卫兵】提供 +1 攻击力！',
            highlightSelector: '#btn-end-turn'
          };
        case 5: {
          if (!this.subState.movedGuard) {
            return {
              stepLabel: '步骤 5 / 7 · 免费推进战线',
              title: '点击第 5 行带有绿光的【卫兵】(此时已吃哨塔+1攻变成3攻)，再点击第 4 行【己方攻击线】推进',
              detail: '场上已就绪部队的移动和攻击完全免费（每回合二选一），且必须按相邻战线逐级推进！',
              highlightUnitCardId: 'guard'
            };
          }
          return {
            stepLabel: '步骤 5 / 7 · 法术精准消灭',
            title: '点击手牌【法术球】(1魔力)，再点击第 3 行的敌方【卫兵】将其消灭',
            detail: '阵亡的非衍生部队会进入左侧的【公共墓地】，双方牌库抽空时还会触发公共墓地二次洗牌！',
            highlightCardId: 'spell_orb'
          };
        }
        case 6: {
          if (!this.subState.discardedOnce) {
            return {
              stepLabel: '步骤 6 / 7 · 弃牌回血 / 回魔',
              title: '点击【🗑️ 弃牌转化】按钮，再点击下方手牌（弃部队回 1 血，弃法术回 1 魔！）',
              detail: '己方回合随时可主动弃牌：弃置部队/建筑可为英雄回 1 血，弃置法术牌可立即回复 1 点魔力（上限 5），再也不怕法术卡手！',
              highlightSelector: '#btn-discard-mode'
            };
          }
          return {
            stepLabel: '步骤 6 / 7 · 🔥 底线反扑（强攻解线）',
            title: '警报！敌军攻占了己方底线！点击手牌【卫兵】(亮橙光)，直接点击第 5 行敌军发动强攻',
            detail: '当己方预备线被敌方占领时，部队牌可直接发动免还击【底线反扑】：一击清线就能顺势夺回底线，没清完则该牌消失！',
            highlightCardId: 'guard'
          };
        }
        case 7:
          return {
            stepLabel: '步骤 7 / 7 · 占领敌方底线，直击英雄！',
            title: '点击第 1 行的我方【审判骑士】(6/5/1)，再点击上方正中的【敌方英雄盾徽】完成斩杀！',
            detail: '只有成功推进至【敌方预备线】且无敌军阻挡时，近战部队才能直击敌方英雄。去拿下教程首胜吧！',
            highlightUnitCardId: 'judgment_knight'
          };
        default:
          return null;
      }
    }

    // 每次玩家执行有效操作后，推进教学状态机
    onAfterPlayerAction(actionKind, meta = {}) {
      if (!this.active) return;
      const eng = this.ui.engine;
      if (eng.phase === 'gameover') return;

      if (this.step === 1 && actionKind === 'deploy' && meta.cardId === 'guard') {
        this.step = 2;
        this.ui._showBanner('✅ 部署成功！', '接下来试试把建筑【哨塔】插到卫兵旁边！', 'player-turn');
      } else if (this.step === 2 && actionKind === 'deploy' && meta.cardId === 'watchtower') {
        this.step = 3;
        this.ui._showBanner('🏗️ 哨塔开工！', '它将在下回合竣工。现在先用【充盈】补充 1 点魔力！', 'player-turn');
      } else if (this.step === 3 && actionKind === 'spell' && meta.cardId === 'abundant') {
        this.step = 4;
        this.ui._showBanner('💧 获得 1 点魔力！', '【充盈】已自动洗回牌堆下半部分。点击【结束回合】吧！', 'player-turn');
      } else if (this.step === 5) {
        if (actionKind === 'move') this.subState.movedGuard = true;
        if (eng.lanes[3].units.length === 0) this.subState.killedMidEnemy = true;
        if (this.subState.movedGuard && this.subState.killedMidEnemy) {
          this.step = 6;
          this.ui._showBanner('⚔️ 推进与解场完成！', '接下来体验【弃牌回血】与关键保命机制【底线反扑】！', 'player-turn');
        }
      } else if (this.step === 6) {
        if (!this.subState.discardedOnce && actionKind === 'discard') {
          this.subState.discardedOnce = true;
          this._triggerBreakoutDrill();
        } else if (this.subState.discardedOnce && actionKind === 'breakout') {
          this.step = 7;
          this._triggerFinalLethalStage();
        }
      }
    }

    // 拦截教程中的 AI 回合，确保流程精准可控
    handleTutorialEndTurn() {
      const eng = this.ui.engine;
      if (this.step !== 4) {
        this.ui._showBanner('请先完成当前教学步骤', '按上方金色教学条指引操作，或点击右上角跳过教程。', 'warn');
        return;
      }
      this.ui._clearSelection();
      eng.endTurn('player'); // 进入敌方回合
      this.ui.render();

      setTimeout(() => {
        if (!this.active || !this.ui.engine) return;
        eng.log('🎓 教官跳过行动，进入第 2 回合！观察我方【哨塔】竣工与【卫兵】增幅！', 'special');
        eng.endTurn('ai'); // 回到玩家第 2 回合
        this.step = 5;
        this.ui.render();
      }, 700);
    }

    _triggerBreakoutDrill() {
      const eng = this.ui.engine;
      const p = eng.players.player;

      // 清空第 5 行，放入一只 2血/1攻 的敌方先锋模拟“敌军攻占我方底线”
      eng.lanes[5].units = [];
      const raiderCard = eng._makeCardInstance('conscript', false);
      const raider = eng._createBoardUnit(raiderCard, 'ai', 5, 0);
      raider.baseMaxHp = 2;
      raider.hp = 2;
      raider.effectiveMaxHp = 2;
      raider.fatigued = false;
      eng.lanes[5].units.push(raider);
      eng._syncLaneIndices(5);

      // 给玩家补一张卫兵和足够预备兵
      const freshGuard = eng._makeCardInstance('guard', false);
      p.hand.push(freshGuard);
      p.reserves = Math.max(p.reserves, 4);
      eng.recalcBoardStats();

      eng.log('🔥 【模拟突袭】敌军强占了我方预备线！使用手牌【卫兵】发动【底线反扑】强攻清线！', 'special');
      this.ui._showBanner('🔥 敌军突破我方底线！', '快用亮橙光的【卫兵】点击第 5 行敌军发动【底线反扑】！', 'warn');
      this.ui.render();
    }

    _triggerFinalLethalStage() {
      const eng = this.ui.engine;
      // 在第 1 行（敌方预备线）部署一支已就绪的我方【审判骑士】(6/5/1)
      eng.lanes[1].units = [];
      const jkCard = eng._makeCardInstance('judgment_knight', true);
      const jk = eng._createBoardUnit(jkCard, 'player', 1, 0);
      jk.fatigued = false;
      jk.actedThisTurn = false;
      eng.lanes[1].units.push(jk);
      eng._syncLaneIndices(1);
      eng.recalcBoardStats();

      eng.players.ai.hp = 5;
      eng.log('⚔️ 我方【审判骑士】已占领敌方预备线！点击它并直击顶部敌方英雄完成斩杀！', 'special');
      this.ui._showBanner('🏆 破阵夺线成功！最后一击！', '点击第 1 行的【审判骑士】直击上方敌方英雄拿下胜利！', 'flip');
      this.ui.render();
    }
  }

  return { TutorialController };
})();
