const { db } = require("../lib/firebase-admin");

module.exports = async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "GET") return res.status(405).json({ message: "Method Not Allowed" });

    try {
        const id = String(req.query.id || "").trim();
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
            return res.status(400).json({ message: "ID de pedido inválido." });
        }

        const snap = await db.collection("orders").doc(id).get();
        if (!snap.exists) {
            return res.status(404).json({ message: "Pedido no encontrado." });
        }

        const order = snap.data() || {};
        res.setHeader("Cache-Control", "no-store");
        // Solo devolvemos los datos mínimos para mostrar el total y el estado.
        // Nunca datos personales del cliente.
        return res.status(200).json({
            id,
            total: Number(order.total) || 0,
            status: order.status || "initiated"
        });
    } catch (error) {
        console.error("Error loading public order summary:", error);
        return res.status(500).json({ message: "No se pudo consultar el pedido." });
    }
};
