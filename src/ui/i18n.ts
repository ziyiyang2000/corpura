export type Lang = "en" | "zh";
const dict = {
  en: {
    tagline: "Corpus Pipeline Lab",
    raw: "Raw sample corpus",
    rawHint:
      "Built-in original snippets (not scraped books). Duplicates, HTML, spam and a holdout line are included on purpose.",
    run: "Run pipeline",
    stats: "Corpus stats",
    contam: "N-gram contamination",
    stages: "Pipeline stages",
    final: "Final kept documents",
  },
  zh: {
    tagline: "语料管线实验室",
    raw: "原始示例语料",
    rawHint: "内置原创短文本（非抓取书籍）。故意包含重复、HTML、垃圾文本与 holdout 句。",
    run: "运行管线",
    stats: "语料统计",
    contam: "N-gram 污染检查",
    stages: "管线阶段",
    final: "最终保留文档",
  },
} as const;
export type Key = keyof typeof dict.en;
let lang: Lang = "en";
export function t(key: Key): string {
  return dict[lang][key];
}
export function applyLang(next: Lang): void {
  lang = next;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n as Key;
    if (key && dict[lang][key]) el.textContent = dict[lang][key];
  });
  const btn = document.getElementById("lang");
  if (btn) btn.textContent = lang === "en" ? "中文" : "EN";
}
export function currentLang(): Lang {
  return lang;
}
