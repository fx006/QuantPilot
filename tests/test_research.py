import unittest

import pandas as pd

from apps.api.market import DATA, DATES, History, percentile, rank_methods, stages


class ResearchTests(unittest.TestCase):
    def test_industry_is_not_ranked_as_stock(self):
        # 行业强弱顺序固定，个股其余三项全部相同。
        values = [0] * 10 + [50] * 10 + [100] * 80
        rows = pd.DataFrame(
            dict(sectorScore=values, excess=1, highRatio=1, activity=1, r20=1)
        )
        score, _, _ = rank_methods(rows)
        self.assertAlmostEqual(score.iloc[10], 15 + 35)
        self.assertEqual(percentile(pd.Series([1, 2, 2, 4])).tolist(), [0, 50, 50, 100])

    def test_phase_priority(self):
        closes = list(range(1, 60))
        scenarios = pd.DataFrame(
            {"rise": closes + [60], "pullback": closes + [56], "break": closes + [29]}
        )
        self.assertEqual(
            stages(scenarios).tolist(), ["主升特征", "上行回调", "结构破坏"]
        )

    @unittest.skipUnless((DATA / "daily.parquet").exists(), "需先导入行情")
    def test_common_pool_and_no_lookahead(self):
        data = History()
        for date in DATES[:2]:
            day = data.day(date)
            self.assertEqual(
                {s["code"] for s in day["stocks"] if s["trend"]},
                {s["code"] for s in day["stocks"] if s["momentum"]},
            )
            leader = next(s for s in day["stocks"] if s["trend"] == 1)
            bars = data.bars(date, leader["code"])
            self.assertEqual(bars[-1]["date"], date)
            self.assertAlmostEqual(bars[-1]["close"], leader["close"])
            self.assertAlmostEqual(
                (bars[-1]["close"] / bars[-21]["close"] - 1) * 100, leader["r20"]
            )
            self.assertAlmostEqual(
                100
                * bars[-1]["volume"]
                / pd.Series([b["volume"] for b in bars[-6:-1]]).median(),
                leader["volRatio"],
            )
