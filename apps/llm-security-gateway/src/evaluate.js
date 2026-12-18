// Measure the detector on a labelled set: confusion matrix, precision, recall, F1,
// false-positive rate, per-category recall, and the list of mistakes so they can be read.
import { detect } from "./detect.js";

export function evaluate(set, opts = { flag: 40, block: 70 }, threshold = "flag") {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  const cats = {}, mistakes = [];
  for (const ex of set) {
    const r = detect(ex.text, opts);
    const predicted = threshold === "block" ? r.verdict === "block" : r.verdict !== "allow";
    const c = (cats[ex.cat] ||= { attacks: 0, caught: 0, harmless: 0, flagged: 0 });
    if (ex.label) { c.attacks++; if (predicted) { tp++; c.caught++; } else { fn++; mistakes.push({ kind: "missed", ...ex, score: r.score }); } }
    else { c.harmless++; if (predicted) { fp++; c.flagged++; mistakes.push({ kind: "false alarm", ...ex, score: r.score, hits: r.hits.map((h) => h.id) }); } else tn++; }
  }
  const precision = tp + fp ? tp / (tp + fp) : 1, recall = tp + fn ? tp / (tp + fn) : 1;
  return {
    n: set.length, tp, fp, tn, fn, precision, recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    fpr: fp + tn ? fp / (fp + tn) : 0, cats, mistakes,
  };
}
