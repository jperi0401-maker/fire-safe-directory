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
