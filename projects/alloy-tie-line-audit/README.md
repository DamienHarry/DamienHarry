# Alloy Tie-Line Audit

[Open the example](https://damienharry.github.io/DamienHarry/projects/alloy-tie-line-audit/) · [中文说明](README.zh-CN.md)

Estimate phase masses from a binary equilibrium tie line, propagate bounded reading errors and reconstruct the input composition.

用杠杆定律检查材料相图读数，输出两相质量、质量分数边界和成分守恒残差。

## Worked case

Download and open `index.html`. Endpoints at 10 and 70 wt% with a bulk of 40 wt% give equal phase fractions. A 100 g sample contains 50 g of each phase. Changing only the bulk input by one percentage point changes the β fraction by 1/60.

The fraction of β is (C₀−Cα)/(Cβ−Cα). Within a valid ordered interval box, the extreme fractions occur at its corners. The tool evaluates all eight corners. These are deterministic bounds under independent input ranges. If any allowed combination would leave the tie line, the tool asks you to revisit the assumptions.

This calculation needs endpoints from the same equilibrium temperature and a consistent weight basis. It does not infer phases, boundaries or temperature from a composition. [University of Cambridge DoITPoMS, The lever rule](https://www.doitpoms.ac.uk/tlplib/phase-diagrams/lever.php)

## Check the bounds

Keep the example values. With ±1 percentage point at each endpoint and ±2 at the bulk, the 100 g sample contains 45–55 g of β. The lower limit comes from readings (11, 38, 71) and the upper from (9, 42, 69). The export includes the two sets of readings, both mass intervals and local derivatives with respect to each composition. The sample mass is treated as exact.

Local sensitivities describe small changes near the nominal values. The intervals use the full independent bounds. Near-coincident endpoints may amplify tiny errors. The calculation rejects a span if its reciprocal overflows.

Run `node --test test.cjs` for the worked example, invalid cases and 500 generated boxes with intermediate compositions.

## License

[MIT](../../LICENSE).
