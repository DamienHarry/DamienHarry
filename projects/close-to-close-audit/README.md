# Close-to-Close Audit

Replay a stock strategy and inspect which day's signal actually caused each order. Every row records input signal, fill, fee, position, equity and the next signal.

股票策略的逐日执行审计，明确区分信号日和成交日，同时对照同一数据上的买入持有。

## Reproduce a run

```sh
python backtest.py sample.csv --window 2 --fee-bps 10 --initial 10000 > report.json
python -m unittest -v test_backtest
```

Supply a strictly increasing CSV with dates and consistently adjusted closes. The bundled prices are synthetic. At close t, the strategy executes yesterday's signal at today's adjusted close, then decides the next session's target using today's close and trailing mean. Equality targets cash. It remains in cash during warm-up.

At prices 100, 110, 130 the two-session mean first signals a purchase at 110. Execution occurs at 130, so the portfolio earns none of that intervening rise. A prefix test checks that adding future observations leaves earlier rows identical.

Buy-and-hold enters at the first close with the same fee rate. Both portfolios end marked to market. The calculation assumes fractional units and zero cash interest, with no tax, spread or slippage beyond configured fees. Adjusted price is an analytical proxy for fills. Output describes one historical run, with no claimed predictive accuracy.

## License

[MIT](../../LICENSE).
