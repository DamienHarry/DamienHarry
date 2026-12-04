# YieldTrace

Recover a 0.2% proof stress from a tensile curve and see exactly which measured points bracket it. 从工程应力–应变 CSV 找出偏移屈服点，同时保留拟合误差和插值所用的数据点。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python yieldtrace.py example.csv --fit-end 0.0015
python -m unittest -v
```

The synthetic sample gives a modulus of about 200 GPa and a proof stress of 336.84 MPa, bracketed by strains 0.003 and 0.004. Lower the maximum observed strain to end before the crossing and proof_point becomes null.

## Working with your own data

Input strain is a fraction (0.002 means 0.2%) and stress_mpa is engineering stress in MPa. Use a single increasing loading branch. Select the elastic interval from the specimen data. The program fits a line with intercept by least squares and shifts that line horizontally by the offset. It linearly interpolates the first positive-to-nonpositive gap crossing at or after the fit window. The fit residual, number of points and crossing bracket let a reviewer inspect sensitivity to window choice. Data thinning, strain-zero corrections and instrument calibration affect results. An instructional analysis tool for measured curves.

Method: [LearnChemE stress–strain curves](https://learncheme.github.io/demos/StressstrainCurves/index.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
