const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  });
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).end();

  try {
    const { orderId } = req.body || {};
    const db = admin.firestore();
    const order = await db.collection("orders").doc(orderId).get();
    if (!order.exists) return res.status(404).json({ error: "order not found" });

    const snap = await db.collection("adminTokens").get();
    const tokens = snap.docs.map((d) => d.id);
    if (!tokens.length) return res.json({ sent: 0, note: "no admin tokens" });

    const r = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: "🛒 নতুন অর্ডার!",
        body: order.data().productName || "একটি নতুন অর্ডার এসেছে",
      },
      data: { orderId },
      android: { priority: "high", notification: { channelId: "orders", sound: "default" } },
    });
    res.json({ sent: r.successCount, failed: r.failureCount });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e.message || e) });
  }
};
