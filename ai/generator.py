"""
Lightweight math exercise generator used by the demo site.
It simulates AI-style outputs without external API calls.
"""

from __future__ import annotations

import json
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Dict, List


@dataclass
class Problem:
    question: str
    steps: str


def rand_int(a: int, b: int) -> int:
    return random.randint(a, b)


def arithmetic() -> Problem:
    a = rand_int(3, 18)
    b = rand_int(2, 12)
    op = random.choice(["+", "-", "×", "÷"])
    if op == "+":
        ans = a + b
        steps = f"分步：{a}+{b}={ans}"
        question = f"{a} + {b} = ?"
    elif op == "-":
        ans = a - b
        steps = f"分步：{a}-{b}={ans}"
        question = f"{a} - {b} = ?"
    elif op == "×":
        ans = a * b
        steps = f"分步：{a}×{b}={ans}"
        question = f"{a} × {b} = ?"
    else:
        # craft integer division
        ans = a
        dividend = a * b
        steps = f"{dividend} ÷ {b} = {ans}"
        question = f"{dividend} ÷ {b} = ?"
    return Problem(question, f"{steps}\n最终答案：{ans}")


def gcd(x: int, y: int) -> int:
    while y:
        x, y = y, x % y
    return x


def fractions() -> Problem:
    a, b = rand_int(1, 7), rand_int(2, 9)
    c, d = rand_int(1, 7), rand_int(2, 9)
    lcm = b * d // gcd(b, d)
    a_scaled, c_scaled = a * (lcm // b), c * (lcm // d)
    total = a_scaled + c_scaled
    g = gcd(total, lcm)
    num, den = total // g, lcm // g
    steps = "\n".join(
        [
            f"通分：{a}/{b}->{a_scaled}/{lcm}，{c}/{d}->{c_scaled}/{lcm}",
            f"相加：({a_scaled}+{c_scaled})/{lcm}={total}/{lcm}",
            f"约分：{total}/{lcm} -> {num}/{den}",
        ]
    )
    return Problem(f"{a}/{b} + {c}/{d} = ?", f"{steps}\n最终答案：{num}/{den}")


def equation() -> Problem:
    x = rand_int(2, 9)
    k = rand_int(2, 6)
    b = rand_int(-6, 6)
    result = k * x + b
    steps = "\n".join(
        [
            f"移项：{k}x = {result} {'- ' if b >=0 else '+ '}{abs(b)} = {result - b}",
            f"两边除以 {k}：x = ({result - b})/{k}",
            f"结果：x = {(result - b)/k}",
        ]
    )
    return Problem(f"求解方程：{k}x {('+ ' + str(b)) if b>=0 else ('- ' + str(abs(b)))} = {result}", steps)


GENERATORS: Dict[str, Callable[[], Problem]] = {
    "arithmetic": arithmetic,
    "fractions": fractions,
    "equation": equation,
}


def generate(topic: str = "arithmetic") -> Problem:
    gen = GENERATORS.get(topic, arithmetic)
    return gen()


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="Math exercise generator (offline, demo).")
    parser.add_argument("--topic", choices=list(GENERATORS.keys()), default="arithmetic", help="type of problem")
    parser.add_argument("--count", type=int, default=3, help="number of samples")
    args = parser.parse_args()

    items: List[Dict[str, str]] = []
    for _ in range(args.count):
        p = generate(args.topic)
        items.append({"question": p.question, "steps": p.steps})
        print(f"\nQ: {p.question}\n{p.steps}")

    out = Path("ai/output.json")
    out.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n已写入示例到 {out.resolve()}")


if __name__ == "__main__":
    main()
