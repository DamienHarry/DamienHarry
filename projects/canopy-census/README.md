# Canopy Census

Find the species responsible for differences between two field surveys. 将群落差异分为物种替代和嵌套成分，列出共有及各样地独有的物种。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python canopy.py example.csv
python -m unittest -v
```

Marsh and Ridge share alder. Willow occurs only at Marsh; birch and hazel occur only at Ridge. Sørensen dissimilarity is 0.60, of which 0.50 is turnover and 0.10 is the nestedness-resultant component.

## Separate count changes from composition changes

The `abundance` section compares the same two full surveys twice. If one
site simply doubles all counts, a presence list misses the change, the raw
Bray–Curtis distance is 1/3 and the relative distance stays zero.

Start with counts `[9, 1]` for two taxa. Compare a site with twice the counts, `[18, 2]`, then a site with reversed counts, `[1, 9]`.

| Index | [18, 2] | [1, 9] |
| --- | ---: | ---: |
| Sørensen | 0 | 0 |
| Raw Bray–Curtis | 1/3 | 0.8 |
| Relative Bray–Curtis | 0 | 0.8 |

Raw distance divides the sum of absolute count differences by the two site
totals combined. The relative version takes half the absolute differences
in shares, summed across taxa. `--explain 10` ranks contributions by share
change, then raw change and name. Distances include all taxa even when the
list is shortened. In the sample, willow and birch each contribute 0.25 of
the 0.75 relative distance. Neither measure corrects for unequal detection.

### Use a saved plot survey

[Quadrat Lens](https://github.com/DamienHarry/quadrat-lens) can include the pooled
totals in its JSON. Canopy Census validates those counts and recomputes the
pooled metrics at the original individual depth. Use `--depth` to override it.

```sh
python canopy.py pooled.json --quadrat-report
python canopy.py example.csv --depth 3 --sites-only
```

The pooled report accepts stdin as `-` and is limited to 16 MiB. Zero
individual depth needs a positive override. Site totals must be positive.
Pooled counts cannot reconstruct co-occurrence within plots.

## Working with your own data

Supply site,species,count CSV with nonnegative integer counts. Repeated rows aggregate within a site. Counts have up to ten decimal digits and each site is capped at one billion individuals. Use `--sites-only` to skip pair output above 256 sites or five million pairwise taxon references. Each site must have at least one individual. Site richness is also calculated at a shared sampling depth without replacement (default: the smallest site total). Shannon and Simpson effective species counts use the original abundances. Pairwise components use the full presence/absence lists, independently of that depth. With a shared species count a and site-exclusive counts b,c, total = (b+c)/(2a+b+c), turnover = min(b,c)/(a+min(b,c)), and nestedness = total − turnover. Unequal detection and sampling protocols still affect the species lists.

Methods: [betapart](https://cran.r-project.org/web/packages/betapart/refman/betapart.html) and [vegan rarefaction](https://vegandevs.github.io/vegan/reference/rarefy.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
