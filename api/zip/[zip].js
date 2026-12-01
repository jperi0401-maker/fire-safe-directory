import { lookupZip } from "../../lib/cslb.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const zip = String(req.query.zip || "");
  if (!/^\d{5}$/.test(zip)) {
    res.status(400).json({ error: "Enter a 5-digit ZIP code." });
    return;
  }
  const result = await lookupZip(zip);
  res.status(result.status).json(result.body);
}
