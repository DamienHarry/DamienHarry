# YieldTrace

This directory contains the strict Python fit. For the complete project, visit [YieldTrace](https://github.com/DamienHarry/yieldtrace). [Try the order sensitivity viewer](../../demos/yieldtrace/index.html) to see how line 8 of a tensile curve changes the comparison with 330 MPa.

Recover a 0.2% proof stress from a tensile curve and see exactly which measured points bracket it. 从工程应力–应变 CSV 找出偏移屈服点，同时保留拟合误差和插值所用的数据点。

![The proof point at 336.84 MPa lies between measured samples 6 and 7.](docs/example.svg)

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python yieldtrace.py example.csv --fit-end 0.0015
python -m unittest -v
```

The synthetic sample gives a modulus of about 200 GPa and a proof stress of 336.84 MPa, bracketed by strains 0.003 and 0.004. Lower the maximum observed strain to end before the crossing and proof_point becomes null.

## Test the fit choice and share a figure

```sh
python yieldtrace.py example.csv --fit-end 0.0015 --compare-fit-end 0.001 --compare-fit-end 0.002
python yieldtrace.py example.csv --fit-end 0.0015 --format svg > curve.svg
```

| Upper strain | Elastic fit | Proof stress |
| ---: | --- | ---: |
| 0.0010 | 200 GPa with RMSE ≈0 MPa | 336.84 MPa |
| 0.0015 | 200 GPa with RMSE ≈0 MPa | 336.84 MPa |
| 0.0020 | 168 GPa with RMSE 22.63 MPa | 339.24 MPa |

Extending the interval into the bend changes the slope and raises the residual.
The first fit stays primary. Up to 20 additional windows can be compared. The
reported range describes those choices only. It is not a confidence interval.
The standalone SVG contains every point (up to 40,000), including the bracket.
Review the figure as measurement data. Redirect to a new filename.

## Trace the result to its source

`bracket_samples` counts measurements from 1. `bracket_source_lines` records the
physical CSV lines or the increasing `source_line` column supplied by
[Strain Ledger](https://github.com/DamienHarry/strain-ledger). Read the CSV
from standard input with `-`. Two rows can be adjacent for one specimen while
coming from non-adjacent lines of an interleaved file.

`crossing_count` includes every positive-to-nonpositive crossing at or after
the fit end. The first is reported with its two signed gaps and interpolation
fraction. If no bracket is found, the result stays null. A measured contact
within eight floating-point units in the last place of the stress scale is
treated as zero to limit rounding artifacts. With `--check`, no crossing,
multiple crossings or an unusable comparison fit returns exit 1 with the
report. An invalid primary fit or input exits 2.

## Working with your own data

Input strain is a fraction (0.002 means 0.2%) and stress_mpa is engineering stress in MPa. Use a single increasing loading branch. Select the elastic interval from the specimen data. The program fits a line with intercept by least squares and shifts that line horizontally by the offset. It linearly interpolates the first positive-to-nonpositive gap crossing at or after the fit window. The fit residual, number of points and crossing bracket let a reviewer inspect sensitivity to window choice. Data thinning, strain-zero corrections and instrument calibration affect results. An instructional analysis tool for measured curves.

Method: [LearnChemE stress–strain curves](https://learncheme.github.io/demos/StressstrainCurves/index.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
