const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  });
}

const ADMIN_URL = process.env.ADMIN_URL || "https://amar-bazar-admin.vercel.app";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const { orderId } = req.body || {};
    if (!orderId) return res.status(400).json({ error: "orderId missing" });

    const db = admin.firestore();
    const ref = db.collection("orders").doc(String(orderId));
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: "order not found" });
    const o = snap.data();
    if (o.pushSent) return res.json({ ok: true, skipped: "already sent" });

    const tSnap = await db.collection("admin_tokens").get();
    const tokens = tSnap.docs.map((d) => d.id);
    if (!tokens.length) return res.json({ ok: true, skipped: "no admin tokens" });

    const body = [
      o.productName,
      o.quantity ? "x" + o.quantity : "",
      o.totalAmount ? "- \u09F3" + o.totalAmount : "",
      o.customerName ? "(" + o.customerName + ")" : "",
    ].filter(Boolean).join(" ");

    const r = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title: "\uD83D\uDED2 \u09A8\u09A4\u09C1\u09A8 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u098F\u09B8\u09C7\u099B\u09C7", body: body || "Order #" + orderId },
      data: { orderId: String(orderId) },
      webpush: {
        notification: { icon: ADMIN_URL + "/icon-192.png" },
        fcmOptions: { link: ADMIN_URL + "/" },
      },
    });

    // মরা টোকেন মুছে ফেলা
    const dead = [];
    r.responses.forEach((x, i) => {
      const code = (x.error && x.error.code) || "";
      if (!x.success && /registration-token-not-registered|invalid-argument|invalid-registration-token/.test(code)) dead.push(tokens[i]);
    });
    await Promise.all(dead.map((t) => db.collection("admin_tokens").doc(t).delete()));

    if (r.successCount > 0) await ref.update({ pushSent: true });
    return res.json({ ok: true, sent: r.successCount, failed: r.failureCount });
  } catch (e) {
    console.error("notify-order error:", e);
    return res.status(500).json({ error: e.message });
  }
};
