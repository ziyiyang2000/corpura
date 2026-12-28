import { describe, expect, it } from "vitest";
import { RAW_DOCS } from "../src/data/corpus";
import {
  exactDedup,
  minhashSignature,
  jaccardFromSig,
  nearDedup,
  qualityFilter,
  runPipeline,
  stripHtml,
  normalize,
} from "../src/core/pipeline";

describe("corpura pipeline", () => {
  it("strips html and normalizes punctuation", () => {
    expect(stripHtml("<p>Hi</p><script>x()</script>")).toContain("Hi");
    expect(normalize("Hello!!!")).toBe("Hello!");
  });

  it("decodes HTML entities once, with &amp; last", () => {
    expect(stripHtml("Tom &amp; Jerry")).toBe("Tom & Jerry");
    expect(stripHtml("&amp;lt;tag&amp;gt;")).toBe("&lt;tag&gt;");
    expect(stripHtml("say &quot;hi&quot; &amp; &#39;bye&#39;")).toBe(`say "hi" & 'bye'`);
  });

  it("drops low-quality spam", () => {
    expect(qualityFilter({ id: "x", source: "t", text: "Hi" })).toBe("too_short");
    expect(qualityFilter({ id: "x", source: "t", text: "word ".repeat(40) })).toBe("low_diversity");
  });

  it("exact-dedups identical documents", () => {
    const r = exactDedup([
      { id: "1", source: "a", text: "Same text" },
      { id: "2", source: "a", text: "same text" },
    ]);
    expect(r.kept).toHaveLength(1);
    expect(r.dropped[0]!.id).toBe("2");
  });

  it("minhash is identical for identical text", () => {
    const a = minhashSignature("Maya built a tiny robot that sorted coloured beads by size and shine.");
    const b = minhashSignature("Maya built a tiny robot that sorted coloured beads by size and shine.");
    expect(jaccardFromSig(a, b)).toBe(1);
  });

  it("near-dedup removes near duplicates", () => {
    const a =
      "Gradient accumulation lets you simulate larger batches when memory is limited during large language model pretraining runs.";
    const b =
      "Gradient accumulation lets you simulate larger batches when memory is limited during large language model pretraining jobs.";
    const sim = jaccardFromSig(minhashSignature(a), minhashSignature(b));
    expect(sim).toBeGreaterThan(0.4);
    const r = nearDedup(
      [
        { id: "1", source: "a", text: a },
        { id: "2", source: "a", text: b },
      ],
      0.4,
    );
    expect(r.kept.length + r.dropped.length).toBe(2);
    expect(r.kept.length).toBeLessThan(2);
  });

  it("full pipeline shrinks the built-in corpus", () => {
    const out = runPipeline(RAW_DOCS);
    expect(out.final.length).toBeLessThan(RAW_DOCS.length);
    expect(out.stages.length).toBeGreaterThanOrEqual(4);
    expect(out.stats.tokens).toBeGreaterThan(20);
  });
});

describe("corpus units and contamination", () => {
  it("counts each CJK character as a unit so Chinese documents are not dropped", () => {
    const zh = "成都的夜晚很安静，河对面的灯火像一条金色的河。";
    expect(qualityFilter({ id: "z", source: "zh", text: zh })).toBeNull();
    const out = runPipeline(RAW_DOCS);
    expect(out.final.some((d) => d.id === "d1")).toBe(true);
    expect(out.stages.find((s) => s.name === "exact_dedup")!.dropped.some((d) => d.id === "d2")).toBe(true);
  });

  it("ignores punctuation when matching holdout n-grams", () => {
    const out = runPipeline(RAW_DOCS);
    expect(out.contamination.overlap).toBeGreaterThan(0);
    expect(out.contamination.examples).toContain("checks zebra quartz");
  });
});

describe("near-dedup shingles for Chinese", () => {
  it("splits CJK text into character shingles so near-duplicate Chinese documents are similar", () => {
    const a = "成都的夜晚很安静，河对面的灯火像一条金色的河。";
    const b = "成都的夜晚很安静，河对面的灯火像一条银色的河。";
    const unrelated = "今天股市大涨，投资者情绪明显好转，成交量放大。";
    expect(jaccardFromSig(minhashSignature(a), minhashSignature(b))).toBeGreaterThan(0.3);
    expect(jaccardFromSig(minhashSignature(a), minhashSignature(unrelated))).toBeLessThan(0.1);
  });
});
