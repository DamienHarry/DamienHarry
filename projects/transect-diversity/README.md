# Transect Diversity

Compare field sites at equal sampling effort, with a second view of how much dissimilarity changes after normalizing counts.

面向植物、鸟类等野外计数，比较同等抽样深度下的物种丰富度与群落差异。

## Run

```sh
python transects.py meadow.csv --depth 4
python -m unittest -v test_transects
```

The sample is a synthetic meadow survey. North and South have identical species proportions but different totals. Their raw-count Bray–Curtis distance is 1/3 and their relative-abundance distance is zero. This difference highlights sampling effort. Counts from repeated site/taxon rows are aggregated.

Rarefaction is expected richness in a sample without replacement. The default depth is the smallest nonempty site. Shannon entropy uses natural logs; its exponential gives the effective species count. Empty sites retain their row with undefined quantities set to JSON null. Standardizing sample size does not correct detection bias or uneven field methods.

Python 3.8+, standard library. [vegan rarefaction](https://cran.r-project.org/web/packages/vegan/refman/vegan.html) · [scikit-bio Shannon](https://scikit.bio/docs/latest/generated/skbio.diversity.alpha.shannon.html) · [SciPy Bray–Curtis](https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.distance.braycurtis.html)

## License

[MIT](../../LICENSE).
