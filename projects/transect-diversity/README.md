# Transect Diversity

Compare field sites at equal sampling effort, with a second view of how much dissimilarity changes after normalizing counts.

面向植物、鸟类等野外计数，比较同等抽样深度下的物种丰富度与群落差异。可绘制稀释曲线，查找不同抽样深度下排序发生反转的区间。

## Which site is richer at the same effort?

![Two equal-sized samples change order between four and five draws.](crossing.svg)

Each site in the synthetic [crossing example](crossing.csv) has ten individuals, except for an empty control. One has species counts 5 and 5. The other has counts 8, 1 and 1.

The table shows expected richness for each draw size. The higher value in each row is bold.

| Draw | Even | Patchy |
| ---: | ---: | ---: |
| 4 | **1.952** | 1.800 |
| 5 | 1.992 | **2.000** |
| 10 | 2.000 | **3.000** |

```sh
python transects.py crossing.csv --curve 1,2,3,4,5,6,7,8,9,10
python transects.py crossing.csv --curve 1,2,3,4,5,6,7,8,9,10 --format svg > sample-curve.svg
```

The markers give expected richness under sampling without replacement. Lines connect the requested depths for readability. The shaded interval shows a single change in order. JSON reports all changes between successive non-tied comparisons. With a sparse grid, the interval can include several unobserved changes. A reversal is a property of these counts, not a statistical significance test.

Choose 2–32 strictly increasing integer depths that fit every nonempty site. Pairs within relative tolerance 1e-10 or absolute tolerance 1e-12 count as tied. Empty sites are listed separately. SVG includes site labels and supports up to eight nonempty sites with names up to 24 characters. Inspect the labels before sharing.

## Run

```sh
python transects.py meadow.csv --depth 4
python -m unittest -v
```

The sample is a synthetic meadow survey. North and South have identical species proportions but different totals. Their raw-count Bray–Curtis distance is 1/3 and their relative-abundance distance is zero. This difference highlights sampling effort. Counts from repeated site/taxon rows are aggregated.

Rarefaction is expected richness in a sample without replacement. The default depth is the smallest nonempty site. Shannon entropy uses natural logs; its exponential gives the effective species count. Empty sites retain their row with undefined quantities set to JSON null. Standardizing sample size does not correct detection bias or uneven field methods.

Python 3.8+, standard library. [vegan rarefaction](https://cran.r-project.org/web/packages/vegan/refman/vegan.html) · [scikit-bio Shannon](https://scikit.bio/docs/latest/generated/skbio.diversity.alpha.shannon.html) · [SciPy Bray–Curtis](https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.distance.braycurtis.html)

## License

[MIT](../../LICENSE).
