# Close-to-Close Audit

Replay a stock strategy and inspect which day's signal actually caused each order. Every row records input signal, fill, fee, position, equity and the next signal.

股票策略的逐日执行审计。用 `--orders-only` 核对信号日、实际成交日和两次收盘之间的价格变化。最后尚未成交的信号单列，不计入已成交笔数。

## Reproduce a run

```sh
python backtest.py sample.csv --window 2 --fee-bps 10 --initial 10000 > report.json
python backtest.py sample.csv --window 2 --orders-only
python -m unittest -v
```

Supply a strictly increasing CSV with dates and consistently adjusted closes. The bundled prices are synthetic. At close t, the strategy executes yesterday's signal at today's adjusted close, then decides the next session's target using today's close and trailing mean. Equality targets cash. It remains in cash during warm-up.

At prices 100, 110, 130 the two-session mean first signals a purchase at 110. Execution occurs at 130, so the portfolio earns none of that intervening rise. A prefix test checks that adding future observations leaves earlier rows identical.

## Trace a fill to the signal that caused it

The sample produces three orders. Its first two demonstrate the delay.

| Signal and order | Next recorded close |
| --- | --- |
| Buy on 2025-01-07. The close of 110 exceeded the mean of 105. | Filled on 2025-01-08 at 130. |
| Sell on 2025-01-09. The close of 100 fell below the mean of 115. | Filled on 2025-01-10 at 90. |

`close_move` is the fractional change in price between signal and fill. It is not a portfolio return. A final instruction that would change the position appears as `pending`, without a fill or fee. A missing session in the CSV is invisible to this calculation. Check date coverage separately with [Session Lens](https://github.com/DamienHarry/session-lens).

The decision compares the supplied decimal close with the exact rolling mean before rounding. For the three observations 0.1, 0.3 and 0.2, the final price equals the mean, so the target is cash. If different values would display identically as floating-point numbers, `precision_note` preserves the deciding price and exact mean. Prices must be positive, representable as finite binary64 values, and up to 128 characters. Portfolio arithmetic, fees and displayed metrics use floating point.

Buy-and-hold enters at the first close with the same fee rate. Both portfolios end marked to market. The calculation assumes fractional units and zero cash interest, with no tax, spread or slippage beyond configured fees. Adjusted price is an analytical proxy for fills. Output describes one historical run, with no claimed predictive accuracy.

## License

[MIT](../../LICENSE).
