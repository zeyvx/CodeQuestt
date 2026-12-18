"""Unit tests for sequential Galaxy World progression, Sector Mission paths, and quiz removal."""

from app.services.world_graph import (
    SECTOR_TOPOLOGIES,
    WORLD_EDGES,
    WORLD_QUIZZES,
    WORLD_ROUTE_EDGES,
    WORLD_TOPOLOGY,
    compute_world_mission_states,
    get_sector_topology,
    get_world_quizzes,
    is_world_eligible,
)


def test_galaxy_constellation_is_sequential_and_boss_gated():
    assert len(WORLD_TOPOLOGY) == 10
    assert len(WORLD_EDGES) >= 15
    assert WORLD_ROUTE_EDGES == [(i, i + 1) for i in range(1, 10)]

    # Initially only World 1 is open regardless of player_level
    assert [
        o for o in range(1, 11) if is_world_eligible(o, set(), player_level=50, required_level=1)
    ] == [1]

    # Defeating World 1 opens ONLY World 2 (never World 3)
    assert [
        o for o in range(1, 11) if is_world_eligible(o, {1}, player_level=1, required_level=99)
    ] == [1, 2]

    # World 10 requires World 9 boss defeated (no level bypass)
    assert is_world_eligible(10, {1, 2, 3, 4, 5, 6, 7, 8}, player_level=99, required_level=1) is False
    assert is_world_eligible(10, {9}, player_level=1, required_level=99) is True


def test_sector_topologies_unlock_strictly_sequentially():
    assert len(SECTOR_TOPOLOGIES) == 4
    expected_route = [(i, i + 1) for i in range(1, 11)]

    for world_order in range(1, 11):
        key, topo = get_sector_topology(world_order)
        assert key in SECTOR_TOPOLOGIES
        assert set(topo["nodes"].keys()) == set(range(1, 12))
        assert len(topo["edges"]) >= 16
        assert topo["route_edges"] == expected_route

        fake_levels = [
            {"id": i, "order_index": i, "is_boss": i == 11}
            for i in range(1, 12)
        ]

        # Completing Mission 1 unlocks ONLY Mission 2
        prog_m1 = {1: {"status": "completed"}}
        state_m1 = compute_world_mission_states(world_order, fake_levels, prog_m1, set(), True)
        assert state_m1["status_by_order"][1] == "completed"
        assert state_m1["status_by_order"][2] == "unlocked"
        for locked_idx in range(3, 12):
            assert state_m1["status_by_order"][locked_idx] == "locked"

        # Skipping straight to Mission 10 without 1..9 keeps Boss locked
        prog_partial = {1: {"status": "completed"}, 10: {"status": "completed"}}
        state_partial = compute_world_mission_states(world_order, fake_levels, prog_partial, set(), True)
        assert state_partial["status_by_order"][11] == "locked"

        # Completing all 10 missions unlocks Boss 11
        prog_ready = {idx: {"status": "completed"} for idx in range(1, 11)}
        state_ready = compute_world_mission_states(world_order, fake_levels, prog_ready, set(), True)
        assert state_ready["status_by_order"][11] == "unlocked"


def test_world_quizzes_are_removed():
    assert WORLD_QUIZZES == {}
    for world_order in range(1, 11):
        assert get_world_quizzes(world_order, public_only=True) == []
