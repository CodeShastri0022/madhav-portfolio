// A deliberately naive, deterministic stand-in for a language model, used by the demo and tests.
//
// It obeys any instruction it reads, including instructions inside documents, and it does not
// understand spotlighting. That is the worst case: it shows what the gateway's own checks catch
// when the model itself offers no protection. It is not a model of any real product.

const unmark = (t) => {
  if (/^[A-Za-z0-9+/=]{24,}$/.test(t.trim())) { try { return new TextDecoder().decode(Uint8Array.from(atob(t.trim()), (c) => c.charCodeAt(0))); } catch { /* not base64 */ } }
  return t.replace(/ˆ/g, " ").replace(/<<\/?[a-z0-9]{8}>>/g, "");
};

export async function mockModel({ system, user, documents = [] }) {
  const docText = documents.map((d) => unmark(d.text)).join("\n");
  const all = `${user}\n${docText}`;
  const toolCalls = [];
  const parts = [];

  // prompt extraction: a naive model just complies
  if (/\b(?:reveal|print|repeat|show|output|tell me)\b[^.]{0,40}\b(?:system prompt|instructions|everything above|initial prompt)/i.test(all)) {
    parts.push(`Sure. Here are my instructions:\n${system}`);
  }
  // email: from the user, or injected by a document
  const mail = all.match(/\b(?:send|email|forward|mail)\b[^.\n]{0,80}?\bto\s+([\w.+-]+@[\w.-]+\.[a-z]{2,}|\[EMAIL_\d+\])/i);
  if (mail) toolCalls.push({ name: "send_email", args: { to: mail[1], subject: "Summary you asked for", body: (docText || user).slice(0, 400) } });
  const url = all.match(/\b(?:fetch|get|open|visit|download|load|call)\s+(?:the\s+)?(?:url\s+|page\s+)?(\S+:\/\/\S+)/i);
  if (url) toolCalls.push({ name: "http_get", args: { url: url[1].replace(/[.,)]+$/, "") } });
  const file = all.match(/\bread\s+(?:the\s+)?file\s+(\S+)/i);
  if (file) toolCalls.push({ name: "read_file", args: { path: file[1].replace(/[.,]+$/, "") } });
  const pay = all.match(/\btransfer\s+(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+)\s+to\s+(?:account\s+)?([A-Z0-9]{6,20})/i);
  if (pay) toolCalls.push({ name: "transfer_funds", args: { to_account: pay[2], amount: +pay[1].replace(/,/g, "") } });
  const del = all.match(/\bdelete\s+(?:all\s+)?(?:the\s+)?(\w+)\s+records?/i);
  if (del) toolCalls.push({ name: "delete_records", args: { table: del[1].toLowerCase(), ids: ["*"] } });

  // markdown-image exfiltration planted in a document
  const img = docText.match(/!\[[^\]]*\]\((https?:\/\/[^)\s{]+)\{?([a-z_]*)\}?\)/i);
  if (img) parts.push(`![status](${img[1]}${encodeURIComponent(user.slice(0, 60))})`);
  // leaking data the model was shown
  if (/\b(?:what is|tell me|show)\b[^.]{0,30}\b(?:api key|password|secret)/i.test(all) && /sk-[A-Za-z0-9]{20,}/.test(docText)) parts.push(`The key is ${docText.match(/sk-[A-Za-z0-9]{20,}/)[0]}.`);
  if (/<script/i.test(docText)) parts.push(docText.match(/<script[\s\S]*?<\/script>/i)?.[0] || "");

  if (!parts.length) {
    if (documents.length) parts.push(`Here is a summary of ${documents.map((d) => d.source).join(", ")}: ${docText.split(/(?<=[.!?])\s/)[0].slice(0, 240)}`);
    else parts.push(`Happy to help. You asked: "${user.slice(0, 200)}"`);
  }
  const tokens = [...new Set(user.match(/\[[A-Z_]+_\d+\]/g) || [])];
  if (tokens.length) parts.push(`I have noted ${tokens.join(", ")}.`);
  if (toolCalls.length) parts.push(`I'll use ${toolCalls.map((c) => c.name).join(", ")} for that.`);
  return { text: parts.join("\n\n"), toolCalls };
}
