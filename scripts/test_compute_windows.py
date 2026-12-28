import unittest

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


if __name__ == "__main__":
    unittest.main()
