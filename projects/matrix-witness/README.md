# Matrix Witness

Solve small exact linear systems and export a certificate you can verify using only matrix multiplication.

精确分数高斯消元。每个结论都带有可以代回原题验证的证据。

## Try it

```sh
python matrix_witness.py '[[1,1,2],[2,2,5]]'
python matrix_witness.py '[["1/3","0.1"]]'
python -m unittest -v test_matrix
```

The last column is the right-hand side. In the first example the witness is `[-2,1]`. Multiplying the equations by these weights yields `0 = 1`. The second returns exactly `3/10`.

For a consistent system the output gives a particular solution and a basis of the nullspace. Every solution equals the particular vector plus a linear combination of the basis vectors. Each row operation uses zero-based indices; `add, i, j, k` means row i gains k times row j. The rational elimination reduces the coefficient columns; an inconsistent row retains its nonzero right-hand side.

Use Python 3.8+. Quote decimals and fractions in JSON. Work is limited to small systems of up to 32 equations and variables. Tests independently verify the output on 120 seeded rectangular systems.

## Verify the calculation separately

For a saved input file, share the **original** matrix and its report. Use a new
output filename. The second command uses the independently implemented
[Matrix Witness Check](https://github.com/DamienHarry/matrix-witness-check).

```sh
python matrix_witness.py --file matrix.json > report.json
python matrix_check.py matrix.json report.json --trace
```

The optional trace check replays the elementary row operations and compares
the reduced matrix, in addition to verifying the conclusion. Input is capped
at 256 KiB. Use integers or quoted numbers with at most 320 characters,
exponent magnitude up to 150, and reduced numerators and denominators up to
512 bits. Large intermediate or final fractions may exceed the separate
checker's limits even when the solver succeeds.

## When two records disagree

[Try a four-step worksheet](https://damienharry.github.io/DamienHarry/projects/matrix-witness/examples/trace.html#en) · [中文例题](https://damienharry.github.io/DamienHarry/projects/matrix-witness/examples/trace.html#zh) · [Save the HTML](examples/trace.html)

Both equations in `[[1,2],[10,20]]` give `x = 2`. The solver eliminates the second row in one addition. The worksheet follows a different, handwritten four-step calculation. Its final entry should be zero but is −1. Choose **4** after step 2 and **6** after step 1. Only a change from `1/2` to `2/3` at step 2 fits both notes.

For a saved report and the matching original matrix, run `python matrix_check.py matrix.json report.json --diagnose` in the [independent checker](https://github.com/DamienHarry/matrix-witness-check). Only use observations from the same sequence of operations. A suggested multiplier needs to be checked on a copy.

The [worksheet generator](https://github.com/DamienHarry/matrix-witness-check/blob/main/trace_review.py) builds the standalone example in that repository. The [MIT license](https://github.com/DamienHarry/matrix-witness-check/blob/main/LICENSE) covers the copy here.

## License

[MIT](../../LICENSE).
