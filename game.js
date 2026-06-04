/**
 * 《拆炸弹》—— 纯单机策略卡牌桌游（JavaScript 逻辑层）
 * 无 console I/O，供网页 UI 调用。
 */

// ---------------------------------------------------------------------------
// 常量与枚举
// ---------------------------------------------------------------------------

const Role = Object.freeze({
  RED: 'Red',
  BLACK: 'Black',
});

const CardType = Object.freeze({
  WIRE: 'Wire',
  BOMB: 'Bomb',
  SAFE: 'Safe',
});

const CampOutcome = Object.freeze({
  ONGOING: 'ongoing',
  RED_WIN: 'red_win',
  BLACK_WIN: 'black_win',
});

const GamePhase = Object.freeze({
  IDLE: 'idle',
  READY: 'ready',
  AWAIT_ANNOUNCE: 'await_human_announce',
  DRAWING: 'drawing',
  AWAIT_NEXT_ROUND: 'await_next_round',
  GAME_OVER: 'game_over',
});

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 8;
const CARDS_PER_PLAYER = 5;
const MAX_MAJOR_ROUNDS = 4;
const HUMAN_PLAYER_ID = 0;

// ---------------------------------------------------------------------------
// 国际化（i18n）
// ---------------------------------------------------------------------------

const i18n = {
  zh: {
    page_title: '拆炸弹 · Bomb Defusal',
    title: '💣 拆炸弹',
    subtitle: '找出全部引线，或在心理战中引爆炸弹',
    lang_label: '语言',
    round: '大轮',
    turn: '本轮回合',
    wire: '引线',
    bomb: '炸弹',
    safe: '安全',
    cutter: '当前持刀',
    bomb_idle: '未触发',
    bomb_triggered: '已爆炸',
    role_red: '好人',
    role_black: '坏人',
    role_label: '身份',
    identity_hidden: '？？？',
    you_player: '你 · 玩家 0',
    you_short: '你',
    player_prefix: '玩家',
    zone_opponents: '对手席位',
    select_players_label: '选择玩家人数（含你本人）',
    players_hint: '对应 3–7 名 NPC 对手',
    players_count: '{n} 人',
    start_game: '开始游戏',
    rules_title: '📜 游戏规则',
    rule_1: '1. 阵营对抗：游戏分为好人（红）与坏人（黑）。双数人数时各半，单数时好人多一个。身份互相保密。',
    rule_2: '2. 卡牌分布：每人 5 张手牌。牌库里有等同于玩家人数的【引线】和 1 枚【炸弹】，其余全为【安全牌】。',
    rule_3: '3. 心理博弈：每轮开始前所有人需要宣告自己手中的引线和炸弹数量（允许撒谎迷惑对手）。',
    rule_4: '4. 刀人传递：持刀者可抽取一人的手牌并公开。被抽牌的人获得下一把“刀”并继续抽牌。每轮抽牌次数等于总人数。',
    rule_5: '5. 胜负判定：抽出所有【引线】则好人胜利；抽出【炸弹】或 4 轮结束未集齐引线则坏人胜利。',
    confirm_btn: '确认报牌',
    announce_title: '你的报牌 (可谎报)',
    announce_wires: '宣称引线',
    announce_bombs: '宣称炸弹',
    your_hand: '你的手牌',
    your_knife: '🔪 你持刀',
    draw_hint: '点击上方对手背牌抽取',
    draw_hint_phase: '你持有【刀】· 点击对手背牌抽牌',
    win_red: '🎉 拆弹成功！好人胜利！',
    win_black: '💥 炸弹爆炸！坏人胜利！',
    end_title: '对局结束',
    play_again: '再来一局',
    round_overlay_title: '本轮结束',
    round_overlay_text: '本轮结束，重新洗牌发牌',
    round_overlay_text_next: '本轮结束！重新洗牌发牌（下轮每人最多 {n} 张）',
    round_continue: '继续下一轮',
    phase_wait: '等待开始…',
    phase_first_knife: '开局抽签：【{name}】获得首刀！',
    phase_announce: '第 {round} 大轮 · 请报牌（可谎报）',
    phase_npc_thinking: 'NPC [{id}] 正在思考…',
    phase_draw_result: '★ {holder} 从 {target} 处抽出【{card}】',
    phase_npc_draw: '玩家 {holder} 抽牌 → {target}（{strategy}）',
    role_reveal: '{name} → {role}（{code}）',
    card_back_n: '第 {n} 张背牌',
    knife_title: '行动权',
    npc_knife_title: '当前持刀',
  },
  en: {
    page_title: 'Defuse the Bomb',
    title: '💣 Defuse the Bomb',
    subtitle: 'Find all wires, or bluff your way to disaster',
    lang_label: 'Language',
    round: 'Round',
    turn: 'Turn',
    wire: 'Wire',
    bomb: 'Bomb',
    safe: 'Safe',
    cutter: 'Current Cutter',
    bomb_idle: 'Safe',
    bomb_triggered: 'Detonated',
    role_red: 'Good',
    role_black: 'Bad',
    role_label: 'Role',
    identity_hidden: '???',
    you_player: 'You · Player 0',
    you_short: 'You',
    player_prefix: 'Player',
    zone_opponents: 'Opponents',
    select_players_label: 'Players (including you)',
    players_hint: '3–7 NPC opponents',
    players_count: '{n} players',
    start_game: 'Start Game',
    rules_title: '📜 Game Rules',
    rule_1: '1. Teams: Divided into Good (Red) and Bad (Black). Roles are kept secret.',
    rule_2: '2. Cards: 5 cards per player. The deck has [Wires] equal to player count, 1 [Bomb], and the rest are [Safe Cards].',
    rule_3: '3. Bluffing: Announce your count of Wires and Bombs each round. Lying is allowed!',
    rule_4: '4. The Cutter: The player with the \'Knife\' draws one card from someone else. The target becomes the next cutter. Each round has draws equal to player count.',
    rule_5: '5. Win/Loss: Good guys win if ALL Wires are found. Bad guys win immediately if the BOMB is drawn, or after 4 rounds if Wires aren\'t completed.',
    confirm_btn: 'Confirm',
    announce_title: 'Your Announcement (Can Lie)',
    announce_wires: 'Claim wires',
    announce_bombs: 'Claim bombs',
    your_hand: 'Your Hand',
    your_knife: '🔪 You hold the knife',
    draw_hint: 'Click an opponent\'s face-down card',
    draw_hint_phase: 'You have the knife · pick a card',
    win_red: '🎉 Bomb Defused! Good Guys Win!',
    win_black: '💥 BOOM! Bad Guys Win!',
    end_title: 'Game Over',
    play_again: 'Play Again',
    round_overlay_title: 'Round Complete',
    round_overlay_text: 'Reshuffling and redealing…',
    round_overlay_text_next: 'Round over! Redealing (max {n} cards each next round)',
    round_continue: 'Next Round',
    phase_wait: 'Waiting to start…',
    phase_first_knife: 'Opening draw: [{name}] gets the first knife!',
    phase_announce: 'Round {round} · Submit your announcement',
    phase_npc_thinking: 'NPC [{id}] is thinking…',
    phase_draw_result: '★ {holder} drew [{card}] from {target}',
    phase_npc_draw: 'Player {holder} → {target} ({strategy})',
    role_reveal: '{name} → {role} ({code})',
    card_back_n: 'Card {n}',
    knife_title: 'Action',
    npc_knife_title: 'Holds knife',
  },
};

/** 默认语言：中文 */
let currentLang = 'zh';

/**
 * 读取当前语言文案；缺失时回退到中文键值。
 */
function t(key) {
  const pack = i18n[currentLang] || i18n.zh;
  return pack[key] ?? i18n.zh[key] ?? key;
}

/** 带 {var} 占位符的文案 */
function tf(key, vars = {}) {
  let text = t(key);
  Object.entries(vars).forEach(([k, v]) => {
    text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  });
  return text;
}

/** 玩家显示名（你 / Player N） */
function formatPlayerName(id) {
  if (id === HUMAN_PLAYER_ID) return t('you_short');
  return `${t('player_prefix')} ${id}`;
}

/** NPC 报牌状态行 */
function formatNpcStatusLine(wires, bombs) {
  return `${t('wire')}: ${wires} | ${t('bomb')}: ${bombs}`;
}

/**
 * 更新全站语言：静态 data-i18n 节点 + 动态游戏 UI
 * @param {string} lang 'zh' | 'en'
 */
function updateLanguage(lang) {
  if (!i18n[lang]) return;
  currentLang = lang;

  if (typeof window !== 'undefined') {
    window.currentLang = currentLang;
  }

  if (typeof document === 'undefined') return;

  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t('page_title');

  const langSelect = document.getElementById('lang-select');
  if (langSelect && langSelect.value !== lang) {
    langSelect.value = lang;
  }

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key) return;
    if (el.id === 'stat-knife-holder') return;
    if (el.id === 'stat-bomb-state') return;
    if (el.id === 'stat-phase-message') return;
    if (el.id === 'human-role-badge' && window.BombGameApp?.game?.human) return;
    if (el.id === 'end-outcome-text') return;
    el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key && 'placeholder' in el) el.placeholder = t(key);
  });

  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.title = t(key);
  });

  const playerCountSelect = document.getElementById('player-count-select');
  if (playerCountSelect) {
    Array.from(playerCountSelect.options).forEach((opt) => {
      const n = opt.value;
      opt.textContent = tf('players_count', { n });
    });
  }

  if (typeof window !== 'undefined' && window.BombGameApp?.refreshLanguage) {
    window.BombGameApp.refreshLanguage();
  }
}

/** @deprecated 使用 updateLanguage */
function setLanguage(lang) {
  updateLanguage(lang);
}

function applyI18nToDocument() {
  updateLanguage(currentLang);
}

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomChoice(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function createCard(cardId, cardType) {
  return Object.freeze({ cardId, cardType });
}

function emptyAnnounced() {
  return { wires: 0, bombs: 0 };
}

// ---------------------------------------------------------------------------
// 玩家
// ---------------------------------------------------------------------------

class Player {
  /** 真人玩家（id 必须为 0） */
  constructor(playerId, role) {
    if (playerId !== HUMAN_PLAYER_ID) {
      throw new Error(`Player 仅用于真人，id 必须为 ${HUMAN_PLAYER_ID}`);
    }
    this.id = playerId;
    this.role = role;
    this.hand = [];
    this.announcedInfo = emptyAnnounced();
    this.isHuman = true;
  }
}

class NPC {
  /** 电脑玩家（id > 0） */
  constructor(playerId, role) {
    if (playerId <= HUMAN_PLAYER_ID) {
      throw new Error(`NPC 的 id 必须大于 ${HUMAN_PLAYER_ID}`);
    }
    this.id = playerId;
    this.role = role;
    this.hand = [];
    this.announcedInfo = emptyAnnounced();
    this.isHuman = false;
  }
}

// ---------------------------------------------------------------------------
// 游戏主控
// ---------------------------------------------------------------------------

class BombGame {
  constructor() {
    this.resetState();
  }

  resetState() {
    this.playerCount = 0;
    this.human = null;
    this.npcs = [];
    this.allSeats = [];
    this.deckRemaining = [];
    this.roundNumber = 0;
    this.knifeHolderId = HUMAN_PLAYER_ID;
    this.drawsThisRound = 0;
    this.totalWiresInGame = 0;
    this.wiresRevealed = 0;
    this.outcome = CampOutcome.ONGOING;
    this.revealedLog = [];
    this.phase = GamePhase.IDLE;
    this.lastDrawResult = null;
  }

  // ----- 静态规则 -----

  static countRoles(playerCount) {
    if (playerCount % 2 === 0) {
      const half = playerCount / 2;
      return { redCount: half, blackCount: half };
    }
    const redCount = Math.floor((playerCount + 1) / 2);
    return { redCount, blackCount: playerCount - redCount };
  }

  static deckComposition(playerCount) {
    const totalCards = playerCount * CARDS_PER_PLAYER;
    const wireCount = playerCount;
    const bombCount = 1;
    const safeCount = totalCards - wireCount - bombCount;
    return {
      [CardType.WIRE]: wireCount,
      [CardType.BOMB]: bombCount,
      [CardType.SAFE]: safeCount,
    };
  }

  static assignRolesRandomly(playerCount) {
    const { redCount, blackCount } = BombGame.countRoles(playerCount);
    const pool = [
      ...Array(redCount).fill(Role.RED),
      ...Array(blackCount).fill(Role.BLACK),
    ];
    return shuffle(pool);
  }

  static buildAndShuffleDeck(playerCount) {
    const composition = BombGame.deckComposition(playerCount);
    const deck = [];
    let cardId = 0;
    for (const [cardType, count] of Object.entries(composition)) {
      for (let i = 0; i < count; i += 1) {
        deck.push(createCard(cardId, cardType));
        cardId += 1;
      }
    }
    return shuffle(deck);
  }

  static dealCards(seats, deck, cardsEach = CARDS_PER_PLAYER) {
    let index = 0;
    for (const seat of seats) {
      for (let i = 0; i < cardsEach; i += 1) {
        if (index >= deck.length) break;
        seat.hand.push(deck[index]);
        index += 1;
      }
    }
    return deck.slice(index);
  }

  static countRealWiresAndBombs(hand) {
    let realWires = 0;
    let realBombs = 0;
    for (const c of hand) {
      if (c.cardType === CardType.WIRE) realWires += 1;
      if (c.cardType === CardType.BOMB) realBombs += 1;
    }
    return { realWires, realBombs };
  }

  static applyAnnouncement(seat, wires, bombs) {
    seat.announcedInfo = { wires, bombs };
  }

  static maxHandForRound(roundNumber) {
    return CARDS_PER_PLAYER - (roundNumber - 1);
  }

  // ----- 报牌概率矩阵（阵营动机） -----

  decideBlackNpcAnnouncement(realWires, realBombs) {
    if (realBombs > 0) {
      if (Math.random() < 0.7) return { wires: realWires + 2, bombs: 0 };
      return { wires: 0, bombs: 1 };
    }
    if (Math.random() < 0.6) return { wires: 0, bombs: 0 };
    return { wires: realWires, bombs: 1 };
  }

  decideRedNpcAnnouncement(realWires, realBombs) {
    if (realBombs > 0) {
      if (Math.random() < 0.8) return { wires: realWires, bombs: 1 };
      return { wires: realWires + 1, bombs: 0 };
    }
    if (Math.random() < 0.9) return { wires: realWires, bombs: 0 };
    return { wires: Math.max(0, realWires - 1), bombs: 0 };
  }

  decideNpcAnnouncement(npc) {
    const { realWires, realBombs } = BombGame.countRealWiresAndBombs(npc.hand);
    if (npc.role === Role.BLACK) {
      return this.decideBlackNpcAnnouncement(realWires, realBombs);
    }
    return this.decideRedNpcAnnouncement(realWires, realBombs);
  }

  // ----- NPC 高级持刀抽牌策略 -----

  npcDrawCandidatesExcludingSelf(holderId) {
    return this.allSeats.filter((s) => s.id !== holderId && s.hand.length > 0);
  }

  pickRandomFromCandidates(candidates, strategy) {
    const target = randomChoice(candidates);
    return { targetId: target.id, strategy };
  }

  redNpcChooseDrawTarget(holder) {
    const others = this.npcDrawCandidatesExcludingSelf(holder.id);
    if (!others.length) throw new Error('没有可抽取的目标');

    const safePool = others.filter((s) => s.announcedInfo.bombs === 0);
    if (!safePool.length) {
      return this.pickRandomFromCandidates(others, '无安全目标·被迫随机');
    }

    const pool = safePool;
    const maxWires = Math.max(...pool.map((s) => s.announcedInfo.wires));
    const priority = pool.filter(
      (s) => s.announcedInfo.wires === maxWires && s.announcedInfo.bombs === 0,
    );

    if (priority.length && Math.random() < 0.8) {
      return this.pickRandomFromCandidates(
        priority,
        `集火高引线（宣告 ${maxWires} 根·无炸弹）`,
      );
    }
    return this.pickRandomFromCandidates(pool, '随机佯攻（已避开炸弹宣告者）');
  }

  blackNpcChooseDrawTarget(holder) {
    const others = this.npcDrawCandidatesExcludingSelf(holder.id);
    if (!others.length) throw new Error('没有可抽取的目标');

    const { realBombs } = BombGame.countRealWiresAndBombs(holder.hand);

    if (realBombs > 0) {
      if (Math.random() < 0.7) {
        const minWires = Math.min(...others.map((s) => s.announcedInfo.wires));
        const lowWire = others.filter((s) => s.announcedInfo.wires === minWires);
        return this.pickRandomFromCandidates(
          lowWire,
          `浪费轮次·低引线目标（宣告 ${minWires} 根）`,
        );
      }
      return this.pickRandomFromCandidates(others, '藏弹佯动·随机');
    }

    const bombAnnouncers = others.filter((s) => s.announcedInfo.bombs > 0);
    if (bombAnnouncers.length) {
      return this.pickRandomFromCandidates(bombAnnouncers, '诱爆·锁定宣称持弹者');
    }

    const maxWires = Math.max(...others.map((s) => s.announcedInfo.wires));
    const highWire = others.filter((s) => s.announcedInfo.wires === maxWires);
    return this.pickRandomFromCandidates(
      highWire,
      `碰运气·高引线目标（宣告 ${maxWires} 根）`,
    );
  }

  npcChooseDrawTarget(holderId) {
    const holder = this.seatById(holderId);
    if (!(holder instanceof NPC)) {
      throw new TypeError('持刀者不是 NPC');
    }
    if (holder.role === Role.RED) {
      return this.redNpcChooseDrawTarget(holder);
    }
    return this.blackNpcChooseDrawTarget(holder);
  }

  // ----- 内部辅助 -----

  seatById(playerId) {
    if (playerId === HUMAN_PLAYER_ID) {
      if (!this.human) throw new Error('游戏未初始化');
      return this.human;
    }
    const npc = this.npcs.find((n) => n.id === playerId);
    if (!npc) throw new Error(`无效玩家 id: ${playerId}`);
    return npc;
  }

  countWiresInAllHands() {
    let n = 0;
    for (const seat of this.allSeats) {
      for (const c of seat.hand) {
        if (c.cardType === CardType.WIRE) n += 1;
      }
    }
    return n;
  }

  redistributeRemaining(maxHand) {
    const pool = [];
    for (const seat of this.allSeats) {
      pool.push(...seat.hand);
      seat.hand = [];
    }
    const shuffled = shuffle(pool);
    this.deckRemaining = BombGame.dealCards(this.allSeats, shuffled, maxHand);
  }

  assignInitialKnife() {
    this.knifeHolderId = Math.floor(Math.random() * this.playerCount);
  }

  generateNpcAnnouncements() {
    for (const npc of this.npcs) {
      const ann = this.decideNpcAnnouncement(npc);
      BombGame.applyAnnouncement(npc, ann.wires, ann.bombs);
    }
  }

  _checkRoundDrawComplete() {
    return this.drawsThisRound >= this.playerCount;
  }

  finalSettlementAfterRoundFour() {
    const hiddenWires = this.countWiresInAllHands();
    if (this.outcome !== CampOutcome.ONGOING) {
      return { hiddenWires, outcome: this.outcome };
    }
    if (hiddenWires > 0) {
      this.outcome = CampOutcome.BLACK_WIN;
    } else {
      this.outcome = CampOutcome.RED_WIN;
    }
    this.phase = GamePhase.GAME_OVER;
    return { hiddenWires, outcome: this.outcome };
  }

  endMajorRoundIfNeeded() {
    if (!this._checkRoundDrawComplete()) return null;
    if (this.outcome !== CampOutcome.ONGOING) {
      this.phase = GamePhase.GAME_OVER;
      return { roundEnded: true, outcome: this.outcome };
    }

    if (this.roundNumber >= MAX_MAJOR_ROUNDS) {
      const settlement = this.finalSettlementAfterRoundFour();
      return { roundEnded: true, finalSettlement: true, ...settlement };
    }

    const nextMax = BombGame.maxHandForRound(this.roundNumber + 1);
    this.redistributeRemaining(nextMax);
    this.drawsThisRound = 0;
    this.phase = GamePhase.AWAIT_NEXT_ROUND;
    return {
      roundEnded: true,
      redistributed: true,
      nextMaxHand: nextMax,
      message: `进入第 ${this.roundNumber + 1} 大轮前请调用 startRound()`,
    };
  }

  resolveDraw(holderId, targetId, cardIndex) {
    if (this.outcome !== CampOutcome.ONGOING) {
      throw new Error('对局已结束');
    }

    const target = this.seatById(targetId);
    if (holderId === targetId) {
      throw new Error('不能抽自己');
    }
    if (!target.hand.length) {
      throw new Error('目标无牌可抽');
    }
    if (cardIndex < 0 || cardIndex >= target.hand.length) {
      throw new Error('牌位索引越界');
    }

    const drawn = target.hand.splice(cardIndex, 1)[0];
    const logLine = `R${this.roundNumber} #${this.drawsThisRound + 1}: P${holderId}→P${targetId} = ${drawn.cardType}`;
    this.revealedLog.push(logLine);

    let outcome = this.outcome;

    if (drawn.cardType === CardType.WIRE) {
      this.wiresRevealed += 1;
    } else if (drawn.cardType === CardType.BOMB) {
      this.outcome = CampOutcome.BLACK_WIN;
      outcome = this.outcome;
      this.phase = GamePhase.GAME_OVER;
    } else if (this.wiresRevealed >= this.totalWiresInGame) {
      this.outcome = CampOutcome.RED_WIN;
      outcome = this.outcome;
      this.phase = GamePhase.GAME_OVER;
    }

    if (outcome === CampOutcome.ONGOING) {
      this.knifeHolderId = targetId;
      this.drawsThisRound += 1;
    }

    const result = {
      holderId,
      targetId,
      card: { cardId: drawn.cardId, cardType: drawn.cardType },
      wiresRevealed: this.wiresRevealed,
      totalWires: this.totalWiresInGame,
      knifeHolderId: this.knifeHolderId,
      drawsThisRound: this.drawsThisRound,
      outcome: this.outcome,
      phase: this.phase,
      logLine,
    };

    this.lastDrawResult = result;

    if (outcome === CampOutcome.ONGOING) {
      const roundEnd = this.endMajorRoundIfNeeded();
      if (roundEnd) result.roundEnd = roundEnd;
    }

    return result;
  }

  // ----- 前端 API -----

  /**
   * 初始化一局：身份、发牌（每人 5 张）、随机首刀。
   * @returns {object} 含 humanPrivate 与 public 快照
   */
  initGame(playerCount) {
    if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
      throw new Error(`玩家人数须在 ${MIN_PLAYERS}–${MAX_PLAYERS} 之间`);
    }

    this.resetState();
    this.playerCount = playerCount;
    this.totalWiresInGame = playerCount;
    this.wiresRevealed = 0;

    const roles = BombGame.assignRolesRandomly(playerCount);
    this.human = new Player(HUMAN_PLAYER_ID, roles[HUMAN_PLAYER_ID]);
    this.npcs = [];
    for (let id = 1; id < playerCount; id += 1) {
      this.npcs.push(new NPC(id, roles[id]));
    }
    this.allSeats = [this.human, ...this.npcs];

    const deck = BombGame.buildAndShuffleDeck(playerCount);
    this.deckRemaining = BombGame.dealCards(this.allSeats, deck);

    if (this.deckRemaining.length !== 0) {
      throw new Error('发牌后不应有余牌');
    }
    for (const seat of this.allSeats) {
      if (seat.hand.length !== CARDS_PER_PLAYER) {
        throw new Error(`座位 ${seat.id} 手牌数应为 ${CARDS_PER_PLAYER}`);
      }
    }

    this.assignInitialKnife();
    this.phase = GamePhase.READY;

    return {
      playerCount,
      knifeHolderId: this.knifeHolderId,
      deckStats: this.getDeckStats(),
      humanPrivate: this.getHumanPrivateState(),
      public: this.getPublicState(),
    };
  }

  /**
   * 开始新一大轮：轮次 +1，NPC 自动生成报牌（真人需再调 setHumanAnnouncement）。
   */
  startRound() {
    if (!this.human) throw new Error('请先 initGame()');
    if (this.outcome !== CampOutcome.ONGOING) {
      throw new Error('对局已结束');
    }
    if (
      this.phase !== GamePhase.READY &&
      this.phase !== GamePhase.AWAIT_NEXT_ROUND
    ) {
      if (this.phase === GamePhase.DRAWING) {
        throw new Error('当前大轮抽牌尚未结束');
      }
      throw new Error(`当前阶段不能开始新大轮: ${this.phase}`);
    }

    if (this.phase === GamePhase.AWAIT_NEXT_ROUND) {
      this.drawsThisRound = 0;
    }

    this.roundNumber += 1;
    this.generateNpcAnnouncements();
    this.phase = GamePhase.AWAIT_ANNOUNCE;

    return {
      roundNumber: this.roundNumber,
      maxRounds: MAX_MAJOR_ROUNDS,
      knifeHolderId: this.knifeHolderId,
      announcementPanel: this.getAnnouncementPanel(),
      npcAnnouncementsOnly: this.npcs.map((n) => ({
        id: n.id,
        announced: { ...n.announcedInfo },
      })),
      humanPrivate: this.getHumanPrivateState(),
      public: this.getPublicState(),
      needsHumanAnnouncement: true,
    };
  }

  /**
   * 真人提交本轮报牌（可谎报），完成后进入抽牌阶段。
   */
  setHumanAnnouncement(wires, bombs) {
    if (!this.human) throw new Error('请先 initGame()');
    if (this.phase !== GamePhase.AWAIT_ANNOUNCE) {
      throw new Error('当前不在报牌阶段');
    }
    if (wires < 0 || bombs < 0) {
      throw new Error('报牌数量不能为负');
    }
    BombGame.applyAnnouncement(this.human, wires, bombs);
    this.phase = GamePhase.DRAWING;

    return {
      announcementPanel: this.getAnnouncementPanel(),
      public: this.getPublicState(),
      canPlayerDraw: this.knifeHolderId === HUMAN_PLAYER_ID,
      needsNpcTurn: this.knifeHolderId !== HUMAN_PLAYER_ID,
    };
  }

  /**
   * 真人持刀抽牌。
   * @param {number} targetId 被抽玩家 id
   * @param {number} cardIndex 0 起算的手牌索引
   */
  playerDrawCard(targetId, cardIndex) {
    if (this.knifeHolderId !== HUMAN_PLAYER_ID) {
      throw new Error('当前持刀者不是真人');
    }
    if (this.phase !== GamePhase.DRAWING) {
      throw new Error('当前不在抽牌阶段');
    }
    const result = this.resolveDraw(HUMAN_PLAYER_ID, targetId, cardIndex);
    return this._wrapTurnResult(result);
  }

  /**
   * NPC 持刀时自动完成一次抽牌（含选目标与随机牌位）。
   */
  npcTurn() {
    const holderId = this.knifeHolderId;
    const holder = this.seatById(holderId);
    if (holder instanceof Player) {
      throw new Error('当前持刀者是真人，请使用 playerDrawCard');
    }
    if (this.phase !== GamePhase.DRAWING) {
      throw new Error('当前不在抽牌阶段');
    }
    if (this.outcome !== CampOutcome.ONGOING) {
      throw new Error('对局已结束');
    }

    const others = this.npcDrawCandidatesExcludingSelf(holderId);
    if (!others.length) {
      this.drawsThisRound = this.playerCount;
      const roundEnd = this.endMajorRoundIfNeeded();
      return {
        skipped: true,
        reason: '场上已无可抽目标',
        roundEnd,
        public: this.getPublicState(),
      };
    }

    const { targetId, strategy } = this.npcChooseDrawTarget(holderId);
    const target = this.seatById(targetId);
    const cardIndex = Math.floor(Math.random() * target.hand.length);
    const result = this.resolveDraw(holderId, targetId, cardIndex);
    result.strategy = strategy;
    result.cardIndex = cardIndex;

    return this._wrapTurnResult(result);
  }

  _wrapTurnResult(drawResult) {
    return {
      draw: drawResult,
      public: this.getPublicState(),
      humanPrivate: this.getHumanPrivateState(),
      canPlayerDraw:
        this.outcome === CampOutcome.ONGOING &&
        this.phase === GamePhase.DRAWING &&
        this.knifeHolderId === HUMAN_PLAYER_ID,
      needsNpcTurn:
        this.outcome === CampOutcome.ONGOING &&
        this.phase === GamePhase.DRAWING &&
        this.knifeHolderId !== HUMAN_PLAYER_ID,
      rolesRevealed: this.outcome !== CampOutcome.ONGOING ? this.getRolesRevealed() : null,
    };
  }

  /** 自动推进：若当前为 NPC 持刀则连续执行 npcTurn，直到真人持刀或对局结束 */
  runNpcTurnsUntilHumanOrOver(maxSteps = 32) {
    const results = [];
    let steps = 0;
    while (
      this.outcome === CampOutcome.ONGOING &&
      this.phase === GamePhase.DRAWING &&
      this.knifeHolderId !== HUMAN_PLAYER_ID &&
      steps < maxSteps
    ) {
      results.push(this.npcTurn());
      steps += 1;
    }
    return {
      steps,
      results,
      public: this.getPublicState(),
      humanPrivate: this.getHumanPrivateState(),
      canPlayerDraw: this.knifeHolderId === HUMAN_PLAYER_ID && this.phase === GamePhase.DRAWING,
    };
  }

  getDeckStats() {
    const comp = BombGame.deckComposition(this.playerCount || MIN_PLAYERS);
    return {
      total: (this.playerCount || 0) * CARDS_PER_PLAYER,
      wires: comp[CardType.WIRE],
      bombs: comp[CardType.BOMB],
      safes: comp[CardType.SAFE],
    };
  }

  /** 对外公开状态（不泄露 NPC 身份与手牌牌面） */
  getPublicState() {
    return {
      playerCount: this.playerCount,
      roundNumber: this.roundNumber,
      maxRounds: MAX_MAJOR_ROUNDS,
      knifeHolderId: this.knifeHolderId,
      drawsThisRound: this.drawsThisRound,
      drawsPerRound: this.playerCount,
      wiresRevealed: this.wiresRevealed,
      totalWiresInGame: this.totalWiresInGame,
      outcome: this.outcome,
      phase: this.phase,
      seats: this.allSeats.map((s) => ({
        id: s.id,
        isHuman: s.isHuman,
        handCount: s.hand.length,
        announced: { ...s.announcedInfo },
      })),
      revealedLog: [...this.revealedLog],
    };
  }

  /** 仅真人可见：身份与手牌明细 */
  getHumanPrivateState() {
    if (!this.human) return null;
    const { realWires, realBombs } = BombGame.countRealWiresAndBombs(this.human.hand);
    return {
      id: this.human.id,
      role: this.human.role,
      hand: this.human.hand.map((c) => ({
        cardId: c.cardId,
        cardType: c.cardType,
      })),
      realWires,
      realBombs,
      announced: { ...this.human.announcedInfo },
    };
  }

  /** 宣告面板（仅宣称值） */
  getAnnouncementPanel() {
    return this.allSeats.map((s) => ({
      id: s.id,
      isHuman: s.isHuman,
      wires: s.announcedInfo.wires,
      bombs: s.announcedInfo.bombs,
    }));
  }

  /** 对局结束后揭秘全员身份 */
  getRolesRevealed() {
    return this.allSeats.map((s) => ({
      id: s.id,
      role: s.role,
      isHuman: s.isHuman,
    }));
  }

  /** 可抽目标列表（供 UI 渲染） */
  getDrawTargetsForHolder(holderId = this.knifeHolderId) {
    return this.allSeats
      .filter((s) => s.id !== holderId && s.hand.length > 0)
      .map((s) => ({
        id: s.id,
        handCount: s.hand.length,
        announced: { ...s.announcedInfo },
      }));
  }
}

// ---------------------------------------------------------------------------
// 前端 DOM 渲染与交互（浏览器）
// ---------------------------------------------------------------------------

const CARD_FACE_CLASS = {
  [CardType.WIRE]: 'playing-card__face--wire',
  [CardType.BOMB]: 'playing-card__face--bomb',
  [CardType.SAFE]: 'playing-card__face--safe',
};

function cardTypeLabel(cardType) {
  return {
    [CardType.WIRE]: t('wire'),
    [CardType.BOMB]: t('bomb'),
    [CardType.SAFE]: t('safe'),
  }[cardType] || cardType;
}

class BombGameUI {
  constructor() {
    this.game = GameState.getGame();
    this.uiLocked = false;
    this.npcTurnTimer = null;

    this.els = {};
  }

  refreshLanguage() {
    if (this.els.humanRoleBadge && this.game?.human) {
      this.renderHumanRole();
    } else if (this.els.humanRoleBadge) {
      this.els.humanRoleBadge.textContent = t('identity_hidden');
    }
    const nameEl = document.querySelector('.player0-panel__name');
    if (nameEl) nameEl.textContent = t('you_player');
    if (this.els.humanKnifeBadge) {
      this.els.humanKnifeBadge.textContent = t('your_knife');
    }
    if (this.els.drawHintText) {
      this.els.drawHintText.textContent = t('draw_hint');
    }
    this.refreshNpcPlayerNames();
    if (this.game?.human) {
      this.renderNpcAnnounceStatus();
      this.renderStatus();
      if (this.game.phase === GamePhase.AWAIT_ANNOUNCE) {
        this.setPhaseMessage(
          tf('phase_announce', { round: this.game.roundNumber }),
        );
      }
    } else if (this.els.statPhaseMessage) {
      this.els.statPhaseMessage.textContent = t('phase_wait');
    }
  }

  refreshNpcPlayerNames() {
    if (!this.game?.npcs) return;
    this.game.npcs.forEach((npc) => {
      const card = document.querySelector(`.npc-module[data-npc-id="${npc.id}"]`);
      const nameEl = card?.querySelector('.npc-module__name');
      if (nameEl) nameEl.textContent = formatPlayerName(npc.id);
    });
  }

  init() {
    if (typeof document === 'undefined') return;

    this.els = {
      langSelect: document.getElementById('lang-select'),
      startOverlay: document.getElementById('start-overlay'),
      startForm: document.getElementById('start-form'),
      playerCountSelect: document.getElementById('player-count-select'),
      gameApp: document.getElementById('game-app'),
      npcContainer: document.getElementById('npc-container'),
      npcTemplate: document.getElementById('npc-card-template'),
      humanHand: document.getElementById('human-hand'),
      humanCardTemplate: document.getElementById('human-card-template'),
      humanRoleBadge: document.getElementById('human-role-badge'),
      humanKnifeBadge: document.getElementById('human-knife-badge'),
      announcePanel: document.getElementById('announce-panel'),
      announceForm: document.getElementById('announce-form'),
      inputWires: document.getElementById('input-announce-wires'),
      inputBombs: document.getElementById('input-announce-bombs'),
      drawHint: document.getElementById('draw-hint'),
      drawHintText: document.getElementById('draw-hint-text'),
      roundOverlay: document.getElementById('round-overlay'),
      roundOverlayText: document.getElementById('round-overlay-text'),
      btnRoundContinue: document.getElementById('btn-round-continue'),
      endOverlay: document.getElementById('end-overlay'),
      endOutcomeText: document.getElementById('end-outcome-text'),
      endRolesList: document.getElementById('end-roles-list'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      tableCenterKnife: document.getElementById('table-center-knife'),
      statRoundCurrent: document.getElementById('stat-round-current'),
      statRoundMax: document.getElementById('stat-round-max'),
      statKnifeHolder: document.getElementById('stat-knife-holder'),
      statDrawsDone: document.getElementById('stat-draws-done'),
      statDrawsTotal: document.getElementById('stat-draws-total'),
      statWiresFound: document.getElementById('stat-wires-found'),
      statWiresTotal: document.getElementById('stat-wires-total'),
      statBombState: document.getElementById('stat-bomb-state'),
      statusBomb: document.getElementById('status-bomb'),
      statPhaseMessage: document.getElementById('stat-phase-message'),
    };

    this.els.startForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const count = parseInt(this.els.playerCountSelect.value, 10);
      this.startGame(count);
    });

    this.els.announceForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.submitHumanAnnouncement();
    });

    this.els.btnRoundContinue?.addEventListener('click', () => {
      this.continueAfterRoundOverlay();
    });

    this.els.btnPlayAgain?.addEventListener('click', () => {
      this.resetToStartScreen();
    });

    this.els.langSelect?.addEventListener('change', (e) => {
      updateLanguage(e.target.value);
    });

    if (this.els.langSelect) {
      this.els.langSelect.value = currentLang;
    }
    updateLanguage(currentLang);
  }

  startGame(playerCount) {
    this.game = new BombGame();
    GameState.game = this.game;
    this.uiLocked = false;

    this.game.initGame(playerCount);
    this.els.startOverlay.hidden = true;
    this.els.gameApp.hidden = false;
    this.els.endOverlay.hidden = true;
    this.els.endOverlay.classList.remove('is-black-win', 'is-red-win');
    this.els.roundOverlay.hidden = true;

    this.buildNpcContainer();
    this.renderHumanRole();
    this.renderAll();

    const knifeName = formatPlayerName(this.game.knifeHolderId);
    this.setPhaseMessage(tf('phase_first_knife', { name: knifeName }));

    this.game.startRound();
    this.refreshAnnounceInputs();
    this.showAnnouncePanel();
    this.renderNpcAnnounceStatus();
    this.renderStatus();
  }

  resetToStartScreen() {
    clearTimeout(this.npcTurnTimer);
    this.uiLocked = false;
    this.els.endOverlay.hidden = true;
    this.els.roundOverlay.hidden = true;
    this.els.gameApp.hidden = true;
    this.els.startOverlay.hidden = false;
    this.els.announcePanel.hidden = true;
    this.els.drawHint.hidden = true;
    this.game = new BombGame();
    GameState.game = this.game;
  }

  formatSeatName(id) {
    return formatPlayerName(id);
  }

  setPhaseMessage(text) {
    if (this.els.statPhaseMessage) this.els.statPhaseMessage.textContent = text;
  }

  buildNpcContainer() {
    const container = this.els.npcContainer;
    const tpl = this.els.npcTemplate;
    if (!container || !tpl) return;

    container.innerHTML = '';

    this.game.npcs.forEach((npc) => {
      const node = tpl.content.cloneNode(true);
      const card = node.querySelector('.npc-module');
      card.dataset.npcId = String(npc.id);
      card.querySelector('.npc-module__name').textContent = formatPlayerName(npc.id);
      container.appendChild(node);
    });

    container.querySelectorAll('.npc-module').forEach((el) => {
      el.querySelector('.npc-hand-row')?.addEventListener('click', (e) => this.onNpcHandClick(e));
    });
  }

  createCardFlipElement(cardIndex, { drawable = false, empty = false } = {}) {
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'card-flip';
    wrap.dataset.cardIndex = String(cardIndex);
    if (empty) wrap.classList.add('is-empty');
    if (drawable) wrap.classList.add('is-drawable');

    wrap.innerHTML = `
      <div class="card-flip__inner">
        <div class="card-flip__back playing-card--back"></div>
        <div class="card-flip__face playing-card__face--safe"></div>
      </div>
    `;
    wrap.setAttribute('aria-label', tf('card_back_n', { n: cardIndex + 1 }));
    return wrap;
  }

  renderNpcHands() {
    const pub = this.game.getPublicState();
    const canDraw =
      !this.uiLocked &&
      this.game.knifeHolderId === HUMAN_PLAYER_ID &&
      this.game.phase === GamePhase.DRAWING &&
      this.game.outcome === CampOutcome.ONGOING;

    for (const seat of pub.seats) {
      if (seat.isHuman) continue;
      const cardEl = document.querySelector(`.npc-module[data-npc-id="${seat.id}"]`);
      if (!cardEl) continue;

      const row = cardEl.querySelector('.npc-hand-row');
      if (!row) continue;

      row.innerHTML = '';
      const maxSlots = CARDS_PER_PLAYER;
      for (let i = 0; i < maxSlots; i += 1) {
        const isActive = i < seat.handCount;
        const flip = this.createCardFlipElement(i, {
          drawable: canDraw && isActive,
          empty: !isActive,
        });
        if (!isActive) flip.disabled = true;
        row.appendChild(flip);
      }

      cardEl.classList.toggle('has-knife', this.game.knifeHolderId === seat.id);
      const badge = cardEl.querySelector('.npc-module__knife');
      if (badge) badge.hidden = this.game.knifeHolderId !== seat.id;
    }
  }

  renderNpcAnnounceStatus() {
    const panel = this.game.getAnnouncementPanel();
    for (const entry of panel) {
      if (entry.isHuman) continue;
      const card = document.querySelector(`.npc-module[data-npc-id="${entry.id}"]`);
      if (!card) continue;
      const w = card.querySelector('.npc-ann-wires');
      const b = card.querySelector('.npc-ann-bombs');
      if (w) w.textContent = String(entry.wires);
      if (b) b.textContent = String(entry.bombs);
      const statusEl = card.querySelector('.npc-module__status');
      if (statusEl) {
        statusEl.textContent = formatNpcStatusLine(entry.wires, entry.bombs);
      }
    }
  }

  renderHumanHand() {
    const priv = this.game.getHumanPrivateState();
    const container = this.els.humanHand;
    const tpl = this.els.humanCardTemplate;
    if (!container || !priv) return;

    container.innerHTML = '';
    priv.hand.forEach((card) => {
      const node = tpl.content.cloneNode(true);
      const el = node.querySelector('.playing-card');
      if (card.cardType === CardType.WIRE) el.classList.add('playing-card--wire');
      if (card.cardType === CardType.BOMB) el.classList.add('playing-card--bomb');
      if (card.cardType === CardType.SAFE) el.classList.add('playing-card--safe');
      const label = node.querySelector('.playing-card__type');
      if (label) label.textContent = cardTypeLabel(card.cardType);
      container.appendChild(node);
    });
  }

  renderHumanRole() {
    const priv = this.game.getHumanPrivateState();
    const badge = this.els.humanRoleBadge;
    if (!priv || !badge) return;

    badge.classList.remove('role-badge--hidden', 'role-badge--red', 'role-badge--black');
    if (priv.role === Role.RED) {
      badge.textContent = t('role_red');
      badge.classList.add('role-badge--red');
    } else {
      badge.textContent = t('role_black');
      badge.classList.add('role-badge--black');
    }
  }

  renderStatus() {
    const pub = this.game.getPublicState();
    if (this.els.statRoundCurrent) {
      this.els.statRoundCurrent.textContent =
        pub.roundNumber > 0 ? String(pub.roundNumber) : '—';
    }
    if (this.els.statRoundMax) this.els.statRoundMax.textContent = String(pub.maxRounds);
    if (this.els.statKnifeHolder) {
      this.els.statKnifeHolder.textContent = this.formatSeatName(pub.knifeHolderId);
    }
    if (this.els.statDrawsDone) this.els.statDrawsDone.textContent = String(pub.drawsThisRound);
    if (this.els.statDrawsTotal) this.els.statDrawsTotal.textContent = String(pub.drawsPerRound);
    if (this.els.statWiresFound) this.els.statWiresFound.textContent = String(pub.wiresRevealed);
    if (this.els.statWiresTotal) this.els.statWiresTotal.textContent = String(pub.totalWiresInGame);

    const bombTriggered =
      pub.outcome === CampOutcome.BLACK_WIN &&
      this.game.lastDrawResult?.card?.cardType === CardType.BOMB;
    if (this.els.statBombState) {
      this.els.statBombState.textContent = bombTriggered
        ? t('bomb_triggered')
        : t('bomb_idle');
    }
    if (this.els.statusBomb) {
      this.els.statusBomb.classList.toggle('is-triggered', bombTriggered);
    }

    if (this.els.humanKnifeBadge) {
      this.els.humanKnifeBadge.hidden = pub.knifeHolderId !== HUMAN_PLAYER_ID;
    }
    if (this.els.tableCenterKnife) {
      this.els.tableCenterKnife.classList.toggle('is-active', pub.outcome === CampOutcome.ONGOING);
    }
  }

  renderAll() {
    this.renderStatus();
    this.renderNpcHands();
    this.renderNpcAnnounceStatus();
    this.renderHumanHand();
  }

  showAnnouncePanel() {
    this.els.announcePanel.hidden = false;
    this.els.drawHint.hidden = true;
    this.setPhaseMessage(
      tf('phase_announce', { round: this.game.roundNumber }),
    );
  }

  hideAnnouncePanel() {
    this.els.announcePanel.hidden = true;
  }

  refreshAnnounceInputs() {
    const priv = this.game.getHumanPrivateState();
    if (!priv) return;
    if (this.els.inputWires) this.els.inputWires.value = String(priv.realWires);
    if (this.els.inputBombs) this.els.inputBombs.value = String(priv.realBombs);
  }

  submitHumanAnnouncement() {
    if (this.uiLocked) return;
    const wires = parseInt(this.els.inputWires?.value ?? '0', 10);
    const bombs = parseInt(this.els.inputBombs?.value ?? '0', 10);
    try {
      const result = this.game.setHumanAnnouncement(wires, bombs);
      this.hideAnnouncePanel();
      this.renderNpcAnnounceStatus();
      this.renderAll();
      this.advanceDrawPhase(result);
    } catch (err) {
      this.setPhaseMessage(err.message);
    }
  }

  showDrawHintForHuman() {
    this.els.drawHint.hidden = false;
    if (this.els.drawHintText) {
      this.els.drawHintText.textContent = t('draw_hint');
    }
    this.setPhaseMessage(t('draw_hint_phase'));
  }

  hideDrawHint() {
    this.els.drawHint.hidden = true;
  }

  advanceDrawPhase(wrap) {
    if (!wrap) {
      wrap = {
        canPlayerDraw:
          this.game.knifeHolderId === HUMAN_PLAYER_ID &&
          this.game.phase === GamePhase.DRAWING,
        needsNpcTurn:
          this.game.knifeHolderId !== HUMAN_PLAYER_ID &&
          this.game.phase === GamePhase.DRAWING,
        public: this.game.getPublicState(),
      };
    }

    if (wrap.public?.outcome !== CampOutcome.ONGOING) {
      this.handleGameOver(wrap.rolesRevealed || this.game.getRolesRevealed());
      return;
    }

    if (wrap.canPlayerDraw) {
      this.uiLocked = false;
      this.showDrawHintForHuman();
      this.renderNpcHands();
      return;
    }

    if (wrap.needsNpcTurn) {
      this.hideDrawHint();
      this.scheduleNpcTurn();
    }
  }

  onNpcHandClick(event) {
    if (this.uiLocked) return;
    if (this.game.knifeHolderId !== HUMAN_PLAYER_ID) return;
    if (this.game.phase !== GamePhase.DRAWING) return;

    const flip = event.target.closest('.card-flip.is-drawable');
    if (!flip || flip.classList.contains('is-empty')) return;

    const npcCard = flip.closest('.npc-module');
    if (!npcCard) return;

    const targetId = parseInt(npcCard.dataset.npcId, 10);
    const cardIndex = parseInt(flip.dataset.cardIndex, 10);

    this.uiLocked = true;
    this.hideDrawHint();

    try {
      const wrap = this.game.playerDrawCard(targetId, cardIndex);
      this.playFlipOnElement(flip, wrap.draw.card.cardType);
      setTimeout(() => {
        this.renderAll();
        this.handlePostDraw(wrap);
      }, 720);
    } catch (err) {
      this.uiLocked = false;
      this.setPhaseMessage(err.message);
      this.renderNpcHands();
    }
  }

  scheduleNpcTurn() {
    clearTimeout(this.npcTurnTimer);
    const holderId = this.game.knifeHolderId;
    this.uiLocked = true;
    this.setPhaseMessage(tf('phase_npc_thinking', { id: holderId }));
    this.renderNpcHands();

    this.npcTurnTimer = setTimeout(() => {
      this.executeNpcTurn();
    }, 1500);
  }

  executeNpcTurn() {
    try {
      const wrap = this.game.npcTurn();
      if (wrap.skipped) {
        this.uiLocked = false;
        this.renderAll();
        this.handlePostDraw(wrap);
        return;
      }

      const { targetId, cardIndex, card, strategy } = wrap.draw;
      const flipEl = document.querySelector(
        `.npc-module[data-npc-id="${targetId}"] .card-flip[data-card-index="${cardIndex}"]`,
      );

      if (strategy) {
        this.setPhaseMessage(
          tf('phase_npc_draw', {
            holder: wrap.draw.holderId,
            target: formatPlayerName(targetId),
            strategy,
          }),
        );
      }

      if (flipEl) {
        this.playFlipOnElement(flipEl, card.cardType);
      }

      setTimeout(() => {
        this.renderAll();
        this.handlePostDraw(wrap);
      }, 720);
    } catch (err) {
      this.uiLocked = false;
      this.setPhaseMessage(err.message);
    }
  }

  playFlipOnElement(flipEl, cardType) {
    const face = flipEl.querySelector('.card-flip__face');
    if (face) {
      face.classList.remove(
        'playing-card__face--wire',
        'playing-card__face--bomb',
        'playing-card__face--safe',
      );
      const cls = CARD_FACE_CLASS[cardType];
      if (cls) face.classList.add(cls);
      const typeSpan = face.querySelector('.playing-card__type');
      if (typeSpan) typeSpan.textContent = cardTypeLabel(cardType);
    }
    flipEl.classList.remove('is-drawable');
    flipEl.classList.add('is-revealing', 'is-revealed');
    requestAnimationFrame(() => {
      flipEl.classList.add('flipped');
    });
  }

  handlePostDraw(wrap) {
    this.uiLocked = false;

    if (wrap.draw?.card) {
      const typeZh = cardTypeLabel(wrap.draw.card.cardType);
      const holder = this.formatSeatName(wrap.draw.holderId);
      const target = this.formatSeatName(wrap.draw.targetId);
      this.setPhaseMessage(
        tf('phase_draw_result', { holder, target, card: typeZh }),
      );
    }

    if (wrap.public?.outcome !== CampOutcome.ONGOING) {
      this.handleGameOver(wrap.rolesRevealed || this.game.getRolesRevealed());
      return;
    }

    const roundEnd = wrap.draw?.roundEnd || wrap.roundEnd;
    if (
      roundEnd?.roundEnded &&
      this.game.outcome === CampOutcome.ONGOING &&
      !roundEnd.finalSettlement
    ) {
      this.showRoundOverlay(roundEnd);
      return;
    }

    this.advanceDrawPhase(wrap);
  }

  showRoundOverlay(roundEndInfo) {
    this.hideDrawHint();
    this.uiLocked = true;

    let text = t('round_overlay_text');
    if (roundEndInfo.redistributed && roundEndInfo.nextMaxHand) {
      text = tf('round_overlay_text_next', { n: roundEndInfo.nextMaxHand });
    }
    if (this.els.roundOverlayText) this.els.roundOverlayText.textContent = text;
    if (this.els.roundOverlay) this.els.roundOverlay.hidden = false;
  }

  continueAfterRoundOverlay() {
    if (this.els.roundOverlay) this.els.roundOverlay.hidden = true;
    this.uiLocked = false;

    try {
      if (this.game.phase === GamePhase.AWAIT_NEXT_ROUND) {
        this.game.startRound();
        this.refreshAnnounceInputs();
        this.renderAll();
        this.renderNpcAnnounceStatus();
        this.showAnnouncePanel();
      }
    } catch (err) {
      this.setPhaseMessage(err.message);
    }
  }

  handleGameOver(rolesRevealed) {
    this.hideDrawHint();
    this.hideAnnouncePanel();
    this.uiLocked = true;

    const outcome = this.game.outcome;
    const overlay = this.els.endOverlay;
    const textEl = this.els.endOutcomeText;
    const list = this.els.endRolesList;

    overlay.classList.remove('is-black-win', 'is-red-win');

    const lastCard = this.game.lastDrawResult?.card?.cardType;
    const bombExploded = lastCard === CardType.BOMB;

    if (outcome === CampOutcome.RED_WIN) {
      overlay.classList.add('is-red-win');
      if (textEl) textEl.textContent = t('win_red');
    } else {
      overlay.classList.add('is-black-win');
      if (textEl) textEl.textContent = t('win_black');
    }

    if (list && rolesRevealed) {
      list.innerHTML = '';
      const roleZh = { [Role.RED]: t('role_red'), [Role.BLACK]: t('role_black') };
      rolesRevealed.forEach((r) => {
        const li = document.createElement('li');
        const name = r.isHuman ? t('you_player') : formatPlayerName(r.id);
        li.textContent = tf('role_reveal', {
          name,
          role: roleZh[r.role],
          code: r.role,
        });
        list.appendChild(li);
      });
    }

    overlay.hidden = false;
    this.renderAll();
  }
}

// ---------------------------------------------------------------------------
// 全局状态（可选：单例，便于页面直接引用）
// ---------------------------------------------------------------------------

const GameState = {
  game: null,

  createGame() {
    this.game = new BombGame();
    return this.game;
  },

  getGame() {
    if (!this.game) this.game = new BombGame();
    return this.game;
  },
};

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BombGame,
    Player,
    NPC,
    GameState,
    BombGameUI,
    i18n,
    currentLang,
    t,
    tf,
    updateLanguage,
    setLanguage,
    applyI18nToDocument,
    formatPlayerName,
    formatNpcStatusLine,
    Role,
    CardType,
    CampOutcome,
    GamePhase,
    MIN_PLAYERS,
    MAX_PLAYERS,
    CARDS_PER_PLAYER,
    MAX_MAJOR_ROUNDS,
    HUMAN_PLAYER_ID,
  };
}

if (typeof window !== 'undefined') {
  window.BombGame = BombGame;
  window.Player = Player;
  window.NPC = NPC;
  window.GameState = GameState;
  window.BombGameUI = BombGameUI;
  window.i18n = i18n;
  window.currentLang = currentLang;
  window.t = t;
  window.setLanguage = setLanguage;
  window.updateLanguage = updateLanguage;
  window.tf = tf;
  window.BombDefusalConstants = {
    Role,
    CardType,
    CampOutcome,
    GamePhase,
    MIN_PLAYERS,
    MAX_PLAYERS,
    CARDS_PER_PLAYER,
    MAX_MAJOR_ROUNDS,
    HUMAN_PLAYER_ID,
  };

  document.addEventListener('DOMContentLoaded', () => {
    const ui = new BombGameUI();
    window.BombGameApp = ui;
    ui.init();
  });
}
