# Canopy Census

Find the species responsible for differences between two field surveys. 将群落差异分为物种替代和嵌套成分，列出共有及各样地独有的物种。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python canopy.py example.csv
python -m unittest -v
```

Marsh and Ridge share alder. Willow occurs only at Marsh; birch and hazel occur only at Ridge. Sørensen dissimilarity is 0.60, of which 0.50 is turnover and 0.10 is the nestedness-resultant component.

## Working with your own data

Supply site,species,count CSV with nonnegative integer counts. Repeated rows aggregate within a site. Each site must have at least one individual. Site richness is also calculated at a shared sampling depth without replacement (default: the smallest site total). Shannon and Simpson effective species counts use the original abundances. Pairwise components use the full presence/absence lists, independently of that depth. With a shared species count a and site-exclusive counts b,c, total = (b+c)/(2a+b+c), turnover = min(b,c)/(a+min(b,c)), and nestedness = total − turnover. Unequal detection and sampling protocols still affect the species lists.

Methods: [betapart](https://cran.r-project.org/web/packages/betapart/refman/betapart.html) and [vegan rarefaction](https://vegandevs.github.io/vegan/reference/rarefy.html).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
