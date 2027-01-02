"""One disposable interpreter and one isolated namespace per request."""
import contextlib
import io
import json
import math
import sys
import types
from collections import Counter, defaultdict, deque
from opcode import opname


def execute(job, observe, compiler=None):
    args = json.loads(job["input"])
    if type(args) is not list and not (
        type(args) is dict and all(type(key) is str for key in args)
    ):
        raise TypeError("Arguments must be a JSON array or named arguments object")
    entry = job["entry"]
    if compiler is not None:
        program, namespace = compiler(job["code"], entry)
        if entry.startswith("Solution."):
            if type(args) is dict and "self" in args:
                raise TypeError("Solution receiver cannot be supplied")
            entry = "_solution_entry"
    else:
        program = compile(job["code"], "<playground>", "exec", dont_inherit=True)
        namespace = {"__name__": "__main__"}
    ids = {}
    keep = []
    # Charge exact built-ins at first observation only. This limits the
    # tracer's retention of replaced buffers, not nested data or later growth.
    retained_bytes = 0
    sized_types = (list, tuple, dict, Counter, defaultdict, set, frozenset, deque, bytes, bytearray)
    size_of = sys.getsizeof
    tracing = job.get("trace", True)
    pip = job.get("pip") if tracing else None
    remaining = 257 if tracing else 0
    stdout = bytearray()
    frames = {}
    sequence = 0

    def snapshot(root, locals_only=False, *, final=False):
        seen = set()
        budget = 80

        def encode(value, depth=0):
            nonlocal budget, retained_bytes
            budget -= 1
            if depth > 5 or budget < 0:
                return {"$cut": True}
            kind = type(value)
            if kind is str:
                return value if len(value) <= 180 else {"$cut": True}
            if value is None or kind is bool:
                return value
            if kind is int:
                if value.bit_length() < 54:
                    return value
                if value.bit_length() < 320:
                    return {"$type": "integer", "value": str(value)}
                return {"$cut": True}
            if kind is float:
                return value if math.isfinite(value) else {"$type": str(value)}
            # Holding a view for identity tracking keeps its buffer exported,
            # preventing a resize even after the guest discards the view.
            if not final and kind is memoryview:
                return {"$cut": True}
            if type(kind) is not type:
                return {"$cut": True}
            identity = id(value)
            if locals_only and depth == 0:
                number = 0
            else:
                if identity not in ids:
                    if len(ids) >= 1024:
                        return {"$cut": True}
                    # Never call a guest-defined __sizeof__ during inspection.
                    if not final and kind in sized_types:
                        size = size_of(value)
                        if retained_bytes + size > 1024 * 1024:
                            return {"$cut": True}
                        retained_bytes += size
                    keep.append(value)
                    ids[identity] = len(ids) + 1
                number = ids[identity]
                if identity in seen:
                    return {"$ref": number}
                seen.add(identity)
            limit = 16
            label_kind = kind.__name__[:80]
            if kind is pip_list:
                # Final serialization must never report additional reads.
                pairs = enumerate(list.__iter__(value))
                label_kind = "list"
                limit = 60
            elif kind in (tuple, set, list, deque):
                pairs = enumerate(value)
                limit = 60
                if kind is deque:
                    label_kind = "list"
            elif kind in (dict, Counter, defaultdict):
                pairs = dict.items(value)
                label_kind = "dict"
            else:
                # A user-defined __dict__ property is executable code. Accept
                # only the built-in descriptor, without invoking __getattr__.
                descriptor = next(
                    (base.__dict__["__dict__"] for base in kind.__mro__
                     if "__dict__" in base.__dict__), None
                )
                if type(descriptor) is not types.GetSetDescriptorType:
                    return {"$type": label_kind, "$id": number}
                data = descriptor.__get__(value, kind)
                if type(data) is not dict:
                    return {"$cut": True}
                pairs = dict.items(data)
            fields = {}
            more = False
            for index, (key, child) in enumerate(pairs):
                if index >= limit or budget <= 0:
                    more = True
                    break
                if type(key) is str and len(key) <= 80:
                    label = key
                elif type(key) is int and key.bit_length() <= 64:
                    label = str(key)
                else:
                    more = True
                    continue
                if label in fields:
                    more = True
                    continue
                fields[label] = encode(child, depth + 1)
            return {"$id": number, "kind": label_kind, "fields": fields, "more": more}

        text = json.dumps(encode(root), separators=(",", ":"), ensure_ascii=False)
        return text if len(text.encode("utf-16-le", "surrogatepass")) <= 4000 else '{"$cut":true}'

    def emit(**event):
        nonlocal remaining
        if remaining > 0:
            remaining -= 1
            if not observe(json.dumps(event, separators=(",", ":"))):
                remaining = 0
            if remaining == 0:
                # The worker may keep computing after the recording cap.
                # Drop the retained identity graph and suspended frame references.
                if sys.gettrace() is trace:
                    sys.settrace(None)
                frames.clear()
                ids.clear()
                keep.clear()

    pip_list = None
    if pip and type(args) is list:
        # Only the puzzle's supplied lists are instrumented. Ordinary Python
        # jobs and disabled recordings retain native lists throughout.
        class Reads(list):
            def __init__(self, values, row=None):
                super().__init__(values)
                self.row = row
                self.width = len(values)
                if row is None:
                    self.pairs = {id(pair): pair for pair in values if type(pair) is list}

            def record(self, index, value):
                if self.row is None:
                    if (id(value) not in self.pairs or len(value) != 2 or
                            type(value[0]) is not int or type(value[1]) is not int or
                            not 1 <= value[0] <= args[0] or not 1 <= value[1] <= args[1]):
                        return
                    row, col = value[0] - 1, value[1] - 1
                else:
                    if index >= self.width:
                        return
                    row, col = self.row, index
                caller = sys._getframe(2)
                line = caller.f_lineno if caller.f_code.co_filename == "<playground>" else 0
                emit(kind="highlight", scope="pip", line=line,
                     value=json.dumps([row, col], separators=(",", ":")))

            def __getitem__(self, index):
                value = list.__getitem__(self, index)
                if remaining and type(index) is int:
                    self.record(index if index >= 0 else len(self) + index, value)
                return value

            def __iter__(self):
                for index, value in enumerate(list.__iter__(self)):
                    if remaining:
                        self.record(index, value)
                    yield value

        pip_list = Reads
        if pip == "grid" and args and type(args[0]) is list:
            for index, row in enumerate(args[0]):
                if type(row) is list and all(type(cell) in (int, float) for cell in row):
                    args[0][index] = Reads(row, index)
        elif (pip == "flood" and len(args) > 2 and type(args[2]) is list
              and type(args[0]) is int and type(args[1]) is int):
            args[2] = Reads(args[2])

    def capture(frame, state, line, entering=False, failed=False):
        values = {}
        bindings = {}
        local = frame.f_locals
        for name, value in local.items():
            if (type(name) is not str or len(name) > 80 or name.startswith("__")
                    or type(value) is types.FunctionType or type(value) is types.ModuleType
                    or type(value) is type):
                continue
            if len(values) >= 16:
                break
            values[name] = value
            owner = state["frame"]
            if name in frame.f_code.co_freevars:
                outer = frame.f_back
                while outer in frames:
                    if name in outer.f_code.co_cellvars:
                        owner = frames[outer]["frame"]
                        break
                    outer = outer.f_back
            bindings[name] = str(owner) + ":" + name
        removed = [name for name in state["names"] if name not in local]
        state["names"] = list(values)
        preview = snapshot(values, True)
        if failed:
            # Earlier expressions in a grouped line may have committed even
            # though the last one raised. Observe that state at the throw.
            emit(**state["header"], line=line, kind="exception", phase="throw",
                 value=state["error"], locals=preview, bindings=bindings, removed=removed)
        else:
            emit(**state["header"], line=line, kind="call" if entering else "line",
                 phase="enter" if entering else "after", value=preview,
                 bindings=bindings, removed=removed)

    # CPython reports a new line *before* execution. Commit the previous line
    # only when this invocation resumes, grouping semicolon-separated writes.
    def trace(frame, event, arg):
        nonlocal sequence
        if remaining <= 0 or frame.f_code.co_filename != "<playground>":
            return None
        line = max(1, frame.f_lineno or frame.f_code.co_firstlineno)
        if event == "call":
            # sys.settrace presents yields as returns and resumptions as new
            # calls. Leave suspended generator/coroutine internals opaque.
            if frame.f_code.co_flags & (0x20 | 0x80 | 0x200):
                return None
            sequence += 1
            scope = frame.f_code.co_name[:100]
            if compiler is not None and scope == "_solution_entry":
                scope = job["entry"]
            header = {"frame": sequence, "scope": scope}
            caller = frame.f_back
            while caller and caller not in frames:
                caller = caller.f_back
            if caller:
                header.update(parent=frames[caller]["frame"], callLine=max(1, caller.f_lineno))
            state = frames[frame] = dict(
                header=header, frame=sequence, pending=None, names=[]
            )
            capture(frame, state, line, True)
            return trace
        state = frames.get(frame)
        if not state:
            return None
        pending = state["pending"]
        if event == "exception":
            state["pending"] = None
            kind = arg[0]
            state["error"] = json.dumps(kind.__name__[:100] if type(kind) is type else "")
            capture(frame, state, line, failed=True)
        elif event == "line":
            if pending:
                capture(frame, state, pending)
            state["pending"] = line
        elif event == "return":
            del frames[frame]
            opcode = opname[frame.f_code.co_code[frame.f_lasti]]
            if opcode.startswith("RETURN"):
                if pending:
                    capture(frame, state, pending)
                if remaining:
                    emit(**state["header"], line=line, kind="return", phase="return",
                         value=snapshot(arg))
            else:
                emit(**state["header"], line=line, kind="exception", phase="unwind",
                     value=state.get("error", ""))
        return trace

    class Writer:
        def write(self, text):
            # Retain one overflow unit to distinguish exactly-full output.
            # Slice the input before encoding, even for one very large write.
            if (not tracing or pip) and len(stdout) < 4002:
                room = 4002 - len(stdout)
                prefix = str.__getitem__(text, slice(room // 2))
                stdout.extend(prefix.encode("utf-16-le", "surrogatepass")[:room])
            elif not pip and remaining > 0 and text and not str.isspace(text):
                # Checking whitespace must not copy a large padded string.
                prefix = str.__getitem__(text, slice(300))
                emit(kind="output", line=0, scope="print", value=json.dumps(prefix))
            return len(text)

        def flush(self):
            pass

    previous = sys.stdin
    try:
        sys.stdin = io.StringIO(job["stdin"])
        with contextlib.redirect_stdout(Writer()), contextlib.redirect_stderr(Writer()):
            if remaining and not pip:
                sys.settrace(trace)
            exec(program, namespace)
            result = None
            if entry:
                owner, dot, method = entry.partition(".")
                if dot and (owner != "Solution" or method.startswith("_")):
                    raise ValueError("Choose a function or a public Solution method")
                if owner not in namespace:
                    raise ValueError("Choose a defined function or leave the entry blank for a script")
                if compiler is not None and (dot or type(namespace[entry]) is not types.FunctionType
                                             or namespace[entry].__globals__ is not namespace
                                             or namespace[entry].__code__.co_name != entry):
                    raise ValueError("Python beta: choose a function defined in your program")
                function = getattr(namespace[owner](), method) if dot else namespace[entry]
                target = function.__func__ if type(function) is types.MethodType else function
                if type(target) is types.FunctionType and target.__code__.co_flags & (0x20 | 0x80 | 0x200):
                    raise TypeError("Async and generator entries are unsupported. Choose a synchronous function.")
                result = function(**args) if type(args) is dict else function(*args)
            keep.clear()
            # Final snapshots are standalone. IDs must not depend on tracing.
            ids.clear()
            value = snapshot(result, final=True)
            ids.clear()
            response = {"value": value, "argumentsAfter": snapshot(args, final=True)}
            if stdout:
                response["stdout"] = (
                    stdout[:3998].decode("utf-16-le", "ignore") + "…"
                    if len(stdout) > 4000 else stdout.decode("utf-16-le", "replace")
                )
            return json.dumps(response)
    finally:
        sys.settrace(None)
        frames.clear()
        keep.clear()
        sys.stdin = previous


def run_guest():
    if globals().get("_restricted") is False:
        return execute(json.loads(_job), _observe)
    try:
        if _restricted is not True or not callable(algorithm_program):
            raise RuntimeError("Python algorithm profile unavailable")
        return execute(json.loads(_job), _observe, algorithm_program)
    except BaseException as error:
        # Keep interpreter tracebacks and large guest errors inside linear memory.
        message = type(error).__name__
        if isinstance(error, SyntaxError) and error.lineno:
            message += " on line " + str(error.lineno)
        if error.args and type(error.args[0]) is str:
            message += ": " + error.args[0][:350]
        return json.dumps({"error": message})


run_guest()
