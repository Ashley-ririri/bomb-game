"""
《拆炸弹》—— 纯单机策略卡牌桌游
本模块提供最基础的数据结构、身份分配与发牌逻辑。
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from enum import Enum
from typing import Dict, List, Optional, Union


# ---------------------------------------------------------------------------
# 枚举与常量
# ---------------------------------------------------------------------------

class Role(Enum):
    """玩家身份：好人 / 坏人（对他人保密直至游戏结束）。"""
    RED = "Red"      # 好人
    BLACK = "Black"  # 坏人


class CardType(Enum):
    """卡牌种类。"""
    WIRE = "Wire"   # 引线
    BOMB = "Bomb"   # 炸弹
    SAFE = "Safe"   # 安全牌


MIN_PLAYERS = 4
MAX_PLAYERS = 8
CARDS_PER_PLAYER = 5
MAX_MAJOR_ROUNDS = 4
HUMAN_PLAYER_ID = 0


class CampOutcome(Enum):
    """对局胜负（None 表示进行中）。"""
    ONGOING = "ongoing"
    RED_WIN = "red_win"      # 好人阵营胜
    BLACK_WIN = "black_win"  # 坏人阵营胜


# ---------------------------------------------------------------------------
# 卡牌
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Card:
    """
    单张卡牌。
    card_id 在整副牌中唯一，便于后续追踪、弃牌区统计等。
    """
    card_id: int
    card_type: CardType

    def __str__(self) -> str:
        return f"{self.card_type.value}#{self.card_id}"


# ---------------------------------------------------------------------------
# 玩家
# ---------------------------------------------------------------------------

class Player:
    """
    真人玩家（固定 id = 0）。
    属性：id, role, hand（当前手牌列表，元素为 Card）。
    """

    def __init__(self, player_id: int, role: Role) -> None:
        if player_id != HUMAN_PLAYER_ID:
            raise ValueError(
                f"Player 类仅用于真人，id 必须为 {HUMAN_PLAYER_ID}，收到 id={player_id}"
            )
        self.id = player_id
        self.role = role
        self.hand: List[Card] = []
        # 本轮对外宣告的引线 / 炸弹数量（可谎报）
        self.announced_info: Dict[str, int] = {"wires": 0, "bombs": 0}

    def __repr__(self) -> str:
        return (
            f"Player(id={self.id}, role={self.role.value}, "
            f"hand_size={len(self.hand)}, announced={self.announced_info})"
        )


class NPC:
    """
    电脑玩家（id > 0）。
    除与 Player 相同的基础属性外，还维护 announced_info：
    对外「报牌」时宣称自己手牌中的引线 / 炸弹数量（策略层后续填写）。
    """

    def __init__(self, player_id: int, role: Role) -> None:
        if player_id <= HUMAN_PLAYER_ID:
            raise ValueError(f"NPC 的 id 必须大于 {HUMAN_PLAYER_ID}，收到 id={player_id}")
        self.id = player_id
        self.role = role
        self.hand: List[Card] = []
        # 报牌字典：键为卡牌类型简称，值为 NPC 对外宣称的数量
        self.announced_info: Dict[str, int] = {"wires": 0, "bombs": 0}

    def __repr__(self) -> str:
        return (
            f"NPC(id={self.id}, role={self.role.value}, "
            f"hand_size={len(self.hand)}, announced={self.announced_info})"
        )


# 桌上任一席位在类型上的统称（不含身份对外暴露）
Seat = Union[Player, NPC]


# ---------------------------------------------------------------------------
# 游戏主控
# ---------------------------------------------------------------------------

class Game:
    """
    一局游戏的主控对象。
    - human: 真人 Player（id=0）
    - npcs: 所有 NPC 列表（id 从 1 到 player_count-1）
    - deck_remaining: 发牌后若有余牌可放此处（当前规则下应发完）
    """

    def __init__(self) -> None:
        self.player_count: int = 0
        self.human: Optional[Player] = None
        self.npcs: List[NPC] = []
        self.all_seats: List[Seat] = []
        self.deck_remaining: List[Card] = []
        self.round_number: int = 0       # 当前大轮（1–4，报牌阶段展示用）
        self.knife_holder_id: int = 0    # 当前持刀玩家 id
        self.draws_this_round: int = 0   # 本大轮已完成的抽牌次数
        self.total_wires_in_game: int = 0   # 本局引线总数（= 玩家人数）
        self.wires_revealed: int = 0     # 已被抽出并公开的引线数
        self.outcome: CampOutcome = CampOutcome.ONGOING
        self.revealed_log: List[str] = []  # 已公开抽牌记录（便于复盘）

    # ----- 身份与牌库数学 -----

    @staticmethod
    def _count_roles(player_count: int) -> tuple[int, int]:
        """
        根据总人数计算好人、坏人数量。
        双数：各占一半；单数：好人比坏人多 1。
        返回 (red_count, black_count)。
        """
        if player_count % 2 == 0:
            half = player_count // 2
            return half, half
        red_count = (player_count + 1) // 2
        black_count = player_count - red_count
        return red_count, black_count

    @staticmethod
    def _deck_composition(player_count: int) -> Dict[CardType, int]:
        """
        牌库构成：
        总牌数 = 人数 × 5
        引线 = 人数；炸弹 = 1；安全牌 = 总牌数 - 引线 - 炸弹
        """
        total_cards = player_count * CARDS_PER_PLAYER
        wire_count = player_count
        bomb_count = 1
        safe_count = total_cards - wire_count - bomb_count
        return {
            CardType.WIRE: wire_count,
            CardType.BOMB: bomb_count,
            CardType.SAFE: safe_count,
        }

    @staticmethod
    def _assign_roles_randomly(player_count: int) -> List[Role]:
        """
        生成身份池并洗牌，按座位顺序 0..n-1 分配。
        模拟「开局抽牌定身份」的随机过程。
        """
        red_count, black_count = Game._count_roles(player_count)
        role_pool: List[Role] = [Role.RED] * red_count + [Role.BLACK] * black_count
        random.shuffle(role_pool)
        return role_pool

    @staticmethod
    def _build_and_shuffle_deck(player_count: int) -> List[Card]:
        """按规则生成整副牌并洗牌。"""
        composition = Game._deck_composition(player_count)
        deck: List[Card] = []
        card_id = 0
        for card_type, count in composition.items():
            for _ in range(count):
                deck.append(Card(card_id=card_id, card_type=card_type))
                card_id += 1
        random.shuffle(deck)
        return deck

    @staticmethod
    def _deal_cards(
        seats: List[Seat],
        deck: List[Card],
        cards_each: int = CARDS_PER_PLAYER,
    ) -> List[Card]:
        """
        将 deck 中的牌按座位顺序均分，每人 cards_each 张。
        返回发牌后剩余的牌。
        """
        index = 0
        for seat in seats:
            for _ in range(cards_each):
                if index >= len(deck):
                    break
                seat.hand.append(deck[index])
                index += 1
        return deck[index:]

    def _reset_match_state(self) -> None:
        """新开一局前重置对局流转状态。"""
        self.round_number = 0
        self.knife_holder_id = HUMAN_PLAYER_ID
        self.draws_this_round = 0
        self.total_wires_in_game = 0
        self.wires_revealed = 0
        self.outcome = CampOutcome.ONGOING
        self.revealed_log = []

    def _seat_by_id(self, player_id: int) -> Seat:
        assert self.human is not None
        if player_id == HUMAN_PLAYER_ID:
            return self.human
        for npc in self.npcs:
            if npc.id == player_id:
                return npc
        raise ValueError(f"无效玩家 id: {player_id}")

    @staticmethod
    def _seat_display_name(player_id: int) -> str:
        if player_id == HUMAN_PLAYER_ID:
            return "你"
        return f"玩家 {player_id}"

    def _card_type_zh(self, card_type: CardType) -> str:
        return {
            CardType.WIRE: "引线",
            CardType.BOMB: "炸弹",
            CardType.SAFE: "安全牌",
        }[card_type]

    def _count_wires_in_all_hands(self) -> int:
        return sum(
            1
            for seat in self.all_seats
            for card in seat.hand
            if card.card_type == CardType.WIRE
        )

    # ----- 对外初始化入口 -----

    def init_game(self, player_count: int) -> None:
        """
        初始化一局游戏：
        1. 校验人数（4–8）
        2. 随机分配好人 / 坏人身份
        3. 创建真人 Player(0) 与 NPC(1..n-1)
        4. 生成牌库、洗牌、每人发 5 张

        身份与手牌内容在实现层保存在对象上，但规则上对其他玩家保密
        （后续 UI / AI 层应避免向真人泄露 NPC 的 role 与真实手牌）。
        """
        if not MIN_PLAYERS <= player_count <= MAX_PLAYERS:
            raise ValueError(
                f"玩家人数须在 {MIN_PLAYERS}–{MAX_PLAYERS} 之间，收到 {player_count}"
            )

        self.player_count = player_count
        self.total_wires_in_game = player_count
        self.wires_revealed = 0
        roles = self._assign_roles_randomly(player_count)

        # 真人固定 id=0
        self.human = Player(HUMAN_PLAYER_ID, roles[HUMAN_PLAYER_ID])

        # NPC：id 从 1 到 player_count-1
        self.npcs = [
            NPC(npc_id, roles[npc_id])
            for npc_id in range(1, player_count)
        ]

        # 座位顺序：0 号真人 + 其余 NPC（发牌顺序与此一致）
        self.all_seats = [self.human, *self.npcs]

        deck = self._build_and_shuffle_deck(player_count)
        self.deck_remaining = self._deal_cards(self.all_seats, deck)

        # 自检：牌应恰好发完，每人 5 张
        assert len(self.deck_remaining) == 0, "发牌后不应有余牌"
        for seat in self.all_seats:
            assert len(seat.hand) == CARDS_PER_PLAYER, (
                f"座位 {seat.id} 手牌数应为 {CARDS_PER_PLAYER}"
            )

    # ----- 便于调试的辅助方法（不涉及身份泄露给 UI 的约定） -----

    def deck_stats(self) -> Dict[str, int]:
        """返回本局牌库设计时的数量统计（与是否已发牌无关）。"""
        comp = self._deck_composition(self.player_count)
        return {
            "total": self.player_count * CARDS_PER_PLAYER,
            "wires": comp[CardType.WIRE],
            "bombs": comp[CardType.BOMB],
            "safes": comp[CardType.SAFE],
        }

    # ----- 心理战报牌阶段 -----

    @staticmethod
    def _count_real_wires_and_bombs(hand: List[Card]) -> tuple[int, int]:
        """统计手牌中真实的引线数与炸弹数（安全牌不计）。"""
        real_wires = sum(1 for c in hand if c.card_type == CardType.WIRE)
        real_bombs = sum(1 for c in hand if c.card_type == CardType.BOMB)
        return real_wires, real_bombs

    @staticmethod
    def _apply_announcement(seat: Seat, wires: int, bombs: int) -> None:
        """将宣告结果写入该座位的 announced_info。"""
        seat.announced_info["wires"] = wires
        seat.announced_info["bombs"] = bombs

    def _decide_black_npc_announcement(
        self, real_wires: int, real_bombs: int
    ) -> tuple[int, int]:
        """坏人 NPC 的报牌策略（概率矩阵，不暴露身份）。"""
        if real_bombs > 0:
            if random.random() < 0.70:
                # 诱雷策略：隐瞒炸弹，吹嘘引线多
                return real_wires + 2, 0
            # 空城计：说真话恐吓好人
            return 0, 1
        if random.random() < 0.60:
            # 藏线策略：宣称 0 引线
            return 0, 0
        # 佯装策略：引线如实，随机宣称 1 炸弹
        return real_wires, 1

    def _decide_red_npc_announcement(
        self, real_wires: int, real_bombs: int
    ) -> tuple[int, int]:
        """好人 NPC 的报牌策略（概率矩阵，不暴露身份）。"""
        if real_bombs > 0:
            if random.random() < 0.80:
                # 诚实警告
                return real_wires, 1
            # 舍身钓鱼：隐瞒炸弹，多报 1 引线
            return real_wires + 1, 0
        if random.random() < 0.90:
            # 绝对诚实
            return real_wires, 0
        # 战术干扰
        return max(0, real_wires - 1), 0

    def _decide_npc_announcement(self, npc: NPC) -> tuple[int, int]:
        """根据阵营与真实手牌，为单个 NPC 生成宣告数量。"""
        real_wires, real_bombs = self._count_real_wires_and_bombs(npc.hand)
        if npc.role == Role.BLACK:
            return self._decide_black_npc_announcement(real_wires, real_bombs)
        return self._decide_red_npc_announcement(real_wires, real_bombs)

    def _prompt_human_announcement(self) -> tuple[int, int]:
        """
        真人玩家在控制台输入本轮要宣告的引线数与炸弹数（允许谎报）。
        先展示其真实手牌统计，仅供本人决策，不会写入宣告面板之外的公开信息。
        """
        assert self.human is not None
        real_wires, real_bombs = self._count_real_wires_and_bombs(self.human.hand)
        print("\n--- 你的手牌（仅自己可见）---")
        print(f"  真实引线: {real_wires}  真实炸弹: {real_bombs}  "
              f"（共 {len(self.human.hand)} 张牌）")
        print("  你可以如实报牌，也可以撒谎误导他人。\n")

        while True:
            raw_wires = input("请输入你要向全场宣告的【引线】数量: ").strip()
            raw_bombs = input("请输入你要向全场宣告的【炸弹】数量: ").strip()
            try:
                wires = int(raw_wires)
                bombs = int(raw_bombs)
            except ValueError:
                print("请输入整数，请重试。\n")
                continue
            if wires < 0 or bombs < 0:
                print("数量不能为负数，请重试。\n")
                continue
            return wires, bombs

    def _print_announcement_panel(self) -> None:
        """
        打印本轮宣告面板：只展示各席位「宣称」的数量，不泄露身份与真实手牌。
        """
        assert self.human is not None
        width = 44
        print("\n" + "=" * width)
        title = f"  第 {self.round_number} 轮 · 全场宣告面板  "
        print(title.center(width))
        print("=" * width)
        print("  （以下均为玩家对外宣称，未必为真）\n")

        h = self.human.announced_info
        print(f"  【你 · 玩家 {self.human.id}】  引线: {h['wires']}  炸弹: {h['bombs']}")

        for npc in self.npcs:
            info = npc.announced_info
            print(
                f"  【玩家 {npc.id:>2}】  引线: {info['wires']:>2}  "
                f"炸弹: {info['bombs']:>2}"
            )

        print("\n" + "=" * width)

    def announce_phase(self) -> None:
        """
        心理战报牌阶段：每轮重新发牌后调用。
        所有席位依次完成宣告——NPC 由阵营概率矩阵决定，真人通过 input 输入。
        最后打印全场宣告面板（仅展示宣称值，增加悬疑感）。
        """
        if not self.all_seats or self.human is None:
            raise RuntimeError("请先调用 init_game() 完成发牌后再进入报牌阶段")

        self.round_number += 1

        # 1. 真人先报（或可按座位顺序；此处先处理真人再 NPC，最后统一展示面板）
        wires, bombs = self._prompt_human_announcement()
        self._apply_announcement(self.human, wires, bombs)

        # 2. NPC 依次报牌（逻辑在服务端完成，不打印其真实手牌与身份）
        for npc in self.npcs:
            nw, nb = self._decide_npc_announcement(npc)
            self._apply_announcement(npc, nw, nb)

        print("\n  其他玩家已完成报牌……")

        # 3. 宣告面板：玩家只能看到众人的宣称
        self._print_announcement_panel()

    def deal_round(self) -> None:
        """
        调试/重置用：用满副新牌重新发 5 张（正式流程请用 _redistribute_remaining）。
        """
        if not self.all_seats:
            raise RuntimeError("请先调用 init_game()")

        for seat in self.all_seats:
            seat.hand.clear()
            seat.announced_info["wires"] = 0
            seat.announced_info["bombs"] = 0

        deck = self._build_and_shuffle_deck(self.player_count)
        self.deck_remaining = self._deal_cards(self.all_seats, deck)
        assert len(self.deck_remaining) == 0

    # ----- 抽牌流转与持刀逻辑 -----

    def _max_hand_for_round(self, round_number: int) -> int:
        """第 round_number 大轮每人手牌上限（第 1 轮 5 张，此后每轮减 1）。"""
        return CARDS_PER_PLAYER - (round_number - 1)

    def _redistribute_remaining(self, max_hand: int) -> None:
        """
        收集全场剩余手牌，洗牌后按上限 max_hand 再均分给所有人。
        """
        pool: List[Card] = []
        for seat in self.all_seats:
            pool.extend(seat.hand)
            seat.hand.clear()

        random.shuffle(pool)
        self.deck_remaining = self._deal_cards(self.all_seats, pool, cards_each=max_hand)

        if self.deck_remaining:
            print(f"  [系统] 再分配后余牌 {len(self.deck_remaining)} 张（不应影响规则局）")

    def _assign_initial_knife(self) -> None:
        """第一大轮开始前，随机指定持刀人。"""
        self.knife_holder_id = random.randrange(self.player_count)
        name = self._seat_display_name(self.knife_holder_id)
        print(f"\n>>> 开局抽签：【{name}】获得本大轮首刀！")

    def _print_public_hand_counts(self) -> None:
        """打印全场手牌张数（不展示他人牌面）。"""
        assert self.human is not None
        print("\n--- 场上手牌张数 ---")
        print(f"  【你】 {len(self.human.hand)} 张")
        for npc in self.npcs:
            print(f"  【玩家 {npc.id}】 {len(npc.hand)} 张")

    def _print_human_hand_detail(self) -> None:
        """仅真人可见自己的手牌明细。"""
        assert self.human is not None
        if not self.human.hand:
            print("\n--- 你的手牌：无 ---")
            return
        print("\n--- 你的手牌（仅自己可见）---")
        for idx, card in enumerate(self.human.hand, start=1):
            print(f"  位置 {idx}: {self._card_type_zh(card.card_type)}")

    def _print_progress_banner(self) -> None:
        print(
            f"\n{'─' * 48}\n"
            f"  第 {self.round_number}/{MAX_MAJOR_ROUNDS} 大轮  |  "
            f"本轮回合 {self.draws_this_round}/{self.player_count}  |  "
            f"已找出引线 {self.wires_revealed}/{self.total_wires_in_game}\n"
            f"{'─' * 48}"
        )

    def _npc_draw_candidates_excluding_self(self, holder_id: int) -> List[Seat]:
        """可抽目标：有手牌且不是持刀者本人。"""
        return [s for s in self.all_seats if s.id != holder_id and s.hand]

    @staticmethod
    def _pick_random_from_candidates(
        candidates: List[Seat], strategy: str
    ) -> tuple[int, str]:
        target = random.choice(candidates)
        return target.id, strategy

    def _red_npc_choose_draw_target(self, holder: NPC) -> tuple[int, str]:
        """
        好人 NPC 持刀（后台按阵营决策，不向玩家暴露身份）：
        - 绝对避开宣告有炸弹的玩家；
        - 80% 抽「宣告引线最多且炸弹为 0」者；20% 在其余可抽目标中随机。
        """
        others = self._npc_draw_candidates_excluding_self(holder.id)
        if not others:
            raise RuntimeError("没有可抽取的目标")

        # 绝对避开 announced bombs > 0
        safe_pool = [s for s in others if s.announced_info["bombs"] == 0]
        if not safe_pool:
            # 极端情况：全员宣称有炸弹，仍不抽宣称有炸弹者，退化为抽「炸弹宣告为 0」
            # 的空集时只能在非己玩家中随机（理论上不应出现）
            return self._pick_random_from_candidates(others, "无安全目标·被迫随机")

        pool = safe_pool
        max_wires = max(s.announced_info["wires"] for s in pool)
        priority = [
            s for s in pool
            if s.announced_info["wires"] == max_wires and s.announced_info["bombs"] == 0
        ]

        if priority and random.random() < 0.80:
            return self._pick_random_from_candidates(
                priority,
                f"集火高引线（宣告 {max_wires} 根·无炸弹）",
            )
        return self._pick_random_from_candidates(
            pool, "随机佯攻（已避开炸弹宣告者）"
        )

    def _black_npc_choose_draw_target(self, holder: NPC) -> tuple[int, str]:
        """
        坏人 NPC 持刀（后台按阵营决策，不向玩家暴露身份）：
        - 炸弹在自己手里：70% 抽宣告引线最少者，30% 随机；
        - 炸弹在别人手里：优先抽宣称有炸弹者，否则抽宣告引线最多者。
        """
        others = self._npc_draw_candidates_excluding_self(holder.id)
        if not others:
            raise RuntimeError("没有可抽取的目标")

        _, real_bombs = self._count_real_wires_and_bombs(holder.hand)

        if real_bombs > 0:
            if random.random() < 0.70:
                min_wires = min(s.announced_info["wires"] for s in others)
                low_wire = [
                    s for s in others if s.announced_info["wires"] == min_wires
                ]
                return self._pick_random_from_candidates(
                    low_wire,
                    f"浪费轮次·低引线目标（宣告 {min_wires} 根）",
                )
            return self._pick_random_from_candidates(others, "藏弹佯动·随机")

        bomb_announcers = [s for s in others if s.announced_info["bombs"] > 0]
        if bomb_announcers:
            return self._pick_random_from_candidates(
                bomb_announcers, "诱爆·锁定宣称持弹者"
            )

        max_wires = max(s.announced_info["wires"] for s in others)
        high_wire = [
            s for s in others if s.announced_info["wires"] == max_wires
        ]
        return self._pick_random_from_candidates(
            high_wire,
            f"碰运气·高引线目标（宣告 {max_wires} 根）",
        )

    def _npc_choose_draw_target(self, holder_id: int) -> tuple[int, str]:
        """
        NPC 持刀选目标：根据持刀者真实阵营在后台分支决策（不暴露身份）。
        返回 (目标 id, 中性策略说明供控制台日志)。
        """
        holder = self._seat_by_id(holder_id)
        if not isinstance(holder, NPC):
            raise TypeError("持刀者不是 NPC，应走真人抽牌流程")
        if holder.role == Role.RED:
            return self._red_npc_choose_draw_target(holder)
        return self._black_npc_choose_draw_target(holder)

    def _prompt_human_draw(self, holder_id: int) -> tuple[int, int]:
        """真人持刀：选择目标玩家 id 与手牌位置（1 起算）。"""
        assert holder_id == HUMAN_PLAYER_ID
        self._print_public_hand_counts()
        self._print_human_hand_detail()
        print("\n>>> 你持有【刀】！必须从他人体内抽 1 张未公开的牌。")
        print("可抽对象（需有手牌且不能是自己）：")
        for seat in self.all_seats:
            if seat.id == holder_id or not seat.hand:
                continue
            label = self._seat_display_name(seat.id)
            print(f"  玩家 {seat.id}（{label}）— {len(seat.hand)} 张背牌")

        while True:
            raw_target = input("\n请输入要抽的玩家编号: ").strip()
            try:
                target_id = int(raw_target)
            except ValueError:
                print("请输入有效整数。")
                continue
            if target_id == holder_id:
                print("不能抽自己，请重选。")
                continue
            try:
                target = self._seat_by_id(target_id)
            except ValueError:
                print(f"无效玩家编号（0–{self.player_count - 1}）。")
                continue
            if not target.hand:
                print("该玩家已无手牌，请换目标。")
                continue
            break

        while True:
            raw_slot = input(
                f"请输入从【{self._seat_display_name(target_id)}】"
                f"抽取的牌位（1–{len(target.hand)}）: "
            ).strip()
            try:
                slot = int(raw_slot)
            except ValueError:
                print("请输入有效整数。")
                continue
            if 1 <= slot <= len(target.hand):
                return target_id, slot - 1
            print(f"牌位须在 1 到 {len(target.hand)} 之间。")

    def _resolve_draw(
        self, holder_id: int, target_id: int, card_index: int
    ) -> None:
        """执行一次抽牌：公开、移牌、流转刀、更新胜负相关计数。"""
        holder_name = self._seat_display_name(holder_id)
        target_name = self._seat_display_name(target_id)
        target = self._seat_by_id(target_id)
        if not target.hand:
            raise RuntimeError(f"{target_name} 无牌可抽")
        if card_index < 0 or card_index >= len(target.hand):
            raise ValueError("牌位索引越界")

        drawn = target.hand.pop(card_index)
        type_zh = self._card_type_zh(drawn.card_type)

        print(
            f"\n  ★ 抽牌结果：{holder_name} 从 {target_name} 处抽出 → "
            f"【{type_zh}】（全场公开）"
        )
        log_line = (
            f"R{self.round_number} #{self.draws_this_round + 1}: "
            f"P{holder_id}→P{target_id} = {type_zh}"
        )
        self.revealed_log.append(log_line)

        if drawn.card_type == CardType.WIRE:
            self.wires_revealed += 1
            print(
                f"  → 引线进度：{self.wires_revealed} / "
                f"{self.total_wires_in_game}"
            )
        elif drawn.card_type == CardType.BOMB:
            print("\n  💥 炸弹被触发！对局立即结束。")
            self.outcome = CampOutcome.BLACK_WIN
            return

        if self.wires_revealed >= self.total_wires_in_game:
            print("\n  ✓ 场上所有引线均已找出！好人阵营胜利！")
            self.outcome = CampOutcome.RED_WIN
            return

        self.knife_holder_id = target_id
        self.draws_this_round += 1
        next_name = self._seat_display_name(self.knife_holder_id)
        print(f"  → 【刀】交给 {next_name}（被抽者持刀）")

    def _npc_perform_draw(self, holder_id: int) -> None:
        """NPC 持刀完成一次抽取。"""
        target_id, strategy = self._npc_choose_draw_target(holder_id)
        target = self._seat_by_id(target_id)
        card_index = random.randrange(len(target.hand))
        holder_name = self._seat_display_name(holder_id)
        target_name = self._seat_display_name(target_id)
        print(
            f"\n>>> 【{holder_name}】持刀出击（{strategy}）→ 锁定 {target_name}，"
            f"随机抽取第 {card_index + 1} 张背牌"
        )
        self._resolve_draw(holder_id, target_id, card_index)

    def _human_perform_draw(self) -> None:
        target_id, card_index = self._prompt_human_draw(self.knife_holder_id)
        self._resolve_draw(self.knife_holder_id, target_id, card_index)

    def _perform_one_draw_turn(self) -> None:
        """本回合一次抽牌（根据持刀者为人或 NPC 分支）。"""
        if self.outcome != CampOutcome.ONGOING:
            return

        holder_id = self.knife_holder_id
        holder_name = self._seat_display_name(holder_id)
        self._print_progress_banner()
        print(f"\n>>> 当前持刀：【{holder_name}】")

        others_with_cards = [
            s for s in self.all_seats if s.id != holder_id and s.hand
        ]
        if not others_with_cards:
            print("  [系统] 场上已无可抽目标，提前结束本大轮抽牌。")
            self.draws_this_round = self.player_count
            return

        if holder_id == HUMAN_PLAYER_ID:
            self._human_perform_draw()
        else:
            self._npc_perform_draw(holder_id)

    def _final_settlement_after_round_four(self) -> None:
        """
        第四大轮抽牌结束后清算：若仍有引线藏在手牌中，坏人胜；否则好人胜。
        """
        hidden_wires = self._count_wires_in_all_hands()
        print("\n" + "=" * 48)
        print("  最终清算 · 第四大轮结束")
        print("=" * 48)
        print(f"  手牌中未抽出的引线：{hidden_wires} 张")
        print(f"  本场已公开引线：{self.wires_revealed} / {self.total_wires_in_game}")

        if self.outcome != CampOutcome.ONGOING:
            return
        if hidden_wires > 0:
            print("\n  仍有引线未被找出 → 坏人阵营胜利！")
            self.outcome = CampOutcome.BLACK_WIN
        else:
            print("\n  所有引线均已清除 → 好人阵营胜利！")
            self.outcome = CampOutcome.RED_WIN

    def _end_major_round(self) -> None:
        """一大轮抽满人数后：判定是否进入下一轮或最终清算。"""
        print(
            f"\n>>> 第 {self.round_number} 大轮抽牌阶段结束 "
            f"（共 {self.draws_this_round} 次）"
        )
        self.draws_this_round = 0

        if self.outcome != CampOutcome.ONGOING:
            return

        if self.round_number >= MAX_MAJOR_ROUNDS:
            self._final_settlement_after_round_four()
            return

        next_max = self._max_hand_for_round(self.round_number + 1)
        print(
            f"\n>>> 收集剩余手牌，洗牌后进入第 {self.round_number + 1} 大轮 "
            f"（每人上限 {next_max} 张）……"
        )
        self._redistribute_remaining(next_max)
        self._print_public_hand_counts()
        self.announce_phase()

    def _print_game_result(self) -> None:
        """打印结局与身份揭秘。"""
        assert self.human is not None
        print("\n" + "=" * 48)
        if self.outcome == CampOutcome.RED_WIN:
            print("  🎉 结局：好人阵营（Red）胜利！")
        elif self.outcome == CampOutcome.BLACK_WIN:
            print("  💀 结局：坏人阵营（Black）胜利！")
        else:
            print("  结局未定（异常状态）")
        print("=" * 48)

        role_zh = {"Red": "好人", "Black": "坏人"}
        print("\n--- 身份揭秘 ---")
        print(
            f"  【你】 玩家 0 → {role_zh[self.human.role.value]} "
            f"（{self.human.role.value}）"
        )
        for npc in self.npcs:
            print(
                f"  【玩家 {npc.id}】 → {role_zh[npc.role.value]} "
                f"（{npc.role.value}）"
            )

        if self.revealed_log:
            print("\n--- 本局抽牌记录 ---")
            for line in self.revealed_log:
                print(f"  {line}")

    def play_game(self, player_count: Optional[int] = None) -> None:
        """
        控制台完整主循环：初始化 → 最多 4 大轮（报牌 + 抽牌）→ 胜负结算。
        """
        if player_count is None:
            print("=" * 48)
            print("       《拆炸弹》· 纯单机策略卡牌")
            print("=" * 48)
            print(f"玩家人数范围：{MIN_PLAYERS}–{MAX_PLAYERS}（含你本人）")
            while True:
                raw = input("请输入本局人数: ").strip()
                try:
                    player_count = int(raw)
                except ValueError:
                    print("请输入整数。")
                    continue
                if MIN_PLAYERS <= player_count <= MAX_PLAYERS:
                    break
                print(f"人数须在 {MIN_PLAYERS}–{MAX_PLAYERS} 之间。")

        assert player_count is not None
        self._reset_match_state()
        self.init_game(player_count)

        assert self.human is not None
        role_label = "好人" if self.human.role == Role.RED else "坏人"
        print(f"\n开局完成：{player_count} 人局")
        print(f"牌库构成：{self.deck_stats()}")
        print(f"\n>>> 你的秘密身份：【{role_label}】（{self.human.role.value}）")
        print("    目标：好人找出全部引线；坏人隐藏引线或引爆炸弹。\n")

        self._assign_initial_knife()
        self._print_public_hand_counts()
        self._print_human_hand_detail()
        self.announce_phase()

        while self.outcome == CampOutcome.ONGOING:
            while (
                self.draws_this_round < self.player_count
                and self.outcome == CampOutcome.ONGOING
            ):
                self._perform_one_draw_turn()

            if self.outcome != CampOutcome.ONGOING:
                break

            self._end_major_round()

        self._print_game_result()


# ---------------------------------------------------------------------------
# 本地快速验证（直接运行本文件时执行）
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    Game().play_game()
