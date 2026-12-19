"""QuestGuide — rule-based educational mentor & error analyzer for CODEQUEST."""

from __future__ import annotations

import json
from typing import Any, Protocol


class MentorAdapter(Protocol):
    def analyze(self, level: dict[str, Any], code: str, error: dict[str, Any] | None) -> dict[str, Any]:
        ...


class RuleBasedQuestGuide:
    """Deterministic, zero-API mentor that diagnoses syntax/logic mistakes and reveals 3-tier hints."""

    CONCEPT_TIPS = {
        "sequence": "Команды выполняются строго сверху вниз, строка за строкой. Следите за направлением робота после поворотов.",
        "variables": "Переменная объявляется через let: например, let steps = 4. Затем её можно передать в move(steps).",
        "conditions": "Конструкция when проверяет условие (например, when front_clear():). Тело блока пишется с отступом в 4 пробела.",
        "loops": "Цикл repeat(n): повторяет блок кода n раз, each x in list: перебирает элементы, а during выполняется пока условие истинно.",
        "functions": "Подпрограмма создаётся через task my_task(): и возвращает результат командой give.",
        "lists": "Списки хранят упорядоченные элементы в квадратных скобках [a, b, c]. Первый элемент имеет индекс 0.",
        "dicts": "Словари связывают ключи со значениями {'key': value}. Безопасный доступ — через get_val(d, 'key', default).",
        "debugging": "Читайте номер строки в ошибке и проверяйте границы индексов, деление на ноль, отступы и блок guard / on_error.",
        "algorithms": "Разбивайте сложную задачу на шаги: сбор данных, сравнение/сортировка, затем точное действие робота.",
        "nexus": "Комбинируйте task, repeat/during, when/otherwise и структуры данных в чистую модульную программу.",
    }

    def diagnose(
        self,
        level: dict[str, Any],
        code: str,
        error: dict[str, Any] | None = None,
        failure_reason: str | None = None,
    ) -> dict[str, Any]:
        concept = level.get("concept_tag", "sequence")
        concept_tip = self.CONCEPT_TIPS.get(concept, self.CONCEPT_TIPS["sequence"])

        if not code.strip():
            return {
                "status": "failed",
                "diagnosis": "Редактор кода пока пуст.",
                "suggestion": "Начните с базовой команды, например move(), и нажмите ЗАПУСТИТЬ, чтобы увидеть реакцию робота.",
                "concept_tip": concept_tip,
                "problem_line": 1,
            }

        if error:
            etype = error.get("type", "Error")
            msg = error.get("message", "")
            line = error.get("line")

            if etype == "SyntaxError":
                suggestion = "Проверьте синтаксис CODEQUEST: двоеточия после repeat()/during/when/task, скобки () и отступы в 4 пробела."
            elif etype == "NameError":
                suggestion = "Имя переменной, команды или задачи не найдено. Проверьте опечатки и объявите переменную через let до использования."
            elif etype == "CollisionError":
                suggestion = "Робот упёрся в стену. Перед движением проверьте повороты или используйте when front_clear():."
            elif etype == "GateLockedError":
                suggestion = "Впереди закрытый лазерный шлюз. Сначала подведите робота к терминалу (T) и вызовите interact()."
            elif etype in ("InfiniteLoopError", "TimeoutError"):
                suggestion = "Цикл выполняется слишком долго. Убедитесь, что внутри during есть движение к цели (например, during not at_goal():)."
            elif etype == "SecurityError":
                suggestion = "Используйте только команды робота и конструкции игрового языка CODEQUEST."
            elif etype == "AttributeError":
                suggestion = "Вызывайте команды напрямую без префикса: move(), turn_left(), turn_right(), collect(), interact()."
            else:
                suggestion = "Сверьте логику программы с целью миссии и проверьте промежуточные значения через say()."

            return {
                "status": "failed",
                "diagnosis": msg,
                "suggestion": suggestion,
                "concept_tip": concept_tip,
                "problem_line": line,
            }

        if failure_reason:
            return {
                "status": "failed",
                "diagnosis": failure_reason,
                "suggestion": "Программа завершилась без сбоя, но цель миссии выполнена не полностью. Проверьте кристаллы, терминалы и итоговую клетку (G).",
                "concept_tip": concept_tip,
                "problem_line": None,
            }

        return {
            "status": "passed",
            "diagnosis": "Код выглядит корректно!",
            "suggestion": "Можете запустить программу или оптимизировать количество команд для получения 3 звёзд.",
            "concept_tip": concept_tip,
            "problem_line": None,
        }

    def get_hint(self, level: dict[str, Any], tier: int) -> dict[str, Any]:
        hints_raw = level.get("hints_json") or "[]"
        hints = json.loads(hints_raw) if isinstance(hints_raw, str) else hints_raw
        tier = max(1, min(3, tier))
        idx = min(tier - 1, max(0, len(hints) - 1))
        hint_text = hints[idx] if hints else self.CONCEPT_TIPS.get(level.get("concept_tag", "sequence"), "")
        tier_labels = {
            1: "HINT 1 — Направление решения",
            2: "HINT 2 — Объяснение концепции",
            3: "HINT 3 — Пример аналогичного приёма",
        }
        return {
            "tier": tier,
            "label": tier_labels[tier],
            "text": hint_text,
            "concept_tip": self.CONCEPT_TIPS.get(level.get("concept_tag", "sequence"), ""),
        }


quest_guide = RuleBasedQuestGuide()
