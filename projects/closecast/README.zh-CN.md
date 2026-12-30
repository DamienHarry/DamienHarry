# CloseCast 收盘价基线核对

**只少一条历史价格，哪种方法表现最好就可能变了。** 工具会找出使排名发生变化的精确分界点，并单独保留并列的情况。

[English](README.md) · [精确结果](examples/mae.json) · [打开同一缺口的可视化示例](https://damienharry.github.io/close-price-lab/#zh)

![假设找回的收盘价在 99 到 111 之间，102 以下前收盘价领先，102 至 108 之间趋势外推领先，108 以上窗口均值领先。102 处两种方法并列，108 处三者并列。](docs/mae.svg)

## 补回一天的价格，会改变哪种基线领先吗？

只需 Python 3.9 及以上版本，使用标准库。价格均为虚构。示例中 12 月 24 日提前收市，价格表缺少这一天。原本 5 个目标日只有 2 个能评分，趋势外推在这 2 天的误差为零。

假设每日涨跌幅不超过 36%，找回 24 日后就有 5 个可用目标日。运行以下命令，试填价格 108。

```sh
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --at 108
```

| 找回的收盘价 | 在 5 个目标日上平均绝对误差最小的方法 |
| --- | --- |
| 可行下界至 102，不含 102 | 前收盘价 |
| 102 | 前收盘价和趋势外推并列 |
| 102 与 108 之间，不含两端 | 趋势外推 |
| 108 | 三者并列，误差均为 2.4 |
| 大于 108，直至可行上界 | 窗口均值 |

完整可行区间为 1325/17 至 3536/25。上图截取 99 至 111 以便看清交点。若价格为 78，前收盘价、窗口均值和趋势外推的平均绝对误差分别是 12、12.4 和 21.6。若价格为 105，趋势外推以 0.4 的误差领先。

```sh
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --svg --focus 99 111 > mae.svg
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --counts
```

- `--plan` 读取 [Session Lens](https://github.com/DamienHarry/session-lens) 日期计划。CSV 只用 `date,close` 两列。日期严格升序，价格口径一致。区间内所有观测日期都应和计划一致。
- `--date YYYY-MM-DD` 指定要找回的缺失日。只有一天缺失时可以省略。其他缺口影响的窗口仍然排除。
- `--cap` 是假设的每日涨跌限制，取值从 0 到 99，最多两位小数。价格可行区间与 [Close Price Lab](https://github.com/DamienHarry/close-price-lab) 一致。缺口后的观测用于限定假设价格范围。每次预测仍然只使用当时已经过去的窗口。
- `--at` 试填一个具体价格。`priorMAE` 在原来的可用日期上计算。`trial.mae` 在补回记录后的日期上计算。两批目标日不同，不能直接用两次误差的变化判断方法变好或变差。
- `--counts` 省略日期、价格和误差分数。`everAmongBest` 表示至少在某处领先或并列领先。`alwaysAmongBest` 表示整个区间始终领先或并列领先。
- `--check` 若整个可行区间的领先方法集合始终相同，返回 0。若随价格而变或没有目标可评分，返回 1。输入错误返回 2。
- `--svg` 输出独立图表，`--focus LOW HIGH` 只调整图中的可见区间。完整 JSON 含价格区间、日期及边界是否包含端点，注意保管。

敏感性分析限制为 16,000 个应有交易日、16,000 条价格记录、最多连续 96 天缺失和 5 MB 的 CSV。价格须在 10⁻¹² 至 10¹² 之间，最多 12 位有效小数。该分析只描述可能性，不给缺失价格分配概率。

## 分界点是怎样算出来的

把找回的价格记为 x。每个受影响的预测误差在取绝对值前，都是 x 的一次函数或常数。取绝对值后，三条平均误差曲线均为分段直线。工具按顺序经过各误差的零点，更新每条线的斜率，再在相邻零点之间求每对曲线的交点。每个交点和每段开区间单独比较，只有领先集合相同时才合并。计算始终使用精确分数。

## 只检查已知记录

```sh
python closecast.py example.csv --window 3
python closecast.py examples/missing-early-close.csv --plan examples/plan.json
python -B -m unittest -v
```

基础命令沿用双精度结果，按时间逐次评分，提供平均绝对误差、均方根误差和逐次胜负。`example.csv` 中趋势外推赢了 5 次，打平 1 次，输了 3 次，但较大的失误仍使其平均绝对误差高于前收盘价基线。日期不完整时，优先用日期计划核对。若未提供计划，工具会按相邻记录计算。

[时间序列交叉验证](https://otexts.com/fpp3/tscv.html)用图示说明如何逐次推进预测点。与 [R 的 `forecast::tsCV`](https://search.r-project.org/CRAN/refmans/forecast/html/tsCV.html) 对照时，设 `h = 1`，把 `window` 设为训练窗口的观测数，并且只比较训练窗口完整的目标。默认的 `window = NULL` 会让训练集随时间增长。

[MIT 许可](LICENSE)
