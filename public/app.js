import { measures, counties, zips, pros, products, responseServices, grants, quiz } from "./data.js";

const measureBySlug = Object.fromEntries(measures.map((m) => [m.slug, m]));
const proById = Object.fromEntries(pros.map((p) => [p.id, p]));

const measureClass = {
  "class-a-roof": "C-39",
  "ember-vents": "C-20",
  "enclosed-eaves": "B",
  "six-inch-base": "C-35",
  "multi-pane-windows": "C-17",
  "noncombustible-deck": "C-5",
  "fire-resistant-siding": "C-35",
  "zone-0": "C-27",
  "shed-removal": "B",
  "defensible-space": "C-27",
};

const classificationNames = {
  A: "General engineering",
  B: "General building",
  B2: "Residential remodeling",
  C2: "Insulation and acoustical",
  C4: "Boilers and steam fitting",
  C5: "Framing and rough carpentry",
  C6: "Cabinets and finish carpentry",
  C7: "Low-voltage systems",
  C8: "Concrete",
  C9: "Drywall",
  C10: "Electrical",
  C11: "Elevators",
  C12: "Earthwork and paving",
  C13: "Fencing",
  C15: "Flooring",
  C16: "Fire protection",
  C17: "Windows and glass",
  C20: "Heating and air conditioning",
  C21: "Building moving and demolition",
  C22: "Asbestos abatement",
  C23: "Ornamental metal",
  C27: "Landscaping",
  C28: "Locks and security equipment",
  C29: "Masonry",
  C31: "Construction traffic control",
  C32: "Parking and highway improvement",
  C33: "Painting",
  C34: "Pipeline",
  C35: "Lathing and plastering",
  C36: "Plumbing",
  C38: "Refrigeration",
  C39: "Roofing",
  C42: "Sanitation systems",
  C43: "Sheet metal",
  C45: "Signs",
  C46: "Solar",
  C47: "Manufactured housing",
  C49: "Tree and palm",
  C50: "Reinforcing steel",
  C51: "Structural steel",
  C53: "Swimming pools",
  C54: "Tile",
  C55: "Water conditioning",
  C57: "Well drilling",
  C60: "Welding",
  C61: "Limited specialty",
  D3: "Awnings",
  D4: "Central vacuum systems",
  D6: "Concrete-related services",
  D9: "Drilling and blasting",
  D10: "Elevated floors",
  D12: "Synthetic products",
  D16: "Hardware, locks, and safes",
  D21: "Machinery and pumps",
  D24: "Metal products",
  D28: "Doors and gates",
  D29: "Wallpaper",
  D30: "Pile driving",
  D31: "Pole installation",
  D34: "Prefabricated equipment",
  D35: "Pool and spa maintenance",
  D38: "Sand and water blasting",
  D39: "Scaffolding",
  D40: "Service station equipment",
  D41: "Siding and decking",
  D42: "Non-electrical signs",
  D49: "Tree service",
  D50: "Suspended ceilings",
  D52: "Window coverings",
  D53: "Wood tanks",
  D56: "Trenching",
  D59: "Hydroseed spraying",
  D62: "Air and water balancing",
  D63: "Construction cleanup",
  D64: "Non-specialized work",
  D65: "Weatherization",
  ASB: "Asbestos certification",
  HAZ: "Hazardous substance removal",
};

function classificationKey(code) {
  const raw = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = raw.match(/^([A-Z]+?)0*(\d+)$/);
  return match ? match[1] + String(Number(match[2])) : raw;
}

function classificationLabels(codes) {
  const labels = [];
  const seen = new Set();
  for (const code of codes || []) {
    const parts = String(code).split(/[/,]/).map(classificationKey).filter(Boolean);
    const specific = parts.filter((part) => part !== "C61");
    for (const key of specific.length ? specific : parts) {
      const label = classificationNames[key] || "Other specialty work";
      if (seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}

function classificationBlock(codes) {
  const labels = classificationLabels(codes);
  if (!labels.length) return "";
  return `
    <div class="class-block">
      <p class="class-label">Contractor classifications</p>
      <ul class="class-list">
        ${labels.map((label) => `<li>${esc(label)}</li>`).join("")}
      </ul>
    </div>`;
}

const state = {
  heroIndex: 0,
  timer: null,
  modal: null,
  notice: "",
  listed: null,
  claims: new Set(),
  contacts: {},
  claimResult: null,
  live: null,
  total: 0,
  asOf: "",
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

const icons = {
  roof: '<path d="M3 11 12 3l9 8"/><path d="M5 10.5V20h14v-9.5"/><path d="M10 20v-6h4v6"/>',
  vent: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h8M8 17h8"/>',
  eave: '<path d="M3 16 12 6l9 10"/><path d="M6 16h12v4H6z"/>',
  base: '<path d="M5 4h14v12H5z"/><path d="M3 20h18"/><path d="M4 16h16"/>',
  window: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M4 12h16"/>',
  deck: '<path d="M3 14h18"/><path d="M5 14v6M9 14v6M15 14v6M19 14v6"/><path d="M3 10h10l2-4"/>',
  siding: '<path d="M5 4h14v16H5z"/><path d="M5 8h14M5 12h14M5 16h14"/>',
  zone: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  shed: '<path d="M4 11 12 5l8 6"/><path d="M6 10.5V20h12v-9.5"/><path d="M10 20v-5h4v5"/>',
  trees: '<path d="M12 21V11"/><path d="M12 13 7 18M12 10l6 6"/><path d="M8 21h8"/><circle cx="12" cy="7" r="3"/>',
  neighbors: '<circle cx="8" cy="9" r="2"/><circle cx="16" cy="9" r="2"/><path d="M4 18c.6-2 2.2-3 4-3s3.4 1 4 3"/><path d="M12 18c.6-2 2.2-3 4-3s3.4 1 4 3"/>',
  community: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-3.5-3.5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.roof}</svg>`;
}

function logo() {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path fill="#FFB547" d="M32 6c2 8 8 12 8 20 0 6-4 10-8 12-4-2-8-6-8-12 0-8 6-12 8-20z"/>
    <path fill="#C1D0C6" d="M8 46 24 30l8 8 10-12 14 16v10H8z"/>
    <path fill="#ffffff" d="M14 50h36v6H14z" opacity=".9"/>
  </svg>`;
}

function measureName(slug) {
  return measureBySlug[slug]?.name || slug;
}

function countyPhrase(list) {
  if (list.length === 1) return `${list[0]} County`;
  if (list.length === 2) return `${list[0]} and ${list[1]} counties`;
  return `${list.slice(0, -1).join(", ")}, and ${list.at(-1)} counties`;
}

function navigate(url) {
  state.modal = null;
  const next = new URL(url, location.origin);
  if (next.pathname === location.pathname && next.search === location.search) {
    render();
    return;
  }
  history.pushState({}, "", next.pathname + next.search);
  render();
  window.scrollTo(0, 0);
}

function route() {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(location.search);
  const bits = path.split("/").filter(Boolean);
  return { path, bits, params };
}

function header(current) {
  const item = (href, label) =>
    `<a href="${href}" data-link class="${current === href ? "active" : ""}">${label}</a>`;
  return `
    <a class="skip" href="#main">Skip to content</a>
    <div class="demo-bar">Demo statewide directory styled with the <strong>California Fire Safe Council</strong> palette. Contractor names and license status come from public CSLB records. Not an official CFSC service.</div>
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" href="/" data-link>
          ${logo()}
          <span class="wordmark"><strong>Fire Safe</strong><span>Directory</span></span>
        </a>
        <button class="nav-toggle" type="button" data-nav-toggle aria-expanded="false">Menu</button>
        <nav class="nav" id="site-nav" aria-label="Primary">
          <details class="menu">
            <summary>What My Home Needs</summary>
            <div class="menu-panel">
              <a href="/needs" data-link>Which measures apply</a>
              <a href="/pros" data-link>Find a pro</a>
              <a href="/claim" data-link>Claim your profile</a>
              <a href="/products" data-link>Products</a>
              <a href="/pros?specialist=1" data-link>Mitigation specialists</a>
              <a href="/measures/firewise" data-link>Firewise USA site</a>
              <a href="/measures/frrc" data-link>Fire Risk Reduction Community</a>
              <a href="/response" data-link>Wildfire response services</a>
            </div>
          </details>
          ${item("/pros", "Find a Pro")}
          ${item("/products", "Products")}
          ${item("/savings", "Save Money")}
          <a class="btn small" href="/list" data-link>List Your Business</a>
        </nav>
      </div>
    </header>`;
}

function footer() {
  const col = (title, links) => `
    <div>
      <h2>${title}</h2>
      ${links.map(([href, label]) => `<a href="${href}" data-link>${label}</a>`).join("")}
    </div>`;
  return `
    <footer class="site-footer">
      <div class="wrap footer-grid">
        <div>
          <h2>Fire Safe Directory</h2>
          <p>A sample California guide to home hardening, local contractors, and the discounts that work can earn. Visual design follows the California Fire Safe Council brand colors and type.</p>
        </div>
        ${col("Prepare", [
          ["/needs", "What my home needs"],
          ["/pros", "Find a pro"],
          ["/products", "Products"],
          ["/about", "How listings work"],
          ["/response", "Response services"],
        ])}
        ${col("Save money", [
          ["/savings", "FAIR Plan discounts"],
          ["/savings#grants", "Grants and rebates"],
        ])}
        ${col("Businesses", [
          ["/list", "List your business"],
          ["/claim", "Claim your profile"],
          ["/about", "What a listing means"],
        ])}
      </div>
      <div class="wrap legal">
        <p>A checkmark means the public license record status is CLEAR. It does not mean this directory inspected the work or recommends the business. Confirm the current status on the CSLB record. Firewise USA is a registered trademark of the National Fire Protection Association. This demo is not affiliated with NFPA, the California Fire Safe Council, or WildfireList.</p>
        <p>© ${new Date().getFullYear()} Fire Safe Directory demo.</p>
      </div>
    </footer>`;
}

function chips(slugs) {
  return slugs
    .slice(0, 4)
    .map((slug) => `<a class="chip" href="/measures/${slug}" data-link>${esc(measureName(slug))}</a>`)
    .join("");
}

function checkIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" opacity=".18"></circle><path d="M7.5 12.5 10.5 15.5 16.5 8.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
}

function licenseMark(record) {
  const status = String(record.license_status || "Unknown").toUpperCase();
  const clear = status === "CLEAR";
  return `<a class="status ${clear ? "clear" : "other"}" href="${esc(record.cslb_url)}" target="_blank" rel="noreferrer">${clear ? checkIcon() : ""}License ${esc(status)}</a>`;
}

function insuranceLabel(status) {
  const key = String(status || "").trim().toLowerCase();
  if (!key) return "";
  if (key === "covered") return "Insurance: workers' comp covered";
  if (key === "exempt") return "Insurance: workers' comp exempt";
  if (key === "none" || key === "not covered") return "Insurance: workers' comp none on file";
  return `Insurance: workers' comp ${key}`;
}

function contractorCard(row) {
  const license = String(row.license_number);
  const claimed = state.claims.has(license);
  return `
    <article class="list-card">
      <div>
        <h3>${esc(row.business_name)}</h3>
        <p class="meta">${esc(row.city || "California")}, ${esc(row.county || "")} County · ${esc(row.business_type || "Contractor")}</p>
        <p class="meta">License ${esc(license)} · Expires ${esc(row.expiration_date || "—")}</p>
        ${classificationBlock(row.classifications)}
        <div class="chips">
          ${licenseMark(row)}
          ${claimed ? `<span class="chip teal">Profile claimed</span>` : ""}
          ${row.wc_status ? `<span class="chip">${esc(insuranceLabel(row.wc_status))}</span>` : ""}
        </div>
      </div>
      <div class="actions">
        <a class="btn" href="${esc(row.cslb_url)}" target="_blank" rel="noreferrer">CSLB record</a>
        <button class="btn ghost" type="button" data-contact-business="${esc(license)}" data-business-name="${esc(row.business_name)}">Contact this business</button>
        <a class="btn ghost" href="/claim?license=${encodeURIComponent(license)}" data-link>${claimed ? "Claim on file" : "Claim this business"}</a>
      </div>
    </article>`;
}

function proCard(pro, compact) {
  const badge = `<span class="chip">Sample profile</span>`;
  const specialist = pro.specialist ? `<span class="chip">Mitigation specialist</span>` : "";
  return `
    <article class="${compact ? "pro-float" : "list-card"}">
      ${compact ? `<div class="pro-banner"><strong>${esc(pro.city)}</strong></div>` : ""}
      <div class="${compact ? "pro-body" : ""}">
        <h3>${esc(pro.name)}</h3>
        <p class="meta">${esc(pro.city)} · Serves ${esc(countyPhrase(pro.counties))}</p>
        <p>${esc(pro.blurb)}</p>
        <div class="chips">${badge}${specialist}${chips(pro.measures)}</div>
        ${compact ? "" : `<p class="meta">${esc(pro.license)} · ${esc(pro.phone)}</p>`}
        <button class="btn ${compact ? "block" : ""}" type="button" data-contact="${pro.id}">Contact this pro</button>
      </div>
    </article>`;
}

function featuredPros() {
  return pros.filter((p) => p.verified).slice(0, 4);
}

function liveCard(row) {
  return `
    <article class="pro-float">
      <div class="pro-banner"><strong>${esc(row.city || "California")}</strong></div>
      <div class="pro-body">
        <h3>${esc(row.business_name)}</h3>
        <p class="meta">${esc(row.county || "California")} County · License ${esc(row.license_number)}</p>
        ${classificationBlock(row.classifications)}
        <div class="chips">${licenseMark(row)}</div>
        <button class="btn block" type="button" data-contact-business="${esc(row.license_number)}" data-business-name="${esc(row.business_name)}">Contact this business</button>
      </div>
    </article>`;
}

function spotlightMarkup() {
  if (!state.live?.length) {
    return `<article class="pro-float"><div class="pro-body"><h3>Statewide file</h3><p>Loading licensed contractors from across California…</p></div></article>`;
  }
  const row = state.live[state.heroIndex % state.live.length];
  return `
    ${liveCard(row)}
    <div class="dots">
      ${state.live.map((_, i) => `<button type="button" class="${i === state.heroIndex % state.live.length ? "on" : ""}" data-hero="${i}" aria-label="Show business ${i + 1}"></button>`).join("")}
    </div>`;
}

function paintSpotlight() {
  const spot = document.querySelector(".spotlight");
  if (spot) spot.innerHTML = spotlightMarkup();
}

function home() {
  const countyOptions = counties.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  return `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <p class="kicker">California home hardening</p>
          <h1>Protect your home. Get rewarded.</h1>
          <p class="lede">Learn which upgrades matter, look up licensed contractors and their CSLB status, then see how that work can support a discount or a local rebate.</p>
          <form class="search-card" data-search>
            <div class="modes">
              <label class="on"><input type="radio" name="mode" value="zip" checked> ZIP code</label>
              <label><input type="radio" name="mode" value="county"> County</label>
              <label><input type="radio" name="mode" value="name"> Business name</label>
            </div>
            <div class="search-row" data-mode="zip">
              <input name="zip" inputmode="numeric" maxlength="5" placeholder="Any California ZIP code" aria-label="ZIP code">
              <button class="btn" type="submit">${icon("search")} Get started</button>
            </div>
            <div class="search-row" data-mode="county" hidden>
              <select name="county" aria-label="County"><option value="">All 58 counties</option>${countyOptions}</select>
              <button class="btn" type="submit">Get started</button>
            </div>
            <div class="search-row" data-mode="name" hidden>
              <input name="q" placeholder="Business name, statewide" aria-label="Business name">
              <button class="btn" type="submit">Get started</button>
            </div>
            <p class="hint" id="statewide-count">${state.total ? `${Number(state.total).toLocaleString("en-US")} licensed contractors statewide.` : "Loading the statewide license file…"}</p>
            <p class="error" data-search-error hidden></p>
          </form>
          <p>Are you a contractor? <a class="inline-link" href="/list" data-link>List your business</a></p>
          <aside class="callout">
            <h2>On the California FAIR Plan?</h2>
            <p>Mitigation work may qualify you for a wildfire discount, and the discount is not applied on its own. You document the work and ask for it.</p>
            <a class="btn" href="/savings" data-link>See how discounts work</a>
          </aside>
        </div>
        <div class="spotlight" aria-live="polite">
          ${spotlightMarkup()}
        </div>
      </div>
    </section>
    <section class="section">
      <div class="wrap">
        <h2>Protect your home</h2>
        <p class="sub">Twelve measures drawn from California’s Safer from Wildfires framework. Open one to see what it means and who, in this sample, does the work.</p>
        <div class="measure-grid">
          ${measures.map((m) => `
            <a class="measure-card" href="/measures/${m.slug}" data-link>
              <div class="icon-bubble">${icon(m.icon)}</div>
              <span>${esc(m.name)}</span>
            </a>`).join("")}
        </div>
        <div class="split">
          <a class="panel" href="/pros" data-link>
            <h3>Find a pro</h3>
            <p>Small businesses and contractors who work on homes, looked up from the public license file, with a checkmark when the status is clear. Search by name to find any license.</p>
            <span class="inline-link">Browse statewide</span>
          </a>
          <a class="panel" href="/products" data-link>
            <h3>Products</h3>
            <p>Example materials that line up with each measure, and the sample businesses that supply them.</p>
            <span class="inline-link">See products</span>
          </a>
        </div>
      </div>
    </section>
    <section class="section band">
      <div class="wrap">
        <h2>Active wildfire defense</h2>
        <p class="sub">Sprinklers, gels, and structure wraps go to work when a fire is already coming. They are separate from the home-hardening discounts.</p>
        <a class="btn" href="/response" data-link>See response services</a>
      </div>
    </section>
    <section class="section">
      <div class="wrap">
        <h2>Save money</h2>
        <p class="sub">Hardening can lower a FAIR Plan premium, and local programs sometimes help pay for the work. Offers in this demo that say “Sample” are illustrations.</p>
        <div class="split">
          <a class="panel" href="/savings" data-link>
            <h3>FAIR Plan discounts</h3>
            <p>The measures you finish can support a premium credit. You have to request it and show the work.</p>
            <span class="inline-link">How to ask</span>
          </a>
          <a class="panel" href="/savings#grants" data-link>
            <h3>Grants and rebates</h3>
            <p>${grants.length} listings, mixing the statewide insurance credit with clearly marked sample local programs.</p>
            <span class="inline-link">Browse programs</span>
          </a>
        </div>
      </div>
    </section>`;
}

function prosPage(params, payload) {
  const q = params.get("q") || "";
  const county = params.get("county") || "";
  const measure = params.get("measure") || "";
  const license = params.get("license") || "";
  const zip = params.get("zip") || "";
  const city = params.get("city") || "";
  const pageNum = Number(params.get("page") || 1);
  const trade = measureClass[measure];
  const countyOptions = [`<option value="">All counties</option>`]
    .concat(counties.map((c) => `<option value="${esc(c)}" ${c === county ? "selected" : ""}>${esc(c)}</option>`))
    .join("");
  const measureOptions = [`<option value="">All measures</option>`]
    .concat(measures.map((m) => `<option value="${m.slug}" ${m.slug === measure ? "selected" : ""}>${esc(m.name)}</option>`))
    .join("");
  const scope = county
    ? `${county} County`
    : city
      ? `${city}${zip ? ` · ZIP ${zip}` : ""}`
      : q
        ? `matches for “${q}”`
        : "all of California";
  const asOf = payload.meta?.as_of ? ` Records as of ${esc(payload.meta.as_of)}.` : "";
  const rows = payload.single ? [payload.single] : payload.data || [];
  const total = payload.single ? 1 : payload.pagination?.total;
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (county) query.set("county", county);
  if (city) query.set("city", city);
  if (measure) query.set("measure", measure);
  if (zip) query.set("zip", zip);
  const pageLink = (n) => {
    const next = new URLSearchParams(query);
    next.set("page", String(n));
    return `/pros?${next.toString()}`;
  };
  let body;
  if (payload.error) {
    body = `<div class="empty"><h2>Lookup failed</h2><p>${esc(payload.error)}</p></div>`;
  } else if (!rows.length) {
    body = `<div class="empty"><h2>No licenses matched</h2><p>Try a shorter business name, or clear the measure filter.</p></div>`;
  } else {
    const maxPage = payload.pagination?.page_size ? Math.ceil(Number(payload.pagination.total || 0) / Number(payload.pagination.page_size)) : 1;
    const fullPage = rows.length >= Number(payload.pagination?.page_size || 20);
    const countLabel = payload.homeowner
      ? `Small businesses and contractors who work on homes${trade ? ` · ${esc(classificationLabels([trade])[0] || "this trade")}` : ""}`
      : `${Number(total || 0).toLocaleString("en-US")} license ${Number(total) === 1 ? "record" : "records"}${trade ? ` · ${esc(classificationLabels([trade])[0] || "this trade")}` : ""}`;
    body = `
      <p class="count">${countLabel}</p>
      <div class="list">${rows.map(contractorCard).join("")}</div>
      ${payload.homeowner || maxPage > 1 ? `<p class="pager">
        ${pageNum > 1 ? `<a class="btn ghost" href="${pageLink(pageNum - 1)}" data-link>Previous</a>` : ""}
        <span>Page ${pageNum}${payload.homeowner ? "" : ` of ${maxPage}`}</span>
        ${(payload.homeowner ? fullPage : pageNum < maxPage) ? `<a class="btn ghost" href="${pageLink(pageNum + 1)}" data-link>Next</a>` : ""}
      </p>` : ""}`;
  }
  return `
    <div class="wrap page-hero">
      <p class="kicker">Directory</p>
      <h1>Find a pro</h1>
      <p class="sub">${payload.homeowner ? `Demo directory of small businesses and contractors who work on homes in ${esc(scope)}` : `Demo directory results for ${esc(scope)}`}. A checkmark means the public license status is CLEAR. Insurance notes refer to workers' compensation on the public record.${asOf}${payload.relaxed ? " No exact city match, so these are name matches." : ""}</p>
      <form class="filters" data-pros-filter>
        <input name="q" value="${esc(q)}" placeholder="Business name or city" aria-label="Search businesses">
        <select name="county" aria-label="County">${countyOptions}</select>
        <select name="measure" aria-label="Measure">${measureOptions}</select>
        ${zip ? `<input type="hidden" name="zip" value="${esc(zip)}">` : ""}
        ${city ? `<input type="hidden" name="city" value="${esc(city)}">` : ""}
      </form>
      <form class="search-row license-row" data-license-lookup>
        <input name="license" inputmode="numeric" value="${esc(license)}" placeholder="Or check a CSLB license number" aria-label="License number">
        <button class="btn" type="submit">Check license</button>
      </form>
      ${measure && !trade ? `<p class="hint">That measure is a community step, so it is not tied to one license classification.</p>` : ""}
      ${body}
    </div>`;
}

async function loadDirectory(params) {
  const license = (params.get("license") || "").replace(/\D/g, "");
  if (license) {
    const response = await fetch(`/api/license/${license}`);
    const body = await response.json();
    if (!response.ok) return { error: body.error || "That license number was not found.", meta: body.meta };
    return { single: body.data, meta: body.meta };
  }
  const county = params.get("county") || "";
  const q = params.get("q") || "";
  const city = params.get("city") || "";
  const measure = params.get("measure") || "";
  const trade = measureClass[measure];
  const query = new URLSearchParams();
  if (county) query.set("county", county);
  if (q.trim()) query.set("q", q.trim());
  if (city) query.set("city", city);
  if (trade) query.set("classification", trade);
  if (!q.trim()) query.set("homeowner", "1");
  query.set("page", params.get("page") || "1");
  query.set("page_size", "20");
  const response = await fetch(`/api/contractors?${query}`);
  const body = await response.json();
  if (!response.ok) return { error: body.error || "The license lookup did not respond." };
  if (city && !q.trim() && Number(body.pagination?.total) === 0) {
    query.delete("city");
    query.set("q", city);
    const retry = await fetch(`/api/contractors?${query}`);
    const retryBody = await retry.json();
    if (!retry.ok) return { error: retryBody.error || "The license lookup did not respond." };
    retryBody.relaxed = true;
    return retryBody;
  }
  return body;
}

function productsPage(params) {
  const measure = params.get("measure") || "";
  const list = measure ? products.filter((p) => p.measure === measure) : products;
  const options = [`<option value="">All measures</option>`]
    .concat(measures.filter((m) => products.some((p) => p.measure === m.slug)).map((m) =>
      `<option value="${m.slug}" ${m.slug === measure ? "selected" : ""}>${esc(m.name)}</option>`))
    .join("");
  return `
    <div class="wrap page-hero">
      <p class="kicker">Materials</p>
      <h1>Products</h1>
      <p class="sub">Example products aligned with each measure. Names and makers are invented for this demo. Ask a real supplier for the test listing before you buy.</p>
      <form class="filters" data-products-filter>
        <select name="measure" aria-label="Measure">${options}</select>
      </form>
      <div class="list">
        ${list.map((product) => `
          <article class="list-card">
            <div>
              <h3>${esc(product.name)}</h3>
              <p class="meta">${esc(product.maker)} · ${esc(measureName(product.measure))}</p>
              <p>${esc(product.note)}</p>
              <div class="chips">
                ${product.sellers.map((id) => `<a class="chip" href="/pros?q=${encodeURIComponent(proById[id].name)}" data-link>${esc(proById[id].name)}</a>`).join("")}
              </div>
            </div>
            <div class="actions">
              <a class="btn" href="/measures/${product.measure}" data-link>About this measure</a>
            </div>
          </article>`).join("")}
      </div>
    </div>`;
}

function measurePage(slug) {
  const measure = measureBySlug[slug];
  if (!measure) return notFound();
  const goods = products.filter((p) => p.measure === slug);
  return `
    <div class="wrap page-hero">
      <p class="kicker">Measure</p>
      <h1>${esc(measure.name)}</h1>
      <div class="article">
        <div class="prose">
          <div class="icon-bubble">${icon(measure.icon)}</div>
          <p>${esc(measure.detail)}</p>
          <h2>What to do next</h2>
          <p>${esc(measure.homeowner)}</p>
          <p class="fine">This is general information, not an inspection and not a code determination. Local fire agencies and the California Department of Insurance set the rules that apply to a specific property.</p>
        </div>
        <div class="side-stack">
          <div class="panel">
            <h3>Pros</h3>
            <p>Licensed contractors are looked up from the public CSLB file${measureClass[slug] ? `, limited to ${esc(classificationLabels([measureClass[slug]])[0] || "this trade").toLowerCase()}` : ""}.</p>
            <a class="btn" href="/pros?measure=${slug}" data-link>Find licensed pros</a>
          </div>
          <div class="panel">
            <h3>Products</h3>
            <p>${goods.length ? goods.map((g) => `<a href="/products?measure=${slug}" data-link>${esc(g.name)}</a>`).join("<br>") : "No sample product for this one — it is a service or a community step."}</p>
          </div>
        </div>
      </div>
    </div>`;
}

function savingsPage() {
  return `
    <div class="wrap page-hero">
      <p class="kicker">Save money</p>
      <h1>Discounts, grants, and rebates</h1>
      <div class="article">
        <div class="prose">
          <h2>FAIR Plan discounts</h2>
          <p>California’s Safer from Wildfires approach ties premium credits to completed home hardening and defensible space. On the California FAIR Plan, a credit is requested. Finishing the work does not file the paperwork for you.</p>
          <p>A practical sequence:</p>
          <ol>
            <li>Use <a href="/needs" data-link>What my home needs</a> to see which of the twelve measures still apply.</li>
            <li>Keep invoices, photos, and any inspection notes as you complete them.</li>
            <li>Ask your insurer, or the FAIR Plan, which form they want and which measures they currently credit.</li>
          </ol>
          <p>Discount amounts change. Confirm the current schedule with the <a href="https://www.insurance.ca.gov/" target="_blank" rel="noreferrer">California Department of Insurance</a> or your policy documents rather than relying on a third-party percentage.</p>
          <h2 id="grants">Grants and rebates</h2>
          <p>Cities, counties, fire safe councils, and water districts sometimes help pay for chipping, roof work, or vent upgrades. Anything marked Sample below is an illustration of how a listing would read. It is not an open program.</p>
        </div>
        <aside class="panel">
          <h3>Start here</h3>
          <p>Your local fire safe council is the right place to ask which rebate is funded this season.</p>
          <a class="btn" href="https://cafiresafecouncil.org/" target="_blank" rel="noreferrer">California Fire Safe Council</a>
        </aside>
      </div>
      <div class="list" style="margin-top:18px">
        ${grants.map((g) => `
          <article class="list-card">
            <div>
              <h3>${esc(g.name)}</h3>
              <p class="meta">${esc(g.place)}</p>
              <p>${esc(g.summary)}</p>
            </div>
            <div class="actions"><span class="chip">${esc(g.kind)}</span></div>
          </article>`).join("")}
      </div>
    </div>`;
}

function needsPage() {
  return `
    <div class="wrap page-hero">
      <p class="kicker">What my home needs</p>
      <h1>A ten-question walkthrough</h1>
      <p class="sub">Answer from what you can see outside. The result is a starting list, not a certification.</p>
      <form class="quiz" data-quiz>
        ${quiz.map((q, i) => `
          <fieldset class="q">
            <p>${i + 1}. ${esc(q.prompt)}</p>
            ${q.options.map((opt, n) => `
              <label><input type="radio" name="${q.id}" value="${n}" ${n === 0 ? "" : ""} required> ${esc(opt.label)}</label>
            `).join("")}
          </fieldset>`).join("")}
        <button class="btn" type="submit">Show my list</button>
      </form>
      <div data-quiz-result></div>
    </div>`;
}

function listPage() {
  if (state.listed) {
    return `
      <div class="wrap page-hero">
        <div class="success">
          <p class="kicker">Request received</p>
          <h1>Thanks, ${esc(state.listed.name)}.</h1>
          <p>This demo stores the request in the page only. Nothing was emailed. A real directory would review the license before the profile went live.</p>
          <p><strong>Counties:</strong> ${esc(state.listed.counties.join(", ") || "None selected")}</p>
          <a class="btn" href="/pros" data-link>Back to the directory</a>
        </div>
      </div>`;
  }
  return `
    <div class="wrap page-hero">
      <p class="kicker">Businesses</p>
      <h1>List your business</h1>
      <p class="sub">Tell homeowners which measures you perform. Check the license number against the public CSLB file before you submit. A listing is not an endorsement.</p>
      <form class="panel form-grid" data-list>
        <label class="field"><span>Business name</span><input name="name" required></label>
        <label class="field"><span>City</span><input name="city" required></label>
        <label class="field"><span>Email</span><input name="email" type="email" required></label>
        <label class="field"><span>Phone</span><input name="phone" required></label>
        <label class="field"><span>CSLB license number</span><input name="license" inputmode="numeric" placeholder="Numbers only" required></label>
        <div class="field" style="justify-content:flex-end"><button class="btn ghost" type="button" data-check-license>Check license status</button></div>
        <div class="field wide" data-license-result></div>
        <label class="field wide"><span>Short description</span><textarea name="blurb" required></textarea></label>
        <div class="field wide">
          <span>Counties you serve</span>
          <div class="check-grid scroll">
            ${counties.map((c) => `<label><input type="checkbox" name="county" value="${esc(c)}"> ${esc(c)}</label>`).join("")}
          </div>
        </div>
        <div class="field wide">
          <span>Measures you perform</span>
          <div class="check-grid">
            ${measures.map((m) => `<label><input type="checkbox" name="measure" value="${m.slug}"> ${esc(m.name)}</label>`).join("")}
          </div>
        </div>
        <div class="field wide"><button class="btn" type="submit">Submit listing</button></div>
        <p class="error" data-list-error hidden></p>
      </form>
    </div>`;
}

function responsePage() {
  return `
    <div class="wrap page-hero">
      <p class="kicker">When fire approaches</p>
      <h1>Wildfire response services</h1>
      <p class="sub">These services try to protect a structure during an active fire. They do not replace a Class A roof, ember vents, or a clear Zone 0, and they are not the items that earn Safer from Wildfires credits.</p>
      <div class="list">
        ${responseServices.map((s) => `
          <article class="panel"><h3>${esc(s.name)}</h3><p>${esc(s.summary)}</p></article>`).join("")}
      </div>
    </div>`;
}

function aboutPage() {
  return `
    <div class="wrap page-hero">
      <p class="kicker">About this demo</p>
      <h1>How listings work</h1>
      <div class="prose">
        <p>Fire Safe Directory copies the job of a public wildfire-contractor guide: help a California homeowner move from “what should I fix?” to “who does that work?” and “can the work lower my premium?”</p>
        <p>The look follows the California Fire Safe Council brand system published in its 2021 guidelines: forest green, gold, charcoal, sage, Barlow Semi Condensed, and Source Sans. The mark in the header is original to this demo.</p>
        <p>Find a Pro calls a public read of California contractor license records. When the status is CLEAR, the listing shows a checkmark and links to the official CSLB detail page. A claim stores the contact request on this computer. It does not transfer the license, and it is not an endorsement.</p>
        <p>Community programs such as Firewise USA belong to their sponsors. Mentioning them is how a homeowner finds the program, not a claim of partnership.</p>
      </div>
    </div>`;
}

function notFound() {
  return `
    <div class="wrap page-hero" style="text-align:center;padding-bottom:80px">
      <h1>404</h1>
      <h2>Page not found</h2>
      <p>That page is not part of this demo.</p>
      <a class="btn" href="/" data-link>Go home</a>
    </div>`;
}

function claimPage(record) {
  if (state.claimResult) {
    const clear = String(state.claimResult.licenseStatus || "").toUpperCase() === "CLEAR";
    return `
      <div class="wrap page-hero">
        <div class="success">
          <p class="kicker">Claim received</p>
          <h1>${esc(state.claimResult.businessName)}</h1>
          <p>${clear ? `${checkIcon()} License status is CLEAR.` : `License status is ${esc(state.claimResult.licenseStatus || "on file")}.`}</p>
          <p>The claim is saved on this server. Nothing was emailed, and the CSLB record itself is unchanged.</p>
          <a class="btn" href="/pros?license=${encodeURIComponent(state.claimResult.licenseNumber)}" data-link>See it in the directory</a>
        </div>
      </div>`;
  }
  if (!record) {
    return `
      <div class="wrap page-hero">
        <p class="kicker">Businesses</p>
        <h1>Claim your profile</h1>
          <p class="sub">Enter the CSLB license number. Add the business email, phone, website, or all three. Those are what a homeowner sees on Contact this business.</p>
        <form class="search-row" data-claim-lookup>
          <input name="license" inputmode="numeric" placeholder="CSLB license number" aria-label="License number" required>
          <button class="btn" type="submit">Look up</button>
        </form>
      </div>`;
  }
  const claimed = state.claims.has(String(record.license_number));
  return `
    <div class="wrap page-hero">
      <p class="kicker">Businesses</p>
      <h1>Claim your profile</h1>
      <div class="article">
        <form class="panel form-grid" data-claim>
          <input type="hidden" name="licenseNumber" value="${esc(record.license_number)}">
          <label class="field"><span>Your name</span><input name="contactName" required></label>
          <label class="field"><span>Role</span>
            <select name="role">
              <option>Owner</option>
              <option>Officer</option>
              <option>Employee</option>
            </select>
          </label>
          <label class="field"><span>Business email</span><input name="email" type="email" placeholder="name@business.com"></label>
          <label class="field"><span>Business phone</span><input name="phone" placeholder="(555) 555-0100"></label>
          <label class="field wide"><span>Website</span><input name="website" placeholder="https://example.com"></label>
          <div class="field wide"><p class="fine">Add an email, a phone number, a website, or all three. The public license file does not include them.</p></div>
          <div class="field wide">
            <button class="btn" type="submit" ${claimed ? "disabled" : ""}>${claimed ? "Already claimed" : "Claim this business"}</button>
          </div>
          <p class="error" data-claim-error hidden></p>
        </form>
        <aside class="panel">
          <h3>${esc(record.business_name)}</h3>
          <p>${esc(record.city || "")}, ${esc(record.county || "")} County</p>
          <p>License ${esc(record.license_number)}</p>
          ${classificationBlock(record.classifications)}
          <p>${licenseMark(record)}</p>
          <p class="fine">Status is a point-in-time reading of the public file. Open the CSLB record before you hire or rely on it.</p>
        </aside>
      </div>
    </div>`;
}

function page() {
  const { bits, params } = route();
  if (bits.length === 0) return home();
  if (bits[0] === "products") return productsPage(params);
  if (bits[0] === "measures" && bits[1]) return measurePage(bits[1]);
  if (bits[0] === "savings") return savingsPage();
  if (bits[0] === "needs") return needsPage();
  if (bits[0] === "list") return listPage();
  if (bits[0] === "response") return responsePage();
  if (bits[0] === "about") return aboutPage();
  return notFound();
}

function safeWebsite(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname.includes(".")) return "";
    return url.href;
  } catch {
    return "";
  }
}

function businessContact(license) {
  return state.contacts[String(license)] || {};
}

function contactMethodList(contact) {
  const items = [];
  if (contact.email) items.push(`<li><span>Email</span><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>`);
  if (contact.phone) {
    const digits = String(contact.phone).replace(/[^\d+]/g, "");
    items.push(`<li><span>Phone</span><a href="tel:${esc(digits)}">${esc(contact.phone)}</a></li>`);
  }
  const website = safeWebsite(contact.website);
  if (website) items.push(`<li><span>Website</span><a href="${esc(website)}" target="_blank" rel="noreferrer">${esc(website.replace(/^https?:\/\//, ""))}</a></li>`);
  return items.join("");
}

function modal() {
  if (!state.modal) return "";
  if (String(state.modal).startsWith("business:")) {
    const license = String(state.modal).slice("business:".length);
    const contact = businessContact(license);
    const methods = contactMethodList(contact);
    return `
      <div class="modal-back" data-close-modal>
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="contact-title">
          <h3 id="contact-title">Contact ${esc(state.contactName || "this business")}</h3>
          ${methods
            ? `<ul class="contact-methods">${methods}</ul>`
            : `<p>This business has not listed an email, phone, or website. The public license file does not include them.</p>
               <p><a class="btn" href="/claim?license=${encodeURIComponent(license)}" data-link>Add contact details</a></p>`}
          <form data-contact-form>
            <label class="field"><span>Your name</span><input name="who" required></label>
            <label class="field" style="margin-top:10px"><span>Your email or phone</span><input name="reach" required></label>
            <label class="field" style="margin-top:10px"><span>What you need</span><textarea name="note" required></textarea></label>
            <div style="display:flex;gap:8px;margin-top:14px">
              <button class="btn" type="submit">Send</button>
              <button class="btn ghost" type="button" data-close-modal>Close</button>
            </div>
            <p class="hint" data-sent hidden>Saved on this page only. This demo does not email the business. Use the email, phone, or website above when they are listed.</p>
          </form>
        </div>
      </div>`;
  }
  const pro = proById[state.modal];
  if (!pro) return "";
  return `
    <div class="modal-back" data-close-modal>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <h3 id="contact-title">Contact ${esc(pro.name)}</h3>
        <p class="meta">${esc(pro.phone)} · This demo does not send the message.</p>
        <form data-contact-form>
          <label class="field"><span>Your name</span><input name="who" required></label>
          <label class="field" style="margin-top:10px"><span>What you need</span><textarea name="note" required></textarea></label>
          <div style="display:flex;gap:8px;margin-top:14px">
            <button class="btn" type="submit">Send</button>
            <button class="btn ghost" type="button" data-close-modal>Close</button>
          </div>
          <p class="hint" data-sent hidden>Saved on this page only. Call the sample number if you want to imagine the next step.</p>
        </form>
      </div>
    </div>`;
}

let renderGen = 0;

function paint(main) {
  const { path } = route();
  document.title = path === "/"
    ? "Fire Safe Directory | California home hardening"
    : "Fire Safe Directory";
  document.getElementById("app").innerHTML = `${header(path)}<main id="main">${main}</main>${footer()}${modal()}`;
  clearInterval(state.timer);
  if (path === "/") {
    state.timer = setInterval(() => {
      const active = document.activeElement;
      if (active && ["INPUT", "SELECT", "TEXTAREA"].includes(active.tagName)) return;
      if (!state.live?.length) return;
      state.heroIndex += 1;
      paintSpotlight();
    }, 5000);
  }
}

async function loadLive(gen) {
  if (state.live?.length) {
    paintSpotlight();
    return;
  }
  const response = await fetch("/api/contractors?homeowner=1&page_size=4");
  const claimsResponse = await fetch("/api/claims");
  const body = await response.json();
  const claimsBody = await claimsResponse.json().catch(() => ({}));
  if (gen !== renderGen || !response.ok) return;
  state.live = body.data || [];
  state.contacts = claimsBody.contacts || state.contacts;
  state.claims = new Set((claimsBody.licenses || [...state.claims]).map(String));
  state.total = body.pagination?.total || 0;
  state.asOf = body.meta?.as_of || "";
  if (route().path !== "/") return;
  const count = document.getElementById("statewide-count");
  if (count) {
    count.textContent = `Small businesses and contractors who work on homes${state.asOf ? `, records as of ${state.asOf}` : ""}.`;
  }
  paintSpotlight();
}

async function render() {
  const gen = ++renderGen;
  const { path, bits, params } = route();
  if (path !== "/claim") state.claimResult = null;
  if (bits[0] === "pros" || bits[0] === "claim") {
    paint(`<div class="wrap page-hero"><p class="kicker">CSLB</p><h1>Looking up the license file…</h1></div>`);
    try {
      const claimsResponse = await fetch("/api/claims");
      const claimsBody = await claimsResponse.json();
      if (gen !== renderGen) return;
      state.claims = new Set((claimsBody.licenses || []).map(String));
      state.contacts = claimsBody.contacts || {};
      if (bits[0] === "pros") {
        const payload = await loadDirectory(params);
        if (gen !== renderGen) return;
        paint(prosPage(params, payload));
      } else {
        const license = (params.get("license") || "").replace(/\D/g, "");
        let record = null;
        if (license) {
          const response = await fetch(`/api/license/${license}`);
          const body = await response.json();
          if (!response.ok) {
            if (gen !== renderGen) return;
            paint(`<div class="wrap page-hero"><h1>License not found</h1><p>${esc(body.error || "No public record for that number.")}</p><p><a href="/claim" data-link>Try another number</a></p></div>`);
            return;
          }
          record = body.data;
        }
        if (gen !== renderGen) return;
        paint(claimPage(record));
      }
    } catch {
      if (gen !== renderGen) return;
      paint(`<div class="wrap page-hero"><h1>Lookup unavailable</h1><p>The license service did not respond. Try the search again in a moment.</p></div>`);
    }
    return;
  }
  paint(page());
  if (path === "/") loadLive(gen);
}

document.addEventListener("click", (event) => {
  const check = event.target.closest("[data-check-license]");
  if (check) {
    event.preventDefault();
    lookupLicenseField(check);
    return;
  }
  const link = event.target.closest("[data-link]");
  if (link) {
    event.preventDefault();
    document.querySelector(".nav")?.classList.remove("open");
    navigate(link.getAttribute("href"));
    return;
  }
  if (event.target.closest("[data-nav-toggle]")) {
    const nav = document.getElementById("site-nav");
    nav.classList.toggle("open");
    event.target.closest("[data-nav-toggle]").setAttribute("aria-expanded", nav.classList.contains("open"));
    return;
  }
  const hero = event.target.closest("[data-hero]");
  if (hero) {
    state.heroIndex = Number(hero.dataset.hero);
    paintSpotlight();
    return;
  }
  const contact = event.target.closest("[data-contact]");
  if (contact) {
    state.modal = contact.dataset.contact;
    state.contactName = "";
    render();
    return;
  }
  const business = event.target.closest("[data-contact-business]");
  if (business) {
    state.modal = `business:${business.dataset.contactBusiness}`;
    state.contactName = business.dataset.businessName || "";
    render();
    return;
  }
  if (event.target.closest("[data-close-modal]") && event.target.closest(".modal") === null) {
    state.modal = null;
    render();
  }
  if (event.target.matches("[data-close-modal]")) {
    state.modal = null;
    render();
  }
});

document.addEventListener("change", (event) => {
  if (event.target.name === "mode") {
    document.querySelectorAll("[data-mode]").forEach((panel) => {
      panel.hidden = panel.dataset.mode !== event.target.value;
    });
    document.querySelectorAll(".modes label").forEach((label) => {
      label.classList.toggle("on", label.querySelector("input").checked);
    });
    return;
  }
  const filter = event.target.closest("[data-pros-filter], [data-products-filter]");
  if (filter && event.target.matches("select")) filter.requestSubmit();
});

async function searchFromHome(form) {
  const data = new FormData(form);
  const error = form.querySelector("[data-search-error]");
  const mode = data.get("mode");
  error.hidden = true;
  if (mode === "county") {
    const county = data.get("county");
    navigate(county ? `/pros?county=${encodeURIComponent(county)}` : "/pros");
    return;
  }
  if (mode === "name") {
    const q = String(data.get("q") || "").trim();
    if (q.length < 2) {
      error.hidden = false;
      error.textContent = "Enter at least two letters of the business name.";
      return;
    }
    navigate(`/pros?q=${encodeURIComponent(q)}`);
    return;
  }
  const zip = String(data.get("zip") || "").trim();
  if (!/^\d{5}$/.test(zip)) {
    error.hidden = false;
    error.textContent = "Enter a 5-digit California ZIP code.";
    return;
  }
  error.hidden = false;
  error.textContent = "Looking up that ZIP…";
  try {
    const response = await fetch(`/api/zip/${zip}`);
    const body = await response.json();
    if (!response.ok) {
      error.textContent = body.error || "That ZIP could not be looked up.";
      return;
    }
    navigate(`/pros?zip=${zip}&city=${encodeURIComponent(body.city)}`);
  } catch {
    error.textContent = "The ZIP lookup did not respond.";
  }
}

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (form.matches("[data-search]")) {
    event.preventDefault();
    searchFromHome(form);
    return;
  }
  if (form.matches("[data-pros-filter]")) {
    event.preventDefault();
    const data = new FormData(form);
    const params = new URLSearchParams();
    ["q", "county", "measure", "zip", "city"].forEach((key) => {
      const value = String(data.get(key) || "").trim();
      if (value) params.set(key, value);
    });
    if (params.get("county")) params.delete("city");
    navigate(`/pros?${params.toString()}`);
  }
  if (form.matches("[data-products-filter]")) {
    event.preventDefault();
    const measure = new FormData(form).get("measure");
    navigate(measure ? `/products?measure=${measure}` : "/products");
  }
  if (form.matches("[data-quiz]")) {
    event.preventDefault();
    const data = new FormData(form);
    const needed = [];
    quiz.forEach((q) => {
      const choice = q.options[Number(data.get(q.id))];
      if (choice?.measure) needed.push(choice.measure);
    });
    const box = form.parentElement.querySelector("[data-quiz-result]");
    box.innerHTML = `
      <div class="prose" style="margin-top:16px">
        <h2>${needed.length ? "Start with these" : "You are in good shape on this list"}</h2>
        ${needed.length
          ? `<ul class="result-list">${needed.map((slug) => `<li><a href="/measures/${slug}" data-link>${esc(measureName(slug))}</a></li>`).join("")}</ul>
             <p><a class="btn" href="/pros?measure=${needed[0]}" data-link>Find a pro for the first item</a></p>`
          : `<p>Nothing in the ten questions flagged a gap. A specialist can still catch details that a checklist misses.</p>
             <p><a class="btn" href="/pros?specialist=1" data-link>Find a specialist</a></p>`}
      </div>`;
  }
  if (form.matches("[data-list]")) {
    event.preventDefault();
    const data = new FormData(form);
    const pickedCounties = data.getAll("county");
    const pickedMeasures = data.getAll("measure");
    const error = form.querySelector("[data-list-error]");
    if (!pickedMeasures.length) {
      error.hidden = false;
      error.textContent = "Select at least one measure.";
      return;
    }
    state.listed = {
      name: data.get("name"),
      counties: pickedCounties,
      measures: pickedMeasures,
    };
    render();
  }
  if (form.matches("[data-contact-form]")) {
    event.preventDefault();
    form.querySelector("[data-sent]").hidden = false;
    form.querySelector("button.btn").disabled = true;
  }
  if (form.matches("[data-license-lookup]")) {
    event.preventDefault();
    const license = String(new FormData(form).get("license") || "").replace(/\D/g, "");
    if (!/^\d{1,8}$/.test(license)) return;
    navigate(`/pros?license=${license}`);
  }
  if (form.matches("[data-claim-lookup]")) {
    event.preventDefault();
    const license = String(new FormData(form).get("license") || "").replace(/\D/g, "");
    if (!/^\d{1,8}$/.test(license)) return;
    navigate(`/claim?license=${license}`);
  }
  if (form.matches("[data-claim]")) {
    event.preventDefault();
    submitClaim(form);
  }
});

async function lookupLicenseField(button) {
  const form = button.closest("form");
  const box = form.querySelector("[data-license-result]");
  const license = String(form.querySelector("[name=license]").value || "").replace(/\D/g, "");
  if (!/^\d{1,8}$/.test(license)) {
    box.innerHTML = `<p class="error">Enter the numeric CSLB license number.</p>`;
    return;
  }
  box.innerHTML = `<p class="hint">Checking license ${esc(license)}…</p>`;
  try {
    const response = await fetch(`/api/license/${license}`);
    const body = await response.json();
    if (!response.ok || !body.data) {
      box.innerHTML = `<p class="error">${esc(body.error || "No record found.")}</p>`;
      return;
    }
    const row = body.data;
    const name = form.querySelector("[name=name]");
    const city = form.querySelector("[name=city]");
    if (name && !name.value) name.value = row.business_name || "";
    if (city && !city.value) city.value = row.city || "";
    box.innerHTML = `<p>${licenseMark(row)} ${esc(row.business_name)} · ${esc(row.city || "")}</p>`;
  } catch {
    box.innerHTML = `<p class="error">The license lookup did not respond.</p>`;
  }
}

async function submitClaim(form) {
  const data = new FormData(form);
  const error = form.querySelector("[data-claim-error]");
  const button = form.querySelector("button");
  button.disabled = true;
  const email = String(data.get("email") || "").trim();
  const phone = String(data.get("phone") || "").trim();
  const website = String(data.get("website") || "").trim();
  if (!email && !phone && !website) {
    error.hidden = false;
    error.textContent = "Add a business email, phone, website, or all three.";
    button.disabled = false;
    return;
  }
  try {
    const response = await fetch("/api/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        licenseNumber: data.get("licenseNumber"),
        contactName: data.get("contactName"),
        email,
        phone,
        website,
        role: data.get("role"),
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      error.hidden = false;
      error.textContent = body.error || "The claim could not be saved.";
      button.disabled = false;
      return;
    }
    state.claimResult = body;
    state.claims.add(String(body.licenseNumber));
    state.contacts[String(body.licenseNumber)] = { email, phone, website: safeWebsite(website) };
    render();
  } catch {
    error.hidden = false;
    error.textContent = "The claim could not be saved.";
    button.disabled = false;
  }
}

window.addEventListener("popstate", render);
render();
