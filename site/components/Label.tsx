// A data label, written exactly as the source labels it (SOURCED, ASSUMPTION, MODEL OUTPUT…).
export function Label({ text, title }: { text: string; title?: string }) {
  const k = /^SOURCED|NACTO/.test(text) ? "sourced" : /^ASSUMPTION/.test(text) ? "assumption" : /^MODEL/.test(text) ? "model"
    : /^ILLUSTRATIVE/.test(text) ? "illustrative" : /^SIMULATED/.test(text) ? "simulated" : /^PLAN|^TERMS/.test(text) ? "plan" : "derived";
  return <span className="lbl" data-k={k} title={title}>{text}</span>;
}
