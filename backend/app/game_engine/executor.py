"""Grid world robot simulation and test runner for CODEQUEST missions."""

from __future__ import annotations

import copy
import json
from dataclasses import dataclass, field
from typing import Any

from app.game_engine.interpreter import SafeInterpreter, SandboxError

DIR_VECTORS = {
    0: (0, -1),  # North
    1: (1, 0),   # East
    2: (0, 1),   # South
    3: (-1, 0),  # West
}
DIR_NAMES = {0: "N", 1: "E", 2: "S", 3: "W"}


@dataclass
class RobotState:
    x: int
    y: int
    direction: int
    width: int
    height: int
    grid: list[list[str]]
    data_packet: Any = None
    crystals_collected: int = 0
    terminals_activated: int = 0
    delivered_count: int = 0
    commands_count: int = 0
    failed: bool = False
    fail_reason: str | None = None
    submitted_outputs: list[Any] = field(default_factory=list)
    trace: list[dict[str, Any]] = field(default_factory=list)

    def record(self, action: str, **extra: Any) -> None:
        if len(self.trace) < 1500:
            event = {
                "action": action,
                "x": self.x,
                "y": self.y,
                "dir": self.direction,
                **extra,
            }
            self.trace.append(event)

    def _in_bounds(self, x: int, y: int) -> bool:
        return 0 <= x < self.width and 0 <= y < self.height

    def _tile(self, x: int, y: int) -> str:
        if not self._in_bounds(x, y):
            return "#"
        return self.grid[y][x]

    def move(self, steps: int = 1) -> None:
        if not isinstance(steps, int) or isinstance(steps, bool):
            raise SandboxError("move() принимает целое число шагов.", error_type="TypeError")
        if steps < 0 or steps > 50:
            raise SandboxError("Количество шагов за один вызов move() должно быть от 0 до 50.", error_type="ValueError")
        for _ in range(steps):
            self.commands_count += 1
            dx, dy = DIR_VECTORS[self.direction]
            nx, ny = self.x + dx, self.y + dy
            tile = self._tile(nx, ny)
            if tile == "#":
                self.failed = True
                self.fail_reason = f"Робот столкнулся со стеной в точке ({nx}, {ny})."
                self.record("bump", target_x=nx, target_y=ny)
                raise SandboxError(self.fail_reason, error_type="CollisionError")
            if tile == "D":
                self.failed = True
                self.fail_reason = f"Путь заблокирован закрытым шлюзом в ({nx}, {ny}). Активируйте терминал!"
                self.record("blocked", target_x=nx, target_y=ny)
                raise SandboxError(self.fail_reason, error_type="GateLockedError")
            self.x, self.y = nx, ny
            if tile == "X":
                self.failed = True
                self.fail_reason = f"Робот попал в энергетическую ловушку в ({nx}, {ny})!"
                self.record("hazard")
                raise SandboxError(self.fail_reason, error_type="HazardError")
            self.record("move")

    def turn_left(self) -> None:
        self.commands_count += 1
        self.direction = (self.direction - 1) % 4
        self.record("turn_left")

    def turn_right(self) -> None:
        self.commands_count += 1
        self.direction = (self.direction + 1) % 4
        self.record("turn_right")

    def collect(self) -> bool:
        self.commands_count += 1
        if self.grid[self.y][self.x] == "C":
            self.grid[self.y][self.x] = "."
            self.crystals_collected += 1
            self.record("collect", collected=self.crystals_collected)
            return True
        self.record("collect_empty")
        return False

    def interact(self) -> bool:
        self.commands_count += 1
        candidates = [(self.x, self.y)]
        dx, dy = DIR_VECTORS[self.direction]
        candidates.append((self.x + dx, self.y + dy))
        for cx, cy in candidates:
            if self._in_bounds(cx, cy) and self.grid[cy][cx] == "T":
                self.grid[cy][cx] = "t"
                self.terminals_activated += 1
                # Open all locked doors D when a terminal is activated
                opened = []
                for ry in range(self.height):
                    for rx in range(self.width):
                        if self.grid[ry][rx] == "D":
                            self.grid[ry][rx] = "."
                            opened.append([rx, ry])
                self.record("interact", tx=cx, ty=cy, opened_doors=opened)
                return True
        self.record("interact_empty")
        return False

    def deliver(self) -> bool:
        self.commands_count += 1
        if self.grid[self.y][self.x] in ("B", "G") and self.crystals_collected > self.delivered_count:
            self.delivered_count = self.crystals_collected
            self.record("deliver", delivered=self.delivered_count)
            return True
        self.record("deliver_empty")
        return False

    def front_clear(self) -> bool:
        dx, dy = DIR_VECTORS[self.direction]
        tile = self._tile(self.x + dx, self.y + dy)
        return tile not in ("#", "D", "X")

    def at_goal(self) -> bool:
        return self.grid[self.y][self.x] == "G"

    def has_item(self) -> bool:
        return self.grid[self.y][self.x] == "C"

    def has_terminal(self) -> bool:
        if self.grid[self.y][self.x] == "T":
            return True
        dx, dy = DIR_VECTORS[self.direction]
        return self._tile(self.x + dx, self.y + dy) == "T"

    def items_left(self) -> int:
        return sum(1 for row in self.grid for cell in row if cell == "C")

    def get_x(self) -> int:
        return self.x

    def get_y(self) -> int:
        return self.y

    def get_dir(self) -> str:
        return DIR_NAMES[self.direction]

    def read_data(self) -> Any:
        return copy.deepcopy(self.data_packet)

    def send(self, value: Any) -> None:
        self.commands_count += 1
        self.submitted_outputs.append(copy.deepcopy(value))
        self.record("send", value=str(value)[:80])

    def scan(self) -> str:
        dx, dy = DIR_VECTORS[self.direction]
        tile = self._tile(self.x + dx, self.y + dy)
        mapping = {
            ".": "clear",
            "G": "goal",
            "C": "crystal",
            "T": "terminal",
            "t": "terminal_active",
            "D": "door",
            "X": "hazard",
            "B": "dropoff",
            "#": "wall",
        }
        return mapping.get(tile, "clear")


def _parse_grid(grid_rows: list[str]) -> list[list[str]]:
    return [list(row) for row in grid_rows]


def _count_char(grid: list[list[str]], ch: str) -> int:
    return sum(1 for row in grid for cell in row if cell == ch)


def evaluate_mission_run(level: dict[str, Any], tests: list[dict[str, Any]], code: str) -> dict[str, Any]:
    """Execute user code across all level test scenarios and return trace + verification."""
    grid_rows = json.loads(level["grid_json"]) if isinstance(level["grid_json"], str) else level["grid_json"]
    if not tests:
        tests = [{"id": 0, "name": "Основной сценарий", "initial_env_json": "{}", "expected_goal_json": "{}"}]

    primary_result: dict[str, Any] | None = None
    passed_tests = 0
    test_reports: list[dict[str, Any]] = []

    for idx, test_row in enumerate(tests):
        env_data = json.loads(test_row.get("initial_env_json") or "{}")
        expected = json.loads(test_row.get("expected_goal_json") or "{}")
        grid_matrix = _parse_grid(grid_rows)
        if "grid_override" in env_data:
            grid_matrix = _parse_grid(env_data["grid_override"])

        total_crystals = _count_char(grid_matrix, "C")
        total_terminals = _count_char(grid_matrix, "T")

        robot = RobotState(
            x=int(env_data.get("start_x", level["start_x"])),
            y=int(env_data.get("start_y", level["start_y"])),
            direction=int(env_data.get("start_dir", level["start_dir"])),
            width=len(grid_matrix[0]),
            height=len(grid_matrix),
            grid=grid_matrix,
            data_packet=env_data.get("data_packet"),
        )
        robot.record("spawn")

        interpreter = SafeInterpreter(robot)
        error_info: dict[str, Any] | None = None
        stats_dict = {
            "used_for": False,
            "used_while": False,
            "used_if": False,
            "used_def": False,
            "used_list": False,
            "used_dict": False,
            "used_try": False,
            "logs": [],
        }

        try:
            stats = interpreter.execute(code)
            stats_dict = {
                "used_for": stats.used_for,
                "used_while": stats.used_while,
                "used_if": stats.used_if,
                "used_def": stats.used_def,
                "used_list": stats.used_list,
                "used_dict": stats.used_dict,
                "used_try": stats.used_try,
                "logs": stats.logs,
            }
        except SandboxError as exc:
            error_info = {
                "type": exc.error_type,
                "message": exc.message,
                "line": exc.line,
            }
            stats_dict["logs"] = interpreter.stats.logs

        # Check win conditions
        test_passed = False
        failure_reason = error_info["message"] if error_info else None

        if error_info is None:
            checks_ok = True
            reasons = []

            require_goal = expected.get("reach_goal", True)
            if require_goal and not robot.at_goal():
                checks_ok = False
                reasons.append("Робот не достиг финальной точки (G).")

            min_crystals = expected.get("collect_all", True)
            if min_crystals and total_crystals > 0 and robot.crystals_collected < total_crystals:
                checks_ok = False
                reasons.append(f"Собрано кристаллов: {robot.crystals_collected}/{total_crystals}.")

            req_terminals = expected.get("activate_all_terminals", True)
            if req_terminals and total_terminals > 0 and robot.terminals_activated < total_terminals:
                checks_ok = False
                reasons.append(f"Активировано терминалов: {robot.terminals_activated}/{total_terminals}.")

            if expected.get("require_deliver", False) and robot.delivered_count < total_crystals:
                checks_ok = False
                reasons.append("Ресурсы не доставлены на платформу выгрузки.")

            if "expected_output" in expected:
                exp_out = expected["expected_output"]
                if not robot.submitted_outputs or robot.submitted_outputs[-1] != exp_out:
                    checks_ok = False
                    got = robot.submitted_outputs[-1] if robot.submitted_outputs else "ничего"
                    reasons.append(f"Ожидался результат {exp_out!r} через send(), получено: {got!r}.")

            if "require_construct" in expected:
                req = expected["require_construct"]
                if req == "loop" and not (stats_dict["used_for"] or stats_dict["used_while"]):
                    checks_ok = False
                    reasons.append("Используйте цикл (repeat, each или during) для выполнения этой миссии.")
                elif req == "for" and not stats_dict["used_for"]:
                    checks_ok = False
                    reasons.append("В этой миссии необходимо применить цикл repeat() или each.")
                elif req == "while" and not stats_dict["used_while"]:
                    checks_ok = False
                    reasons.append("В этой миссии необходимо применить цикл during.")
                elif req == "if" and not stats_dict["used_if"]:
                    checks_ok = False
                    reasons.append("Используйте условие when / orwhen / otherwise.")
                elif req == "def" and not stats_dict["used_def"]:
                    checks_ok = False
                    reasons.append("Определите собственную задачу с помощью task.")
                elif req == "try" and not stats_dict["used_try"]:
                    checks_ok = False
                    reasons.append("Используйте защиту от ошибок guard / on_error.")

            test_passed = checks_ok
            if not checks_ok:
                failure_reason = " ".join(reasons)

        if test_passed:
            passed_tests += 1

        is_hidden = bool(test_row.get("is_hidden", 0))
        test_reports.append({
            "name": "Скрытая проверка" if is_hidden else test_row.get("name", f"Тест {idx + 1}"),
            "passed": test_passed,
            "hidden": is_hidden,
            "reason": None if test_passed else (
                "Не пройден дополнительный тестовый сценарий." if is_hidden and not error_info else failure_reason
            ),
        })

        if idx == 0:
            primary_result = {
                "trace": robot.trace,
                "final_pos": {"x": robot.x, "y": robot.y, "dir": robot.direction},
                "commands_count": robot.commands_count,
                "crystals_collected": robot.crystals_collected,
                "terminals_activated": robot.terminals_activated,
                "logs": stats_dict["logs"],
                "outputs": [str(x) for x in robot.submitted_outputs],
                "error": error_info,
                "features_used": {
                    "used_for": stats_dict["used_for"],
                    "used_while": stats_dict["used_while"],
                    "used_if": stats_dict["used_if"],
                    "used_def": stats_dict["used_def"],
                },
                "failure_reason": failure_reason,
            }

    all_passed = passed_tests == len(tests)
    assert primary_result is not None
    stars = 0
    if all_passed:
        par = int(level.get("par_commands") or 12)
        cmds = primary_result["commands_count"]
        stars = 3 if cmds <= par else (2 if cmds <= par + 5 else 1)

    return {
        "success": all_passed,
        "stars": stars,
        "passed_tests": passed_tests,
        "total_tests": len(tests),
        "tests": test_reports,
        **primary_result,
    }
