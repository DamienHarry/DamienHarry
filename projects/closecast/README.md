# CloseCast

Can a trailing trend beat simply reusing yesterday’s close? Score three one-session baselines on the same rolling observations. 用同一组历史交易日比较三种价格基线，逐行核对每次预测可以看到的数据。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python closecast.py example.csv --window 3
python -m unittest -v
```

The synthetic series gives 9 forecasts. Last-close MAE is 1.7778 price units, compared with 2.0000 for the trailing mean and 1.9444 for endpoint drift. Change only the last price and inspect which trials change.

## Working with your own data

Use UTF-8 CSV with date,close (ISO dates in strictly increasing order). Use a consistent adjustment basis for splits and corporate actions. Every row is one observation. The window is fixed in advance. Predictors are the previous close, trailing arithmetic mean and one step of drift from the window endpoints. Each trial records the last training date, prediction and observed price. The final row of the report forecasts the next observation without assigning a calendar date. MAE and RMSE use identical test dates and price units. No live feed, transaction costs or return claims. Choosing the best window on this same series adds selection bias.

Reference: [Forecasting: Principles and Practice, time series cross-validation](https://otexts.com/fpp3/tscv.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
