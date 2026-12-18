// ============================================================================
// 不朽之旅 (Immortal Journey) v1.0.0 - 大魔法师互动新手教程（全新 8 步现行规则实战演练）
// 涵盖：拖拽出牌与瞄准箭头、建筑插入、弃法术回魔、法术循环、发光待机/暗淡已动、
//       弃部队回血、底线反扑强攻、占领底线直击英雄斩杀！
// ============================================================================

window.GameTutorial = (function () {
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
        endedRound1: false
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

      // 固定五线地形，画面明亮清晰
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

      // 教学专属起手（同时包含部队、建筑、0费回魔法术、1费法术球、2费雷击）
      p.hand = [
        eng._makeCardInstance('guard', false),
        eng._makeCardInstance('watchtower', false),
        eng._makeCardInstance('spell_orb', false),
        eng._makeCardInstance('abundant', false),
        eng._makeCardInstance('lightning', false)
      ];
      ai.hand = [];

      // 争夺线（第3行）放一只 4血/2攻 敌方卫兵作为雷击解场靶子
      const dummyCard = eng._makeCardInstance('guard', false);
      const enemyGuard = eng._createBoardUnit(dummyCard, 'ai', 3, 0);
      enemyGuard.baseMaxHp = 4;
      enemyGuard.hp = 4;
      enemyGuard.effectiveMaxHp = 4;
      enemyGuard.fatigued = false;
      eng.lanes[3].units.push(enemyGuard);
      eng._syncLaneIndices(3);
      eng.recalcBoardStats();

      eng.log('【新手实战教程】欢迎来到《不朽之旅》v1.0.0！大魔法师导师将带你用 8 步掌握全部核心规则。', 'special');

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

      switch (this.step) {
        case 1:
          return {
            stepLabel: '步骤 1 / 8 · 拖拽部署部队',
            title: '按住手牌【卫兵】(2预备兵) 拖到第 5 行【己方预备线】（或点选落位）',
            detail: '预备兵每回合递增且不清空（上限 20）。刚落地的部队处于部署疲惫，会呈【暗淡态】，下回合亮起微光即可行动！',
            highlightCardId: 'guard'
          };
        case 2:
          return {
            stepLabel: '步骤 2 / 8 · 建筑与相邻插入',
            title: '拖出【哨塔】(2预备兵)，放到【卫兵】身旁的【＋】插入槽',
            detail: '【建筑】可部署在任意己方占领线，需 1 回合施工。竣工后【哨塔】会给左右相邻队友提供 +1 攻击力！',
            highlightCardId: 'watchtower'
          };
        case 3:
          return {
            stepLabel: '步骤 3 / 8 · 弃法术牌回魔（核心新规）',
            title: '当前 0 魔力放不了法术！点【弃牌转化】，再点手牌【法术球】弃掉换取 +1 魔力',
            detail: '法术卡手不用愁：主动弃置任意法术牌立刻回复 1 点魔力（上限 5，全英雄通用）！且手牌满 4 张法术时将不再抽获法术牌。',
            highlightSelector: '#btn-discard-mode'
          };
        case 4: {
          if (!this.subState.castAbundant) {
            return {
              stepLabel: '步骤 4 / 8 · 魔力蓄能与法术循环',
              title: '现在已有 1 魔力！把【充盈】(0魔力) 向上拖到战场松手释放，凑齐 2 点魔力',
              detail: '【魔力】不会自动回满。常规法术用完会洗回己方牌库下半部分循环使用，衍生法术则用后直接消失！',
              highlightCardId: 'abundant'
            };
          }
          return {
            stepLabel: '步骤 4 / 8 · 拉线施法精准解场',
            title: '魔力已满 2 点！按住手牌【雷击】(4伤) 拉出紫色瞄准箭头，松手劈死第 3 行敌军！',
            detail: '阵亡的非衍生部队会进入左侧【公共墓地】，双方牌库抽空时会触发公共墓地二次洗牌决胜！',
            highlightCardId: 'lightning'
          };
        }
        case 5: {
          if (!this.subState.endedRound1) {
            return {
              stepLabel: '步骤 5 / 8 · 回合交替与发光苏醒',
              title: '点击右下方【结束回合】进入第 2 回合，观察【哨塔】竣工与【卫兵】亮起微光！',
              detail: '下回合开始时，未行动部队会亮起【翠金色呼吸微光】提示可操作；行动完后会自动变暗淡，一目了然！',
              highlightSelector: '#btn-end-turn'
            };
          }
          return {
            stepLabel: '步骤 5 / 8 · 免费推进战线',
            title: '按住第 5 行发光的【卫兵】(已吃哨塔+1攻变3攻)，拖向第 4 行【己方攻击线】推进',
            detail: '场上可行动单位的移动与攻击完全免费（每回合二选一），且必须沿相邻战线逐级推进！',
            highlightUnitCardId: 'guard'
          };
        }
        case 6:
          return {
            stepLabel: '步骤 6 / 8 · 弃部队牌回血',
            title: '点【弃牌转化】，再点手牌【征召兵】将其弃置，为我方英雄回复 +1 点生命！',
            detail: '对比刚才的「弃法术回 1 魔」：弃置部队或建筑可为英雄回 1 血（死灵法师禁疗除外），手牌上限 12 张。',
            highlightSelector: '#btn-discard-mode'
          };
        case 7:
          return {
            stepLabel: '步骤 7 / 8 · 底线反扑（强攻解线）',
            title: '警报！敌军攻占了我方底线！拖出亮橙光的【卫兵】直接撞向第 5 行敌军发动强攻！',
            detail: '己方预备线被敌占时，部队牌可发动免还击【底线反扑】：一击清空底线就顺势落地夺回阵地，未清线则该牌消失！',
            highlightCardId: 'guard'
          };
        case 8:
          return {
            stepLabel: '步骤 8 / 8 · 占领敌方底线，红线斩杀！',
            title: '按住第 1 行发光的【审判骑士】(6/5/1) 拉出猩红瞄准箭头，锁定顶部【敌方英雄】完成斩杀！',
            detail: '只有占领【敌方预备线】且无敌军阻挡时，近战单位才能直击敌方英雄。拉起红线拿下胜利吧！',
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
        this.ui._showBanner('部署成功！', '观察暗淡的疲惫状态，接下来把【哨塔】插到卫兵身旁！', 'player-turn');
      } else if (this.step === 2 && actionKind === 'deploy' && meta.cardId === 'watchtower') {
        this.step = 3;
        this.ui._showBanner('哨塔开工！', '现在 0 魔力，试试【弃置法术牌回 1 点魔力】！', 'player-turn');
      } else if (this.step === 3 && actionKind === 'discard') {
        const p = eng.players.player;
        if (meta.cardType === 'spell') {
          // 防呆保障：确保玩家手上有【充盈】和【雷击】完成第 4 步
          if (!p.hand.some((c) => c.cardId === 'abundant')) p.hand.push(eng._makeCardInstance('abundant', false));
          if (!p.hand.some((c) => c.cardId === 'lightning')) p.hand.push(eng._makeCardInstance('lightning', false));
          this.step = 4;
          this.ui._showBanner('弃法术回魔 +1！', '法术卡手随时弃掉换魔力！现在放【充盈】凑齐 2 魔！', 'player-turn');
        } else {
          // 若误弃了非，补回提示再试一次弃法术
          if (!p.hand.some((c) => c.cardId === 'spell_orb')) p.hand.push(eng._makeCardInstance('spell_orb', false));
          this.ui._showBanner('请弃置一张法术牌', '刚才弃的是部队（回了1血），请点【弃牌转化】再弃【法术球】体验回魔！', 'warn');
        }
      } else if (this.step === 4) {
        if (actionKind === 'spell' && meta.cardId === 'abundant') {
          this.subState.castAbundant = true;
          this.ui._showBanner('魔力充盈至 2 点！', '拖出【雷击】拉起紫色箭头劈掉第 3 行的敌方卫兵！', 'player-turn');
        } else if (actionKind === 'spell' && eng.lanes[3].units.length === 0) {
          this.subState.castAbundant = true;
          this.step = 5;
          this.ui._showBanner('雷击精准解场！', '点击【结束回合】迎接第 2 回合哨塔竣工与部队苏醒！', 'player-turn');
        }
      } else if (this.step === 5 && this.subState.endedRound1 && actionKind === 'move') {
        // 进入第 6 步前，给玩家发一张征召兵用于体验“弃部队回血”
        const p = eng.players.player;
        if (!p.hand.some((c) => c.cardId === 'conscript')) {
          p.hand.push(eng._makeCardInstance('conscript', false));
        }
        p.hp = Math.min(p.hp, 18);
        this.step = 6;
        this.ui._showBanner('战线推进成功！', '卫兵行动后变暗淡了。下面体验【弃部队回 1 血】！', 'player-turn');
      } else if (this.step === 6 && actionKind === 'discard') {
        if (meta.cardType !== 'spell') {
          this.step = 7;
          this._triggerBreakoutDrill();
        } else {
          const p = eng.players.player;
          if (!p.hand.some((c) => c.cardId === 'conscript')) {
            p.hand.push(eng._makeCardInstance('conscript', false));
          }
          this.ui._showBanner('请弃置部队牌【征召兵】', '弃法术会回魔，这次请弃【征召兵】体验英雄回血！', 'warn');
        }
      } else if (this.step === 7 && actionKind === 'breakout') {
        this.step = 8;
        this._triggerFinalLethalStage();
      }
    }

    // 拦截教程中的 AI 回合，确保流程精准可控
    handleTutorialEndTurn() {
      const eng = this.ui.engine;
      if (this.step !== 5 || this.subState.endedRound1) {
        this.ui._showBanner('请先完成当前教学步骤', '按大魔法师气泡提示操作，或点击气泡右上角退出教程。', 'warn');
        return;
      }
      this.ui._clearSelection();
      eng.endTurn('player'); // 进入敌方回合
      this.ui.render();

      setTimeout(() => {
        if (!this.active || !this.ui.engine) return;
        eng.log('教官跳过行动，进入第 2 回合！【哨塔】竣工生效，【卫兵】亮起翠金微光准备推进！', 'special');
        eng.endTurn('ai'); // 回到玩家第 2 回合
        this.subState.endedRound1 = true;
        this.ui.render();
      }, 650);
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

      const freshGuard = eng._makeCardInstance('guard', false);
      p.hand.push(freshGuard);
      p.reserves = Math.max(p.reserves, 4);
      eng.recalcBoardStats();

      eng.log('【模拟突袭】敌军强占了我方预备线！拖出亮橙光的【卫兵】发动【底线反扑】强攻清线！', 'special');
      this.ui._showBanner('敌军突破我方底线！', '快把亮橙光的【卫兵】拖到第 5 行敌军身上发动【底线反扑】！', 'warn');
      this.ui.render();
    }

    _triggerFinalLethalStage() {
      const eng = this.ui.engine;
      eng.lanes[1].units = [];
      const jkCard = eng._makeCardInstance('judgment_knight', true);
      const jk = eng._createBoardUnit(jkCard, 'player', 1, 0);
      jk.fatigued = false;
      jk.actedThisTurn = false;
      eng.lanes[1].units.push(jk);
      eng._syncLaneIndices(1);
      eng.recalcBoardStats();

      eng.players.ai.hp = 5;
      eng.log('我方【审判骑士】已占领敌方预备线！拉出猩红瞄准箭头直击顶部敌方英雄完成斩杀！', 'special');
      this.ui._showBanner('破阵夺线成功！最后一击！', '按住第 1 行发光的【审判骑士】，拖到敌方英雄盾徽拿下胜利！', 'flip');
      this.ui.render();
    }
  }

  return { TutorialController };
})();
