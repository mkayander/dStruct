"""Hosted algorithm profile. Compile only a checked tree with a closed namespace."""

import ast
import builtins
import heapq
import math
from collections import deque


def as_text(value=""):
    return str(value)


def interruptible_sum(iterable, /, start=0):
    # Native range reduction can stay inside C until Chromium's delayed kill.
    # Return to Python between values so Pyodide can observe the interrupt.
    return sum((item for item in iterable), start)


def make_buffer(source=0):
    return bytearray(source)


def show(*values, sep=" ", end="\n"):
    # No file, codec or stream arguments cross the guest boundary.
    print(*values, sep=sep, end=end)


def read_line(prompt=""):
    return input(prompt)


def algorithm_program(source, entry):
    allowed = {name: getattr(builtins, name) for name in """
        abs all any bool chr dict divmod enumerate filter float frozenset
        int iter len list map max min next ord range reversed round set
        sorted tuple zip
        """.split()}
    allowed.update(
        str=as_text,
        print=show,
        input=read_line,
        bytearray=make_buffer,
        sum=interruptible_sum,
    )
    helpers = {
        "collections": {"deque": deque},
        "heapq": {
            "heappop": heapq.heappop,
            "heappush": heapq.heappush,
            "heapify": heapq.heapify,
        },
        "math": {
            "sqrt": math.sqrt,
            "floor": math.floor,
            "ceil": math.ceil,
            "inf": math.inf,
            "gcd": math.gcd,
            "isqrt": math.isqrt,
        },
    }
    methods = set("""
        add append appendleft bit_count bit_length capitalize casefold clear
        copy count difference difference_update discard endswith extend
        extendleft find get index intersection intersection_update isalnum
        isalpha isascii isdecimal isdigit isdisjoint islower isspace issubset
        issuperset isupper items join keys lower lstrip partition pop popleft
        popitem remove removeprefix removesuffix replace reverse rfind rindex
        rotate rpartition rsplit rstrip setdefault sort split splitlines
        startswith strip symmetric_difference title union update upper values
        """.split())
    nodes = {
        ast.Module,
        ast.Expr,
        ast.Assign,
        ast.AugAssign,
        ast.NamedExpr,
        ast.If,
        ast.IfExp,
        ast.For,
        ast.While,
        ast.Break,
        ast.Continue,
        ast.Pass,
        ast.Return,
        ast.FunctionDef,
        ast.arguments,
        ast.arg,
        ast.Lambda,
        ast.Call,
        ast.keyword,
        ast.Name,
        ast.Load,
        ast.Store,
        ast.Constant,
        ast.List,
        ast.Tuple,
        ast.Set,
        ast.Dict,
        ast.Slice,
        ast.Subscript,
        ast.Starred,
        ast.ListComp,
        ast.SetComp,
        ast.DictComp,
        ast.GeneratorExp,
        ast.comprehension,
        ast.Nonlocal,
        ast.Compare,
        ast.Eq,
        ast.NotEq,
        ast.Lt,
        ast.LtE,
        ast.Gt,
        ast.GtE,
        ast.Is,
        ast.IsNot,
        ast.In,
        ast.NotIn,
        ast.BoolOp,
        ast.And,
        ast.Or,
        ast.UnaryOp,
        ast.Not,
        ast.Invert,
        ast.USub,
        ast.UAdd,
        ast.BinOp,
        ast.Add,
        ast.Sub,
        ast.Mult,
        ast.Div,
        ast.FloorDiv,
        ast.Mod,
        ast.Pow,
        ast.BitAnd,
        ast.BitOr,
        ast.BitXor,
        ast.LShift,
        ast.RShift,
    }
    imports = []
    namespace = {"__builtins__": allowed}
    tree = ast.parse(source, filename="<playground>")
    pending = [(tree, None, 0)]
    count = 0
    functions = set()
    errors = set()
    while pending:
        node, parent, depth = pending.pop()
        count += 1
        if depth > 64 or count > 4096:
            raise ValueError("Python beta: simplify the program")
        kind = type(node)
        supported = kind in nodes
        if kind is ast.Name:
            supported = (not node.id.startswith("_") or node.id == "_") and (
                node.id not in ("ValueError", "RuntimeError") or node in errors
            )
        elif kind is ast.arg:
            supported = node.annotation is None and (
                not node.arg.startswith("_") or node.arg == "_"
            )
        elif kind is ast.FunctionDef:
            supported = (
                not node.name.startswith("_")
                and not node.decorator_list
                and node.returns is None
                and not getattr(node, "type_params", ())
            )
            if parent is tree:
                functions.add(node.name)
        elif kind is ast.comprehension:
            supported = not node.is_async
        elif kind is ast.Attribute:
            supported = (
                type(parent) is ast.Call
                and parent.func is node
                and node.attr in methods
                and type(node.ctx) is ast.Load
            )
        elif kind is ast.Constant:
            supported = type(node.value) in (str, int, float, bool, type(None))
        elif kind is ast.ImportFrom and parent is tree and node.level == 0:
            library = helpers.get(node.module, {})
            supported = all(
                alias.name in library and alias.asname is None for alias in node.names
            )
            if supported:
                count += len(node.names)
                if count > 4096:
                    raise ValueError("Python beta: simplify the program")
                imports.append((node, library))
                continue
        elif kind is ast.Raise:
            supported = (
                node.cause is None
                and type(node.exc) is ast.Call
                and type(node.exc.func) is ast.Name
                and node.exc.func.id in ("ValueError", "RuntimeError")
            )
            if supported:
                errors.add(node.exc.func)
        if not supported:
            raise ValueError(
                "Python beta: unsupported "
                + kind.__name__
                + " on line "
                + str(getattr(node, "lineno", 1))
            )
        pending.extend((child, node, depth + 1) for child in ast.iter_child_nodes(node))
    if entry and entry not in functions:
        raise ValueError("Python beta: choose a top-level function or run a script")
    # Only insert trusted loads after the submitted AST has passed validation.
    for node, library in imports:
        index = tree.body.index(node)
        bindings = []
        for alias in node.names:
            key = "_helper_" + alias.name
            allowed[key] = library[alias.name]
            assignment = ast.Assign(
                [ast.Name(alias.name, ast.Store())], ast.Name(key, ast.Load())
            )
            bindings.append(ast.copy_location(assignment, node))
        tree.body[index : index + 1] = bindings
    ast.fix_missing_locations(tree)
    allowed.update(ValueError=ValueError, RuntimeError=RuntimeError)
    return compile(tree, "<playground>", "exec", dont_inherit=True), namespace
