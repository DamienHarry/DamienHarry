# CloseCast

**One missing price. Three different winners.** See exactly when a data gap can change which forecast has the lowest mean absolute error.

[中文说明](README.zh-CN.md) · [Inspect the exact ties](examples/mae.json) · [Explore the same gap in a browser](https://damienharry.github.io/close-price-lab/)

![With the unknown close between 99 and 111, the previous close wins below 102, drift wins from 102 to 108, and the trailing mean wins above 108. Two methods tie at 102 and all three tie at 108.](docs/mae.svg)

## Which forecast wins if one close is recovered?

In the fictional example, December 24 was a shortened session. Its missing price
leaves just **2 of 5** targets eligible. Drift has zero error on those two.
Suppose the price can move at most 36% per session and the missing record is
recovered. All three methods can win on the same five targets.

```sh
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --at 108
```

| Recovered close in the feasible range | Lowest MAE on five targets |
| --- | --- |
| Below 102 | Last close |
| Exactly 102 | Last close and drift |
| Between 102 and 108, exclusive | Drift |
| Exactly 108 | All three tie at 2.4 |
| Above 108 | Trailing mean |

The feasible interval runs from 1325/17 to 3536/25. The chart zooms in on
99–111. At a close of 78, last close has MAE 12, the mean has 12.4 and drift
has 21.6. At 105, drift wins with 0.4. This is a sensitivity test. It assigns
no probability to any missing value.

```sh
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --svg --focus 99 111 > mae.svg
python sensitivity.py examples/missing-early-close.csv --plan examples/plan.json --cap 36 --counts
```

### Read the sensitivity report

- Use exactly two columns, `date,close`. The plan must list every in-range CSV date. The simplest way to make one is [Session Lens](https://github.com/DamienHarry/session-lens). For several gaps, specify one with `--date YYYY-MM-DD`. Every other missing day still excludes the windows it affects.
- `--cap` is a hypothetical two-sided percentage limit per step, from 0 to 99 in increments of 0.01. The feasible prices agree with [Close Price Lab](https://github.com/DamienHarry/close-price-lab). A future observation restricts the hypothetical price range. Every prediction still uses only its preceding window.
- `--at` checks one proposed price. The default JSON includes private dates and price ratios. Each piece of `regions` uses explicit endpoint flags, including for a tie at a single point. `priorMAE` refers to the original eligible targets. `trial.mae` scores the new target set. Do not compare errors across those sets as if the targets were identical.
- `--counts` omits dates, prices and scores. `everAmongBest` lists models that can win or tie. `alwaysAmongBest` lists models that win or tie throughout. `--check` returns 0 for the same set of winners throughout the feasible range, 1 for changing winners or no targets, and 2 for input errors.
- `--svg` writes a standalone chart. `--focus LOW HIGH` changes only the visible price interval. Read the JSON for exact boundaries. A chart needs a nonzero span and at least one target.
- The sensitivity command accepts up to 16,000 scheduled days, 16,000 price rows, 96 consecutive missing dates and a 5 MB CSV. Use positive decimal prices from 10⁻¹² through 10¹² with at most 12 effective decimal places.

### Exact crossings without sampling a grid

Write the recovered price as $x$. Every affected prediction error is affine
in $x$ before its absolute value is taken. The three MAE curves are therefore
piecewise linear. Walk through the zeros of those errors, updating each
model's total and slope. Between zeros, compute all pairwise crossings. Compare
the winners at every cut and inside each open interval, then merge adjacent
pieces only when the winning sets agree.

The scan uses exact fractions. At most `window + 1` targets can be restored
by one price. After parsing, the scan takes `O(n + k log(k + 1))` arithmetic
operations for `n` scheduled dates and `k` restored targets. This decimal-based
check preserves ties that could disappear in a floating-point approximation.
The original scoring command below retains its binary64 interface.

## Score the observed history

Python 3.9+ and the standard library. Run from this project directory.

```sh
python closecast.py example.csv --window 3
python -m unittest -v
```

The synthetic series gives 9 forecasts. Last-close MAE is 1.7778 price units, compared with 2.0000 for the trailing mean and 1.9444 for endpoint drift. Change only the last price and inspect which trials change.

The drift estimate is closer than the last close **5 times**, ties once and
loses 3 times. Its larger misses still make its average error worse. Compare
`absolute_error_vs_last_close` alongside MAE on exactly the same dates.

## Prevent a missing session from silently compressing time

```sh
python closecast.py examples/missing-early-close.csv --plan examples/plan.json
```

A missing December 24 in this invented series wipes out one target and two
training windows. Of five planned folds, only December 23 and 30 remain.
`coverage.excluded` shows both reasons separately. A holiday quote will not
replace a scheduled date. Empty test sets have no scores. Missing data in the
last window withholds the next estimate.

The sample data and date plan come from the
[Session Lens early-close example](https://github.com/DamienHarry/session-lens).
To generate a plan for another series, run Session Lens with
`--format plan --window 3` and explicit bounds. Save its JSON or pipe it
to `--plan -`. Use an ascending CSV with the exact `date,close` header
for compatibility. Plan files are capped at 16 MiB. CloseCast verifies the
ordered dates against the extract, discards dates outside the interval and
recomputes every window using only expected sessions. A plan does not verify
price values or prove that an exchange calendar is correct.

## Working with your own data

Use UTF-8 CSV with date,close (ISO dates in strictly increasing order). Use a consistent adjustment basis for splits and corporate actions. Without a date plan each row is one observation. Prices must fit a positive finite binary64 value. The sliding mean keeps an exact sum of those binary values so a large observation cannot distort the mean after it leaves the window. The window is fixed in advance. Predictors are the previous close, trailing arithmetic mean and one step of drift from the window endpoints. Each trial records the last training date, prediction and observed price. The final row of the report forecasts the next observation without assigning a calendar date. MAE and RMSE use identical test dates and price units. No live feed, transaction costs or return claims. Choosing the best window on this same series adds selection bias.

For a diagram of how each forecast moves forward, see [Time series cross-validation](https://otexts.com/fpp3/tscv.html). To compare this with the [forecast package’s `tsCV`](https://search.r-project.org/CRAN/refmans/forecast/html/tsCV.html), use `h = 1` and set `window` to the number of training observations. Compare only targets with a complete training window. The default `window = NULL` would let the history grow.

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
