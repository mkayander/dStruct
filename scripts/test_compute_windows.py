import subprocess
import sys
import unittest
from pathlib import Path

from compute_windows import summarize


class ComputeTest(unittest.TestCase):
    def test_overlap_across_routes_and_independent_endpoints(self):
        def event(endpoint, route, timestamp):
            return dict(
                timestamp=timestamp * 1000,
                endpoint=endpoint,
                route=route,
                databaseActivity=True,
                httpStatus=200,
            )

        result = summarize(
            [
                event("primary", "playground", 100),
                event("primary", "sitemap", 0),
                event("primary", "sitemap", 2),
                event("preview", "sitemap", 0),
                {"timestamp": 900000, "httpStatus": 500},
            ]
        )
        self.assertEqual(result["endpointSeconds"], 700)
        self.assertEqual(
            result["standaloneGroupSeconds"], {"sitemap": 602, "playground": 300}
        )
        self.assertEqual(result["requests"]["other_5xx"], 1)

    def test_compute_overlap_and_unobserved_seconds(self):
        def sample(start, end, size, endpoint="primary"):
            return dict(
                kind="compute",
                endpoint=endpoint,
                timestamp=start * 1000,
                end=end * 1000,
                cu=size,
            )

        result = summarize(
            [
                sample(200, 500, 2),
                sample(0, 100, 0.25),
                sample(0, 100, 1, "other"),
                dict(
                    timestamp="1970-01-01T01:00:00+01:00",
                    endpoint="primary",
                    databaseActivity=True,
                ),
                dict(
                    timestamp=50000,
                    endpoint="primary",
                    databaseActivity=True,
                    kind="background",
                ),
                dict(timestamp=0, endpoint="preview", databaseActivity=True),
            ]
        )
        self.assertEqual(result["requests"], {"other_0xx": 2})
        self.assertEqual(result["standaloneGroupSeconds"]["background"], 300)
        self.assertEqual(result["endpointSeconds"], 650)
        self.assertEqual(result["unobservedEndpointSeconds"], 400)
        self.assertAlmostEqual(result["sampleCUHours"], 725 / 3600)
        self.assertAlmostEqual(result["overlappingCUHours"], 325 / 3600)
        self.assertAlmostEqual(result["residualCUHours"], 400 / 3600)

    def test_http_alone_is_not_compute_evidence(self):
        result = summarize(
            [
                dict(
                    timestamp=0,
                    databaseActivity="false",
                    route="private-example",
                    httpStatus=200,
                )
            ]
        )
        self.assertEqual(result["endpointSeconds"], 0)
        self.assertIsNone(result["sampleCUHours"])
        self.assertNotIn("private-example", str(result))

    def test_allowlisted_dimensions_and_known_zero(self):
        result = summarize(
            [
                dict(kind="compute", endpoint="example", timestamp=0, end=300000, cu=0),
                dict(
                    route="/playground",
                    httpStatus=200,
                    timestamp=0,
                    category="bot",
                    cacheResult="HIT",
                    prefetch=True,
                ),
                dict(
                    route="/private-example",
                    httpStatus=500,
                    timestamp=1,
                    category="private-example",
                    cacheResult="private-example",
                ),
            ]
        )
        self.assertEqual(result["sampleCUHours"], 0)
        self.assertEqual(
            result["requestBreakdown"],
            {
                "playground_2xx_hit_bot_prefetch": 1,
                "other_5xx_unknown_unknown_unknown": 1,
            },
        )
        self.assertNotIn("private-example", str(result))

    def test_reject_ambiguous_intervals(self):
        sample = dict(kind="compute", endpoint="primary", timestamp=0, end=500, cu=1)
        for changes in (
            dict(timestamp=499),
            dict(timestamp=501),
            dict(cu=-1),
            dict(cu=float("nan")),
            dict(timestamp="2020-01-01"),
            dict(endpoint=""),
        ):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                summarize([sample, {**sample, **changes}])

    def test_malformed_data_never_echoed_by_cli(self):
        result = subprocess.run(
            [sys.executable, Path(__file__).with_name("compute_windows.py")],
            text=True,
            capture_output=True,
            input='{"timestamp":"private-example"}',
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertNotIn("private-example", result.stderr)


if __name__ == "__main__":
    unittest.main()
