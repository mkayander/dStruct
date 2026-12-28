"""One disposable interpreter and one isolated namespace per request."""
import contextlib
import io
import json
import math
import sys

def execute(job, observe):
    args = json.loads(job["input"])
    if not isinstance(args, list):
        raise TypeError("Arguments must be a JSON array")
    entry = job["entry"]
    program = compile(job["code"], "<playground>", "exec")
    namespace = {"__name__": "__main__"}
    ids = {}
    keep = []
    remaining = 257 if job.get("trace", True) else 0

    def snapshot(root):
        seen = set()
        budget = 64
        def encode(value, depth=0):
            nonlocal budget
            budget -= 1
            if depth > 5 or budget < 0:
                return {"$cut": True}
            if type(value) is str:
                return value if len(value) <= 180 else {"$cut": True}
            if value is None or type(value) is bool:
                return value
            if type(value) is int:
                return value if value.bit_length() < 54 else {"$type": "integer", "bits": value.bit_length()}
            if type(value) is float:
                return value if math.isfinite(value) else {"$type": str(value)}
            identity = id(value)
            if identity not in ids:
                keep.append(value)
                ids[identity] = len(ids) + 1
            number = ids[identity]
            if identity in seen:
                return {"$ref": number}
            seen.add(identity)
            if type(value) in (tuple, set, list):
                pairs = enumerate(value)
            elif type(value) is dict:
                pairs = value.items()
            else:
                try:
                    pairs = object.__getattribute__(value, "__dict__").items()
                except (TypeError, AttributeError):
                    pairs = ()
            fields = {}
            more = False
            for index, (key, child) in enumerate(pairs):
                if index >= 16 or budget <= 0:
                    more = True
                    break
                label = str(key)[:80] if type(key) in (str,int) else "#"+str(index)
                if label.startswith("__"):
                    continue
                fields[label] = encode(child,depth+1)
            return {"$id":number,"kind":type(value).__name__,"fields":fields,"more":more}
        text = json.dumps(encode(root), separators=(",",":"))
        return text if len(text)<2000 else '{"$cut":true}'

    def trace(frame,event,arg):
        nonlocal remaining
        if remaining <= 0 or frame.f_code.co_filename != "<playground>":
            return None
        if event in ("call","line","return","exception"):
            remaining -= 1
            value = arg if event == "return" else dict(frame.f_locals)
            if not observe(json.dumps({"line":frame.f_lineno,"kind":event,"scope":frame.f_code.co_name[:100],"value":snapshot(value)})):
                remaining = 0
        return trace

    class Writer:
        def write(self,text):
            nonlocal remaining
            if remaining>0 and text.strip():
                remaining -= 1
                if not observe(json.dumps({"kind":"output","line":0,"scope":"print","value":json.dumps(text[:300])})):
                    remaining = 0
            return len(text)
        def flush(self):
            pass

    previous = sys.stdin
    try:
        sys.stdin = io.StringIO(job["stdin"])
        with contextlib.redirect_stdout(Writer()), contextlib.redirect_stderr(Writer()):
            if remaining:
                sys.settrace(trace)
            exec(program, namespace)
            result = None
            if entry:
                owner, dot, method = entry.partition(".")
                if dot and (owner != "Solution" or method.startswith("_")):
                    raise ValueError("Choose a function or a public Solution method")
                if owner not in namespace:
                    raise ValueError("Choose a defined function or leave the entry blank for a script")
                function = getattr(namespace[owner](), method) if dot else namespace[entry]
                result = function(*args)
            # Final snapshots are standalone. IDs must not depend on tracing.
            ids.clear()
            value = snapshot(result)
            ids.clear()
            return json.dumps({"value": value, "argumentsAfter": snapshot(args)})
    finally:
        sys.settrace(None)
        sys.stdin = previous

execute(json.loads(_job),_observe)
