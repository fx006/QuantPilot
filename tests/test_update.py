from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock, patch

import pandas as pd
from tools import update_market as market


class MarketUpdateTests(TestCase):
    def test_partial_day_is_downloaded_again_before_later_day_is_published(self):
        days = ["2025-12-15", "2025-12-16", "2025-12-17"]
        codes = ["sh.600000", "sz.000001"]

        def bars(d, n=2):
            return pd.DataFrame({"code": codes[:n], "date": d})

        api = Mock()
        api.login.return_value.error_code = "0"
        api.query_trade_dates.return_value = pd.DataFrame(
            {"calendar_date": days[:2], "is_trading_day": 1}
        )
        api.query_all_stock.return_value = pd.DataFrame(
            {"code": codes, "tradeStatus": 1}
        )
        api.query_stock_industry.return_value = pd.DataFrame({"updateDate": [days[0]]})
        api.query_daily_history_k_AStock.side_effect = lambda d: bars(
            d, 1 if d == days[1] else 2
        )
        with (
            TemporaryDirectory() as temp,
            patch.multiple(
                market,
                RAW=Path(temp),
                bs=api,
                read=lambda x: x,
                WARMUP=0,
                INDEX={},
                pack=Mock(),
            ),
        ):
            market.save(Path(temp) / f"{days[0]}.csv", bars(days[0]))
            with self.assertRaises(ValueError):
                market.update(days[0], lambda msg: None)
            market.pack.assert_not_called()
            api.query_trade_dates.return_value = pd.DataFrame(
                {"calendar_date": days, "is_trading_day": 1}
            )
            # 跨日时仍须逐日核对未发布的截面。
            with self.assertRaises(ValueError):
                market.update(days[0], lambda msg: None)
            market.pack.assert_not_called()
            api.query_daily_history_k_AStock.side_effect = bars
            self.assertEqual(market.update(days[0], lambda msg: None), days[-1])
            self.assertEqual(
                [len(pd.read_csv(Path(temp) / f"{day}.csv")) for day in days], [2, 2, 2]
            )


class DisclosureTests(TestCase):
    def test_new_period_and_later_correction_keep_original_cutoff(self):
        from apps.api import reports
        from tools import import_reports as importer

        def income(period, published, value):
            return pd.DataFrame(
                [
                    dict(
                        code="sz.000001",
                        period=period,
                        published=published,
                        statement="INCOME",
                        profit=value,
                    )
                ]
            )

        with TemporaryDirectory() as folder:
            path = Path(folder) / "reports.parquet"
            with (
                patch.object(importer, "ROOT", path.parent),
                patch.object(importer, "SOURCE", path.parent),
                patch.object(reports, "PATH", path),
            ):
                original = income("2026-09-30", "2026-10-25", 100)
                next_rows = pd.concat(
                    [
                        income("2026-09-30", "2027-03-01", 110),
                        income("2026-12-31", "2027-03-01", 150),
                    ]
                )
                # 上期年报只有零星修订，不能据此跳过整期同比基数。
                fragment = income("2025-12-31", "2027-01-01", 80)
                pd.concat([original, fragment]).to_csv(
                    path.parent / "income.csv", index=False
                )

                def fetch(client, kind, where):
                    if kind == "INCOME" and "NOTICE_DATE>=" in where:
                        return next_rows
                    if kind == "INCOME" and "REPORT_DATE='2025-12-31'" in where:
                        return income("2025-12-31", "2026-03-20", 65).assign(
                            code="sh.600000"
                        )
                    return pd.DataFrame()

                with (
                    patch.object(importer, "fetch", side_effect=fetch),
                    patch.object(importer, "page", return_value=None),
                ):
                    self.assertEqual(
                        importer.collect(lambda msg: None, today="2027-03-02"), 3
                    )
                    self.assertEqual(
                        importer.collect(lambda msg: None, today="2027-03-02"), 0
                    )
                self.assertEqual(
                    sorted(reports.available("2027-03-01").profit), [65, 80, 100]
                )
                self.assertEqual(
                    sorted(reports.available("2027-03-02").profit),
                    [65, 80, 110, 150],
                )
