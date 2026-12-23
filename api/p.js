// ফেসবুক প্রিভিউতে প্রোডাক্টের ছবি ও নাম দেখায়, তারপর দোকানে নিয়ে যায়
export default async function handler(req, res) {
  const code = String(Object.keys(req.query)[0] || "").replace(/[^A-Za-z0-9_-]/g, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let name = "আমার বাজার", image = "";
  let id = "";
  try {
    const root = "projects/test-93b32/databases/(default)/documents";
    const at = (op, v) => ({ fieldFilter: { field: { fieldPath: "__name__" }, op, value: { referenceValue: `${root}/products/${v}` } } });
    const r = await fetch(`https://firestore.googleapis.com/v1/${root}:runQuery?key=AIzaSyATb9iSNj0IKGiyNJvAIRZf2qwdeL6AvMw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: "products" }],
        where: { compositeFilter: { op: "AND", filters: [at("GREATER_THAN_OR_EQUAL", code), at("LESS_THAN", code + "~")] } },
        limit: 1,
      } }),
    });
    const d = code.length >= 6 && r.ok ? (await r.json())[0]?.document : null;
    if (d) {
      id = d.name.split("/").pop();
      name = d.fields?.name?.stringValue || name;
      image = d.fields?.imageUrl?.stringValue || "";
    }
  } catch (e) {}
  const to = "/?product=" + id;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(`<!doctype html><html><head><meta charset="utf-8">
<title>${esc(name)}</title>
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(name)}">
<meta property="og:description" content="অর্ডার করতে ক্লিক করুন">
<meta property="og:image" content="${esc(image)}">
</head><body><script>location.replace(${JSON.stringify(to)})</script></body></html>`);
}
