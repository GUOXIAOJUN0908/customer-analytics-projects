"""Collect the figures behind the charts from the result files of each project, and write data.js.

Usage: python collect_data.py CAMPAIGNS CARDS MARKETING_MIX VISITORS PAYMENTS
Each argument is a local copy of that project's repository. Needs duckdb for the payments project.
"""
import csv
import json
import sys
from pathlib import Path

import duckdb

campaigns, cards, mix, visitors, payments = (Path(p) for p in sys.argv[1:6])


def load(root):
    return json.loads((root / "reports/results.json").read_text(encoding="utf-8"))


def rows(path):
    with path.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


c, k, m = load(campaigns), load(cards), load(mix)
warehouse = duckdb.connect(str(payments / "data/warehouse.duckdb"), read_only=True)
data = {
    "campaigns": [[a["campaign_name"], a["last_touch"], round(a["incremental"])] for a in c["attribution"]
                  if "campaign_name" in a],
    "ages": [[a["age_band"], round(a["uplift"] * 100, 1), round(a["ci_low"] * 100, 1), round(a["ci_high"] * 100, 1)]
             for a in c["cmp01_by_age_band"]],
    "segments": [[name, round(s["card_share"] * 100, 1), round(s["margin_share"] * 100, 1)]
                 for name, s in k["segments"].items()],
    "offers": [[name, round(t["net_value"])] for name, t in k["targeting_test"].items()],
    "mix": [[name, round(v["claimed"], 1) or None, round(v["calibrated"]["median"], 1), v["truth"],
             round(v["calibrated"]["low"], 1), round(v["calibrated"]["high"], 1)] for name, v in m["channels"].items()],
    "arrivals": [[r["date"][:7], int(r["arrivals"])]
                 for r in rows(visitors / "data/processed/visitor_arrivals_monthly.csv") if r["depth"] == "0"],
    "errors": {f"{r['horizon']}|{r['period']}|{r['model']}": round(float(r["wape"]) * 100, 1)
               for r in rows(visitors / "reports/backtest_summary.csv")},
    "pricing": [[month, round(float(volume)), round(float(revenue))] for month, volume, revenue in warehouse.execute(
        "select month, gmv_sgd, net_revenue_sgd from marts.mart_corridor_monthly "
        "where corridor_key = 'SG-PH' order by month").fetchall()],
}
Path(__file__).with_name("data.js").write_text(
    "const DATA = {\n" + ",\n".join(f"  {json.dumps(key)}: {json.dumps(value)}" for key, value in data.items()) + "\n};\n",
    encoding="utf-8")
