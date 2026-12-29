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

## License

[MIT](../../LICENSE).
