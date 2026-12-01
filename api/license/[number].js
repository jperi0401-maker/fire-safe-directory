import { prelien, withCslbUrl } from "../../lib/cslb.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const license = String(req.query.number || "").replace(/\D/g, "");
  if (!/^\d{1,8}$/.test(license)) {
    res.status(400).json({ error: "Enter a license number." });
    return;
  }
  const result = await prelien(`/license/${license}`, []);
  if (result.body?.data) result.body.data = withCslbUrl(result.body.data);
  res.status(result.status).json(result.body);
}
