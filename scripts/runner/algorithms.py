"""Hosted algorithm profile. Compile only a checked tree with a closed namespace."""

import __future__
import ast
import bisect
import builtins
import heapq
import math
from collections import Counter, defaultdict, deque


def as_text(value=""):
    return str(value)


def interruptible_sum(iterable, /, start=0):
    # Native range reduction can stay inside C until Chromium's delayed kill.
    # Return to Python between values so Pyodide can observe the interrupt.
    return sum((item for item in iterable), start)


def interruptible_reduction(operation):
    # Single-iterable builtins can otherwise scan a range in one native call.
    def reduce(*args, **kwargs):
        if len(args) == 1:
            return operation((item for item in args[0]), **kwargs)
        return operation(*args, **kwargs)
    return reduce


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
    for operation in (min, max, any, all):
        allowed[operation.__name__] = interruptible_reduction(operation)
    helpers = {
        "bisect": {
            "bisect": bisect.bisect,
            "bisect_left": bisect.bisect_left,
            "bisect_right": bisect.bisect_right,
            "insort": bisect.insort,
            "insort_left": bisect.insort_left,
            "insort_right": bisect.insort_right,
        },
        "collections": {"deque": deque, "Counter": Counter, "defaultdict": defaultdict},
        "heapq": {
            "heappop": heapq.heappop,
            "heappush": heapq.heappush,
            "heapify": heapq.heapify,
            "heappushpop": heapq.heappushpop,
            "heapreplace": heapq.heapreplace,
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
        most_common elements subtract total insert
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
        ast.AnnAssign,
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
    hints = {"List", "Tuple", "Set", "Dict", "Optional", "Union", "Sequence",
             "Iterable", "DefaultDict", "Deque", "FrozenSet", "Any", "Callable"}
    imports = []
    namespace = {"__builtins__": allowed}
    tree = ast.parse(source, filename="<playground>")
    # Lower only the stateless one-method pattern. Never construct a class,
    # execute a class body or grant arbitrary attribute access.
    wrapper = None
    if entry.startswith("Solution."):
        candidates = [item for item in tree.body if type(item) is ast.ClassDef]
        if len(candidates) != 1:
            raise ValueError("Python beta: choose a single Solution method")
        wrapper = candidates[0]
        if (wrapper.name != "Solution" or wrapper.bases or wrapper.keywords
                or wrapper.decorator_list or getattr(wrapper, "type_params", ())
                or len(wrapper.body) != 1 or type(wrapper.body[0]) is not ast.FunctionDef):
            raise ValueError("Python beta: expected a plain Solution method")
        method = wrapper.body[0]
        params = method.args
        if (entry != "Solution." + method.name or params.posonlyargs or not params.args
                or params.args[0].arg != "self" or len(params.defaults) >= len(params.args)):
            raise ValueError("Python beta: expected a Solution method with self")
        if any(isinstance(item, ast.arg) and item.arg == "self"
               for item in ast.walk(params) if item is not params.args[0]):
            raise ValueError("Python beta: duplicate self parameter")
        tree.body[tree.body.index(wrapper)] = method
        entry = method.name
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
            if wrapper and node.id in ("self", "Solution"):
                raise ValueError("Python beta: only stateless Solution methods are supported")
            supported = (not node.id.startswith("_") or node.id == "_") and (
                node.id not in ("ValueError", "RuntimeError") or node in errors
            )
        elif kind is ast.arg:
            supported = not node.arg.startswith("_") or node.arg == "_"
        elif kind is ast.FunctionDef:
            supported = (
                not node.name.startswith("_")
                and not node.decorator_list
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
            # Annotations are deferred. Never load typing objects into guest scope.
            if node.module == "typing" and all(
                    alias.name in hints and alias.asname is None for alias in node.names):
                count += len(node.names)
                if count > 4096:
                    raise ValueError("Python beta: simplify the program")
                tree.body.remove(node)
                continue
            library = helpers.get(node.module, {})
            supported = all(
                alias.name in library and (
                    alias.asname is None or (
                        not alias.asname.startswith("_")
                        and alias.asname not in ("ValueError", "RuntimeError")
                    )
                ) for alias in node.names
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
    if wrapper:
        method.args.args.pop(0)
        method.name = "_solution_entry"
    # Only insert trusted loads after the submitted AST has passed validation.
    for node, library in imports:
        index = tree.body.index(node)
        bindings = []
        for alias in node.names:
            key = "_helper_" + alias.name
            allowed[key] = library[alias.name]
            assignment = ast.Assign(
                [ast.Name(alias.asname or alias.name, ast.Store())], ast.Name(key, ast.Load())
            )
            bindings.append(ast.copy_location(assignment, node))
        tree.body[index : index + 1] = bindings
    ast.fix_missing_locations(tree)
    allowed.update(ValueError=ValueError, RuntimeError=RuntimeError)
    # Keep annotations as text. Never resolve a typing module or evaluate
    # annotations, and still apply the normal syntax and complexity checks.
    return compile(
        tree, "<playground>", "exec",
        flags=__future__.annotations.compiler_flag, dont_inherit=True,
    ), namespace
