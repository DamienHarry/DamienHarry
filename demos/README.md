# Portable gallery

Each subdirectory contains one HTML document and the project's MIT license. The entries are local copies of these projects.

| Source | Downloadable page | How it is built |
| --- | --- | --- |
| [BuildSlip](https://github.com/DamienHarry/buildslip) | [index.html](buildslip/index.html) | Six sample reports and editable limits are embedded. The script digest is verified. |
| [CueHarbor](https://github.com/DamienHarry/cueharbor) | [index.html](cueharbor/index.html) | CSS and two scripts are embedded with content hashes. |
| [FieldAtlas](https://github.com/DamienHarry/fieldatlas) | [index.html](fieldatlas/index.html) | The standalone page is unchanged. |
| [MaskPair](https://github.com/DamienHarry/maskpair) | [index.html](maskpair/index.html) | The offline app includes the pixelmatch ISC license. Its inline script hash is verified. |
| [Phase Loom](https://github.com/DamienHarry/phase-loom) | [index.html](phase-loom/index.html) | CSS and two scripts are embedded with content hashes. |
| [StreamLoom](https://github.com/DamienHarry/streamloom) | [index.html](streamloom/index.html) | The standalone page is unchanged. |
| [SuiteDelta](https://github.com/DamienHarry/suite-delta) | [index.html](suite-delta/index.html) | The static viewer includes two synthetic Playwright reports. Its inline script hash is verified. |

Run `python scripts/demos.py --check` at the repository root to compare the pages and licenses with [manifest.json](manifest.json). Hashes use LF line endings. The check verifies consistency within the checkout. To compare with the source projects, place all seven repositories beside this one and run the following from this repository.

```sh
python scripts/demos.py --sources .. --check
```

Regenerate with `python scripts/demos.py --sources ..` after reviewing and testing changes in each source checkout. The builder never downloads or runs the JavaScript. Open each HTML file and try the sample before publishing.
