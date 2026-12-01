import { prelien, withCslbUrl, contractorQuery, searchHomeownerContractors } from "../lib/cslb.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const url = new URL(req.url, "http://localhost");
  if (url.searchParams.get("homeowner") === "1") {
    const result = await searchHomeownerContractors(url.searchParams);
    res.status(result.status).json(result.body);
    return;
  }
  const params = contractorQuery(url.searchParams);
  const result = await prelien("/contractors", params);
  if (Array.isArray(result.body?.data)) result.body.data = result.body.data.map(withCslbUrl);
  res.status(result.status).json(result.body);
}
