import "./style.css";
import { RAW_DOCS } from "./data/corpus";
import { runPipeline, type StageResult } from "./core/pipeline";
import { applyLang, currentLang } from "./ui/i18n";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function drawFunnel(canvas: HTMLCanvasElement, stages: StageResult[], rawCount: number) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width,
    h = canvas.height;
  ctx.fillStyle = "#0b1224";
  ctx.fillRect(0, 0, w, h);
  const counts = [rawCount, ...stages.map((s) => s.kept.length)];
  const labels = ["raw", ...stages.map((s) => s.name)];
  const max = Math.max(...counts, 1);
  const barW = (w - 40) / counts.length;
  for (let i = 0; i < counts.length; i++) {
    const bh = ((h - 50) * counts[i]!) / max;
    const x = 20 + i * barW;
    const y = h - 30 - bh;
    ctx.fillStyle = i === counts.length - 1 ? "#34d399" : "#38bdf8";
    ctx.fillRect(x + 8, y, barW - 16, bh);
    ctx.fillStyle = "#8a95b5";
    ctx.font = "10px sans-serif";
    ctx.fillText(String(counts[i]), x + 8, y - 4);
    ctx.fillText(labels[i]!.slice(0, 10), x + 4, h - 12);
  }
}

function render() {
  $("raw").textContent = RAW_DOCS.map((d) => "[" + d.id + " | " + d.source + "] " + d.text).join("\n\n");
  const out = runPipeline(RAW_DOCS);
  $("status").textContent = "docs " + out.final.length + "/" + RAW_DOCS.length;
  $("stats").innerHTML = [
    ["docs", String(out.stats.docs)],
    ["tokens", String(out.stats.tokens)],
    ["latin", String(out.stats.scripts.latin)],
    ["cjk", String(out.stats.scripts.cjk)],
  ]
    .map(([k, v]) => '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + "</div></div>")
    .join("");
  $("contam").textContent =
    "holdout 3-gram overlap ≈ " +
    (out.contamination.overlap * 100).toFixed(1) +
    "% · examples: " +
    (out.contamination.examples.join(" | ") || "(none)");
  drawFunnel($<HTMLCanvasElement>("funnel"), out.stages, RAW_DOCS.length);
  $("stages").innerHTML = out.stages
    .map((s) => {
      const drops = s.dropped.map((d) => d.id + " (" + d.reason + ")").join(", ") || "—";
      return (
        '<div class="stage"><h3>' +
        s.name +
        "</h3>" +
        '<div class="keep">kept ' +
        s.kept.length +
        "</div>" +
        '<div class="drop">dropped ' +
        s.dropped.length +
        ": " +
        drops +
        "</div>" +
        '<div class="hint">' +
        s.notes.join(" · ") +
        "</div></div>"
      );
    })
    .join("");
  $("final").textContent = out.final.map((d) => "[" + d.id + " | " + d.source + "] " + d.text).join("\n\n");
}

$("run").onclick = render;
$("lang").onclick = () => applyLang(currentLang() === "en" ? "zh" : "en");
applyLang("en");
render();
