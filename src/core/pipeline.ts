export interface Doc {
  id: string;
  text: string;
  source: string;
}

export interface StageResult {
  name: string;
  kept: Doc[];
  dropped: { id: string; reason: string }[];
  notes: string[];
}

export function stripHtml(text: string): string {
  return (
    text
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      // Decode &amp; last so "&amp;lt;" stays the literal text "&lt;".
      .replace(/&amp;/g, "&")
  );
}

export function normalize(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, "-")
    .replace(/[!?]{2,}/g, (m) => m[0]!)
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Split text into word-like units. Whitespace separates Latin words, and each
 * CJK character is its own unit because Chinese text is not written with spaces.
 */
export function textUnits(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/\s+/)) {
    let buf = "";
    for (const ch of part) {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        if (buf) out.push(buf);
        buf = "";
        out.push(ch);
      } else {
        buf += ch;
      }
    }
    if (buf) out.push(buf);
  }
  return out;
}

export function qualityFilter(doc: Doc): string | null {
  const t = doc.text;
  if (t.length < 20) return "too_short";
  const words = textUnits(t);
  if (words.length < 4) return "too_few_words";
  const uniq = new Set(words.map((w) => w.toLowerCase()));
  if (uniq.size / words.length < 0.2) return "low_diversity";
  const urls = (t.match(/https?:\/\/\S+/g) || []).length;
  if (urls >= 2 && t.length < 120) return "url_spam";
  return null;
}

export function exactDedup(docs: Doc[]): StageResult {
  const seen = new Map<string, string>();
  const kept: Doc[] = [];
  const dropped: { id: string; reason: string }[] = [];
  for (const d of docs) {
    const key = d.text.toLowerCase();
    const prev = seen.get(key);
    if (prev) dropped.push({ id: d.id, reason: "exact_dup_of_" + prev });
    else {
      seen.set(key, d.id);
      kept.push(d);
    }
  }
  return { name: "exact_dedup", kept, dropped, notes: ["casefolded exact string match"] };
}

function shingles(text: string, n = 5): Set<string> {
  // Split CJK runs into single characters: Chinese is written without spaces,
  // so otherwise a whole clause is one token and two Chinese documents that
  // differ by one character share no shingles at all.
  const toks: string[] = [];
  for (const part of text
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/)
    .filter(Boolean)) {
    let buf = "";
    for (const ch of part) {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        if (buf) toks.push(buf);
        buf = "";
        toks.push(ch);
      } else {
        buf += ch;
      }
    }
    if (buf) toks.push(buf);
  }
  const out = new Set<string>();
  if (toks.length < n) {
    out.add(toks.join(" "));
    return out;
  }
  for (let i = 0; i <= toks.length - n; i++) out.add(toks.slice(i, i + n).join(" "));
  return out;
}

function hash32(s: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function minhashSignature(text: string, numHash = 32): number[] {
  const sh = [...shingles(text)];
  const sig = new Array<number>(numHash).fill(0xffffffff);
  for (let i = 0; i < numHash; i++) {
    let best = 0xffffffff;
    for (const s of sh) {
      const v = hash32(s, 0x9e3779b9 + i * 0x85ebca6b);
      if (v < best) best = v;
    }
    sig[i] = best;
  }
  return sig;
}

export function jaccardFromSig(a: number[], b: number[]): number {
  let eq = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) eq++;
  return eq / a.length;
}

export function nearDedup(docs: Doc[], threshold = 0.8): StageResult {
  const kept: Doc[] = [];
  const dropped: { id: string; reason: string }[] = [];
  const sigs: { id: string; sig: number[] }[] = [];
  for (const d of docs) {
    const sig = minhashSignature(d.text);
    let dupOf: string | null = null;
    for (const prev of sigs) {
      if (jaccardFromSig(sig, prev.sig) >= threshold) {
        dupOf = prev.id;
        break;
      }
    }
    if (dupOf) dropped.push({ id: d.id, reason: "near_dup_of_" + dupOf });
    else {
      kept.push(d);
      sigs.push({ id: d.id, sig });
    }
  }
  return {
    name: "near_dedup",
    kept,
    dropped,
    notes: ["MinHash 32 hashes over 5-gram shingles", "threshold=" + threshold],
  };
}

/**
 * Deduplicate training and evaluation documents separately. A duplicate across
 * the two splits must not remove the holdout or hide the overlap: the
 * contamination check reports overlap between the retained splits.
 */
function dedupBySplit(docs: Doc[], dedup: (split: Doc[]) => StageResult): StageResult {
  const train = dedup(docs.filter((d) => d.source !== "eval-holdout"));
  const holdout = dedup(docs.filter((d) => d.source === "eval-holdout"));
  const kept = new Set<Doc>([...train.kept, ...holdout.kept]);
  const dropped = new Map<Doc, StageResult["dropped"][number]>();
  for (const [split, result] of [
    [docs.filter((d) => d.source !== "eval-holdout"), train],
    [docs.filter((d) => d.source === "eval-holdout"), holdout],
  ] as const) {
    let j = 0;
    for (const d of split) {
      if (!kept.has(d)) dropped.set(d, result.dropped[j++]!);
    }
  }
  return {
    name: train.name,
    kept: docs.filter((d) => kept.has(d)),
    dropped: docs.filter((d) => !kept.has(d)).map((d) => dropped.get(d)!),
    notes: [...train.notes, "training and holdout deduplicated separately"],
  };
}

export function scriptStats(text: string): { latin: number; cjk: number; digit: number; other: number } {
  let latin = 0,
    cjk = 0,
    digit = 0,
    other = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) latin++;
    else if (c >= 0x4e00 && c <= 0x9fff) cjk++;
    else if (c >= 48 && c <= 57) digit++;
    else if (!/\s/.test(ch)) other++;
  }
  return { latin, cjk, digit, other };
}

export function simpleTokenCount(text: string): number {
  return textUnits(text).length;
}

export function ngrams(text: string, n: number): Set<string> {
  // Drop punctuation so "quartz." and "quartz" count as the same token.
  const toks = textUnits(text.toLowerCase())
    .map((w) => w.replace(/^[^a-z0-9\u4e00-\u9fff]+|[^a-z0-9\u4e00-\u9fff]+$/g, ""))
    .filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i <= toks.length - n; i++) out.add(toks.slice(i, i + n).join(" "));
  return out;
}

export function contaminationOverlap(
  train: Doc[],
  holdout: Doc[],
  n = 3,
): { overlap: number; examples: string[] } {
  const hold = new Set<string>();
  for (const d of holdout) for (const g of ngrams(d.text, n)) hold.add(g);
  const examples: string[] = [];
  let hit = 0;
  const seen = new Set<string>();
  for (const d of train) {
    for (const g of ngrams(d.text, n)) {
      if (hold.has(g) && !seen.has(g)) {
        seen.add(g);
        hit++;
        if (examples.length < 8) examples.push(g);
      }
    }
  }
  const denom = Math.max(1, hold.size);
  return { overlap: hit / denom, examples };
}

export function runPipeline(raw: Doc[]): {
  stages: StageResult[];
  final: Doc[];
  stats: { docs: number; tokens: number; scripts: ReturnType<typeof scriptStats> };
  contamination: { overlap: number; examples: string[] };
} {
  const stages: StageResult[] = [];
  let cur = raw.map((d) => ({ ...d }));

  const cleanDropped: StageResult["dropped"] = [];
  cur = cur.map((d) => {
    const text = normalize(stripHtml(d.text));
    return { ...d, text };
  });
  stages.push({
    name: "clean_normalize",
    kept: cur,
    dropped: cleanDropped,
    notes: ["strip HTML/script", "unicode punctuation normalize"],
  });

  const qKept: Doc[] = [];
  const qDrop: StageResult["dropped"] = [];
  for (const d of cur) {
    const reason = qualityFilter(d);
    if (reason) qDrop.push({ id: d.id, reason });
    else qKept.push(d);
  }
  stages.push({
    name: "quality_filter",
    kept: qKept,
    dropped: qDrop,
    notes: ["min length", "word diversity", "url spam"],
  });
  cur = qKept;

  const exact = dedupBySplit(cur, exactDedup);
  stages.push(exact);
  cur = exact.kept;

  const near = dedupBySplit(cur, (split) => nearDedup(split, 0.8));
  stages.push(near);
  cur = near.kept;

  const holdout = cur.filter((d) => d.source === "eval-holdout");
  const train = cur.filter((d) => d.source !== "eval-holdout");
  const contamination = contaminationOverlap(
    train,
    holdout.length ? holdout : [{ id: "empty", text: "zebra quartz sentinel", source: "eval-holdout" }],
  );

  let tokens = 0;
  const scripts = { latin: 0, cjk: 0, digit: 0, other: 0 };
  for (const d of cur) {
    tokens += simpleTokenCount(d.text);
    const s = scriptStats(d.text);
    scripts.latin += s.latin;
    scripts.cjk += s.cjk;
    scripts.digit += s.digit;
    scripts.other += s.other;
  }

  return { stages, final: cur, stats: { docs: cur.length, tokens, scripts }, contamination };
}
