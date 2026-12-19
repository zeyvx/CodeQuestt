"""Verification test proving all 110 missions across 10 worlds are valid and solvable."""

import json

from app.game_engine.executor import evaluate_mission_run
from seed.missions_data import WORLDS, build_all_missions


def test_all_10_worlds_and_110_missions_solve_cleanly():
    assert len(WORLDS) == 10
    missions = build_all_missions()
    assert len(missions) == 110

    slugs = set()
    for m in missions:
        assert m["slug"] not in slugs
        slugs.add(m["slug"])
        grid = json.loads(m["grid_json"])
        assert len(grid) == m["grid_height"], f"Mission {m['slug']} grid height mismatch"
        assert m["grid_width"] > 0 and m["grid_height"] > 0, f"Mission {m['slug']} invalid dimensions"
        for row_idx, row in enumerate(grid):
            assert len(row) == m["grid_width"], (
                f"Mission {m['slug']} row {row_idx} width {len(row)} != grid_width {m['grid_width']}"
            )
        assert 0 <= m["start_x"] < m["grid_width"], f"Mission {m['slug']} start_x out of bounds"
        assert 0 <= m["start_y"] < m["grid_height"], f"Mission {m['slug']} start_y out of bounds"
        assert grid[m["start_y"]][m["start_x"]] != "#", f"Mission {m['slug']} starts inside a wall"
        tests = [
            {
                "name": t["name"],
                "initial_env_json": json.dumps(t["initial_env"]),
                "expected_goal_json": json.dumps(t["expected_goal"]),
                "is_hidden": 1 if t["is_hidden"] else 0,
            }
            for t in m["tests"]
        ]
        res = evaluate_mission_run(m, tests, m["solution_code"])
        assert res["success"] is True, f"Mission {m['slug']} failed: {res.get('error')} {res.get('failure_reason')}"
