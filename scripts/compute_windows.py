"""Read normalized UTC activity as JSON lines. Never emit raw events."""

import json
import sys
from collections import Counter, defaultdict
from datetime import datetime


def total_seconds(windows):
    seconds = 0
    previous = float("-inf")
    for start, end in sorted(windows):
        seconds += max(0, end - max(start, previous))
        previous = max(end, previous)
    return seconds


def summarize(events):
    endpoints = defaultdict(list)
    groups = defaultdict(list)
    counts = Counter()
    for event in events:
        timestamp = event["timestamp"]
        if isinstance(timestamp, str):
            instant = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
            if instant.utcoffset() is None:
                raise ValueError("A timezone is required")
            start = instant.timestamp()
        else:
            start = timestamp / 1000
        route = (event.get("route") or "").lower()
        group = next(
            (
                name
                for name in ("playground", "sitemap", "trpc", "auth", "daily")
                if name in route
            ),
            "other",
        )
        status = int(event.get("httpStatus") or 0) // 100
        counts[(group, status)] += 1
        # Only include evidenced SQL or events explicitly labelled as scenario inputs.
        if not event.get("databaseActivity"):
            continue
        endpoint = event["endpoint"]
        window = (start, start + 300)
        endpoints[endpoint].append(window)
        groups[(endpoint, group)].append(window)
    return {
        "requests": {
            f"{group}_{status}xx": count for (group, status), count in counts.items()
        },
        "endpointSeconds": sum(
            total_seconds(windows) for windows in endpoints.values()
        ),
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
    print(json.dumps(summarize(json.loads(line) for line in sys.stdin)))
