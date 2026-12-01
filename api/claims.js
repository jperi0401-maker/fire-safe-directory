import { prelien } from "../lib/cslb.js";

const claims = [];

function publicClaims() {
  const contacts = {};
  for (const claim of claims) {
    contacts[String(claim.licenseNumber)] = {
      email: claim.email || "",
      phone: claim.phone || "",
      website: claim.website || "",
    };
  }
  return { licenses: Object.keys(contacts), contacts };
}

function cleanWebsite(value) {
  const raw = String(value || "").trim().slice(0, 200);
  if (!raw) return "";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:" || !url.hostname.includes(".")) return null;
  return url.href;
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
  const website = cleanWebsite(payload.website);
  const role = String(payload.role || "").trim().slice(0, 40);
  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const phoneOk = !phone || (phone.replace(/\D/g, "").length >= 7 && phone.length <= 40);
  if (!/^\d{1,8}$/.test(licenseNumber) || contactName.length < 2 || !emailOk || !phoneOk || website === null || (!email && !phone && !website)) {
    res.status(400).json({ error: "Enter your name and at least one of a business email, phone, or website." });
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
    website,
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
