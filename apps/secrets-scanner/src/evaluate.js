// Measure the scanner on a labelled set: an item counts as flagged when it has at least one finding.
import { scanText } from "./scanner.js";

export function evaluate(set, opts = {}) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  const misses = [], falseAlarms = [];
  for (const item of set) {
    const { findings } = scanText(item.text, { ...opts, file: item.file });
    const flagged = findings.length > 0;
    if (item.label && flagged) tp++;
    else if (item.label) { fn++; misses.push(item.note); }
    else if (flagged) { fp++; falseAlarms.push(`${item.note} (${findings[0].name})`); }
    else tn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 1, recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { tp, fp, fn, tn, precision: +precision.toFixed(3), recall: +recall.toFixed(3), f1: +f1.toFixed(3), misses, falseAlarms };
}
