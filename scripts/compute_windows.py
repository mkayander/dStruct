"""Read normalized UTC activity as JSON lines. Never emit raw events."""

import json
import math
import sys
from collections import Counter, defaultdict
from datetime import datetime


def merged(windows):
    previous = float("-inf")
    for start, end in sorted(windows):
        if end > previous:
            yield max(start, previous), end
        previous = max(end, previous)


def total_seconds(windows):
    return sum(end - start for start, end in merged(windows))


def instant(value):
    if isinstance(value, str):
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.utcoffset() is None:
            raise ValueError("A timezone is required")
        return parsed.timestamp()
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError("Expected milliseconds")
    return value / 1000


def coverage(activity, samples):
    """Intersect non-overlapping CU samples with the endpoint's union once."""
    windows = list(merged(activity))
    cursor = 0
    previous = float("-inf")
    measured = attributed = covered = 0
    for start, end, size in sorted(samples):
        if start < previous or end <= start:
            raise ValueError("Invalid compute intervals")
        previous = end
        measured += (end - start) * size
        while cursor < len(windows):
            left, right = windows[cursor]
            if left >= end:
                break
            overlap = max(0, min(end, right) - max(start, left))
            covered += overlap
            attributed += overlap * size
            if right > end:
                break
            cursor += 1
    return measured, attributed, covered


def summarize(events):
    endpoints = defaultdict(list)
    groups = defaultdict(list)
    counts = Counter()
    samples = defaultdict(list)
    breakdown = Counter()
    for event in events:
        start = instant(event["timestamp"])
        if event.get("kind") == "compute" or event.get("databaseActivity") is True:
            endpoint = event["endpoint"]
            if not isinstance(endpoint, str) or not endpoint.strip():
                raise ValueError("Endpoint required")
        if event.get("kind") == "compute":
            size = event["cu"]
            if type(size) not in (int, float) or not math.isfinite(size) or size < 0:
                raise ValueError("Invalid compute size")
            samples[endpoint].append((start, instant(event["end"]), size))
            continue
        route = (event.get("route") or "").lower()
        group = next(
            (
                name
                for name in ("playground", "sitemap", "trpc", "auth", "daily")
                if name in route
            ),
            "other",
        )
        if event.get("kind") == "background":
            group = "background"
        else:
            status = int(event.get("httpStatus") or 0) // 100
            status = status if 1 <= status <= 5 else 0
            counts[(group, status)] += 1
            cache = str(event.get("cacheResult", "")).lower()
            if cache not in ("hit", "miss", "stale", "bypass"):
                cache = "unknown"
            source = event.get("category")
            if source not in ("bot", "monitor", "interactive", "preview", "build"):
                source = "unknown"
            prefetch = event.get("prefetch")
            mode = (
                "prefetch"
                if prefetch is True
                else "regular" if prefetch is False else "unknown"
            )
            breakdown[f"{group}_{status}xx_{cache}_{source}_{mode}"] += 1
        # Only include evidenced SQL or events explicitly labelled as scenario inputs.
        if event.get("databaseActivity") is not True:
            continue
        window = (start, start + 300)
        endpoints[endpoint].append(window)
        groups[(endpoint, group)].append(window)
    results = [
        coverage(endpoints[endpoint], series) for endpoint, series in samples.items()
    ]
    measured = sum(item[0] for item in results)
    attributed = sum(item[1] for item in results)
    covered = sum(item[2] for item in results)
    seconds = sum(total_seconds(windows) for windows in endpoints.values())
    return {
        "requests": {
            f"{group}_{status}xx": count for (group, status), count in counts.items()
        },
        "requestBreakdown": dict(breakdown),
        "endpointSeconds": seconds,
        "unobservedEndpointSeconds": seconds - covered,
        "sampleCUHours": measured / 3600 if results else None,
        "overlappingCUHours": attributed / 3600 if results else None,
        "residualCUHours": (measured - attributed) / 3600 if results else None,
        "standaloneGroupSeconds": {
            group: sum(
                total_seconds(value)
                for (_, name), value in groups.items()
                if name == group
            )
            for group in {name for _, name in groups}
        },
    }


if __name__ == "__main__":
    try:
        print(
            json.dumps(
                summarize(json.loads(line) for line in sys.stdin), allow_nan=False
            )
        )
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError):
        sys.exit(
            "Invalid activity data. Check timestamps, endpoints and compute intervals."
        )
