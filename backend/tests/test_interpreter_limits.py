"""Security and resource-limit tests for the QuestScript interpreter."""

import pytest

from app.game_engine.interpreter import SafeInterpreter, SandboxError


class _DummyRobot:
    def move(self):
        return None

    def turn_left(self):
        return None

    def turn_right(self):
        return None

    def collect(self):
        return None

    def interact(self):
        return None

    def deliver(self):
        return None

    def front_clear(self):
        return True

    def at_goal(self):
        return False

    def has_item(self):
        return False

    def has_terminal(self):
        return False

    def items_left(self):
        return 0

    def scan(self):
        return "clear"

    def get_dir(self):
        return "E"

    def get_x(self):
        return 0

    def get_y(self):
        return 0

    def read_data(self):
        return None

    def send(self, value):
        return value


@pytest.mark.parametrize(
    "expr",
    [
        'let x = "a" * 1000000',
        'let x = 1000000 * "a"',
        "let x = [1] * 1000000",
        "let x = 1000000 * [1]",
        'let x = "ab" * 300',
        'let x = 300 * "ab"',
        "let x = 10 ** 10000",
        "let x = 2 ** 10000",
        "let x = (10 ** 500) ** 500",
        "let x = 9 ** 9 ** 9",
        "let x = 10.0 ** 500",
    ],
)
def test_dangerous_expressions_blocked(expr: str):
    interpreter = SafeInterpreter(_DummyRobot())
    with pytest.raises(SandboxError) as exc_info:
        interpreter.execute(expr)
    assert exc_info.value.error_type == "LimitError"


def test_safe_expressions_still_work():
    interpreter = SafeInterpreter(_DummyRobot())
    stats = interpreter.execute('say("a" * 5)\nsay(2 ** 10)\nsay(3 * "xy")')
    assert stats.logs == ["aaaaa", "1024", "xyxyxy"]
