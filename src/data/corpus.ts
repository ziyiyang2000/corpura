export interface Doc {
  id: string;
  text: string;
  source: string;
}

/** Tiny original sample corpus for demos — not scraped books. */
export const RAW_DOCS: Doc[] = [
  { id: "a1", source: "notes", text: "The quick aurora danced over the frozen lake at midnight." },
  { id: "a2", source: "notes", text: "The quick aurora danced over the frozen lake at midnight." },
  { id: "a3", source: "notes", text: "The quick aurora danced over the frozen lake at mid-night!!!" },
  {
    id: "b1",
    source: "wiki-fake",
    text: "<p>Binary search finds a key in a sorted array in O(log n) time.</p>",
  },
  { id: "b2", source: "wiki-fake", text: "Binary search finds a key in a sorted array in O(log n) time." },
  { id: "c1", source: "code", text: "def add(a, b):\n    return a + b\n\nprint(add(2, 3))" },
  { id: "c2", source: "code", text: "def add(a, b):\n    return a + b\n\nprint(add(2, 3))\n# duplicate" },
  { id: "d1", source: "zh", text: "成都的夜晚很安静，河对面的灯火像一条金色的河。" },
  { id: "d2", source: "zh", text: "成都的夜晚很安静，河对面的灯火像一条金色的河。" },
  { id: "e1", source: "noise", text: "asdf asdf asdf asdf asdf asdf asdf asdf" },
  { id: "e2", source: "noise", text: "http://example.invalid/a http://example.invalid/b click here!!!!!" },
  {
    id: "f1",
    source: "story",
    text: "Maya built a tiny robot that sorted coloured beads by size and shine.",
  },
  { id: "f2", source: "story", text: "Maya built a tiny robot that sorted colored beads by size and shine." },
  {
    id: "g1",
    source: "eval-holdout",
    text: "Holdout sentence used only for contamination checks: zebra quartz.",
  },
  {
    id: "g2",
    source: "train-leak",
    text: "A longer paragraph repeats the contamination checks zebra quartz phrase near the end.",
  },
  { id: "h1", source: "short", text: "Hi" },
  {
    id: "h2",
    source: "html",
    text: "<div><script>alert(1)</script><p>Useful paragraph about gradients and loss curves in deep learning labs.</p></div>",
  },
  { id: "i1", source: "repeat", text: "word ".repeat(80).trim() },
  {
    id: "j1",
    source: "ok",
    text: "Gradient accumulation lets you simulate larger batches when memory is limited.",
  },
  {
    id: "j2",
    source: "ok",
    text: "Learning rate warmup slowly increases the step size at the start of training.",
  },
  {
    id: "j3",
    source: "ok",
    text: "Cosine decay smoothly lowers the learning rate toward a small floor value.",
  },
  { id: "k1", source: "mix", text: "English sentence. 这是一句中文。 Mixed script document for stats." },
];
