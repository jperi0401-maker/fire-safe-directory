export async function prelien(pathname, searchParams) {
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

export function withCslbUrl(row) {
  if (!row?.license_number) return row;
  return {
    ...row,
    cslb_url: `https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=${row.license_number}`,
  };
}

export async function lookupZip(zip) {
  const upstream = await fetch(`https://api.zippopotam.us/us/${zip}`);
  if (upstream.status === 404) return { status: 404, body: { error: "That ZIP code was not found." } };
  const body = await upstream.json();
  const place = body.places?.[0];
  if (!place || place["state abbreviation"] !== "CA") {
    return { status: 400, body: { error: "Enter a California ZIP code." } };
  }
  return { status: 200, body: { zip, city: place["place name"], state: "CA" } };
}

const HOMEOWNER_CLASSES = ["C-39", "C-27", "C-33", "C-36", "C-10", "C-20", "B"];
const HOMEOWNER_KEYS = new Set(["B", "C5", "C6", "C9", "C10", "C13", "C15", "C17", "C20", "C27", "C33", "C35", "C36", "C39", "C46", "C47", "C49", "C54", "D3", "D12", "D28", "D35", "D41", "D49", "D52", "D65"]);
const SMALL_TYPES = new Set(["sole owner", "partnership", "limited liability"]);

function classKey(code) {
  const raw = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = raw.match(/^([A-Z]+?)0*(\d+)$/);
  return match ? match[1] + String(Number(match[2])) : raw;
}

function businessRank(row) {
  const type = String(row.business_type || "").toLowerCase();
  const keys = (row.classifications || []).map(classKey);
  const small = SMALL_TYPES.has(type);
  const homeowner = keys.some((key) => HOMEOWNER_KEYS.has(key));
  if (small && homeowner) return 0;
  if (small) return 1;
  return 2;
}

export function isHomeownerBusiness(row) {
  const type = String(row.business_type || "").toLowerCase();
  const keys = (row.classifications || []).map(classKey);
  const small = SMALL_TYPES.has(type);
  const homeowner = keys.some((key) => HOMEOWNER_KEYS.has(key));
  if (small) return true;
  return homeowner && !keys.includes("A");
}

export async function searchHomeownerContractors(searchParams) {
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.min(20, Math.max(1, Number(searchParams.get("page_size")) || 20));
  const city = searchParams.get("city") || "";
  const county = searchParams.get("county") || "";
  const requested = searchParams.get("classification") || "";
  const classes = requested
    ? [requested]
    : [HOMEOWNER_CLASSES[(page - 1) % HOMEOWNER_CLASSES.length], HOMEOWNER_CLASSES[page % HOMEOWNER_CLASSES.length]];
  const matches = [];
  const seen = new Set();
  let asOf = "";
  for (const classification of classes) {
    const params = [["classification", classification], ["page", String(page)], ["page_size", "100"]];
    if (city) params.push(["city", city.slice(0, 80)]);
    if (county) params.push(["county", county.slice(0, 80)]);
    const result = await prelien("/contractors", params);
    if (result.status >= 400 && !result.body?.data) return result;
    asOf = result.body?.meta?.as_of || asOf;
    for (const row of result.body?.data || []) {
      const id = String(row.license_number);
      if (seen.has(id) || !isHomeownerBusiness(row)) continue;
      seen.add(id);
      matches.push(row);
    }
  }
  matches.sort((a, b) => businessRank(a) - businessRank(b) || String(a.business_name).localeCompare(String(b.business_name)));
  return {
    status: 200,
    body: {
      data: matches.slice(0, pageSize).map(withCslbUrl),
      pagination: { page, page_size: pageSize, total: matches.length, max_page_size: 100 },
      meta: {
        as_of: asOf,
        source: "California CSLB public records via Prelien",
        audience: "Small businesses and contractors who work on homes",
      },
      homeowner: true,
    },
  };
}

export function contractorQuery(searchParams) {
  const allowed = ["q", "city", "county", "classification", "page", "page_size"];
  const params = [];
  for (const key of allowed) {
    const value = searchParams.get(key);
    if (value) params.push([key, value.slice(0, 80)]);
  }
  if (!params.some(([key]) => key === "page_size")) params.push(["page_size", "12"]);
  return params;
}
