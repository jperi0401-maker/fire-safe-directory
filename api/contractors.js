import { prelien, withCslbUrl, contractorQuery } from "../lib/cslb.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const params = contractorQuery(new URL(req.url, "http://localhost").searchParams);
  const result = await prelien("/contractors", params);
  if (Array.isArray(result.body?.data)) result.body.data = result.body.data.map(withCslbUrl);
  res.status(result.status).json(result.body);
}
