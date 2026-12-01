import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchHomeownerContractors } from "./lib/cslb.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const claimsPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "claims.json");
const memoryClaims = [];
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function readClaims() {
  if (process.env.VERCEL) return memoryClaims;
  try {
    const parsed = JSON.parse(fs.readFileSync(claimsPath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeClaims(claims) {
  if (process.env.VERCEL) {
    memoryClaims.length = 0;
    memoryClaims.push(...claims);
    return;
  }
  fs.writeFileSync(claimsPath, JSON.stringify(claims, null, 2));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 20_000) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function prelien(pathname, searchParams) {
  const target = new URL(`https://www.prelien.co/api/v1${pathname}`);
  for (const [key, value] of searchParams) target.searchParams.set(key, value);
  const upstream = await fetch(target, { headers: { Accept: "application/json" } });
  const text = await upstream.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { error: "The license service returned an unreadable response." };
  }
  return { status: upstream.status, body };
}

function publicClaims(claims) {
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

async function handleApi(req, res, url) {
  const licenseMatch = url.pathname.match(/^\/api\/license\/(\d{1,8})$/);
  if (req.method === "GET" && licenseMatch) {
    const result = await prelien(`/license/${licenseMatch[1]}`, []);
    if (result.body?.data) {
      result.body.data.cslb_url = `https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=${licenseMatch[1]}`;
    }
    sendJson(res, result.status, result.body);
    return;
  }

  const zipMatch = url.pathname.match(/^\/api\/zip\/(\d{5})$/);
  if (req.method === "GET" && zipMatch) {
    const upstream = await fetch(`https://api.zippopotam.us/us/${zipMatch[1]}`);
    if (upstream.status === 404) {
      sendJson(res, 404, { error: "That ZIP code was not found." });
      return;
    }
    const body = await upstream.json();
    const place = body.places?.[0];
    if (!place || place["state abbreviation"] !== "CA") {
      sendJson(res, 400, { error: "Enter a California ZIP code." });
      return;
    }
    sendJson(res, 200, { zip: zipMatch[1], city: place["place name"], state: "CA" });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/contractors") {
    if (url.searchParams.get("homeowner") === "1") {
      try {
        const result = await searchHomeownerContractors(url.searchParams);
        sendJson(res, result.status, result.body);
      } catch {
        sendJson(res, 502, { error: "The license lookup did not respond." });
      }
      return;
    }
    const allowed = ["q", "city", "county", "classification", "page", "page_size"];
    const params = [];
    for (const key of allowed) {
      const value = url.searchParams.get(key);
      if (value) params.push([key, value.slice(0, 80)]);
    }
    if (!params.some(([key]) => key === "page_size")) params.push(["page_size", "12"]);
    const result = await prelien("/contractors", params);
    if (Array.isArray(result.body?.data)) {
      for (const row of result.body.data) {
        row.cslb_url = `https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=${row.license_number}`;
      }
    }
    sendJson(res, result.status, result.body);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/claims") {
    sendJson(res, 200, publicClaims(readClaims()));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/claims") {
    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch {
      sendJson(res, 400, { error: "Send the claim as JSON." });
      return;
    }
    const licenseNumber = String(payload.licenseNumber || "").replace(/\D/g, "");
    const contactName = String(payload.contactName || "").trim().slice(0, 120);
    const email = String(payload.email || "").trim().slice(0, 160);
    const phone = String(payload.phone || "").trim().slice(0, 40);
    const website = cleanWebsite(payload.website);
    const role = String(payload.role || "").trim().slice(0, 40);
    const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const phoneOk = !phone || (phone.replace(/\D/g, "").length >= 7 && phone.length <= 40);
    if (!/^\d{1,8}$/.test(licenseNumber) || contactName.length < 2 || !emailOk || !phoneOk || website === null || (!email && !phone && !website)) {
      sendJson(res, 400, { error: "Enter your name and at least one of a business email, phone, or website." });
      return;
    }
    const lookup = await prelien(`/license/${licenseNumber}`, []);
    if (!lookup.body?.data) {
      sendJson(res, 404, { error: "That license number was not found." });
      return;
    }
    const claims = readClaims();
    if (claims.some((claim) => String(claim.licenseNumber) === licenseNumber)) {
      sendJson(res, 409, { error: "This business already has a claim on file." });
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
    writeClaims(claims);
    sendJson(res, 201, {
      ok: true,
      licenseNumber,
      businessName: lookup.body.data.business_name,
      licenseStatus: lookup.body.data.license_status,
    });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

async function handle(req, res) {
  const url = new URL(req.url || "/", "http://localhost");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.includes("..")) {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }
  if (pathname.startsWith("/api/")) {
    try {
      await handleApi(req, res, url);
    } catch {
      sendJson(res, 502, { error: "The license lookup did not respond." });
    }
    return;
  }
  const filePath = path.join(root, pathname === "/" ? "index.html" : pathname);
  fs.readFile(filePath, (error, data) => {
    if (!error) {
      const type = types[path.extname(filePath)] || "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(data);
      return;
    }
    if (path.extname(pathname)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    fs.readFile(path.join(root, "index.html"), (fallbackError, html) => {
      if (fallbackError) {
        res.writeHead(500);
        res.end("Server error");
        return;
      }
      res.writeHead(200, { "Content-Type": types[".html"] });
      res.end(html);
    });
  });
}

export default handle;

if (!process.env.VERCEL) {
  const port = process.env.PORT || 5173;
  http.createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Server error");
      }
    });
  }).listen(port, () => {
    console.log(`Fire Safe Contractor Directory at http://localhost:${port}`);
  });
}
