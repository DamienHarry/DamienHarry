# CloseCast

Can a trailing trend beat simply reusing yesterday’s close? Score three one-session baselines on the same rolling observations. 用同一组历史交易日比较三种价格基线，逐行核对每次预测可以看到的数据。

## Try it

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

Reference: [Forecasting: Principles and Practice, time series cross-validation](https://otexts.com/fpp3/tscv.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
