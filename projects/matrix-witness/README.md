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

## License

[MIT](../../LICENSE).
