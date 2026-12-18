# SEO scorecard

Last run: 2026-12-18 · https://popuploom.com

| Metric | Value |
|---|---:|
| Sitemap pages | 73 |
| Audit issues | 1 |
| Average words per page | 1394 |
| Pages under 400 words | 0 |
| Pages with structured data | 73/73 |
| GSC clicks / impressions (from CSV) | 103 / 2191 |

## History

| Date | Pages | Issues | Avg words | Thin | Schema | Clicks / impressions |
|---|---:|---:|---:|---:|---:|---:|
| 2026-11-16 | 47 | 0 | 1344 | 0 | 47/47 | n/a |
| 2026-11-16 | 42 | 2 | 1110 | 0 | 42/42 | n/a |
| 2026-11-16 | 42 | 2 | 1110 | 0 | 42/42 | n/a |
| 2026-11-16 | 42 | 0 | 1110 | 0 | 42/42 | n/a |
| 2026-11-16 | 42 | 0 | 1137 | 0 | 42/42 | n/a |
| 2026-11-16 | 50 | 0 | 1124 | 0 | 50/50 | n/a |
| 2026-11-16 | 56 | 0 | 1088 | 0 | 56/56 | n/a |
| 2026-11-17 | 57 | 0 | 1096 | 0 | 57/57 | n/a |
| 2026-11-17 | 63 | 0 | 1118 | 0 | 63/63 | n/a |
| 2026-11-18 | 63 | 0 | 1118 | 0 | 63/63 | n/a |
| 2026-11-20 | 63 | 0 | 1353 | 0 | 63/63 | 24 / 243 |
| 2026-12-18 | 73 | 1 | 1394 | 0 | 73/73 | 103 / 2191 |

## How to record GSC data

1. In Search Console, open **Performance**.
2. Set the date range and export the **Pages** table as CSV.
3. Save it as `seo/gsc-pages.csv` and the **Queries** export as `seo/gsc-queries.csv`.
4. Run `npm run seo:scorecard` again.

The scorecard never invents traffic data. Without the CSVs it records site health only.
