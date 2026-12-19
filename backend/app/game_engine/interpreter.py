"""Custom CODEQUEST Language (QuestScript) Lexer, Parser, and Tree-Walking Interpreter.

Zero Python AST (`import ast` is never used), zero eval(), zero exec().
Enforces strict resource limits on source length, AST node count, loop iterations,
call recursion depth, and total execution steps.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Any

from app.config import (
    MAX_AST_NODES,
    MAX_CALL_DEPTH,
    MAX_CODE_LENGTH,
    MAX_LOOP_ITERATIONS,
    MAX_OUTPUT_LINES,
    MAX_STEPS,
)

BANNED_PYTHON_SECURITY = {
    "eval", "exec", "compile", "open", "__import__", "getattr", "setattr",
    "delattr", "globals", "locals", "vars", "dir", "input", "breakpoint",
    "memoryview", "object", "type", "super", "classmethod", "staticmethod",
    "import", "from", "class", "lambda", "global", "nonlocal", "with",
    "yield", "async", "await", "del", "raise",
}

PYTHON_KEYWORD_HINTS = {
    "def": "В языке CODEQUEST функции объявляются через 'task имя():' вместо 'def'.",
    "return": "В языке CODEQUEST возврат значения пишется через 'give' вместо 'return'.",
    "if": "В языке CODEQUEST условия начинаются с 'when ...:' вместо 'if'.",
    "elif": "Используйте 'orwhen ...:' вместо 'elif'.",
    "else": "Используйте 'otherwise:' вместо 'else'.",
    "for": "Используйте 'repeat(n):' или 'each x in ...:' вместо 'for'.",
    "while": "Используйте 'during <условие>:' вместо 'while'.",
    "try": "Используйте 'guard:' вместо 'try'.",
    "except": "Используйте 'on_error ...:' вместо 'except'.",
    "break": "Используйте 'stop' вместо 'break'.",
    "continue": "Используйте 'skip' вместо 'continue'.",
    "pass": "Ключевое слово 'pass' из Python не используется в CODEQUEST.",
    "True": "В CODEQUEST пишется строчное 'true' вместо 'True'.",
    "False": "В CODEQUEST пишется строчное 'false' вместо 'False'.",
    "None": "В CODEQUEST используется 'null' вместо 'None'.",
}

PYTHON_BUILTIN_HINTS = {
    "range": "Функция Python 'range()' не используется — примените 'repeat(n):' или 'numbers(...)'.",
    "len": "Функция Python 'len()' заменена на 'length(...)'.",
    "print": "Функция Python 'print()' заменена на 'say(...)'.",
    "int": "Функция Python 'int()' заменена на 'number(...)'.",
    "float": "Функция Python 'float()' заменена на 'decimal(...)'.",
    "str": "Функция Python 'str()' заменена на 'text(...)'.",
    "bool": "Функция Python 'bool()' заменена на 'flag(...)'.",
    "sum": "Функция Python 'sum()' заменена на 'total(...)'.",
    "min": "Функция Python 'min()' заменена на 'smallest(...)'.",
    "max": "Функция Python 'max()' заменена на 'largest(...)'.",
    "sorted": "Функция Python 'sorted()' заменена на 'sort_up(...)' или 'sort_down(...)'.",
    "enumerate": "Функция Python 'enumerate()' заменена на 'with_index(...)'.",
    "set": "Функция Python 'set()' заменена на 'unique_items(...)' или 'common_items(...)'.",
    "dict": "Функция Python 'dict()' заменена на 'copy_dict(...)'.",
    "list": "Функция Python 'list()' заменена на 'copy_items(...)'.",
    "abs": "Используйте 'positive(...)' вместо 'abs(...)'.",
    "round": "Используйте 'round_to(...)' вместо 'round(...)'.",
}

KEYWORDS = {
    "let",
    "repeat",
    "during",
    "each",
    "in",
    "when",
    "orwhen",
    "otherwise",
    "task",
    "give",
    "guard",
    "on_error",
    "stop",
    "skip",
    "and",
    "or",
    "not",
    "true",
    "false",
    "null",
}

AUG_OPS = {"+=", "-=", "*=", "/=", "//=", "%="}
CMP_OPS = {"==", "!=", "<", "<=", ">", ">="}


class SandboxError(Exception):
    def __init__(self, message: str, line: int | None = None, error_type: str = "RuntimeError"):
        super().__init__(message)
        self.message = message
        self.line = line
        self.error_type = error_type


class _StopSignal(Exception):
    pass


class _SkipSignal(Exception):
    pass


class _GiveSignal(Exception):
    def __init__(self, value: Any):
        self.value = value


@dataclass
class Token:
    kind: str
    value: Any
    line: int


# ---------------------------------------------------------------------------
# Custom AST Node Dataclasses
# ---------------------------------------------------------------------------

@dataclass
class LiteralExpr:
    value: Any
    line: int


@dataclass
class VarExpr:
    name: str
    line: int


@dataclass
class ListExpr:
    items: list[Any]
    line: int


@dataclass
class TupleExpr:
    items: list[Any]
    line: int


@dataclass
class MapExpr:
    entries: list[tuple[Any, Any]]
    line: int


@dataclass
class UnaryExpr:
    op: str
    operand: Any
    line: int


@dataclass
class BinaryExpr:
    op: str
    left: Any
    right: Any
    line: int


@dataclass
class CompareExpr:
    left: Any
    ops: list[str]
    comparators: list[Any]
    line: int


@dataclass
class BoolExpr:
    op: str  # "and" | "or"
    values: list[Any]
    line: int


@dataclass
class CallExpr:
    callee_name: str
    args: list[Any]
    line: int


@dataclass
class SubscriptExpr:
    container: Any
    index: Any
    is_slice: bool
    lower: Any
    upper: Any
    step: Any
    line: int


@dataclass
class ExprStmt:
    expr: Any
    line: int


@dataclass
class AssignStmt:
    targets: list[Any]
    value: Any
    line: int


@dataclass
class AugAssignStmt:
    target: Any
    op: str
    value: Any
    line: int


@dataclass
class RepeatStmt:
    count_expr: Any
    body: list[Any]
    line: int


@dataclass
class DuringStmt:
    cond_expr: Any
    body: list[Any]
    line: int


@dataclass
class EachStmt:
    targets: list[Any]
    iter_expr: Any
    body: list[Any]
    line: int


@dataclass
class WhenBranch:
    cond_expr: Any | None
    body: list[Any]
    line: int


@dataclass
class WhenStmt:
    branches: list[WhenBranch]
    line: int


@dataclass
class TaskParam:
    name: str
    default_expr: Any | None


@dataclass
class TaskDefStmt:
    name: str
    params: list[TaskParam]
    body: list[Any]
    line: int


@dataclass
class GiveStmt:
    value_expr: Any | None
    line: int


@dataclass
class StopStmt:
    line: int


@dataclass
class SkipStmt:
    line: int


@dataclass
class GuardHandler:
    error_type: str | None
    body: list[Any]
    line: int


@dataclass
class GuardStmt:
    body: list[Any]
    handlers: list[GuardHandler]
    line: int


@dataclass
class _UserTask:
    name: str
    params: list[str]
    defaults: list[Any]
    body: list[Any]
    closure: dict[str, Any]
    lineno: int


@dataclass
class ExecutionStats:
    steps: int = 0
    used_for: bool = False
    used_while: bool = False
    used_if: bool = False
    used_def: bool = False
    used_list: bool = False
    used_dict: bool = False
    used_try: bool = False
    logs: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Lexer (Indentation-Aware)
# ---------------------------------------------------------------------------

def tokenize(code: str) -> list[Token]:
    lines = code.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    tokens: list[Token] = []
    indent_stack = [0]
    bracket_depth = 0

    for line_idx, raw_line in enumerate(lines, start=1):
        # Quick blank / comment check when not inside brackets
        stripped = raw_line.lstrip(" \t")
        if not stripped or stripped.startswith("#"):
            continue

        if bracket_depth == 0:
            leading = raw_line[: len(raw_line) - len(stripped)]
            if "\t" in leading:
                leading_expanded = leading.replace("\t", "    ")
                indent = len(leading_expanded)
            else:
                indent = len(leading)

            if indent > indent_stack[-1]:
                indent_stack.append(indent)
                tokens.append(Token("INDENT", indent, line_idx))
            elif indent < indent_stack[-1]:
                while indent < indent_stack[-1]:
                    indent_stack.pop()
                    tokens.append(Token("DEDENT", indent, line_idx))
                if indent != indent_stack[-1]:
                    raise SandboxError(
                        f"Некорректный отступ в строке {line_idx}. Используйте кратные 4 пробела.",
                        line=line_idx,
                        error_type="SyntaxError",
                    )

        i = 0
        n = len(raw_line)
        while i < n:
            ch = raw_line[i]
            if ch in (" ", "\t"):
                i += 1
                continue
            if ch == "#":
                break

            # Detect Python f-strings f"..." / f'...'
            if ch in ("f", "F") and i + 1 < n and raw_line[i + 1] in ('"', "'"):
                raise SandboxError(
                    f"f-строки Python не поддерживаются (строка {line_idx}). Объединяйте строки через + и text().",
                    line=line_idx,
                    error_type="SyntaxError",
                )

            # Strings
            if ch in ('"', "'"):
                quote = ch
                i += 1
                buf: list[str] = []
                closed = False
                while i < n:
                    c = raw_line[i]
                    if c == "\\":
                        i += 1
                        if i >= n:
                            raise SandboxError(f"Незавершённая строка в строке {line_idx}.", line=line_idx, error_type="SyntaxError")
                        esc = raw_line[i]
                        escapes = {"n": "\n", "t": "\t", "r": "\r", "\\": "\\", '"': '"', "'": "'"}
                        buf.append(escapes.get(esc, esc))
                        i += 1
                        continue
                    if c == quote:
                        closed = True
                        i += 1
                        break
                    buf.append(c)
                    i += 1
                if not closed:
                    raise SandboxError(f"Незакрытая кавычка в строке {line_idx}.", line=line_idx, error_type="SyntaxError")
                tokens.append(Token("STRING", "".join(buf), line_idx))
                continue

            # Numbers
            if ch.isdigit():
                start = i
                has_dot = False
                while i < n and (raw_line[i].isdigit() or (raw_line[i] == "." and not has_dot and i + 1 < n and raw_line[i + 1].isdigit())):
                    if raw_line[i] == ".":
                        has_dot = True
                    i += 1
                num_str = raw_line[start:i]
                val: Any = float(num_str) if has_dot else int(num_str)
                tokens.append(Token("NUMBER", val, line_idx))
                continue

            # Identifiers / Keywords
            if ch.isalpha() or ch == "_":
                start = i
                while i < n and (raw_line[i].isalnum() or raw_line[i] == "_"):
                    i += 1
                ident = raw_line[start:i]

                if ident.startswith("__") or ident in BANNED_PYTHON_SECURITY:
                    raise SandboxError(
                        f"Конструкция или идентификатор '{ident}' запрещён в песочнице CODEQUEST.",
                        line=line_idx,
                        error_type="SecurityError",
                    )
                if ident in PYTHON_KEYWORD_HINTS:
                    raise SandboxError(PYTHON_KEYWORD_HINTS[ident], line=line_idx, error_type="SyntaxError")
                if ident in KEYWORDS:
                    tokens.append(Token("KW", ident, line_idx))
                else:
                    tokens.append(Token("IDENT", ident, line_idx))
                continue

            # Multi-char operators
            three = raw_line[i : i + 3]
            if three == "//=":
                tokens.append(Token("OP", "//=", line_idx))
                i += 3
                continue
            two = raw_line[i : i + 2]
            if two in ("//", "**", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%="):
                tokens.append(Token("OP", two, line_idx))
                i += 2
                continue

            # Single-char delimiters / operators
            if ch in ("(", "[", "{"):
                bracket_depth += 1
                tokens.append(Token(ch, ch, line_idx))
                i += 1
                continue
            if ch in (")", "]", "}"):
                bracket_depth = max(0, bracket_depth - 1)
                tokens.append(Token(ch, ch, line_idx))
                i += 1
                continue
            if ch in (",", ":", ".", "="):
                tokens.append(Token(ch, ch, line_idx))
                i += 1
                continue
            if ch in ("+", "-", "*", "/", "%", "<", ">"):
                tokens.append(Token("OP", ch, line_idx))
                i += 1
                continue

            raise SandboxError(
                f"Недопустимый символ '{ch}' в строке {line_idx}.",
                line=line_idx,
                error_type="SyntaxError",
            )

        if bracket_depth == 0:
            tokens.append(Token("NEWLINE", "\n", line_idx))

    if bracket_depth != 0:
        raise SandboxError("Незакрытая скобка (, [ или {.", line=len(lines), error_type="SyntaxError")

    while len(indent_stack) > 1:
        indent_stack.pop()
        tokens.append(Token("DEDENT", 0, len(lines)))

    tokens.append(Token("EOF", None, len(lines)))
    return tokens


# ---------------------------------------------------------------------------
# Recursive-Descent Parser
# ---------------------------------------------------------------------------

class Parser:
    def __init__(self, tokens: list[Token]):
        self.tokens = tokens
        self.pos = 0
        self.node_count = 0

    def _node(self, node: Any) -> Any:
        self.node_count += 1
        if self.node_count > MAX_AST_NODES:
            raise SandboxError(
                f"Программа слишком сложная (узлов: {self.node_count}, лимит: {MAX_AST_NODES}).",
                error_type="SecurityError",
            )
        return node

    def peek(self, offset: int = 0) -> Token:
        idx = self.pos + offset
        if idx >= len(self.tokens):
            return self.tokens[-1]
        return self.tokens[idx]

    def advance(self) -> Token:
        tok = self.peek()
        if self.pos < len(self.tokens) - 1:
            self.pos += 1
        return tok

    def match(self, kind: str, value: Any = None) -> Token | None:
        tok = self.peek()
        if tok.kind == kind and (value is None or tok.value == value):
            return self.advance()
        return None

    def expect(self, kind: str, value: Any = None, msg: str | None = None) -> Token:
        tok = self.peek()
        if tok.kind == kind and (value is None or tok.value == value):
            return self.advance()
        err_msg = msg or f"Ожидалось '{value or kind}' в строке {tok.line}, получено '{tok.value}'."
        raise SandboxError(err_msg, line=tok.line, error_type="SyntaxError")

    def skip_newlines(self) -> None:
        while self.peek().kind == "NEWLINE":
            self.advance()

    def parse_program(self) -> list[Any]:
        stmts: list[Any] = []
        self.skip_newlines()
        while self.peek().kind != "EOF":
            stmts.append(self.parse_stmt())
            self.skip_newlines()
        return stmts

    def parse_block(self) -> list[Any]:
        self.expect("NEWLINE", msg="Ожидался перенос строки после ':'.")
        self.skip_newlines()
        self.expect("INDENT", msg="Ожидался отступ (4 пробела) для тела блока.")
        stmts: list[Any] = []
        while self.peek().kind not in ("DEDENT", "EOF"):
            self.skip_newlines()
            if self.peek().kind in ("DEDENT", "EOF"):
                break
            stmts.append(self.parse_stmt())
            self.skip_newlines()
        self.expect("DEDENT", msg="Незавершённый блок кода.")
        return stmts

    def parse_stmt(self) -> Any:
        tok = self.peek()
        if tok.kind == "KW":
            if tok.value == "let":
                return self.parse_let_stmt()
            if tok.value == "repeat":
                return self.parse_repeat_stmt()
            if tok.value == "during":
                return self.parse_during_stmt()
            if tok.value == "each":
                return self.parse_each_stmt()
            if tok.value == "when":
                return self.parse_when_stmt()
            if tok.value == "orwhen":
                raise SandboxError("'orwhen' может использоваться только после 'when'.", line=tok.line, error_type="SyntaxError")
            if tok.value == "otherwise":
                raise SandboxError("'otherwise' может использоваться только после 'when'.", line=tok.line, error_type="SyntaxError")
            if tok.value == "task":
                return self.parse_task_stmt()
            if tok.value == "give":
                return self.parse_give_stmt()
            if tok.value == "guard":
                return self.parse_guard_stmt()
            if tok.value == "on_error":
                raise SandboxError("'on_error' может использоваться только после 'guard:'.", line=tok.line, error_type="SyntaxError")
            if tok.value == "stop":
                self.advance()
                self._end_simple_stmt(tok.line)
                return self._node(StopStmt(line=tok.line))
            if tok.value == "skip":
                self.advance()
                self._end_simple_stmt(tok.line)
                return self._node(SkipStmt(line=tok.line))

        # Assignment / AugAssignment / Tuple-unpacking assignment / Expression statement
        first = self.parse_expr()
        targets = [first]
        while self.match(","):
            targets.append(self.parse_expr())

        next_tok = self.peek()
        if next_tok.kind == "=":
            self.advance()
            rhs = self.parse_rhs_tuple_or_expr()
            self._end_simple_stmt(tok.line)
            for tgt in targets:
                self._validate_target(tgt)
            return self._node(AssignStmt(targets=targets, value=rhs, line=tok.line))

        if next_tok.kind == "OP" and next_tok.value in AUG_OPS:
            if len(targets) != 1:
                raise SandboxError("Составное присваивание работает только с одной целью.", line=tok.line, error_type="SyntaxError")
            self._validate_target(first)
            op = self.advance().value
            rhs = self.parse_expr()
            self._end_simple_stmt(tok.line)
            return self._node(AugAssignStmt(target=first, op=op, value=rhs, line=tok.line))

        if len(targets) > 1:
            expr: Any = self._node(TupleExpr(items=targets, line=tok.line))
        else:
            expr = first
        self._end_simple_stmt(tok.line)
        return self._node(ExprStmt(expr=expr, line=tok.line))

    def _end_simple_stmt(self, line: int) -> None:
        tok = self.peek()
        if tok.kind in ("NEWLINE", "EOF", "DEDENT"):
            if tok.kind == "NEWLINE":
                self.advance()
            return
        raise SandboxError(f"Неожиданный токен '{tok.value}' в строке {tok.line}.", line=tok.line, error_type="SyntaxError")

    def _validate_target(self, expr: Any) -> None:
        if isinstance(expr, (VarExpr, SubscriptExpr)):
            if isinstance(expr, SubscriptExpr) and expr.is_slice:
                raise SandboxError("Нельзя присваивать срезу.", line=expr.line, error_type="SyntaxError")
            return
        if isinstance(expr, (TupleExpr, ListExpr)):
            for item in expr.items:
                self._validate_target(item)
            return
        raise SandboxError("Недопустимая цель присваивания.", line=getattr(expr, "line", None), error_type="SyntaxError")

    def parse_rhs_tuple_or_expr(self) -> Any:
        first = self.parse_expr()
        if not self.match(","):
            return first
        items = [first]
        if self.peek().kind not in ("NEWLINE", "EOF", "DEDENT"):
            items.append(self.parse_expr())
            while self.match(","):
                if self.peek().kind in ("NEWLINE", "EOF", "DEDENT"):
                    break
                items.append(self.parse_expr())
        return self._node(TupleExpr(items=items, line=first.line))

    def parse_let_stmt(self) -> AssignStmt:
        kw = self.advance()
        targets = self._parse_lvalue_list(stop_kinds={"="})
        self.expect("=", msg=f"Ожидался '=' после 'let' в строке {kw.line}.")
        rhs = self.parse_rhs_tuple_or_expr()
        self._end_simple_stmt(kw.line)
        return self._node(AssignStmt(targets=targets, value=rhs, line=kw.line))

    def _parse_lvalue_list(self, stop_kinds: set[str], stop_kw: str | None = None) -> list[Any]:
        targets: list[Any] = []
        while True:
            tok = self.expect("IDENT", msg="Ожидалось имя переменной.")
            node: Any = self._node(VarExpr(name=tok.value, line=tok.line))
            while self.peek().kind == "[":
                node = self._parse_subscript(node)
            targets.append(node)
            if self.match(","):
                continue
            nxt = self.peek()
            if nxt.kind in stop_kinds or (stop_kw and nxt.kind == "KW" and nxt.value == stop_kw):
                break
            raise SandboxError(f"Неожиданный токен '{nxt.value}' в списке переменных.", line=nxt.line, error_type="SyntaxError")
        return targets

    def parse_repeat_stmt(self) -> RepeatStmt:
        kw = self.advance()
        count_expr = self.parse_expr()
        self.expect(":", msg=f"После repeat(...) ожидается двоеточие ':' в строке {kw.line}.")
        body = self.parse_block()
        return self._node(RepeatStmt(count_expr=count_expr, body=body, line=kw.line))

    def parse_during_stmt(self) -> DuringStmt:
        kw = self.advance()
        cond_expr = self.parse_expr()
        self.expect(":", msg=f"После условия during ожидается двоеточие ':' в строке {kw.line}.")
        body = self.parse_block()
        return self._node(DuringStmt(cond_expr=cond_expr, body=body, line=kw.line))

    def parse_each_stmt(self) -> EachStmt:
        kw = self.advance()
        targets = self._parse_lvalue_list(stop_kinds=set(), stop_kw="in")
        self.expect("KW", "in", msg=f"В цикле each ожидается 'in' в строке {kw.line}.")
        iter_expr = self.parse_expr()
        self.expect(":", msg=f"После заголовка each ... in ... ожидается ':' в строке {kw.line}.")
        body = self.parse_block()
        return self._node(EachStmt(targets=targets, iter_expr=iter_expr, body=body, line=kw.line))

    def parse_when_stmt(self) -> WhenStmt:
        kw = self.advance()
        branches: list[WhenBranch] = []
        cond = self.parse_expr()
        self.expect(":", msg=f"После условия when ожидается ':' в строке {kw.line}.")
        branches.append(WhenBranch(cond_expr=cond, body=self.parse_block(), line=kw.line))

        self.skip_newlines()
        while self.peek().kind == "KW" and self.peek().value == "orwhen":
            ow = self.advance()
            ow_cond = self.parse_expr()
            self.expect(":", msg=f"После условия orwhen ожидается ':' в строке {ow.line}.")
            branches.append(WhenBranch(cond_expr=ow_cond, body=self.parse_block(), line=ow.line))
            self.skip_newlines()

        if self.peek().kind == "KW" and self.peek().value == "otherwise":
            oth = self.advance()
            self.expect(":", msg=f"После otherwise ожидается ':' в строке {oth.line}.")
            branches.append(WhenBranch(cond_expr=None, body=self.parse_block(), line=oth.line))

        return self._node(WhenStmt(branches=branches, line=kw.line))

    def parse_task_stmt(self) -> TaskDefStmt:
        kw = self.advance()
        name_tok = self.expect("IDENT", msg=f"Ожидалось имя функции после task в строке {kw.line}.")
        self.expect("(", msg=f"Ожидалась '(' после имени task {name_tok.value}.")
        params: list[TaskParam] = []
        seen_default = False
        if self.peek().kind != ")":
            while True:
                p_tok = self.expect("IDENT", msg="Ожидалось имя параметра функции.")
                default_expr = None
                if self.match("="):
                    seen_default = True
                    default_expr = self.parse_expr()
                elif seen_default:
                    raise SandboxError(
                        "Обязательные параметры должны идти до параметров по умолчанию.",
                        line=p_tok.line,
                        error_type="SyntaxError",
                    )
                params.append(TaskParam(name=p_tok.value, default_expr=default_expr))
                if not self.match(","):
                    break
        self.expect(")", msg=f"Ожидалась ')' после параметров task {name_tok.value}.")
        self.expect(":", msg=f"Ожидалось ':' после объявления task {name_tok.value}.")
        body = self.parse_block()
        return self._node(TaskDefStmt(name=name_tok.value, params=params, body=body, line=kw.line))

    def parse_give_stmt(self) -> GiveStmt:
        kw = self.advance()
        val_expr = None
        if self.peek().kind not in ("NEWLINE", "EOF", "DEDENT"):
            val_expr = self.parse_rhs_tuple_or_expr()
        self._end_simple_stmt(kw.line)
        return self._node(GiveStmt(value_expr=val_expr, line=kw.line))

    def parse_guard_stmt(self) -> GuardStmt:
        kw = self.advance()
        self.expect(":", msg=f"После guard ожидается ':' в строке {kw.line}.")
        body = self.parse_block()
        self.skip_newlines()
        handlers: list[GuardHandler] = []
        while self.peek().kind == "KW" and self.peek().value == "on_error":
            oh = self.advance()
            err_type = None
            if self.peek().kind == "IDENT":
                err_type = self.advance().value
            self.expect(":", msg=f"После on_error ожидается ':' в строке {oh.line}.")
            h_body = self.parse_block()
            handlers.append(GuardHandler(error_type=err_type, body=h_body, line=oh.line))
            self.skip_newlines()
        if not handlers:
            raise SandboxError("После блока 'guard:' должен идти хотя бы один блок 'on_error:'.", line=kw.line, error_type="SyntaxError")
        return self._node(GuardStmt(body=body, handlers=handlers, line=kw.line))

    # --- Expressions ---

    def parse_expr(self) -> Any:
        return self.parse_or()

    def parse_or(self) -> Any:
        left = self.parse_and()
        values = [left]
        while self.match("KW", "or"):
            values.append(self.parse_and())
        if len(values) == 1:
            return left
        return self._node(BoolExpr(op="or", values=values, line=left.line))

    def parse_and(self) -> Any:
        left = self.parse_not()
        values = [left]
        while self.match("KW", "and"):
            values.append(self.parse_not())
        if len(values) == 1:
            return left
        return self._node(BoolExpr(op="and", values=values, line=left.line))

    def parse_not(self) -> Any:
        if self.peek().kind == "KW" and self.peek().value == "not":
            tok = self.advance()
            return self._node(UnaryExpr(op="not", operand=self.parse_not(), line=tok.line))
        return self.parse_compare()

    def parse_compare(self) -> Any:
        left = self.parse_add()
        ops: list[str] = []
        comparators: list[Any] = []
        while True:
            tok = self.peek()
            if tok.kind == "OP" and tok.value in CMP_OPS:
                ops.append(self.advance().value)
                comparators.append(self.parse_add())
            elif tok.kind == "KW" and tok.value == "in":
                self.advance()
                ops.append("in")
                comparators.append(self.parse_add())
            elif tok.kind == "KW" and tok.value == "not" and self.peek(1).kind == "KW" and self.peek(1).value == "in":
                self.advance()
                self.advance()
                ops.append("not in")
                comparators.append(self.parse_add())
            else:
                break
        if not ops:
            return left
        return self._node(CompareExpr(left=left, ops=ops, comparators=comparators, line=left.line))

    def parse_add(self) -> Any:
        left = self.parse_mul()
        while self.peek().kind == "OP" and self.peek().value in ("+", "-"):
            op = self.advance().value
            right = self.parse_mul()
            left = self._node(BinaryExpr(op=op, left=left, right=right, line=left.line))
        return left

    def parse_mul(self) -> Any:
        left = self.parse_unary()
        while self.peek().kind == "OP" and self.peek().value in ("*", "/", "//", "%"):
            op = self.advance().value
            right = self.parse_unary()
            left = self._node(BinaryExpr(op=op, left=left, right=right, line=left.line))
        return left

    def parse_unary(self) -> Any:
        if self.peek().kind == "OP" and self.peek().value in ("+", "-"):
            tok = self.advance()
            return self._node(UnaryExpr(op=tok.value, operand=self.parse_unary(), line=tok.line))
        return self.parse_power()

    def parse_power(self) -> Any:
        left = self.parse_postfix()
        if self.peek().kind == "OP" and self.peek().value == "**":
            self.advance()
            right = self.parse_unary()
            return self._node(BinaryExpr(op="**", left=left, right=right, line=left.line))
        return left

    def parse_postfix(self) -> Any:
        expr = self.parse_primary()
        while True:
            tok = self.peek()
            if tok.kind == "(":
                if not isinstance(expr, VarExpr):
                    raise SandboxError("Вызывать можно только именованные команды и функции.", line=tok.line, error_type="SyntaxError")
                self.advance()
                args: list[Any] = []
                if self.peek().kind != ")":
                    while True:
                        args.append(self.parse_expr())
                        if not self.match(","):
                            break
                self.expect(")", msg=f"Ожидалась ')' после аргументов {expr.name}().")
                expr = self._node(CallExpr(callee_name=expr.name, args=args, line=tok.line))
                continue
            if tok.kind == "[":
                expr = self._parse_subscript(expr)
                continue
            if tok.kind == ".":
                if isinstance(expr, VarExpr) and expr.name == "robot":
                    raise SandboxError(
                        "Префикс 'robot.' удалён! Вызывайте команды напрямую: move(), turn_left(), turn_right(), collect(), interact().",
                        line=tok.line,
                        error_type="SyntaxError",
                    )
                raise SandboxError(
                    "Методы через точку не используются в языке CODEQUEST — используйте встроенные функции (например, add_item(arr, x) или lower(s)).",
                    line=tok.line,
                    error_type="SyntaxError",
                )
            break
        return expr

    def _parse_subscript(self, container: Any) -> SubscriptExpr:
        lbr = self.expect("[")
        lower = None
        upper = None
        step = None
        is_slice = False
        if self.peek().kind != ":":
            lower = self.parse_expr()
        if self.match(":"):
            is_slice = True
            if self.peek().kind not in (":", "]"):
                upper = self.parse_expr()
            if self.match(":"):
                if self.peek().kind != "]":
                    step = self.parse_expr()
        elif lower is None:
            raise SandboxError("Пустой индекс [].", line=lbr.line, error_type="SyntaxError")
        self.expect("]", msg=f"Ожидалась ']' в строке {lbr.line}.")
        return self._node(
            SubscriptExpr(
                container=container,
                index=None if is_slice else lower,
                is_slice=is_slice,
                lower=lower,
                upper=upper,
                step=step,
                line=lbr.line,
            )
        )

    def parse_primary(self) -> Any:
        tok = self.peek()
        if tok.kind == "NUMBER":
            self.advance()
            return self._node(LiteralExpr(value=tok.value, line=tok.line))
        if tok.kind == "STRING":
            self.advance()
            return self._node(LiteralExpr(value=tok.value, line=tok.line))
        if tok.kind == "KW":
            if tok.value == "true":
                self.advance()
                return self._node(LiteralExpr(value=True, line=tok.line))
            if tok.value == "false":
                self.advance()
                return self._node(LiteralExpr(value=False, line=tok.line))
            if tok.value == "null":
                self.advance()
                return self._node(LiteralExpr(value=None, line=tok.line))
        if tok.kind == "IDENT":
            self.advance()
            if tok.value in PYTHON_BUILTIN_HINTS and self.peek().kind == "(":
                raise SandboxError(PYTHON_BUILTIN_HINTS[tok.value], line=tok.line, error_type="SyntaxError")
            return self._node(VarExpr(name=tok.value, line=tok.line))
        if tok.kind == "[":
            self.advance()
            items: list[Any] = []
            if self.peek().kind != "]":
                while True:
                    items.append(self.parse_expr())
                    if not self.match(","):
                        break
                    if self.peek().kind == "]":
                        break
            self.expect("]", msg=f"Ожидалась ']' в строке {tok.line}.")
            return self._node(ListExpr(items=items, line=tok.line))
        if tok.kind == "{":
            self.advance()
            entries: list[tuple[Any, Any]] = []
            if self.peek().kind != "}":
                while True:
                    k = self.parse_expr()
                    self.expect(":", msg=f"Ожидалось ':' между ключом и значением в словаре (строка {tok.line}).")
                    v = self.parse_expr()
                    entries.append((k, v))
                    if not self.match(","):
                        break
                    if self.peek().kind == "}":
                        break
            self.expect("}", msg=f"Ожидалась '}}' в строке {tok.line}.")
            return self._node(MapExpr(entries=entries, line=tok.line))
        if tok.kind == "(":
            self.advance()
            if self.peek().kind == ")":
                self.advance()
                return self._node(TupleExpr(items=[], line=tok.line))
            first = self.parse_expr()
            if self.match(","):
                items = [first]
                if self.peek().kind != ")":
                    while True:
                        items.append(self.parse_expr())
                        if not self.match(","):
                            break
                        if self.peek().kind == ")":
                            break
                self.expect(")", msg=f"Ожидалась ')' в строке {tok.line}.")
                return self._node(TupleExpr(items=items, line=tok.line))
            self.expect(")", msg=f"Ожидалась ')' в строке {tok.line}.")
            return first

        raise SandboxError(
            f"Неожиданное выражение '{tok.value}' в строке {tok.line}.",
            line=tok.line,
            error_type="SyntaxError",
        )


# ---------------------------------------------------------------------------
# Evaluator
# ---------------------------------------------------------------------------

class SafeInterpreter:
    """Tree-walking interpreter for the custom CODEQUEST QuestScript language."""

    def __init__(self, robot_api: Any, max_steps: int = MAX_STEPS):
        self.robot_api = robot_api
        self.max_steps = max_steps
        self.stats = ExecutionStats()
        self.call_depth = 0

        self.robot_commands: dict[str, Any] = {
            "move": robot_api.move,
            "turn_left": robot_api.turn_left,
            "turn_right": robot_api.turn_right,
            "collect": robot_api.collect,
            "interact": robot_api.interact,
            "deliver": robot_api.deliver,
            "front_clear": robot_api.front_clear,
            "at_goal": robot_api.at_goal,
            "has_item": robot_api.has_item,
            "has_terminal": robot_api.has_terminal,
            "items_left": robot_api.items_left,
            "scan": robot_api.scan,
            "facing": robot_api.get_dir,
            "pos_x": robot_api.get_x,
            "pos_y": robot_api.get_y,
            "read_data": robot_api.read_data,
            "send": robot_api.send,
        }

        self.builtins: dict[str, Any] = {
            "say": self._fn_say,
            "numbers": self._fn_numbers,
            "length": len,
            "number": int,
            "decimal": float,
            "text": str,
            "flag": bool,
            "total": sum,
            "smallest": min,
            "largest": max,
            "positive": abs,
            "round_to": round,
            "sort_up": lambda x: sorted(x),
            "sort_down": lambda x: sorted(x, reverse=True),
            "with_index": lambda x: list(enumerate(x)),
            "add_item": self._fn_add_item,
            "take_last": self._fn_take_last,
            "combine": self._fn_combine,
            "copy_items": lambda x: list(x),
            "unique_items": self._fn_unique_items,
            "unique_sorted": lambda x: sorted(set(x)),
            "common_items": lambda a, b: sorted(set(a) & set(b)),
            "has_key": lambda d, k: k in d,
            "get_val": lambda d, k, default=None: d.get(k, default),
            "keys": lambda d: list(d.keys()),
            "values": lambda d: list(d.values()),
            "pairs": lambda d: list(d.items()),
            "copy_dict": lambda d: dict(d),
            "merge": self._fn_merge,
            "trim": lambda s: str(s).strip(),
            "lower": lambda s: str(s).lower(),
            "upper": lambda s: str(s).upper(),
            "replace": lambda s, old, new: str(s).replace(old, new),
            "split": lambda s, sep=None: str(s).split(sep),
            "join": lambda sep, arr: str(sep).join(str(x) for x in arr),
        }

    # --- Builtin helpers ---

    def _fn_say(self, *args: Any) -> None:
        if len(self.stats.logs) < MAX_OUTPUT_LINES:
            line = " ".join(str(a) for a in args)[:300]
            self.stats.logs.append(line)

    @staticmethod
    def _fn_numbers(*args: Any) -> list[int]:
        if len(args) not in (1, 2, 3):
            raise ValueError("numbers() принимает 1, 2 или 3 целых аргумента.")
        r = range(*args)
        if len(r) > MAX_LOOP_ITERATIONS:
            raise SandboxError(
                f"Слишком большой диапазон numbers() ({len(r)} > {MAX_LOOP_ITERATIONS}).",
                error_type="LimitError",
            )
        return list(r)

    @staticmethod
    def _fn_add_item(arr: list[Any], val: Any) -> None:
        if not isinstance(arr, list):
            raise TypeError("add_item() принимает список первым аргументом.")
        arr.append(val)

    @staticmethod
    def _fn_take_last(arr: list[Any]) -> Any:
        if not isinstance(arr, list):
            raise TypeError("take_last() принимает список.")
        if not arr:
            raise IndexError("Невозможно выполнить take_last() на пустом списке.")
        return arr.pop()

    @staticmethod
    def _fn_combine(a: list[Any], b: list[Any]) -> list[Any]:
        if not isinstance(a, list) or not isinstance(b, list):
            raise TypeError("combine() принимает два списка.")
        return list(a) + list(b)

    @staticmethod
    def _fn_unique_items(arr: Any) -> list[Any]:
        seen = []
        for item in arr:
            if item not in seen:
                seen.append(item)
        return seen

    @staticmethod
    def _fn_merge(base: dict[Any, Any], override: dict[Any, Any]) -> dict[Any, Any]:
        if not isinstance(base, dict) or not isinstance(override, dict):
            raise TypeError("merge() принимает два словаря.")
        res = dict(base)
        res.update(override)
        return res

    # --- Parsing & Execution ---

    def parse(self, code: str) -> list[Any]:
        if not isinstance(code, str):
            raise SandboxError("Код должен быть строкой.", error_type="ValidationError")
        if len(code) > MAX_CODE_LENGTH:
            raise SandboxError(
                f"Превышена максимальная длина кода ({MAX_CODE_LENGTH} символов).",
                error_type="ValidationError",
            )
        tokens = tokenize(code)
        parser = Parser(tokens)
        stmts = parser.parse_program()
        self._scan_features(stmts)
        return stmts

    def _scan_features(self, nodes: list[Any]) -> None:
        for st in nodes:
            if isinstance(st, (RepeatStmt, EachStmt)):
                self.stats.used_for = True
                self._scan_features(st.body)
            elif isinstance(st, DuringStmt):
                self.stats.used_while = True
                self._scan_features(st.body)
            elif isinstance(st, WhenStmt):
                self.stats.used_if = True
                for br in st.branches:
                    self._scan_features(br.body)
            elif isinstance(st, TaskDefStmt):
                self.stats.used_def = True
                self._scan_features(st.body)
            elif isinstance(st, GuardStmt):
                self.stats.used_try = True
                self._scan_features(st.body)
                for h in st.handlers:
                    self._scan_features(h.body)

    def execute(self, code: str) -> ExecutionStats:
        stmts = self.parse(code)
        env: dict[str, Any] = {}
        try:
            self._exec_block(stmts, env)
        except _StopSignal as exc:
            raise SandboxError("Команда 'stop' может использоваться только внутри цикла.", error_type="SyntaxError") from exc
        except _SkipSignal as exc:
            raise SandboxError("Команда 'skip' может использоваться только внутри цикла.", error_type="SyntaxError") from exc
        except _GiveSignal as exc:
            raise SandboxError("Команда 'give' может использоваться только внутри task.", error_type="SyntaxError") from exc
        return self.stats

    def _tick(self, line: int | None = None) -> None:
        self.stats.steps += 1
        if self.stats.steps > self.max_steps:
            raise SandboxError(
                f"Превышен лимит шагов выполнения ({self.max_steps}). Проверьте условия циклов.",
                line=line,
                error_type="TimeoutError",
            )

    def _exec_block(self, stmts: list[Any], env: dict[str, Any]) -> None:
        for stmt in stmts:
            self._exec_stmt(stmt, env)

    def _exec_stmt(self, stmt: Any, env: dict[str, Any]) -> None:
        line = getattr(stmt, "line", None)
        self._tick(line)

        if isinstance(stmt, StopStmt):
            raise _StopSignal()
        if isinstance(stmt, SkipStmt):
            raise _SkipSignal()
        if isinstance(stmt, GiveStmt):
            val = self._eval_expr(stmt.value_expr, env) if stmt.value_expr is not None else None
            raise _GiveSignal(val)
        if isinstance(stmt, ExprStmt):
            self._eval_expr(stmt.expr, env)
            return
        if isinstance(stmt, AssignStmt):
            val = self._eval_expr(stmt.value, env)
            if len(stmt.targets) == 1:
                self._assign_target(stmt.targets[0], val, env, line)
            else:
                try:
                    vals = list(val)
                except TypeError as exc:
                    raise SandboxError("Правую часть нельзя распаковать в переменные.", line=line, error_type="ValueError") from exc
                if len(vals) != len(stmt.targets):
                    raise SandboxError("Несовпадение количества значений при распаковке.", line=line, error_type="ValueError")
                for sub_t, sub_v in zip(stmt.targets, vals):
                    self._assign_target(sub_t, sub_v, env, line)
            return
        if isinstance(stmt, AugAssignStmt):
            current = self._eval_expr(stmt.target, env)
            rhs = self._eval_expr(stmt.value, env)
            base_op = stmt.op[:-1]
            new_val = self._apply_binop(base_op, current, rhs, line)
            self._assign_target(stmt.target, new_val, env, line)
            return
        if isinstance(stmt, WhenStmt):
            for br in stmt.branches:
                if br.cond_expr is None or bool(self._eval_expr(br.cond_expr, env)):
                    self._exec_block(br.body, env)
                    return
            return
        if isinstance(stmt, RepeatStmt):
            count = self._eval_expr(stmt.count_expr, env)
            if not isinstance(count, int) or isinstance(count, bool):
                raise SandboxError("repeat(n): ожидает целое число повторений.", line=line, error_type="TypeError")
            if count < 0:
                raise SandboxError("Число повторений в repeat() не может быть отрицательным.", line=line, error_type="ValueError")
            if count > MAX_LOOP_ITERATIONS:
                raise SandboxError(
                    f"Превышен лимит итераций repeat() ({MAX_LOOP_ITERATIONS}).",
                    line=line,
                    error_type="TimeoutError",
                )
            for _ in range(count):
                try:
                    self._exec_block(stmt.body, env)
                except _SkipSignal:
                    continue
                except _StopSignal:
                    break
            return
        if isinstance(stmt, EachStmt):
            iterable = self._eval_expr(stmt.iter_expr, env)
            try:
                iterator = iter(iterable)
            except TypeError as exc:
                raise SandboxError("Объект в цикле each не является перебираемым.", line=line, error_type="TypeError") from exc
            iters = 0
            for item in iterator:
                iters += 1
                if iters > MAX_LOOP_ITERATIONS:
                    raise SandboxError(
                        f"Превышен лимит итераций цикла each ({MAX_LOOP_ITERATIONS}).",
                        line=line,
                        error_type="TimeoutError",
                    )
                if len(stmt.targets) == 1:
                    self._assign_target(stmt.targets[0], item, env, line)
                else:
                    vals = list(item)
                    if len(vals) != len(stmt.targets):
                        raise SandboxError("Несовпадение элементов при распаковке в each.", line=line, error_type="ValueError")
                    for sub_t, sub_v in zip(stmt.targets, vals):
                        self._assign_target(sub_t, sub_v, env, line)
                try:
                    self._exec_block(stmt.body, env)
                except _SkipSignal:
                    continue
                except _StopSignal:
                    break
            return
        if isinstance(stmt, DuringStmt):
            iters = 0
            while bool(self._eval_expr(stmt.cond_expr, env)):
                iters += 1
                if iters > MAX_LOOP_ITERATIONS:
                    raise SandboxError(
                        f"Обнаружен потенциально бесконечный цикл during (лимит {MAX_LOOP_ITERATIONS} итераций).",
                        line=line,
                        error_type="InfiniteLoopError",
                    )
                try:
                    self._exec_block(stmt.body, env)
                except _SkipSignal:
                    continue
                except _StopSignal:
                    break
            return
        if isinstance(stmt, TaskDefStmt):
            params = [p.name for p in stmt.params]
            defaults = [self._eval_expr(p.default_expr, env) for p in stmt.params if p.default_expr is not None]
            env[stmt.name] = _UserTask(
                name=stmt.name,
                params=params,
                defaults=defaults,
                body=stmt.body,
                closure=env,
                lineno=line or 1,
            )
            return
        if isinstance(stmt, GuardStmt):
            try:
                self._exec_block(stmt.body, env)
            except SandboxError as exc:
                if exc.error_type in ("SecurityError", "TimeoutError", "InfiniteLoopError"):
                    raise
                handled = False
                for handler in stmt.handlers:
                    if handler.error_type is None or handler.error_type in ("Exception", exc.error_type):
                        self._exec_block(handler.body, env)
                        handled = True
                        break
                if not handled:
                    raise
            return

        raise SandboxError("Неподдерживаемая инструкция.", line=line, error_type="SyntaxError")

    def _assign_target(self, target: Any, value: Any, env: dict[str, Any], line: int | None) -> None:
        if isinstance(target, VarExpr):
            if target.name in self.robot_commands or target.name in self.builtins:
                raise SandboxError(
                    f"Нельзя перезаписывать встроенную команду '{target.name}'.",
                    line=line,
                    error_type="SecurityError",
                )
            env[target.name] = value
            return
        if isinstance(target, (TupleExpr, ListExpr)):
            vals = list(value)
            if len(vals) != len(target.items):
                raise SandboxError("Несовпадение количества значений при распаковке.", line=line, error_type="ValueError")
            for sub_t, sub_v in zip(target.items, vals):
                self._assign_target(sub_t, sub_v, env, line)
            return
        if isinstance(target, SubscriptExpr):
            container = self._eval_expr(target.container, env)
            idx = self._eval_expr(target.index, env)
            try:
                container[idx] = value
            except Exception as exc:
                raise SandboxError(f"Ошибка присваивания по индексу/ключу: {exc}", line=line, error_type="IndexError") from exc
            return
        raise SandboxError("Недопустимая цель присваивания.", line=line, error_type="SyntaxError")

    def _eval_expr(self, expr: Any, env: dict[str, Any]) -> Any:
        line = getattr(expr, "line", None)
        if isinstance(expr, LiteralExpr):
            return expr.value
        if isinstance(expr, VarExpr):
            if expr.name in env:
                return env[expr.name]
            if expr.name in self.builtins:
                return self.builtins[expr.name]
            if expr.name in PYTHON_BUILTIN_HINTS:
                raise SandboxError(PYTHON_BUILTIN_HINTS[expr.name], line=line, error_type="SyntaxError")
            raise SandboxError(f"Переменная или команда '{expr.name}' не определена.", line=line, error_type="NameError")
        if isinstance(expr, ListExpr):
            self.stats.used_list = True
            return [self._eval_expr(item, env) for item in expr.items]
        if isinstance(expr, TupleExpr):
            return tuple(self._eval_expr(item, env) for item in expr.items)
        if isinstance(expr, MapExpr):
            self.stats.used_dict = True
            res: dict[Any, Any] = {}
            for k_expr, v_expr in expr.entries:
                res[self._eval_expr(k_expr, env)] = self._eval_expr(v_expr, env)
            return res
        if isinstance(expr, UnaryExpr):
            val = self._eval_expr(expr.operand, env)
            if expr.op == "+":
                return +val
            if expr.op == "-":
                return -val
            if expr.op == "not":
                return not val
        if isinstance(expr, BinaryExpr):
            left = self._eval_expr(expr.left, env)
            right = self._eval_expr(expr.right, env)
            return self._apply_binop(expr.op, left, right, line)
        if isinstance(expr, BoolExpr):
            if expr.op == "and":
                val: Any = True
                for item in expr.values:
                    val = self._eval_expr(item, env)
                    if not val:
                        return val
                return val
            if expr.op == "or":
                val = False
                for item in expr.values:
                    val = self._eval_expr(item, env)
                    if val:
                        return val
                return val
        if isinstance(expr, CompareExpr):
            left = self._eval_expr(expr.left, env)
            for op, comp in zip(expr.ops, expr.comparators):
                right = self._eval_expr(comp, env)
                if not self._apply_cmp(op, left, right, line):
                    return False
                left = right
            return True
        if isinstance(expr, SubscriptExpr):
            container = self._eval_expr(expr.container, env)
            if expr.is_slice:
                low = self._eval_expr(expr.lower, env) if expr.lower is not None else None
                up = self._eval_expr(expr.upper, env) if expr.upper is not None else None
                st = self._eval_expr(expr.step, env) if expr.step is not None else None
                idx: Any = slice(low, up, st)
            else:
                idx = self._eval_expr(expr.index, env)
            try:
                return container[idx]
            except KeyError as exc:
                raise SandboxError(f"Ключ не найден: {exc}", line=line, error_type="KeyError") from exc
            except IndexError as exc:
                raise SandboxError("Выход за пределы списка/строки.", line=line, error_type="IndexError") from exc
            except TypeError as exc:
                raise SandboxError(f"Невозможно индексировать объект: {exc}", line=line, error_type="TypeError") from exc
        if isinstance(expr, CallExpr):
            return self._eval_call(expr, env, line)

        raise SandboxError("Неподдерживаемое выражение.", line=line, error_type="SyntaxError")

    def _apply_binop(self, op: str, left: Any, right: Any, line: int | None) -> Any:
        try:
            if op == "+":
                return left + right
            if op == "-":
                return left - right
            if op == "*":
                if (isinstance(left, (str, list, tuple)) and isinstance(right, int) and not isinstance(right, bool)):
                    if right > 500 or (right > 0 and len(left) * right > 500):
                        raise SandboxError("Слишком большое повторение последовательности (макс. 500).", line=line, error_type="LimitError")
                elif (isinstance(right, (str, list, tuple)) and isinstance(left, int) and not isinstance(left, bool)):
                    if left > 500 or (left > 0 and len(right) * left > 500):
                        raise SandboxError("Слишком большое повторение последовательности (макс. 500).", line=line, error_type="LimitError")
                return left * right
            if op == "/":
                return left / right
            if op == "//":
                return left // right
            if op == "%":
                return left % right
            if op == "**":
                if isinstance(right, (int, float)) and not isinstance(right, bool):
                    if abs(right) > 1000:
                        raise SandboxError("Слишком большая степень.", line=line, error_type="LimitError")
                    if (
                        isinstance(left, int)
                        and not isinstance(left, bool)
                        and isinstance(right, int)
                        and right >= 0
                        and left not in (-1, 0, 1)
                        and abs(left).bit_length() * right > 4096
                    ):
                        raise SandboxError("Слишком большой результат возведения в степень.", line=line, error_type="LimitError")
                return left ** right
        except OverflowError as exc:
            raise SandboxError("Переполнение при вычислении операции.", line=line, error_type="LimitError") from exc
        except ZeroDivisionError as exc:
            raise SandboxError("Деление на ноль.", line=line, error_type="ZeroDivisionError") from exc
        except TypeError as exc:
            raise SandboxError(f"Несовместимые типы для операции '{op}': {exc}", line=line, error_type="TypeError") from exc
        raise SandboxError(f"Неподдерживаемая операция '{op}'.", line=line, error_type="SyntaxError")

    @staticmethod
    def _apply_cmp(op: str, left: Any, right: Any, line: int | None) -> bool:
        try:
            if op == "==":
                return left == right
            if op == "!=":
                return left != right
            if op == "<":
                return left < right
            if op == "<=":
                return left <= right
            if op == ">":
                return left > right
            if op == ">=":
                return left >= right
            if op == "in":
                return left in right
            if op == "not in":
                return left not in right
        except TypeError as exc:
            raise SandboxError(f"Невозможно сравнить значения оператором '{op}': {exc}", line=line, error_type="TypeError") from exc
        return False

    def _eval_call(self, call: CallExpr, env: dict[str, Any], line: int | None) -> Any:
        fn_name = call.callee_name
        args = [self._eval_expr(a, env) for a in call.args]

        if fn_name in self.robot_commands:
            try:
                return self.robot_commands[fn_name](*args)
            except SandboxError:
                raise
            except TypeError as exc:
                raise SandboxError(f"Неверные аргументы команды {fn_name}(): {exc}", line=line, error_type="TypeError") from exc

        if fn_name in self.builtins:
            fn = self.builtins[fn_name]
            try:
                return fn(*args)
            except SandboxError:
                raise
            except ValueError as exc:
                raise SandboxError(f"ValueError: {exc}", line=line, error_type="ValueError") from exc
            except IndexError as exc:
                raise SandboxError(f"IndexError: {exc}", line=line, error_type="IndexError") from exc
            except KeyError as exc:
                raise SandboxError(f"KeyError: {exc}", line=line, error_type="KeyError") from exc
            except TypeError as exc:
                raise SandboxError(f"TypeError: {exc}", line=line, error_type="TypeError") from exc
            except Exception as exc:
                raise SandboxError(f"Ошибка вызова {fn_name}(): {exc}", line=line, error_type="RuntimeError") from exc

        if fn_name in env and isinstance(env[fn_name], _UserTask):
            return self._call_user_task(env[fn_name], args, line)

        if fn_name in PYTHON_BUILTIN_HINTS:
            raise SandboxError(PYTHON_BUILTIN_HINTS[fn_name], line=line, error_type="SyntaxError")

        raise SandboxError(f"Команда или задача '{fn_name}()' не определена.", line=line, error_type="NameError")

    def _call_user_task(self, fn: _UserTask, args: list[Any], line: int | None) -> Any:
        self.call_depth += 1
        if self.call_depth > MAX_CALL_DEPTH:
            self.call_depth -= 1
            raise SandboxError(
                f"Превышена максимальная глубина вызовов ({MAX_CALL_DEPTH}).",
                line=line,
                error_type="RecursionError",
            )
        try:
            local_env: dict[str, Any] = dict(fn.closure)
            num_params = len(fn.params)
            num_defaults = len(fn.defaults)
            if len(args) > num_params:
                raise SandboxError(
                    f"Задача {fn.name}() принимает не более {num_params} аргументов.",
                    line=line,
                    error_type="TypeError",
                )
            bound: dict[str, Any] = {}
            for idx, val in enumerate(args):
                bound[fn.params[idx]] = val
            for idx, param in enumerate(fn.params):
                if param not in bound:
                    default_idx = idx - (num_params - num_defaults)
                    if default_idx >= 0:
                        bound[param] = copy.deepcopy(fn.defaults[default_idx])
                    else:
                        raise SandboxError(
                            f"В задаче {fn.name}() отсутствует обязательный аргумент '{param}'.",
                            line=line,
                            error_type="TypeError",
                        )
            local_env.update(bound)
            try:
                self._exec_block(fn.body, local_env)
            except _GiveSignal as ret:
                return ret.value
            return None
        finally:
            self.call_depth -= 1
