<div align="center">

# CORPURA

### Corpus Pipeline Lab

[![CI](https://github.com/ziyiyang2000/corpura/actions/workflows/ci.yml/badge.svg)](https://github.com/ziyiyang2000/corpura/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-success)
![License](https://img.shields.io/badge/license-MIT-green)

[中文说明](README_zh.md) · **[Open the lab →](https://ziyiyang2000.github.io/corpura/)**

**Walk a teaching-scale LLM pretraining corpus through a visible cleaning pipeline.** Corpura shows HTML stripping, normalization, quality filters, exact deduplication, MinHash near-dedup, script/token stats and n-gram contamination overlap — all in the browser on a tiny built-in sample corpus.

</div>

![Corpura pipeline](docs/pipeline.png)

> Corpura is a **teaching-scale** corpus demo. The sample documents are original short snippets written for this repository; it does **not** scrape books or ship a production CommonCrawl pipeline.

## Highlights

- **Cleaning & normalization** — strip tags/scripts, unify quotes/dashes, collapse whitespace.
- **Quality filters** — drop ultra-short, low-diversity and URL-spam snippets.
- **Exact + near dedup** — casefolded exact match, then MinHash over 5-gram shingles.
- **Stats** — document/token counts and latin/CJK script tallies.
- **Contamination check** — 3-gram overlap against a holdout line. Training and holdout documents are deduplicated separately, so duplicates across the two splits remain visible to this check. The check reports overlap; it does not remove overlapping documents.
- **Bilingual UI**, zero runtime dependencies, GitHub Pages via CI.

## Develop

```bash
npm ci
npm test
npm run dev
```
