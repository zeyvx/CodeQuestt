"""Unit tests for the custom QuestScript Lexer/Parser/Interpreter (no Python AST, eval, or exec)."""

import pytest

from app.game_engine.executor import RobotState
from app.game_engine.interpreter import SafeInterpreter, SandboxError


def _make_robot():
    grid = [list("#####"), list("#S.G#"), list("#####")]
    return RobotState(x=1, y=1, direction=1, width=5, height=3, grid=grid, data_packet=[3, 5, 7])


def test_blocks_python_syntax_robot_prefix_and_dangerous_builtins():
    robot = _make_robot()
    interp = SafeInterpreter(robot)

    for bad in [
        "import os",
        "from sys import exit",
        "eval('1+1')",
        "exec('x=1')",
        "open('/etc/passwd')",
        "__import__('os')",
        "x = (1).__class__",
        "robot.move()",
        "for i in range(3):\n    move()\n",
        "def f():\n    return 1\n",
        "if True:\n    move()\n",
    ]:
        with pytest.raises(SandboxError):
            interp.execute(bad)


def test_blocks_infinite_loops():
    robot = _make_robot()
    interp = SafeInterpreter(robot)
    with pytest.raises(SandboxError) as exc:
        interp.execute("during true:\n    let x = 1\n")
    assert exc.value.error_type in ("InfiniteLoopError", "TimeoutError")


def test_supports_questscript_tasks_loops_lists_maps_and_guard():
    robot = _make_robot()
    interp = SafeInterpreter(robot)
    code = """
task sum_double(arr):
    let total_sum = 0
    each n in arr:
        total_sum += n * 2
    give total_sum

let data = read_data()
let info = {'ans': sum_double(data)}
guard:
    let x = 10 // 0
on_error ZeroDivisionError:
    info['safe'] = true
send(info)
repeat(2):
    move()
"""
    stats = interp.execute(code)
    assert stats.used_def is True
    assert stats.used_for is True
    assert stats.used_try is True
    assert robot.submitted_outputs[-1] == {"ans": 30, "safe": True}
    assert robot.at_goal() is True


def test_supports_simplified_beginner_builtins():
    robot = _make_robot()
    interp = SafeInterpreter(robot)
    code = """
let items = [3, 1, 3]
add_item(items, 5)
let popped = take_last(items)
let clean = upper(trim("  ok  "))
let meta = {"tag": clean, "count": length(items), "popped": popped}
say(clean)
send({"tag": get_val(meta, "tag", ""), "count": meta["count"], "uniq": unique_items(items)})
move(2)
"""
    stats = interp.execute(code)
    assert stats.logs == ["OK"]
    assert robot.submitted_outputs[-1] == {"tag": "OK", "count": 3, "uniq": [3, 1]}
    assert robot.at_goal() is True

