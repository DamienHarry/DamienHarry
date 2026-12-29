# Portable gallery

Each subdirectory contains one HTML document and the project's MIT license. The entries are local copies of these projects.

| Source | Local demo and build |
| --- | --- |
| [BuildSlip](https://github.com/DamienHarry/buildslip) | [Open](buildslip/index.html) · Six sample reports and editable limits are embedded. The script digest is verified. |
| [CueHarbor](https://github.com/DamienHarry/cueharbor) | [Open](cueharbor/index.html) · CSS and two scripts are embedded with content hashes. |
| [Duet Evidence](https://github.com/DamienHarry/duet-evidence) | [Open](duet-evidence/index.html) · Compare two editions using six saved highlights. Verify both inline hashes. |
| [FieldAtlas](https://github.com/DamienHarry/fieldatlas) | [Open](fieldatlas/index.html) · The standalone page is unchanged. |
| [MaskPair](https://github.com/DamienHarry/maskpair) | [Open](maskpair/index.html) · The offline app includes the pixelmatch ISC license. Its inline script hash is verified. |
| [Phase Loom](https://github.com/DamienHarry/phase-loom) | [Open](phase-loom/index.html) · CSS and two scripts are embedded with content hashes. |
| [StreamLoom](https://github.com/DamienHarry/streamloom) | [Open](streamloom/index.html) · The standalone page is unchanged. |
| [SuiteDelta](https://github.com/DamienHarry/suite-delta) | [Open](suite-delta/index.html) · Compare Playwright JSON and JUnit XML pairs. The page includes the saxes and xmlchars notices. |

Run `python scripts/demos.py --check` at the repository root to compare the pages and licenses with [manifest.json](manifest.json). Hashes use LF line endings. The check verifies consistency within the checkout. To compare with the source projects, place all seven repositories beside this one and run the following from this repository.

```sh
python scripts/demos.py --sources .. --check
```

Regenerate with `python scripts/demos.py --sources ..` after reviewing and testing changes in each source checkout. The builder never downloads or runs the JavaScript. Open each HTML file and try the sample before publishing.
