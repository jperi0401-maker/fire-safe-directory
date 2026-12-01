import { prelien } from "../lib/cslb.js";

const claims = [];

function publicClaims() {
  return { licenses: claims.map((claim) => String(claim.licenseNumber)) };
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    res.status(200).json(publicClaims());
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const payload = req.body || {};
  const licenseNumber = String(payload.licenseNumber || "").replace(/\D/g, "");
  const contactName = String(payload.contactName || "").trim().slice(0, 120);
  const email = String(payload.email || "").trim().slice(0, 160);
  const phone = String(payload.phone || "").trim().slice(0, 40);
  const role = String(payload.role || "").trim().slice(0, 40);
  if (!/^\d{1,8}$/.test(licenseNumber) || contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a license number, your name, and a valid email." });
    return;
  }
  const lookup = await prelien(`/license/${licenseNumber}`, []);
  if (!lookup.body?.data) {
    res.status(404).json({ error: "That license number was not found." });
    return;
  }
  if (claims.some((claim) => String(claim.licenseNumber) === licenseNumber)) {
    res.status(409).json({ error: "This business already has a claim on file." });
    return;
  }
  claims.push({
    licenseNumber,
    businessName: lookup.body.data.business_name,
    contactName,
    email,
    phone,
    role,
    claimedAt: new Date().toISOString(),
  });
  res.status(201).json({
    ok: true,
    licenseNumber,
    businessName: lookup.body.data.business_name,
    licenseStatus: lookup.body.data.license_status,
  });
}
