"""Galaxy World Constellation and 4 Creative Sector Mission Topologies.

Visual maps use rich branching constellation/circuit webs (`edges`) with distinct
spatial silhouettes per sector, while gameplay unlock order (`is_world_eligible`,
`compute_world_mission_states`, and `route_edges`) stays strictly step-by-step
(1 -> 2 -> ... -> 11) and boss-gated between worlds.
"""

from __future__ import annotations

from typing import Any

# ---------------------------------------------------------------------------
# 1. Galaxy Constellation Topology (10 Worlds — Twin-Wing Star Atlas)
# ---------------------------------------------------------------------------

WORLD_TOPOLOGY: dict[int, dict[str, Any]] = {
    1: {
        "x": 10,
        "y": 50,
        "wing": "origin",
        "wing_label_ru": "Орбита старта",
        "prereqs_all": [],
        "prereqs_any": [],
        "unlock_rule_ru": "Стартовый сектор — открыт сразу после регистрации.",
    },
    2: {
        "x": 28,
        "y": 22,
        "wing": "data",
        "wing_label_ru": "Ветвь данных",
        "prereqs_all": [1],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Boot Protocol».",
    },
    3: {
        "x": 28,
        "y": 78,
        "wing": "logic",
        "wing_label_ru": "Ветвь логики",
        "prereqs_all": [2],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Syntax City».",
    },
    4: {
        "x": 49,
        "y": 15,
        "wing": "data",
        "wing_label_ru": "Ветвь автоматизации",
        "prereqs_all": [3],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Logic Forest».",
    },
    5: {
        "x": 46,
        "y": 48,
        "wing": "core",
        "wing_label_ru": "Архитектурный узел",
        "prereqs_all": [4],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Loop Station».",
    },
    6: {
        "x": 50,
        "y": 85,
        "wing": "data",
        "wing_label_ru": "Архипелаг структур",
        "prereqs_all": [5],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Function Forge».",
    },
    7: {
        "x": 70,
        "y": 21,
        "wing": "core",
        "wing_label_ru": "Глубинный узел",
        "prereqs_all": [6],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Array Archipelago».",
    },
    8: {
        "x": 68,
        "y": 53,
        "wing": "systems",
        "wing_label_ru": "Ветвь диагностики",
        "prereqs_all": [7],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Data Vault».",
    },
    9: {
        "x": 71,
        "y": 83,
        "wing": "systems",
        "wing_label_ru": "Пики алгоритмов",
        "prereqs_all": [8],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Debug Depths».",
    },
    10: {
        "x": 89,
        "y": 50,
        "wing": "nexus",
        "wing_label_ru": "Финальное ядро",
        "prereqs_all": [9],
        "prereqs_any": [],
        "unlock_rule_ru": "Победите босса предыдущего сектора «Algorithm Peaks».",
    },
}

# Rich galactic constellation web edges for the visual star map
WORLD_EDGES: list[tuple[int, int]] = [
    # Origin twin-wing launch
    (1, 2), (1, 3), (1, 5),
    # Upper Data wing
    (2, 4), (2, 5), (4, 7), (4, 5),
    # Lower Logic wing
    (3, 5), (3, 6), (6, 9), (6, 5),
    # Core relays & cross-sector bridges
    (5, 7), (5, 8), (5, 9),
    # Outer convergence into Nexus Core
    (7, 8), (8, 9), (7, 10), (8, 10), (9, 10),
]

# Strict step-by-step progression vector overlay
WORLD_ROUTE_EDGES: list[tuple[int, int]] = [(i, i + 1) for i in range(1, 10)]


def is_world_eligible(
    order_index: int,
    defeated_world_orders: set[int],
    player_level: int = 1,
    required_level: int = 1,
) -> bool:
    """Strict sequential world progression: World 1 is open; World N opens only after World N-1 boss."""
    if order_index <= 1:
        return True
    return (order_index - 1) in defeated_world_orders


# ---------------------------------------------------------------------------
# 2. Four Creative Spatial Sector Map Topologies (11 Missions each)
# ---------------------------------------------------------------------------

def _seq_edges() -> list[tuple[int, int]]:
    return [(i, i + 1) for i in range(1, 11)]


SECTOR_TOPOLOGIES: dict[str, dict[str, Any]] = {
    "twin-helix": {
        "name_ru": "Двойная спираль",
        "min_completed_for_boss": 10,
        "boss_gate_any": [10],
        "nodes": {
            1: {"x": 9, "y": 50, "lane": "core", "role": "entry", "prereqs": []},
            2: {"x": 24, "y": 21, "lane": "alpha", "role": "branch", "prereqs": [1]},
            3: {"x": 24, "y": 79, "lane": "beta", "role": "branch", "prereqs": [2]},
            4: {"x": 41, "y": 16, "lane": "alpha", "role": "branch", "prereqs": [3]},
            5: {"x": 41, "y": 84, "lane": "beta", "role": "branch", "prereqs": [4]},
            6: {"x": 48, "y": 50, "lane": "core", "role": "forge", "prereqs": [5]},
            7: {"x": 63, "y": 20, "lane": "alpha", "role": "branch", "prereqs": [6]},
            8: {"x": 63, "y": 80, "lane": "beta", "role": "branch", "prereqs": [7]},
            9: {"x": 78, "y": 30, "lane": "alpha", "role": "gate", "prereqs": [8]},
            10: {"x": 78, "y": 70, "lane": "beta", "role": "gate", "prereqs": [9]},
            11: {"x": 92, "y": 50, "lane": "boss", "role": "boss", "prereqs": [10]},
        },
        "edges": [
            (1, 2), (1, 3),
            (2, 4), (3, 5), (2, 6), (3, 6), (2, 3),
            (4, 6), (5, 6), (4, 7), (5, 8),
            (6, 7), (6, 8), (6, 11),
            (7, 9), (8, 10), (7, 8), (9, 10),
            (9, 11), (10, 11),
        ],
        "route_edges": _seq_edges(),
    },
    "delta-reactor": {
        "name_ru": "Реакторная дельта",
        "min_completed_for_boss": 10,
        "boss_gate_any": [10],
        "nodes": {
            1: {"x": 9, "y": 50, "lane": "core", "role": "entry", "prereqs": []},
            2: {"x": 26, "y": 25, "lane": "alpha", "role": "branch", "prereqs": [1]},
            3: {"x": 26, "y": 75, "lane": "beta", "role": "branch", "prereqs": [2]},
            4: {"x": 45, "y": 15, "lane": "alpha", "role": "branch", "prereqs": [3]},
            5: {"x": 46, "y": 50, "lane": "core", "role": "forge", "prereqs": [4]},
            6: {"x": 45, "y": 85, "lane": "beta", "role": "branch", "prereqs": [5]},
            7: {"x": 64, "y": 22, "lane": "alpha", "role": "branch", "prereqs": [6]},
            8: {"x": 64, "y": 78, "lane": "beta", "role": "branch", "prereqs": [7]},
            9: {"x": 79, "y": 32, "lane": "alpha", "role": "gate", "prereqs": [8]},
            10: {"x": 79, "y": 68, "lane": "beta", "role": "gate", "prereqs": [9]},
            11: {"x": 92, "y": 50, "lane": "boss", "role": "boss", "prereqs": [10]},
        },
        "edges": [
            (1, 2), (1, 3), (1, 5),
            (2, 4), (3, 6), (2, 5), (3, 5),
            (4, 5), (6, 5), (4, 7), (6, 8),
            (5, 7), (5, 8), (5, 9), (5, 10),
            (7, 9), (8, 10), (9, 10),
            (9, 11), (10, 11),
        ],
        "route_edges": _seq_edges(),
    },
    "orbital-ring": {
        "name_ru": "Орбитальное кольцо",
        "min_completed_for_boss": 10,
        "boss_gate_any": [10],
        "nodes": {
            1: {"x": 9, "y": 50, "lane": "core", "role": "entry", "prereqs": []},
            2: {"x": 27, "y": 22, "lane": "alpha", "role": "branch", "prereqs": [1]},
            3: {"x": 27, "y": 78, "lane": "beta", "role": "branch", "prereqs": [2]},
            4: {"x": 46, "y": 14, "lane": "alpha", "role": "branch", "prereqs": [3]},
            5: {"x": 46, "y": 86, "lane": "beta", "role": "branch", "prereqs": [4]},
            6: {"x": 46, "y": 50, "lane": "core", "role": "forge", "prereqs": [5]},
            7: {"x": 63, "y": 22, "lane": "alpha", "role": "branch", "prereqs": [6]},
            8: {"x": 63, "y": 78, "lane": "beta", "role": "branch", "prereqs": [7]},
            9: {"x": 79, "y": 31, "lane": "alpha", "role": "gate", "prereqs": [8]},
            10: {"x": 79, "y": 69, "lane": "beta", "role": "gate", "prereqs": [9]},
            11: {"x": 92, "y": 50, "lane": "boss", "role": "boss", "prereqs": [10]},
        },
        "edges": [
            (1, 2), (1, 3),
            # Outer planetary ring
            (2, 4), (4, 7), (7, 9), (9, 11), (11, 10), (10, 8), (8, 5), (5, 3),
            # Spokes into central orbital hub (6)
            (2, 6), (3, 6), (4, 6), (5, 6), (7, 6), (8, 6), (9, 6), (10, 6),
        ],
        "route_edges": _seq_edges(),
    },
    "constellation-web": {
        "name_ru": "Нейронная сеть",
        "min_completed_for_boss": 10,
        "boss_gate_any": [10],
        "nodes": {
            1: {"x": 9, "y": 52, "lane": "core", "role": "entry", "prereqs": []},
            2: {"x": 25, "y": 21, "lane": "alpha", "role": "branch", "prereqs": [1]},
            3: {"x": 26, "y": 77, "lane": "beta", "role": "branch", "prereqs": [2]},
            4: {"x": 43, "y": 17, "lane": "alpha", "role": "branch", "prereqs": [3]},
            5: {"x": 41, "y": 50, "lane": "core", "role": "forge", "prereqs": [4]},
            6: {"x": 45, "y": 83, "lane": "beta", "role": "branch", "prereqs": [5]},
            7: {"x": 62, "y": 22, "lane": "alpha", "role": "branch", "prereqs": [6]},
            8: {"x": 60, "y": 55, "lane": "core", "role": "forge", "prereqs": [7]},
            9: {"x": 78, "y": 29, "lane": "alpha", "role": "gate", "prereqs": [8]},
            10: {"x": 76, "y": 76, "lane": "beta", "role": "gate", "prereqs": [9]},
            11: {"x": 92, "y": 50, "lane": "boss", "role": "boss", "prereqs": [10]},
        },
        "edges": [
            (1, 2), (1, 3), (1, 5),
            (2, 4), (2, 5), (3, 5), (3, 6),
            (4, 7), (4, 5), (5, 6), (5, 7), (5, 8),
            (6, 8), (6, 10), (7, 8), (7, 9),
            (8, 9), (8, 10), (8, 11),
            (9, 11), (10, 11),
        ],
        "route_edges": _seq_edges(),
    },
}

WORLD_SECTOR_TOPOLOGY_MAP: dict[int, str] = {
    1: "twin-helix",
    2: "delta-reactor",
    3: "orbital-ring",
    4: "constellation-web",
    5: "twin-helix",
    6: "delta-reactor",
    7: "orbital-ring",
    8: "constellation-web",
    9: "twin-helix",
    10: "delta-reactor",
}

WORLD_QUIZZES: dict[int, list[dict[str, Any]]] = {}


def get_sector_topology(world_order: int) -> tuple[str, dict[str, Any]]:
    key = WORLD_SECTOR_TOPOLOGY_MAP.get(world_order, "twin-helix")
    return key, SECTOR_TOPOLOGIES[key]


def get_world_quizzes(world_order: int, public_only: bool = True) -> list[dict[str, Any]]:
    return []


def find_world_quiz(world_order: int, quiz_slug: str) -> dict[str, Any] | None:
    return None


def evaluate_quiz_answer(quiz: dict[str, Any], answer: Any) -> tuple[bool, str]:
    return False, "Шифро-узлы отключены."


def compute_world_mission_states(
    world_order: int,
    levels_rows: list[Any],
    progress_by_level_id: dict[int, dict[str, Any]],
    solved_quiz_slugs: set[str],
    world_unlocked: bool,
) -> dict[str, Any]:
    """Compute strict step-by-step unlock status (1 -> 2 -> ... -> 11) with creative constellation visuals."""
    topo_key, topo = get_sector_topology(world_order)
    nodes_meta = topo["nodes"]

    completed_orders: set[int] = set()
    for lvl in levels_rows:
        order_idx = lvl["order_index"]
        p = progress_by_level_id.get(lvl["id"])
        if p and p["status"] == "completed":
            completed_orders.add(order_idx)

    min_for_boss = topo.get("min_completed_for_boss", 10)
    gate_candidates = topo.get("boss_gate_any", [10])

    effective_status_by_order: dict[int, str] = {}
    for lvl in levels_rows:
        order_idx = lvl["order_index"]
        p = progress_by_level_id.get(lvl["id"])
        if p and p["status"] == "completed":
            effective_status_by_order[order_idx] = "completed"
            continue

        if not world_unlocked:
            effective_status_by_order[order_idx] = "locked"
            continue

        if order_idx == 1:
            effective_status_by_order[order_idx] = "unlocked"
            continue

        if lvl["is_boss"]:
            prev_done = (order_idx - 1) in completed_orders
            count_ok = len(completed_orders) >= min_for_boss
            effective_status_by_order[order_idx] = "unlocked" if (prev_done and count_ok) else "locked"
        else:
            effective_status_by_order[order_idx] = (
                "unlocked" if (order_idx - 1) in completed_orders else "locked"
            )

    return {
        "topology_key": topo_key,
        "topology_name_ru": topo["name_ru"],
        "min_completed_for_boss": min_for_boss,
        "boss_gate_any": gate_candidates,
        "completed_count": len(completed_orders),
        "nodes_meta": nodes_meta,
        "edges": topo["edges"],
        "route_edges": topo.get("route_edges", _seq_edges()),
        "status_by_order": effective_status_by_order,
        "quizzes": [],
        "bridge_unlocked_orders": [],
    }
