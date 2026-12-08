"""Small, side-effect-free expression evaluator for fictional lesson data."""

import ast
import base64
import binascii
import time
from types import MappingProxyType

MAX_SOURCE_CHARS = 512
MAX_SOURCE_BYTES = 1024
MAX_NODES = 48
MAX_DEPTH = 12
MAX_TEXT_BYTES = 512
MAX_STATEMENTS = 12
MAX_DEBUG_BYTES = 1024
EVALUATION_SECONDS = 0.05


class ConsoleRejected(ValueError):
    pass


class ConsoleSyntaxError(ConsoleRejected):
    pass


class ConsoleTimeout(RuntimeError):
    pass


def check_deadline(deadline):
    if time.monotonic() >= deadline:
        raise ConsoleTimeout


def check_text(value, limit):
    try:
        size = len(value.encode("utf-8"))
    except UnicodeEncodeError:
        raise ConsoleRejected("Use valid Unicode text") from None
    if size > limit:
        raise ConsoleRejected(f"Text exceeds the {limit}-byte limit")
    return value


def check_source(code):
    if len(code) > MAX_SOURCE_CHARS:
        raise ConsoleRejected(f"Use at most {MAX_SOURCE_CHARS} characters")
    if "\x00" in code:
        raise ConsoleRejected("Source cannot contain null characters")
    return check_text(code, MAX_SOURCE_BYTES)


def decode64(value):
    try:
        return base64.b64decode(value, validate=True).decode("utf-8")
    except (ValueError, binascii.Error):
        raise ValueError("decode64 needs valid Base64 that decodes to UTF-8 text") from None


def prefix8(value):
    return value[:8]


FUNCTIONS = MappingProxyType({"decode64": decode64, "lower": str.lower, "prefix8": prefix8})
UNSUPPORTED = "Use lesson inputs, text, True or False, the listed functions, ==, or and"


def parse_source(code, deadline):
    check_deadline(deadline)
    source = check_source(code).strip()
    try:
        tree = ast.parse(source, mode="exec")
    except SyntaxError as error:
        raise ConsoleSyntaxError(f"Python syntax error on line {error.lineno or 1}. Check brackets, quotes, and punctuation.") from None
    except RecursionError:
        raise ConsoleRejected("Simplify your expression to fit the lesson") from None
    for statement in tree.body:
        if isinstance(statement, (ast.Import, ast.ImportFrom)):
            raise ConsoleRejected(f"Imports are blocked in this lesson (line {statement.lineno}).")
    if not tree.body:
        raise ConsoleSyntaxError("Python syntax error. Enter code to test.")
    return source, tree.body


def parse_program(code, names, functions, deadline, *, allow_or=False):
    source, body = parse_source(code, deadline)
    if len(body) > MAX_STATEMENTS:
        raise ConsoleRejected(f"Use at most {MAX_STATEMENTS} statements.")
    known_names = set(names)
    reserved = known_names | FUNCTIONS.keys() | {"print"}
    remaining = MAX_NODES
    program = []
    for index, statement in enumerate(body):
        check_deadline(deadline)
        final = index == len(body) - 1
        match statement:
            case ast.Assign(targets=[ast.Name(id=name) as target], value=value) if (
                name.isascii() and not name.startswith("__") and name not in reserved
                and ast.get_source_segment(source, target) == name
            ):
                operation = "assign"
            case ast.Expr(value=ast.Call(func=ast.Name(id="print") as function,
                                         args=[value], keywords=[])) if (
                ast.get_source_segment(source, function) == "print"
            ):
                operation, name = "print", None
            case (ast.Expr(value=value) | ast.Return(value=value)) if final and value is not None:
                operation, name = "result", None
            case _:
                raise ConsoleRejected("Use local assignments, print(value), and a final expression or return.")
        remaining -= 1 + validate_expression(
            value, source, known_names, functions, deadline, remaining - 1, allow_or=allow_or
        )
        program.append((operation, name, value))
        if operation == "assign":
            known_names.add(name)
    return program


def validate_expression(expression, source, names, functions, deadline, budget, *, allow_or=False):
    pending = [(expression, 1)]
    count = 0
    while pending:
        check_deadline(deadline)
        node, depth = pending.pop()
        count += 1
        if count > budget or depth > MAX_DEPTH:
            raise ConsoleRejected("Simplify your expression to fit the lesson")
        match node:
            case ast.Constant(value=value) if type(value) is str:
                check_text(value, MAX_TEXT_BYTES)
            case ast.Constant(value=value) if type(value) is bool:
                pass
            case ast.Name(id=name) if name in names and ast.get_source_segment(source, node) == name:
                pass
            case ast.Call(func=ast.Name(id=name) as function, args=[argument], keywords=[]) if (
                name in functions and ast.get_source_segment(source, function) == name
            ):
                pending.append((argument, depth + 1))
            case ast.Compare(left=left, ops=[ast.Eq()], comparators=[right]):
                pending.extend(((left, depth + 1), (right, depth + 1)))
            case ast.BoolOp(op=op, values=values) if (
                isinstance(op, ast.And) or (allow_or and isinstance(op, ast.Or))
            ):
                pending.extend((value, depth + 1) for value in values)
            case _:
                raise ConsoleRejected(UNSUPPORTED + ("; this lesson also supports or" if allow_or else ""))
    return count


def run_program(program, inputs, deadline, debug):
    values = dict(inputs)
    debug_bytes = 0
    for operation, name, expression in program:
        value = evaluate(expression, values, deadline)
        if operation == "assign":
            values[name] = value
        elif operation == "print":
            line = str(value)
            debug_bytes += len(line.encode("utf-8")) + 1
            if debug_bytes > MAX_DEBUG_BYTES:
                raise ValueError(f"Debug output exceeds {MAX_DEBUG_BYTES} bytes for this test.")
            debug.append(line)
        else:
            return value
    raise ValueError("Add a final expression or return to give the test a result.")


def evaluate(node, inputs, deadline):
    check_deadline(deadline)
    match node:
        case ast.Constant(value=value):
            result = value
        case ast.Name(id=name):
            result = inputs[name]
        case ast.Call(func=ast.Name(id=name), args=[argument]):
            value = evaluate(argument, inputs, deadline)
            if type(value) is not str:
                raise ValueError(f"{name} needs a text input")
            result = FUNCTIONS[name](value)
        case ast.Compare(left=left, ops=[ast.Eq()], comparators=[right]):
            result = evaluate(left, inputs, deadline) == evaluate(right, inputs, deadline)
        case ast.BoolOp(op=op, values=values):
            stop_value = isinstance(op, ast.Or)
            result = not stop_value
            for operand in values:
                value = evaluate(operand, inputs, deadline)
                if type(value) is not bool:
                    raise ValueError(f"{'or' if stop_value else 'and'} needs Boolean operands")
                if value == stop_value:
                    result = stop_value
                    break
        case _:
            raise ConsoleRejected(UNSUPPORTED)
    check_deadline(deadline)
    if type(result) is str:
        check_text(result, MAX_TEXT_BYTES)
    elif type(result) is not bool:
        raise ConsoleRejected("Lesson values must be text or Boolean")
    return result
