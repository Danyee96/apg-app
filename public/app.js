"use strict";
const $ = (s, p = document) => p.querySelector(s),
  $$ = (s, p = document) => [...p.querySelectorAll(s)];
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Reuse locale formatters across the many cells in goods and finance tables.
const numberFormatter = new Intl.NumberFormat("en-PK"),
  rupeeFormatter = new Intl.NumberFormat("en-PK", {maximumFractionDigits:2}),
  paisaFormatter = new Intl.NumberFormat("en-PK", {minimumFractionDigits:2,maximumFractionDigits:2}),
  dateFormatter = new Intl.DateTimeFormat("en-GB", {day:"2-digit",month:"short",year:"numeric"}),
  timeFormatter = new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Karachi",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}),
  todayFormatter = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"});
const num = v => numberFormatter.format(Number(v || 0));
const cash = v => v == null ? "—" : "Rs " + (Number(v || 0)%100===0?rupeeFormatter:paisaFormatter).format(Number(v || 0)/100);
const amount = (v) => (Number(v || 0) / 100).toFixed(2).replace(/\.00$/, "");
const formattedDate = (formatter,date) => Number.isNaN(date.getTime()) ? "Invalid Date" : formatter.format(date);
const fmtdate = v => v ? formattedDate(dateFormatter,new Date(v.slice(0,10)+"T12:00:00")) : "—";
const fmttime = v => formattedDate(timeFormatter,new Date(v.replace(" ","T")+"Z"));
const today = () => todayFormatter.format(new Date());
function recentHistoryStart() {
  const [year,month,day]=today().split('-').map(Number);
  const lastDay=new Date(Date.UTC(year-1,month,0)).getUTCDate();
  return `${year-1}-${String(month).padStart(2,'0')}-${String(Math.min(day,lastDay)).padStart(2,'0')}`;
}
const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  incoming: "M12 3v12 m-4-4 4 4 4-4 M4 16v5h16v-5",
  booking: "M4 4h11v16H4z M15 8h5v12h-5 M7 8h5 M7 12h5",
  truck:
    "M3 6h11v11H3z M14 10h4l3 4v3h-7 M5 17a2 2 0 1 0 4 0 M16 17a2 2 0 1 0 4 0",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  wallet: "M3 5h16v15H3z M3 5l13-3v3 M15 10h6v6h-6z M17 13h1",
  report: "M5 3h10l4 4v14H5z M14 3v5h5 M8 17v-3 M12 17v-6 M16 17v-4",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z",
  search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  plus: "M12 5v14 M5 12h14",
  arrow: "M5 12h14 M14 7l5 5-5 5",
  chevron: "M9 5l7 7-7 7",
  calendar: "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4",
  clock: "M12 8v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  box: "m3 7 9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 4l10 5",
  logout: "M9 4H3v16h6 M10 12h11 M16 7l5 5-5 5",
  close: "M6 6l12 12 M6 18 18 6",
  check: "M5 12l4 4L19 6",
  print: "M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z",
  download: "M12 3v12 m-4-4 4 4 4-4 M4 16v5h16v-5",
  edit: "m15 4 5 5 M3 21l5-1L21 7l-5-5L3 15z",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  shield: "m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z M8 12l3 3 5-6",
  pin: "M12 22s8-8 8-14a8 8 0 1 0-16 0c0 6 8 14 8 14 M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  refresh: "M20 7a9 9 0 1 0 1 8 M20 2v5h-5",
  info: "M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
};
const icon = (n) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n] || paths.box}"/></svg>`;
const btn = (label, action, primary = false, ic = "") =>
  `<button type="button" class="btn ${primary ? "primary" : ""}" data-action="${action}">${ic ? icon(ic) : ""}${label}</button>`;
const tag = (text, color = "") =>
  `<span class="tag ${color}">${esc(text)}</span>`;
let session,
  lookups = { accounts: [], stations: [], areas: [] },
  state = {
    view: "navigation",
    page: 0,
    search: "",
    group: "",
    status: "pending",
    from: "",
    to: "",
    date: today(),
  },
  listData,
  currentForm,
  selected = new Map(),
  requestID = 0;
async function api(action, data, params = {}) {
  const { __render, ...queryParams } = params;
  let r = await fetch(
    "api.php?" + new URLSearchParams({ action, ...queryParams }),
    data
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": session.csrf,
          },
          body: JSON.stringify(data),
        }
      : {},
  );
  let body;
  try {
    body = await r.json();
  } catch {
    throw Error("The server could not complete this request.");
  }
  if (!r.ok) {
    if (r.status === 401 && session?.user) {
      session.user = null;
      auth();
    }
    throw Error(body.error || "Request failed.");
  }
  if (__render !== undefined && __render !== requestID)
    throw Error("Superseded request.");
  APG.remember(body);
  return body;
}
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").style.display = "none"), 4500);
}
async function refreshLookups() {
  lookups = await api("lookups");
  $("#customer-options").innerHTML = lookups.accounts
    .filter((a) => a.customer && a.status === "A")
    .map((a) => `<option value="${esc(a.id + " · " + a.name)}"></option>`)
    .join("");
  $("#account-options").innerHTML = lookups.accounts
    .filter((a) => a.status === "A")
    .map((a) => `<option value="${esc(a.id + " · " + a.name)}"></option>`)
    .join("");
}
function accountID(v) {
  return v.split(" · ")[0].trim();
}
function accountLabel(id) {
  let a = lookups.accounts.find((a) => a.id === id);
  return a ? a.id + " · " + a.name : "";
}
const can = (permission) =>
  !permission ||
  session?.profile?.role === "super_admin" ||
  (session?.permissions || []).includes(permission);
const isOperations = () => session?.profile?.role === "operations";
const goodsCash = (value, kind = "incoming") => cash(value);
const isSuper = () => session?.profile?.role === "super_admin";
const roleLabel = (role) =>
  ({
    super_admin: "Super admin",
    manager: "Manager",
    accountant: "Accountant",
    operations: "Munshi",
    viewer: "Viewer",
    custom: "Custom",
  })[role] || role;
const displayName = () => session?.profile?.full_name || session?.user || "";
function avatarMarkup(user, large = false) {
  return `<span class="avatar ${large ? "avatar-large" : ""}">${user?.avatar ? `<img src="${esc(user.avatar)}" alt="${esc(user.full_name || user.username || "Profile")}" width="${large ? 96 : 36}" height="${large ? 96 : 36}">` : esc((user?.full_name || user?.username || "?").slice(0, 2).toUpperCase())}</span>`;
}
function canView(view) {
  const map = {
    overview: "overview.view",
    incoming: "incoming.view",
    booking: "booking.view",
    "booking-delivery": "booking.view",
    "booking-ledger": "booking.view",
    deliveries: "deliveries.view",
    customers: "customers.view",
    "customer-goods-ledger": "customers.view",
    accounts: "vouchers.view",
    ledger: "ledger.view",
    "expense-category": "ledger.view",
    "account-overview": "ledger.view",
    "financial-reports": "ledger.view",
    "financial-detail": "reports.view",
    settings: "settings.view",
    backups: "backups.create",
    archive: "archive.view",
  };
  if (["admin-expense", "loan-report", "approvals"].includes(view)) return isSuper();
  if (["daily-expense", "daily-wasooli", "daily-labour-expense"].includes(view)) return isSuper() || isOperations();
  if (view === "temporary-customers") return can("incoming.view") || can("customers.view");
  if (view === "delivery-cash" || view === "pending-cash") return isSuper() || (isOperations() && can('deliveries.create'));
  if (view === "goods-categories") return isSuper();
  if (view === "goods-analytics") return can("incoming.view");
  if (view === "pending-deliveries") return isSuper();
  if (view === "pending-incoming") return isSuper() || (isOperations() && can("incoming.view"));
  if (view === "users") return isSuper();
  if (view === "reports")
    return [
      "incoming.view",
      "booking.view",
      "deliveries.view",
      "customers.view",
      "ledger.view",
    ].some(can);
  if (view === "bilties") return can("incoming.view") || can("booking.view");
  return can(map[view]);
}
function dashboardAllowed(key) {
  const map = {
    receipt: "vouchers.create",
    payment: "vouchers.create",
    journal: "vouchers.create",
    customers116: "customers.view",
    customers117: "customers.view",
    booking: "booking.create",
    "booking-inquiry": "booking.view",
    incoming: "incoming.create",
    delivery: "deliveries.create",
    "delivery-inquiry": "incoming.view",
    ledger: "ledger.view",
    "ledger-detail": "ledger.view",
    "new-account": "accounts.create",
  };
  return key === "inquiry2" ? canView("bilties") : can(map[key]);
}
function actionAllowed(action, el) {
  const map = {
    "dashboard-overview": "overview.view",
    "new-customer": "customers.manage",
    customer: "customers.view",
    "new-incoming": "incoming.create",
    "new-booking": "booking.create",
    "booking-add": "booking.create",
    "booking-dispatch-add": "booking.create",
    "booking-receive": "booking.create",
    "delivery-new": "deliveries.create",
    "record-delivery": "deliveries.create",
    "new-voucher": "vouchers.create",
    "choose-ledger": "ledger.view",
    "customer-ledger": "ledger.view",
    "report-ledger": "ledger.view",
    "cash-book-entry": "ledger.view",
    "expense-category": "ledger.view",
    "expense-category-today": "ledger.view",
    "expense-category-history": "ledger.view",
    "new-account": "accounts.create",
    "new-area": "areas.manage",
    "edit-area": "areas.manage",
    "new-station": "stations.manage",
    station: "stations.manage",
    backup: "backups.create",
    "imported-data": "archive.view",
    "report-pending": "incoming.view",
    "financial-dashboard": "ledger.view",
    "financial-ledger": "ledger.view",
    "new-user": "super",
    "edit-user": "super",
  };
  if (map[action] === "super") return isSuper();
  if (action === "financial-report")
    return can(
      ["ledger", "activity", "cashbook", "bankbook", "chart"].includes(
        el?.dataset.report,
      )
        ? "ledger.view"
        : "reports.view",
    );
  if (action.startsWith("report-") && canView(action.slice(8)) === false)
    return false;
  return can(map[action]);
}
function applyPermissions(root = document) {
  $$("[data-action],[data-view],[data-dashboard]", root).forEach((el) => {
    const allowed = el.dataset.view
      ? canView(el.dataset.view)
      : el.dataset.dashboard
        ? dashboardAllowed(el.dataset.dashboard)
        : actionAllowed(el.dataset.action, el);
    el.hidden = !allowed;
  });
  const search = $("#global-search", root);
  if (search) search.hidden = !canView("bilties");
}
function availableGroups() {
  return dashboardGroups
    .map((g) => ({
      ...g,
      items: g.items.filter(([key]) => dashboardAllowed(key)),
    }))
    .filter((g) => g.items.length);
}
function personalGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}
function navigationHub() {
  const descriptions = {
    dashboard:
      "Your daily picture: goods movement, recent entries and delivery queues.",
    overview:
      "Review arrivals, deliveries and station activity for a chosen date.",
    incoming: "Find incoming goods or record a new arrival.",
    "goods-categories": "Add main goods categories and their subcategories.",
    "goods-analytics": "Compare goods quantities by category and subcategory.",
    "pending-incoming": "Incoming goods awaiting super admin review and approval.",
    "pending-deliveries": "Delivery goods awaiting super admin review and approval.",
    booking: "Book outgoing goods by destination.",
    "booking-delivery": "Assign bilties to a vehicle and settle with the driver.",
    deliveries: "Review handovers, receivers and cash collected.",
    "delivery-cash": "Receive delivery cash and track customer balances.",
    "pending-cash": "Cash collections awaiting admin approval.",
    customers: "Find customer accounts and contact details.",
    accounts: "Review vouchers, receipts, payments and journals.",
    reports: "Open goods registers, directories and account views.",
    "financial-reports":
      "Explore account activity, balances and accounting reports.",
    "temporary-customers": "Review temporary customers and their incoming goods.",
    "approvals": "Review and correct pending Munshi entries before approving.",
    "admin-expense": "Review expenses recorded by the super admin.",
    "daily-expense": "Delivery collections, expenses and munshi receivables until cleared.",
    "daily-wasooli": "Find customers and record market collections.",
    "daily-labour-expense": "See each day’s labour payable and its source entries.",
    settings: "Manage stations, backups and workspace activity.",
    backups: "Automatic midnight backups, manual snapshots and restore history.",
    users: "Create staff accounts and set individual permissions.",
    profile: "Update your photo, personal details and password.",
    archive: "Browse the preserved original backup tables.",
  };
  const sections = [
    [
      "operations",
      "Your working day",
      "Goods, people and the day ahead.",
      [
        "overview",
        "incoming",
        "pending-incoming",
        "goods-analytics",
        "booking",
        "deliveries",
        "customers",
        "temporary-customers",
      ],
    ],
    [
      "finance",
      "Accounts & reporting",
      "Your accounting tools, together.",
      ["approvals", "admin-expense", "daily-expense", "daily-wasooli", "daily-labour-expense", "accounts", "reports", "financial-reports"],
    ],
    [
      "workspace",
      "Your workspace",
      "People, preferences and original records.",
      ["users", "settings", "goods-categories", "backups", "profile", "archive"],
    ],
  ]
    .map(([id, title, hint, views]) => ({
      id,
      title,
      hint,
      items: views
        .map((v) => navs.find((n) => n[0] === v))
        .filter((n) => n && canView(n[0])),
    }))
    .filter((section) => section.items.length);
  const tasks = availableGroups().flatMap((g) => g.items);
  const count =
    sections.reduce((n, section) => n + section.items.length, 0) + tasks.length;
  const longDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  return (
    head(
      "Navigation",
      "Every part of your workspace. One place to get started.",
      btn("Find a task", "command", false, "search"),
      "YOUR STARTING POINT",
    ) +
    `<section class="hub-welcome"><div class="hub-person">${avatarMarkup(session.profile, true)}<div><span class="hero-label"><span class="dot"></span> WELCOME TO YOUR WORKSPACE</span><h2>${personalGreeting()},<br><span>${esc(displayName())}.</span></h2><p>Ready when you are. Choose where you’d like to go.</p><div class="hub-person-meta"><span>${icon("shield")}${esc(roleLabel(session.profile.role))}</span><span>${icon("pin")}Azad Pakistan Goods</span></div></div></div><div class="hub-day"><span class="section-kicker">MAKE TODAY A GOOD DAY</span><div class="hub-day-icon">${icon("calendar")}</div><b>${esc(longDate)}</b><span>Pakistan Standard Time</span>${can("overview.view") ? `<button class="btn hero-primary" data-view="overview">Open overview ${icon("arrow")}</button>` : ""}</div></section><div class="hub-tools"><div class="hub-search">${icon("search")}<input id="hub-search" type="search" placeholder="Find a tab or task…" aria-label="Find a workspace tab or task" autocomplete="off"><kbd>/</kbd></div><span id="hub-result-count" role="status">${count} places & tasks</span></div><div id="hub-content">${sections.map((section) => `<section class="hub-section"><div class="section-heading"><div><span class="section-kicker">${section.id.toUpperCase()}</span><h2>${section.title}</h2><p>${section.hint}</p></div><span class="hub-section-count">${section.items.length} tabs</span></div><div class="hub-grid">${section.items.map(([view, ic, title], i) => `<button class="hub-card ${view === "dashboard" ? "hub-card-featured" : ""}" data-view="${view}" data-hub-search="${esc((title + " " + descriptions[view]).toLowerCase())}"><div class="hub-card-top"><span class="tile-icon">${icon(ic)}</span><span class="hub-card-index">${String(i + 1).padStart(2, "0")}</span></div><h3>${esc(title)}</h3><p>${esc(descriptions[view])}</p><span class="hub-card-open">Open ${icon("arrow")}</span></button>`).join("")}</div></section>`).join("")}${tasks.length ? `<section class="hub-section"><div class="section-heading"><div><span class="section-kicker">STRAIGHT TO IT</span><h2>Quick actions</h2><p>Skip the extra steps and get things done.</p></div></div><div class="dashboard-grid">${tasks.map(([key, title, desc, ic, color]) => `<button class="dashboard-tile ${color}" data-dashboard="${key}" data-hub-search="${esc((title + " " + desc).toLowerCase())}"><span class="tile-icon">${icon(ic)}</span><span class="tile-copy"><b>${esc(title)}</b><small>${esc(desc)}</small></span><span class="tile-arrow">${icon("arrow")}</span></button>`).join("")}</div></section>` : ""}</div><div id="hub-no-results" class="empty" hidden>${icon("search")}<h3>No matching tabs or tasks.</h3><p>Try “delivery”, “customer”, “profile” or another task.</p></div><div class="data-note">${icon("shield")}<span>This page shows the tools available to your account. Your super admin manages access.</span></div>`
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "hub-search") return;
  const q = e.target.value.trim().toLowerCase();
  let count = 0;
  $$("#hub-content [data-hub-search]").forEach((card) => {
    card.hidden = !(card.dataset.hubSearch + " " + card.textContent.toLowerCase()).includes(q);
    if (!card.hidden) count++;
  });
  $$(".hub-section").forEach(
    (section) =>
      (section.hidden = !$$("[data-hub-search]", section).some(
        (card) => !card.hidden,
      )),
  );
  $("#hub-no-results").hidden = count > 0;
  $("#hub-result-count").textContent =
    count + " " + (q ? "matches" : "places & tasks");
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    $("#hub-search") &&
    !$("#modal").open &&
    !e.target.closest('input,textarea,select,[contenteditable="true"]')
  ) {
    e.preventDefault();
    $("#hub-search").focus();
  }
});

function restrictedDashboard() {
  return (
    head(
      `Welcome, ${esc(displayName())}.`,
      "Your workspace, with the tools assigned to you.",
      btn("My profile", "my-profile", false, "users"),
    ) +
    `<section class="access-welcome"><span class="section-kicker">YOUR WORKSPACE</span><h2>Everything you need.<br>Just the access you need.</h2><p>You’re signed in as ${esc(roleLabel(session.profile.role))}. Your super admin manages your access.</p></section><div class="dashboard-grid accessible-views">${navs
      .filter(
        ([v]) => !["dashboard", "profile", "users"].includes(v) && canView(v),
      )
      .map(
        ([v, i, title]) =>
          `<button class="dashboard-tile" data-view="${v}"><span class="tile-icon">${icon(i)}</span><span class="tile-copy"><b>${esc(title)}</b><small>Open your workspace</small></span>${icon("arrow")}</button>`,
      )
      .join("")}</div>${availableGroups()
      .map(
        (g) =>
          `<section class="dashboard-section"><div class="dashboard-section-head"><h2>${g.title}</h2><p>${g.hint}</p></div><div class="dashboard-grid">${g.items.map(([key, title, desc, ic, color]) => `<button class="dashboard-tile ${color}" data-dashboard="${key}"><span class="tile-icon">${icon(ic)}</span><span class="tile-copy"><b>${title}</b><small>${desc}</small></span>${icon("arrow")}</button>`).join("")}</div></section>`,
      )
      .join(
        "",
      )}${!availableGroups().length ? '<div class="note-box">Your account is ready. Ask your super admin to assign the tools you need.</div>' : ""}`
  );
}
const navs = [
  ["navigation", "grid", "Navigation"],
  ["overview", "grid", "Overview"],
  ["incoming", "incoming", "Incoming goods"],
  ["goods-analytics", "report", "Goods analytics"],
  ["goods-categories", "box", "Goods categories"],
  ["pending-incoming", "clock", "Pending incoming goods"],
  ["pending-deliveries", "clock", "Pending delivery goods"],
  ["booking", "booking", "Bookings"],
  ["booking-delivery", "truck", "Booking Delivery"],
  ["booking-ledger", "wallet", "Booking Ledger"],
  ["deliveries", "truck", "Delivery goods"],
  ["customers", "users", "Customers"],
  ["customer-goods-ledger", "report", "Customer ledger"],
  ["temporary-customers", "users", "Temporary customers"],
  ["approvals", "check", "Approvals"],
  ["admin-expense", "wallet", "Admin expense"],
  ["daily-expense", "wallet", "Munshi expense"],
  ["daily-wasooli", "wallet", "Wasooli"],
  ["daily-labour-expense", "wallet", "Labour expense"],
  ["accounts", "wallet", "Accounts & vouchers"],
  ["reports", "report", "Reports"],
  ["financial-reports", "wallet", "Financial Reports"],
  ["account-overview", "report", "Sum of accounts"],
  ["loan-report", "report", "Loan reports"],
  ["settings", "settings", "Workspace settings"],
  ["backups", "download", "Backup / Restore"],
  ["users", "shield", "Users & permissions"],
  ["profile", "users", "My profile"],
  ["archive", "report", "Imported backup"],
];
function initialView() {
  const query = new URLSearchParams(location.search);
  let requested = query.get("view");
  if(requested === "account-overview" && canView("account-overview")){for(const key of ["from","to"])state[key]=/^\d{4}-\d{2}-\d{2}$/.test(query.get(key)||"")?query.get(key):today();if(state.from>state.to)state.from=state.to;}
  if(requested === "expense-category" && canView("expense-category")){
    const category=query.get("category");
    if(category && Object.hasOwn(lookups.expense_categories||{},category)){
      state.expenseCategory=category;state.from=/^\d{4}-\d{2}-\d{2}$/.test(query.get("from")||"")?query.get("from"):today();state.to=/^\d{4}-\d{2}-\d{2}$/.test(query.get("to")||"")?query.get("to"):today();return "expense-category";
    }
  }
  if(requested === "financial-detail" && canView("financial-detail")){
    const report=query.get("report");
    if(["profit","trial","balances","daybook","journal","vouchers"].includes(report)){
      state.financialReport=report;
      state.profitDateMode=query.get("dates")==="range"?"range":"day";
      state.from=/^\d{4}-\d{2}-\d{2}$/.test(query.get("from")||"")?query.get("from"):(report==='profit'||report==='daybook'?today():recentHistoryStart());
      state.to=/^\d{4}-\d{2}-\d{2}$/.test(query.get("to")||"")?query.get("to"):today();
      if(state.from>state.to)state.from=state.to;
      if(report==="profit"&&!query.has("dates")&&state.from!==state.to)state.profitDateMode="range";
      if(report==="profit"&&state.profitDateMode==="day")state.to=state.from;
      state.page=Math.max(0,Number.parseInt(query.get("page")||"0",10)||0);
      return "financial-detail";
    }
  }
  if(requested === "ledger"){
    const account=query.get("account"),mode=query.get("mode"),source=query.get("source");
    const selected=lookups.accounts.find(row=>row.id===account&&row.status==='A');
    if(canView('ledger')&&selected&&['cashbook','detail','summary'].includes(mode)){
      state.account_id=selected.id;state.ledgerMode=mode;
      state.cashBookSource=['new','original'].includes(source)?source:'new';
      state.cashBookDateMode=query.get('dates')==='range'?'range':'day';
      state.from=/^\d{4}-\d{2}-\d{2}$/.test(query.get('from')||'')?query.get('from'):mode==='cashbook'?today():recentHistoryStart();
      state.to=/^\d{4}-\d{2}-\d{2}$/.test(query.get('to')||'')?query.get('to'):today();
      if(state.from>state.to)state.from=state.to;
      state.page=Math.max(0,Number.parseInt(query.get('page')||'0',10)||0);
      return 'ledger';
    }
  }
  if(requested === "deliveries" && ["all", "reports", "balances"].includes(query.get("tab"))) unifiedTab = query.get("tab");
  if(requested === "deliveries" && unifiedTab === "reports") {
    unifiedReportStatus = ["pending_payment","partially_paid","fully_paid"].includes(query.get("payment")) ? query.get("payment") : "";
    unifiedReportDateMode = query.get("dates") === "range" ? "range" : "single";
    unifiedReportSort = ["oldest","balance_high","received_high"].includes(query.get("sort")) ? query.get("sort") : "newest";
    for(const key of ["from","to"]) state[key] = /^\d{4}-\d{2}-\d{2}$/.test(query.get(key)||"") ? query.get(key) : "";
    if(unifiedReportDateMode === "single") state.from = state.to = state.from || today();
  }
  if (["incoming","booking","deliveries"].includes(requested) && !(requested === "deliveries" && unifiedTab === "reports")) {
    const hasRange=query.has("from")||query.has("to");
    state.from=hasRange ? (/^\d{4}-\d{2}-\d{2}$/.test(query.get("from")||"") ? query.get("from") : "") : recentHistoryStart();
    state.to=hasRange ? (/^\d{4}-\d{2}-\d{2}$/.test(query.get("to")||"") ? query.get("to") : "") : today();
  }
  if(["delivery-cash","pending-cash"].includes(requested)){unifiedTab="all";requested="deliveries";}
  return navs.some(([view]) => view === requested) && canView(requested)
    ? requested
    : "navigation";
}
function sidebarNavigation() {
  const link = view => {
    const row=navs.find(([key])=>key===view);
    if(!row||!canView(view))return '';
    return `<button class="nav-link" data-view="${view}">${icon(row[1])}<span>${row[2]}</span>${view==='navigation'?'<small>HOME</small>':''}</button>`;
  };
  const group=(id,label,ic,views,extra='')=>{
    const links=views.map(link).join('')+extra;if(!links)return '';
    return `<details class="nav-group" id="${id}"><summary class="nav-link nav-group-toggle">${icon(ic)}<span>${label}</span><span class="nav-group-arrow">${icon('chevron')}</span></summary><div class="nav-submenu">${links}</div></details>`;
  };
  return '<div class="nav-label">OPERATIONS</div>'+['navigation','overview','approvals'].map(link).join('')+
    group('nav-incoming','Incoming goods','incoming',['incoming','pending-incoming'])+
    link('deliveries')+
    group('nav-booking','Bookings','booking',['booking','booking-delivery','booking-ledger'])+group('nav-customers','Customers','users',['customers','customer-goods-ledger','temporary-customers'])+
    '<div class="nav-label">FINANCE & WORKSPACE</div>'+group('nav-daily','Expenses','wallet',['admin-expense','daily-expense','daily-wasooli','daily-labour-expense'])+group('nav-accounts','Accounts','wallet',[],can('ledger.view')?Object.entries(lookups.expense_categories||{}).filter(([code,group])=>group.visible).map(([code,group])=>[code,group.name]).map(([code,name])=>`<button class="nav-link" data-action="expense-category" data-category="${esc(code)}">${icon('wallet')}<span>${esc(name)}</span></button>`).join(''):'')+group('nav-accounts-reports','Reports','wallet',['account-overview','loan-report'],(can('ledger.view')?`<button class="nav-link" data-action="financial-report" data-report="cashbook">${icon('wallet')}<span>Cash Book</span></button>`:'')+(can('reports.view')?`<button class="nav-link" data-action="financial-report" data-report="profit">${icon('report')}<span>Profit and Loss</span></button>`:''))+group('nav-settings','Settings','settings',['settings','backups','users','profile','archive'],group('nav-goods-settings','Goods Settings','box',['goods-analytics','goods-categories']));
}
function mobileNavigation() {
  const links = [['overview','grid','Home'],['incoming','incoming','Incoming'],['deliveries','truck','Delivery'],['daily-wasooli','wallet','Wasooli']];
  return `<nav class="mobile-bottom-nav" aria-label="Mobile navigation">${links.filter(([view])=>canView(view)).map(([view,ic,label])=>`<button type="button" class="mobile-nav-item" data-view="${view}">${icon(ic)}<span>${label}</span></button>`).join('')}<button type="button" class="mobile-nav-item mobile-nav-menu" data-action="menu" aria-controls="navigation" aria-expanded="false">${icon('menu')}<span>Menu</span></button></nav>`;
}
function shell() {
  document.title = "APG — Goods & accounts";
  const macOS = /Mac|iPhone|iPad/.test(
    navigator.userAgentData?.platform || navigator.platform || "",
  );
  const commandHint = macOS ? "⌘ ⇧ K" : "Ctrl K";
  const commandTitle = macOS
    ? "Find a task (Command Shift K; Command K may be intercepted by Chrome)"
    : "Find a task (Control K)";
  $("#app").innerHTML =
    `<button class="nav-scrim" data-action="close-menu" aria-label="Close navigation" tabindex="-1"></button><aside class="sidebar" id="navigation" aria-label="Main navigation"><a class="brand" href="#" data-view="navigation"><div class="brand-mark">${icon("box")}</div><div><b>APG<span>.</span></b><small>AZAD PAKISTAN GOODS</small></div></a><nav>${sidebarNavigation()}</nav><div class="sidebar-bottom"><button class="sidebar-help" data-action="command" title="${esc(commandTitle)}">${icon("search")}<span>Find a task</span><kbd>${commandHint}</kbd></button><div class="user">${avatarMarkup(session.profile)}<button class="user-identity" data-view="profile"><b>${esc(displayName())}</b><small>${esc(roleLabel(session.profile.role))}</small></button><button class="icon-btn" data-action="logout" aria-label="Sign out" title="Sign out">${icon("logout")}</button></div></div></aside><div class="shell"><header class="topbar"><div class="buttons"><button class="icon-btn mobile-menu" data-action="menu" aria-controls="navigation" aria-expanded="false" aria-label="Open navigation">${icon("menu")}</button><div class="breadcrumbs"><span>Workspace</span>${icon("chevron")}<strong id="crumb">Navigation</strong></div></div><div class="top-actions">${APG.picker()}<button type="button" class="icon-btn workspace-refresh" data-action="refresh-workspace" aria-label="Refresh app" title="Refresh app">${icon("refresh")}</button><form id="global-search" class="search-global">${icon("search")}<input name="q" aria-label="Find a bilty" placeholder="Search a bilty, party or customer…"><button type="submit" aria-label="Search">${icon("arrow")}</button></form><button class="icon-btn command-trigger" data-action="command" title="${esc(commandTitle)}" aria-label="Find a task (${commandHint})">${icon("grid")}</button><div class="date-chip">${icon("calendar")}<span>${fmtdate(today())}</span></div></div></header><main class="main" id="main" tabindex="-1"></main><footer class="app-footer"><span><span class="dot"></span> Azad Pakistan Goods</span><span>Goods in motion. Business in order.</span></footer></div>`;
  applyPermissions();
  $('#app').insertAdjacentHTML('beforeend', mobileNavigation());
}
function toggleMenu(open) {
  const wasOpen = document.body.classList.contains("nav-open");
  const mobile = window.matchMedia("(max-width: 740px)").matches;
  document.body.classList.toggle("nav-open", open && mobile);
  const sidebar = $(".sidebar");
  sidebar?.classList.toggle("open", open && mobile);
  if (sidebar) sidebar.inert = mobile && !open;
  $(".mobile-menu")?.setAttribute("aria-expanded", String(open && mobile));
  $(".mobile-nav-menu")?.setAttribute("aria-expanded", String(open && mobile));
  if (open && mobile) {const active=sidebar?.querySelector(".nav-link.active"),group=active?.closest("details");(group&&!group.open?group.querySelector("summary"):active||sidebar?.querySelector(".nav-link"))?.focus();}
  else if (wasOpen && mobile) $(".mobile-menu")?.focus();
}
window
  .matchMedia("(max-width: 740px)")
  .addEventListener("change", () => toggleMenu(false));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || !document.body.classList.contains("nav-open")) return;
  const items = $$(".sidebar a,.sidebar button:not(:disabled)");
  const first = items[0],
    last = items.at(-1);
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

function head(title, sub, actions = "", eyebrow = "AZAD PAKISTAN GOODS") {
  return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="subtitle">${sub}</p></div><div class="buttons">${actions}</div></div>`;
}
function pagination(d) {
  return `<div class="pagination"><span>${d.total ? num(d.page * d.page_size + 1) + "–" + num(Math.min((d.page + 1) * d.page_size, d.total)) : "0"} of ${num(d.total)} records</span><div class="buttons"><button class="btn small" data-action="prev" ${d.page === 0 ? "disabled" : ""}>Previous</button><button class="btn small" data-action="next" ${(d.page + 1) * d.page_size >= d.total ? "disabled" : ""}>Next</button></div></div>`;
}
function searchBar(placeholder, extra = "", dates = false) {
  return `<div class="toolbar"><div class="search">${icon("search")}<input id="list-search" aria-label="Search records" placeholder="${placeholder}" value="${esc(state.search)}"></div><div class="buttons">${extra}${dates ? `<input type="date" class="filter" id="filter-from" aria-label="From date" value="${state.from}"><span class="muted">–</span><input type="date" class="filter" id="filter-to" aria-label="To date" value="${state.to}">` : ""}</div></div>`;
}
function empty(text = "No records found. Try a different search.") {
  return `<div class="empty">${icon("box")}<div>${text}</div></div>`;
}
async function navigate(view, reset = true) {
  if(view==='delivery-cash'||view==='pending-cash'){unifiedEditor=null;unifiedTab='all';view='deliveries';}
  if (!canView(view)) {
    toast("Your account does not have access to this screen.");
    return false;
  }
  if (
    currentForm &&
    !confirm(APG.t("Leave this entry? Unsaved changes will be lost."))
  )
    return false;
  currentForm = null;
  closeModal();
  if (view === "admin-expense") dailyTab = "admin";
  else if (view === "daily-expense" && state.view !== view) dailyTab = "ledger";
  state.view = view;
  if (view !== "bilties") {
    state.inquiry = null;
    state.deliveryMode = false;
  }
  if (reset) {
    state.page = 0;
    state.search = "";
    if (view === "bilties") state.biltyArea = "";
    state.from = ["incoming","booking","deliveries"].includes(view) ? recentHistoryStart() : "";
    state.to = ["incoming","booking","deliveries"].includes(view) ? today() : "";
    selected.clear();
  }
  $$(".nav-link").forEach((n) =>
    n.classList.toggle(
      "active",
      n.dataset.view ===
        (view === "financial-detail" ? "financial-reports" : view),
    ),
  );
  $$('.nav-group').forEach(group=>{const active=Boolean($('.nav-link.active[data-view]',group));group.classList.toggle('active',active);if(active)group.open=true;});
  $$('.mobile-nav-item').forEach(item=>{const active=item.dataset.view===view;item.classList.toggle('active',active);if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});
  toggleMenu(false);
  $('#crumb').textContent =
    navs.find((n) => n[0] === view)?.[2] ||
    (view === "financial-detail"
      ? "Financial Reports"
      : view === "ledger"
        ? "Account ledger"
        : view === "archive"
          ? "Imported backup"
          : state.inquiry?.title || "Bilty search");
  await render();
  return true;
}
function rememberCurrentPage() {
  const financialPage=state.view==='financial-detail'&&['profit','trial','balances','daybook','journal','vouchers'].includes(state.financialReport);
  const ledgerPage=state.view==='ledger'&&canView('ledger')&&lookups.accounts.some(row=>row.id===state.account_id&&row.status==='A');
  if(!session?.user || (!navs.some(([view]) => view === state.view) && !ledgerPage && !financialPage && state.view !== 'expense-category') || !canView(state.view)) return;
  if(state.view === "deliveries" && unifiedTab === "reports" && unifiedReportDateMode === "single") state.from = state.to = state.from || today();
  const url = new URL(location.href);
  url.searchParams.set("view", state.view);
  for(const key of ["account","mode","source","dates","page"])url.searchParams.delete(key);
  if(state.view === "deliveries") url.searchParams.set("tab", unifiedTab);
  else url.searchParams.delete("tab");
  for(const key of ["payment","dates","sort","from","to"]) url.searchParams.delete(key);
  if(financialPage){url.searchParams.set("report",state.financialReport);url.searchParams.set("from",state.from||today());url.searchParams.set("to",state.to||today());if(state.financialReport==="profit")url.searchParams.set("dates",state.profitDateMode==="range"?"range":"day");if(state.page)url.searchParams.set("page",String(state.page));}else url.searchParams.delete("report");
  if(state.view === "account-overview"){url.searchParams.set("from",state.from||today());url.searchParams.set("to",state.to||today());}
  if(state.view === "expense-category"){url.searchParams.set("category",state.expenseCategory);url.searchParams.set("from",state.from||today());url.searchParams.set("to",state.to||today());}else url.searchParams.delete("category");
  if(ledgerPage){
    url.searchParams.set("account",state.account_id);
    url.searchParams.set("mode",state.ledgerMode);
    url.searchParams.set("from",state.from||recentHistoryStart());
    url.searchParams.set("to",state.to||today());
    if(state.ledgerMode==='cashbook'){
      url.searchParams.set("source",state.cashBookSource||'new');
      url.searchParams.set("dates",state.cashBookDateMode==='range'?'range':'day');
    }
    if(state.page)url.searchParams.set("page",String(state.page));
  }
  if (["incoming","booking","deliveries"].includes(state.view) && !(state.view === "deliveries" && unifiedTab === "reports")) {
    url.searchParams.set("from",state.from||"");url.searchParams.set("to",state.to||"");
  }
  if(state.view === "deliveries" && unifiedTab === "reports") {
    url.searchParams.set("payment", unifiedReportStatus);
    url.searchParams.set("dates", unifiedReportDateMode);
    url.searchParams.set("sort", unifiedReportSort);
    for(const key of ["from","to"]) if(state[key]) url.searchParams.set(key,state[key]);
  }
  if(url.href !== location.href) history.replaceState(null, "", url);
}
async function render() {
  rememberCurrentPage();
  let id = ++requestID;
  $("#main").innerHTML =
    '<div class="loading-state" role="status"><span class="loading-orbit"></span><b>Getting your workspace ready</b><span>Bringing your latest records together.</span></div>';
  try {
    let html;
    switch (state.view) {
      case "navigation":
        html = navigationHub();
        break;
      case "dashboard":
        html = await dashboard();
        break;
      case "overview":
        html = await overview();
        break;
      case "admin-expense":
        dailyTab = "admin";
        html = await adminExpensePage();
        break;
      case "daily-expense":
        if (dailyTab === "admin") dailyTab = "ledger";
        html = await dailyExpensePage();
        break;
      case "approvals":
        html = await approvalsPage();
        break;
      case "daily-wasooli":
        html = await wasooliPage();
        break;
      case "daily-labour-expense":
        html = await dailyLabourExpensePage();
        break;
      case "temporary-customers":
        html = await temporaryCustomersPage();
        break;
      case "customer-goods-ledger":
        html = await customerGoodsLedger();
        break;
      case "customers":
        html = await customers();
        break;
      case "goods-categories":
        html = goodsCategoriesPage();
        break;
      case "goods-analytics":
        html = await goodsAnalyticsPage();
        break;
      case "backups":
        html = await backupsPage();
        break;
      case "pending-deliveries":
        html = await pendingDeliveries();
        break;
      case "pending-incoming":
        html = await pendingIncoming();
        break;
      case "booking-ledger":
      case "booking-delivery":
      case "booking":
        html = await bookingPage();
        break;
      case "incoming":
        html = await shipments();
        break;
      case "pending-cash":
        unifiedEditor=null;unifiedTab="all";html=await unifiedPage();
        break;
      case "delivery-cash":
        unifiedEditor=null;html=await unifiedPage();
        break;
      case "deliveries":
        html = await unifiedPage();
        break;
      case "loan-report":
        html = await loanReport();
        break;
      case "account-overview":
        html = await accountOverview();
        break;
      case "expense-category":
        html = await expenseCategoryPage();
        break;
      case "accounts":
        html = await accounts();
        break;
      case "reports":
        html = reports();
        break;
      case "financial-reports":
        html = financialReports();
        break;
      case "bilties":
        html = await bilties();
        break;
      case "ledger":
        html = await ledger();
        break;
      case "users":
        html = await usersPage();
        break;
      case "profile":
        html = await profilePage();
        break;
      case "settings":
        html = await settings();
        break;
      case "financial-detail":
        html = await financialDetail();
        break;
      case "archive":
        html = await importedData();
        break;
      default:
        html = reports();
    }
    if (id === requestID && $("#main")) {
      $("#main").innerHTML = html;
      applyPermissions($("#main"));
      if(state.view==="deliveries"||state.view==="delivery-cash"||state.view==="pending-cash")unifiedAfterRender();
    }
  } catch (e) {
    if (id === requestID && $("#main"))
      $("#main").innerHTML =
        `<section class="error-state">${icon("info")}<h1>Let’s try that again.</h1><p>${esc(e.message)}</p>${btn("Reload this view", "refresh", true, "refresh")}</section>`;
  }
}
function params(extra = {}) {
  return {
    page: state.page,
    search: state.search,
    from: state.from,
    to: state.to,
    ...extra,
    __render: requestID,
  };
}
function overviewMetrics(metrics) {
  const tones = ["teal-vivid", "teal-deep", "gold-vivid", "signature"];
  return `<div class="metrics home-metrics">${metrics.map(([label, value, ic, description, view], index) => {
    const interactive = canView(view);
    const tagName = interactive ? "button" : "div";
    return `<${tagName} class="overview-metric overview-metric--${tones[index]}" ${interactive ? `type="button" data-view="${view}"` : ""}>
      <span class="overview-metric-label">${icon(ic)}${label}</span>
      <span class="overview-metric-footer"><span><strong>${num(value)}</strong><small>${description}</small></span>${interactive ? `<span class="overview-metric-action" aria-hidden="true">${icon("arrow")}</span>` : ""}</span>
    </${tagName}>`;
  }).join("")}</div>`;
}
async function overview() {
  let d = await api("dashboard", null, {
    date: state.date,
    __render: requestID,
  });
  return (
    `<section class="overview-welcome">
      ${head(
        `Welcome, ${esc(displayName())}.`,
        `Activity for ${fmtdate(d.date)}`,
        `<label class="date-chip">${icon("calendar")}<input type="date" id="working-date" aria-label="Overview date" value="${state.date}"></label>${btn("New incoming", "new-incoming", true, "plus")}`,
      )}
      ${overviewMetrics([
        ["Incoming shipments", d.incoming, "incoming", "Arrived on selected date", "incoming"],
        ["Deliveries recorded", d.deliveries, "truck", "Handed over on selected date", "deliveries"],
        ["Awaiting delivery", d.pending, "clock", "All pending incoming bilties", "bilties"],
        ["Customer accounts", d.customers, "users", "Your registered customer list", "customers"],
      ])}
    </section><div class="screen-note">${icon("info")} Original backup: ${fmtdate(session.backup_date)}.</div><div class="quick-actions">${[
      [
        "Record an arrival",
        "Add a truck and its bilties",
        "incoming",
        "new-incoming",
      ],
      [
        "Deliver goods",
        "Find pending goods and record receipt",
        "truck",
        "delivery-new",
      ],
      [
        "Add a customer",
        "Save details once. Find them quickly.",
        "users",
        "new-customer",
      ],
    ]
      .map(
        ([a, b, i, action]) =>
          `<button class="quick" data-action="${action}"><span class="quick-icon">${icon(i)}</span><span><b>${a}</b><small>${b}</small></span>${icon("arrow")}</button>`,
      )
      .join(
        "",
      )}</div><div class="grid-main"><div><section class="panel"><div class="panel-head"><div><h2>Latest goods entries</h2><p>Your most recent incoming shipments and bookings</p></div><button class="link" data-view="incoming">View all →</button></div>${shipmentTable(d.recent, false)}</section><div class="footnote">${icon("shield")} Goods handovers and cash collection are separate. Delivery Cash Receiving creates linked accounting vouchers.</div></div><div><section class="panel"><div class="panel-head"><div><h2>Pending by station</h2><p>Incoming bilties awaiting delivery</p></div>${tag(d.pending + " bilties", "orange")}</div><div class="panel-body">${d.stations.map((s, i) => `<div class="station-row"><div class="station-label"><span>${esc(s.name || "Not recorded")}</span><strong>${s.count}</strong></div><div class="bar"><span style="width:${d.pending ? (s.count / d.pending) * 100 : 0}%;opacity:${1 - i * 0.1}"></span></div></div>`).join("") || '<p class="note">No pending incoming goods.</p>'}${btn("Find pending goods", "delivery-new", false, "search")}</div></section><section class="panel" style="margin-top:22px"><div class="panel-head"><h2>Workspace activity</h2>${icon("clock")}</div><div class="panel-body">${d.activity.length ? d.activity.map((a) => `<div class="activity-row">${esc(a.actor)} ${esc(a.action)} ${esc(a.entity)}<small>${esc(a.entity_id)} · ${fmttime(a.created_at)}</small></div>`).join("") : '<p class="note">Your new entries and changes will appear here.</p>'}</div></section></div></div>`
  );
}
function shipmentTable(rows, withKind = true, showTruckRent = false) {
  return rows.length
    ? `<div class="table-scroll shipment-list-table"><table><thead><tr><th>Reference</th><th>Date</th><th>Station / truck</th><th class="number">Bilties</th>${withKind ? '<th class="number">Bilty total</th>' : "<th>Type</th>"}${showTruckRent ? '<th class="number">Truck rent balance</th>' : ''}<th></th></tr></thead><tbody>${rows.map((r) => `<tr><td><button class="link" data-action="shipment" data-id="${r.id}">${esc(r.reference)}</button>${r.legacy_id ? "<small>Original record</small>" : ""}</td><td>${fmtdate(r.dated)}</td><td><strong>${esc(r.station || "Not recorded")}</strong><small>${esc(r.truck || "No truck recorded")}</small></td><td class="number">${num(r.item_count)}</td><td class="${withKind ? "number" : ""}">${withKind ? cash(r.total) : tag(r.kind === "incoming" ? "Incoming" : "Booking", r.kind === "incoming" ? "green" : "")}</td>${showTruckRent ? `<td class="number"><strong>${cash(Number(r.truck_rent||0))}</strong></td>` : ""}<td><button class="icon-btn" data-action="shipment" data-id="${r.id}" aria-label="Open shipment ${esc(r.reference)}">${icon("chevron")}</button></td></tr>`).join("")}</tbody></table></div><div class="shipment-mobile-list">${rows.map(r=>`<button type="button" class="shipment-mobile-card" data-action="shipment" data-id="${r.id}" aria-label="Open shipment ${esc(r.reference)}"><span class="shipment-mobile-header"><strong>${esc(r.reference)}</strong><span>${fmtdate(r.dated)}</span></span><span class="shipment-mobile-location"><strong>${esc(r.station||'Not recorded')}</strong><span>${esc(r.truck||'No truck recorded')}</span></span><span class="shipment-mobile-facts"><span><small>Bilties</small><b>${num(r.item_count)}</b></span><span><small>${withKind?'Bilty total':'Type'}</small><b>${withKind?cash(r.total):esc(r.kind==='incoming'?'Incoming':'Booking')}</b></span>${showTruckRent?`<span><small>Truck rent balance</small><b>${cash(Number(r.truck_rent||0))}</b></span>`:''}</span><span class="shipment-mobile-open">View details ${icon('chevron')}</span></button>`).join('')}</div>`
    : empty();
}
let bookingTab = 'goods', bookingStation = '', bookingSearch = '', bookingDriverSearch = '', bookingDriverStatus = '', bookingGoodsStatus = 'awaiting', bookingTripSearch = '', bookingTripStatus = '';

function bookingTabButton(value, label) {
  return `<button type="button" class="btn ${bookingTab === value ? 'primary' : ''}" data-action="booking-tab" data-id="${value}" aria-pressed="${bookingTab === value}">${label}</button>`;
}
async function bookingPage() {
  if(state.view==='booking-ledger')bookingTab='ledger';
  else if(state.view==='booking-delivery')bookingTab='dispatches';
  else if(bookingTab!=='original')bookingTab='goods';
  const filters = {station_id: bookingStation, search: bookingSearch, page: state.page};
  const workspace = await api('booking_workspace', null, {...filters,goods_status:bookingGoodsStatus, page: bookingTab === 'goods' ? state.page : 0});
  const result = bookingTab === 'ledger'
    ? await api('booking_ledger',null,{...filters,search:bookingDriverSearch,status:bookingDriverStatus})
    : bookingTab === 'dispatches'
    ? await api('booking_dispatches', null, {...filters,search:bookingTripSearch,status:bookingTripStatus})
    : bookingTab === 'original' ? await api('shipments', null, params({kind:'booking'})) : workspace;
  state.page = result.page;
  const isGoods = bookingTab === 'goods';
  const isLedger = bookingTab === 'ledger';
  const isDispatch = bookingTab === 'dispatches';
  return head(isLedger?'Booking Ledger':isDispatch?'Booking Delivery':'Bookings',isLedger?'Review driver balances and record payments.':'Book goods by destination and settle selected bilties with the driver.',
    can('booking.create') ? btn('New booking','booking-add',isGoods,'plus')+' '+btn('Add vehicle','booking-dispatch-add',!isGoods,'truck') : '') +
    `<div class="buttons booking-tabs">${bookingTabButton('goods','Booked goods')}${bookingTabButton('dispatches','Outstanding Payment')}${bookingTabButton('ledger','Booking Ledger')}${bookingTabButton('original','Previous bookings')}</div>
    ${isGoods ? `<div class="buttons booking-status-tabs">${[['awaiting','Awaiting dispatch'],['dispatched','Dispatched'],['all','All']].map(([key,label])=>`<button type="button" class="btn ${bookingGoodsStatus===key?'primary':''}" data-action="booking-goods-status" data-id="${key}" aria-pressed="${bookingGoodsStatus===key}">${label} · ${num(workspace.counts[key==='all'?'total':key])}</button>`).join('')}</div>${bookingStationOverview(workspace.station_totals)}` : ''}
    ${isDispatch ? bookingDeliveryOverview(result) : ''}
    ${isLedger ? bookingSettlementMetrics([['Driver amount due',result.summary.amount],['Received',result.summary.collected],['Outstanding',result.summary.outstanding]]) : ''}
    <section class="panel booking-list">
    ${bookingTab==='original' ? searchBar('Search reference, truck, driver or bilty…', '', true)+shipmentTable(result.rows) : `<form id="booking-filter" class="booking-filter">
      ${isGoods || isDispatch ? '' : selectField('station_id','Destination station',[['','All stations'],...workspace.stations.map(s=>[s.id,s.name])],bookingStation)}
      ${isGoods ? field('search','Find booked goods',bookingSearch,'search','placeholder="Bilty, party or goods…"') : ''}
      ${isDispatch ? field('trip_search','Find a trip',bookingTripSearch,'search','placeholder="Driver, truck or reference…"')+selectField('trip_status','Payment status',[['','All trips'],['outstanding','Outstanding'],['settled','Settled']],bookingTripStatus) : ''}
      ${isLedger ? field('driver_search','Find a driver or trip',bookingDriverSearch,'search','placeholder="Driver, phone, truck or delivery…"')+selectField('driver_status','Payment status',[['','All trips'],['outstanding','Outstanding'],['settled','Settled']],bookingDriverStatus) : ''}
      <button class="btn" type="submit">Apply filters</button>
    </form>${isGoods ? bookingGoodsList(result.rows) : bookingDispatchList(result.rows,result.trip_totals)}`}
    ${pagination(result)}</section>`;
}
function bookingPreviewTotals(rows) {
  const total={qty:0,expense:0,freight:0,labour:0,godown:0,advance:0,commission:0};
  for(const row of rows){
    for(const key of ['qty','expense','freight','labour','godown','advance'])total[key]+=Number(row[key]||0);
    total.commission+=Number(row.commission??Math.round(Number(row.freight)*.15));
  }
  total.our_total=total.commission+total.labour+total.godown;
  total.driver_total=total.freight-total.commission;
  total.driver_net=total.our_total+total.expense-total.advance;
  total.total=total.freight+total.labour+total.godown;
  return total;
}
function bookingHighlights(t, count) {
  return `<div class="booking-highlights">
    <div><span>Bilties / quantity</span><strong>${(count==null?'—':num(count))} / ${num(t.qty)}</strong></div>
    <div><span>Rent</span><strong>${cash(t.freight)}</strong></div>
    <div><span>Total goods charges</span><strong>${cash(t.total)}</strong></div>
    <div><span>Driver total</span><strong>${cash(t.driver_total)}</strong><small>Freight less 15% commission</small></div>
    <div><span>Our total</span><strong>${cash(t.our_total)}</strong><small>Commission, labour and godown</small></div>
    <div><span>${t.driver_net<0?'Pay driver':'Due from driver'}</span><strong>${cash(Math.abs(t.driver_net))}</strong><small>Includes kharcha reimbursement, less advance</small></div>
  </div>`;
}
function bookingStationOverview(rows) {
  const selected=bookingStation?rows.filter(row=>String(row.id)===bookingStation):rows;
  const t=bookingPreviewTotals(selected);
  const count=selected.reduce((sum,row)=>sum+Number(row.bilties),0);
  const allTotal=t.total+t.expense;
  const card=(label,value,highlight=false)=>`<div${highlight?' class="booking-highlight-total"':''}><span>${label}</span><strong>${value}</strong></div>`;
  return `<section class="panel booking-overview"><div class="panel-head"><h2>${bookingGoodsStatus==='all'?'All booked goods':bookingGoodsStatus==='dispatched'?'Dispatched goods':'Awaiting dispatch'}</h2><span>${selected.length} stations</span></div>
    <div class="booking-highlights booking-summary-charges">
      ${card('Rent',cash(t.freight))}
      ${card('Labour charges',cash(t.labour))}
      ${card('Godown charges',cash(t.godown))}
      ${card('Bilty kharcha',cash(t.expense))}
      ${card('Bilties / quantity',`${num(count)} / ${num(t.qty)}`)}
    </div>
    <div class="booking-highlights booking-summary-balances">
      ${card('All total',cash(allTotal),true)}
      ${card('Safi kiraya',cash(t.driver_total))}
      ${card('Driver total',cash(t.driver_total+t.advance))}
      ${card('Advance',cash(t.advance))}
      ${card(t.driver_net<0?'Pay driver':'Due from driver',cash(Math.abs(t.driver_net)),true)}
    </div>
    <div class="booking-stations"><button type="button" class="btn booking-station ${!bookingStation?'primary':''}" data-action="booking-station" data-id=""><strong>All stations</strong></button>
    ${rows.map(row=>`<button type="button" class="btn booking-station ${String(row.id)===bookingStation?'primary':''}" data-action="booking-station" data-id="${row.id}"><strong>${esc(row.name)}</strong><span>${num(row.bilties)} bilties · ${num(row.qty)} items</span><b>${cash(Number(row.freight)+Number(row.labour)+Number(row.godown))}</b></button>`).join('')}</div></section>`;
}
function bookingGoodsList(rows, selectable = false) {
  return rows.length ? `<div class="booking-records">${rows.map(row => {
    const total=Number(row.freight)+Number(row.labour)+Number(row.godown)+Number(row.expense);
    return `<article class="booking-record">
    <div>${selectable ? `<label class="booking-choice"><input type="checkbox" name="items" value="${row.id}"> Bilty ${esc(row.bilty)}</label>` : `<strong>Bilty ${esc(row.bilty)}</strong>`}<small>${fmtdate(row.dated)}${row.station ? ' · '+esc(row.station) : ''}</small></div>
    <div><strong>${esc(row.sender)} → ${esc(row.receiver)}</strong>${row.sender_phone || row.receiver_phone ? `<small>${esc(row.sender_phone || '—')} → ${esc(row.receiver_phone || '—')}</small>` : ''}<small>${esc(row.detail)} · Qty ${num(row.qty)}</small></div>
    <div><strong>${cash(total)}</strong><small>Bilty ${cash(row.freight)} · Labour ${cash(row.labour)} · Godown ${cash(row.godown)}</small><small>Kharcha ${cash(row.expense)} · Bilty advance ${cash(row.advance)}</small>${Number(row.advance)>0?`<small>Booking amount left to collect ${cash(total-Number(row.advance))}</small>`:''}</div>
    ${selectable ? '' : tag(row.dispatch_id?'Dispatched':'Awaiting dispatch',row.dispatch_id?'green':'orange')}
  </article>`;
  }).join('')}</div>` : empty('No booked goods found.');
}
function bookingDeliveryOverview(result) {
  const t=bookingPreviewTotals([result.dispatch_totals]),summary=result.summary;
  return `<section class="panel booking-delivery-overview">
    <div class="panel-head"><div><h2>Dispatch overview</h2><small>${num(result.total)} trips · ${num(result.dispatch_totals.bilties)} bilties · ${num(t.qty)} items</small></div></div>
    <div class="booking-delivery-summary">
      <div class="booking-delivery-focus"><span>Outstanding from drivers</span><strong>${cash(summary.outstanding)}</strong><small>Total due ${cash(summary.amount)}</small></div>
      <div><span>Cash received</span><strong>${cash(summary.collected)}</strong></div>
      <div><span>Paid to drivers</span><strong>${cash(summary.paid_to_driver)}</strong></div>
      <div><span>Our total</span><strong>${cash(t.our_total)}</strong><small>Commission, labour and godown</small></div>
      <div><span>Driver total</span><strong>${cash(t.driver_total)}</strong><small>Freight less 15% commission</small></div>
      <div><span>Total goods charges</span><strong>${cash(t.total)}</strong></div>
    </div>
    <div class="booking-stations booking-trip-stations"><button type="button" class="btn ${!bookingStation?'primary':''}" data-action="booking-station" data-id="">All stations</button>
      ${result.station_counts.map(row=>`<button type="button" class="btn ${String(row.id)===bookingStation?'primary':''}" data-action="booking-station" data-id="${row.id}">${esc(row.name)} <small>${num(row.trips)}</small></button>`).join('')}
    </div>
  </section>`;
}
function bookingDispatchList(rows, tripTotals=[]) {
  const totals=new Map(tripTotals.map(row=>[Number(row.dispatch_id),bookingPreviewTotals([row])]));
  return rows.length ? `<div class="booking-records booking-trip-list"><div class="booking-trip-heading"><span>Delivery / station</span><span>Driver / vehicle</span><span>Settlement</span><span>Actions</span></div>${rows.map(row=>{
    const t=totals.get(Number(row.id));
    const status=row.amount<0?'Paid to driver':Number(row.outstanding)===0?'Settled':Number(row.collected)>0?'Partially paid':'Awaiting payment';
    return `<article class="booking-record booking-trip-row">
      <div><strong>BD-${row.id}</strong><small>${fmtdate(row.dated)}</small><small>${esc(row.station)}</small></div>
      <div><strong>${esc(row.driver)}</strong><small>${esc(row.truck)}</small><small>${num(row.bilties)} bilties</small>${t?`<small>Our total ${cash(t.our_total)} · Driver total ${cash(t.driver_total)}</small>`:''}</div>
      <div class="booking-trip-finance">${tag(status,Number(row.outstanding)>0?'orange':'green')}${row.amount<0?`<strong>Paid to driver ${cash(-row.amount)}</strong>`:`<strong class="booking-outstanding">Outstanding ${cash(row.outstanding)}</strong><small>Due ${cash(row.amount)} · Received ${cash(row.collected)}</small>`}</div>
      <div class="buttons booking-trip-actions"><button type="button" class="btn" data-action="booking-dispatch-detail" data-id="${row.id}">${icon('eye')}Details</button>
      ${Number(row.outstanding)>0&&can('booking.create')?`<button type="button" class="btn primary" data-action="booking-receive" data-id="${row.id}">Receive cash</button>`:''}</div></article>`;
  }).join('')}</div>` : empty('No booking deliveries found.');
}
function bookingAmount(name,label) {
  return field(name,label,'','number','min="0" step="0.01" max="9999999999.99" inputmode="decimal" placeholder="0"');
}
async function bookingForm(dispatch) {
  const data = await api('booking_workspace',null,{});
  const station = selectField('station_id','Destination station *',[['','Choose station'],...data.stations.filter(s=>s.status==='A').map(s=>[s.id,s.name])],bookingStation,true);
  const account = selectField('cash_account_id','Cash / bank account *',data.cash_accounts.map(a=>[a.id,a.name]),'1-101-001',true);
  const date = field('dated','Dispatch / settlement date *',today(),'date',`required max="${today()}"`);
  const contact = (name,label)=>field(name,label,'','tel','maxlength="40"');
  const bookingContact = (name,label) => `<div class="booking-contact">
      ${field(name,`${label} name *`,'','text','required maxlength="120"')}
      ${field(`${name}_phone`,`${label} mobile`,'','tel','maxlength="40"')}
    </div>`;
  const fields = dispatch
    ? [date,station,field('truck','Truck number *','','text','required maxlength="60"'),field('driver','Driver name *','','text','required maxlength="100"'),contact('driver_mobile','Driver mobile'),field('driver_cnic','Driver CNIC'),field('challan','Challan number'),account,field('remarks','Remarks','','text','maxlength="500"',true)]
    : [station,
      field('bilty','Bilty number *','','text','required maxlength="60"'),
      bookingContact('sender','Sender'),
      bookingContact('receiver','Receiver'),
      field('qty','Quantity *','1','number','required min="1" max="1000000" step="1"'),
      field('detail','Goods details *','','text','required maxlength="500"'),
      bookingAmount('freight','Truck rent (Rs)'),
      bookingAmount('labour','Labour charges (Rs)'),
      bookingAmount('godown','Godown charges (Rs)'),
      bookingAmount('expense','Bilty kharcha (Rs)'),
      bookingAmount('advance','Bilty amount advance (Rs)'),
      account,
      '<div class="field wide booking-advance"><label class="booking-choice"><input id="booking-full-advance" type="checkbox"> Full booking total received in advance</label><output id="booking-freight-remaining" aria-live="polite"></output></div>',
    ];
  const id = dispatch ? 'booking-dispatch-form' : 'booking-add-form';
  modal(dispatch?'Booking Delivery':'New booking',dispatch?'Choose a vehicle and the bilties it will carry.':'Record the goods, booking expense and any customer advance received.',
    `<form id="${id}">${dispatch?'':`<input type="hidden" name="dated" value="${today()}">`}<div class="form-grid booking-fields">${fields.join('')}</div>
    ${dispatch ? '<section id="booking-driver-balance" aria-live="polite"></section><section id="booking-dispatch-items" aria-live="polite"></section><section id="booking-review" aria-live="polite"></section>' : ''}
    <p class="note-box warning" data-form-error hidden></p><div class="form-actions">
    ${btn('Cancel','close-modal')}<button class="btn primary" type="submit">${dispatch?'Review settlement':'Save booking'}</button></div></form>`);
  const form = document.getElementById(id);
  form.bookingKey = crypto.randomUUID();
  if(!dispatch){
    const fullAdvance = $('#booking-full-advance',form);
    const {freight,labour,godown,expense,advance}=form.elements;
    const charges=[freight,labour,godown,expense];
    const updateAdvance=()=>{
      const total=charges.reduce((sum,input)=>sum+Math.round(Number(input.value)*100),0);
      if(fullAdvance.checked)advance.value=(total/100).toFixed(2).replace(/\.00$/,'');
      advance.readOnly=fullAdvance.checked;
      advance.max=Math.min(total/100,9999999999.99);
      const remaining=total-Math.round(Number(advance.value)*100);
      $('#booking-freight-remaining',form).textContent=Number(advance.value)>Number(advance.max)
        ? 'Advance cannot exceed the allowed booking total of '+cash(Math.round(Number(advance.max)*100))+'.'
        : 'Booking amount left to collect: '+cash(remaining);
    };
    fullAdvance.addEventListener('change',updateAdvance);
    for(const input of [...charges,advance])input.addEventListener('input',updateAdvance);
    updateAdvance();
    form.elements.station_id.focus();
  }
  if(dispatch){
    form.addEventListener('change', async event=>{
      if(event.target.name==='cash_received')return;
      delete form.bookingReview;
      $('#booking-review',form).innerHTML='';
      $('[type="submit"]',form).textContent='Review settlement';
      if(['station_id','dated'].includes(event.target.name))await bookingLoadPending(form);
    });
    let driverTimer;
    const refreshDriver=()=>{
      clearTimeout(driverTimer);
      const revision=form.driverBalanceRevision=(form.driverBalanceRevision||0)+1;
      const target=$('#booking-driver-balance',form);
      const {driver,driver_mobile,driver_cnic}=Object.fromEntries(new FormData(form));
      target.innerHTML='';
      if(!driver.trim())return;
      driverTimer=setTimeout(async ()=>{
        try{
          const previous=await api('booking_driver_balance',{driver,driver_mobile,driver_cnic});
          if(form.driverBalanceRevision===revision)target.innerHTML=bookingPreviousBalance(previous);
        }catch(error){if(form.driverBalanceRevision===revision)target.textContent=error.message;}
      },300);
    };
    for(const name of ['driver','driver_mobile','driver_cnic'])form.elements[name].addEventListener('input',refreshDriver);
    await bookingLoadPending(form);
  }
}
function bookingPreviousBalance(previous){
  return bookingSettlementMetrics([['Previous driver outstanding',previous.outstanding]])+
    (previous.trips.length?`<details><summary>${num(previous.trips.length)} unpaid previous trips</summary>${previous.trips.map(trip=>`<div class="note-box">BD-${esc(trip.id)} · ${fmtdate(trip.dated)} · ${cash(trip.outstanding)}</div>`).join('')}</details>`:'');
}
async function bookingLoadPending(form) {
  const target = $('#booking-dispatch-items',form);
  const {station_id,dated}=Object.fromEntries(new FormData(form));
  const revision = form.bookingLoad = (form.bookingLoad || 0) + 1;
  if(!dated){target.innerHTML='';return;}
  target.textContent='Loading bilties…';
  try {
    const data=await api('booking_pending',null,{station_id,dated});
    if(form.bookingLoad!==revision)return;
    target.innerHTML=`<div class="booking-pick-header"><h3>Bilties awaiting dispatch</h3><span>${num(data.rows.length)} available</span></div>
      ${data.rows.length?`<div class="booking-pick-tools"><div class="field"><label for="booking-pick-search">Find a bilty</label><input id="booking-pick-search" type="search" placeholder="Bilty, sender, receiver or goods"></div><label class="booking-choice"><input type="checkbox" id="booking-pick-all" ${station_id?'':'disabled'}> Select all in station</label></div>`:''}
      <div id="booking-selection-totals">${bookingHighlights(bookingPreviewTotals([]),0)}</div>${bookingGoodsList(data.rows,true)}`;
    const boxes=$$('input[name=items]',target),all=$('#booking-pick-all',target);
    const update=()=>{
      const ids=new Set(boxes.filter(box=>box.checked).map(box=>box.value));
      const selected=data.rows.filter(row=>ids.has(String(row.id)));
      $('#booking-selection-totals',target).innerHTML=bookingHighlights(bookingPreviewTotals(selected),selected.length);
      if(all){all.checked=boxes.length>0&&ids.size===boxes.length;all.indeterminate=ids.size>0&&ids.size<boxes.length;}
    };
    all?.addEventListener('change',()=>{for(const box of boxes)box.checked=all.checked;update();});
    for(const box of boxes)box.addEventListener('change',async ()=>{
      if(!station_id&&box.checked){
        const row=data.rows.find(row=>String(row.id)===box.value);
        form.elements.station_id.value=String(row.station_id);
        await bookingLoadPending(form);
        const selectedBox=$$('input[name=items]',target).find(item=>item.value===box.value);
        if(selectedBox){selectedBox.checked=true;selectedBox.dispatchEvent(new Event('change',{bubbles:true}));}
      }else update();
    });
    $('#booking-pick-search',form)?.addEventListener('input',event=>{
      const term=event.target.value.trim().toLocaleLowerCase();
      $$('.booking-record',target).forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase().includes(term));
    });
  }catch(error){if(form.bookingLoad===revision)target.textContent=error.message;}
}
function bookingSettlement(t) {
  const entries=[['Quantity',num(t.qty)],['Bilty amount',cash(t.freight)],['Booking advance received',cash(t.advance)],['Booking amount left to collect',cash(t.total+t.expense-t.advance)],['Total goods charges',cash(t.total)],['Bilty kharcha reimbursed',cash(t.expense)],['Commission (15%)',cash(t.commission)],['Labour charges',cash(t.labour)],['Godown charges',cash(t.godown)],['Driver settlement before advance',cash(t.driver_gross)],['Less bilty advance from driver settlement',cash(t.advance)], [t.driver_net<0?'Pay driver':t.driver_net>0?'Amount due from driver':'Driver settlement balance',cash(Math.abs(t.driver_net))]];
  return bookingHighlights(t,t.bilties)+`<div class="metrics booking-settlement">${entries.map(([label,value])=>`<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>`;
}
function bookingSettlementMetrics(values) {
  return `<div class="metrics booking-settlement">${values.map(([label,amount])=>`<div class="metric"><span>${label}</span><strong>${cash(amount)}</strong></div>`).join('')}</div>`;
}
async function bookingDispatchDetail(id) {
  const {header,rows,totals,receipts}=await api('booking_dispatch_detail',null,{id});
  const receive=Number(header.outstanding)>0&&can('booking.create') ? `<button type="button" class="btn primary" data-action="booking-receive" data-id="${header.id}">Receive cash</button>` : '';
  modal(`Booking Delivery · BD-${header.id}`,`${fmtdate(header.dated)} · ${esc(header.station)}`,
    `<div class="note-box"><strong>${esc(header.truck)} · ${esc(header.driver)}</strong><br>${esc([header.driver_mobile,header.driver_cnic,header.challan,header.remarks].filter(Boolean).join(' · '))}</div>${bookingSettlement(totals)}
    ${bookingSettlementMetrics([['Received from driver',header.collected],['Outstanding',header.outstanding]])}
    <h3>Driver payments</h3><div class="booking-records">${receipts.map(r=>`<article class="booking-record"><div><strong>${fmtdate(r.dated)}</strong><small>${esc(r.reference||'')}</small></div><div>${esc(r.account||'—')}<small>${esc(r.recorded_by||'')}</small></div><div><strong>${cash(r.amount)}</strong><small>${esc(r.notes)}</small></div></article>`).join('') || '<p class="note">No driver payments recorded.</p>'}</div>
    <h3>Bilties</h3>${bookingGoodsList(rows)}`,receive+' '+btn('Close','close-modal'));
}
async function bookingReceiveForm(id) {
  const [{header},workspace]=await Promise.all([api('booking_dispatch_detail',null,{id}),api('booking_workspace',null,{})]);
  if(!Number(header.outstanding)){toast('This driver balance is already settled.');return;}
  modal(`Receive driver payment · BD-${header.id}`,`${esc(header.driver)} · ${esc(header.truck)}`,
    bookingSettlementMetrics([['Amount due',header.amount],['Received',header.collected],['Outstanding',header.outstanding]])+
    `<form id="booking-receive-form"><input type="hidden" name="id" value="${header.id}"><div class="form-grid">
    ${field('amount','Amount received (Rs) *','','number',`required min="0.01" max="${header.outstanding/100}" step="0.01" inputmode="decimal"`)}
    ${field('dated','Received date *',today(),'date',`required min="${esc(header.last_received||header.dated)}" max="${today()}"`)}
    ${selectField('cash_account_id','Cash / bank account *',workspace.cash_accounts.map(a=>[a.id,a.name]),'1-101-001',true)}
    ${field('notes','Notes','','text','maxlength="500"')}</div>
    <p class="note-box warning" data-form-error hidden></p><div class="form-actions">${btn('Cancel','close-modal')}<button type="submit" class="btn primary">Save payment</button></div></form>`);
  $('#booking-receive-form').bookingKey=crypto.randomUUID();
}
async function shipments() {
  let kind = state.view,
    d = await api("shipments", null, params({ kind }));
  listData = d;
  state.page = d.page;
  return (
    head(
      kind === "incoming" ? "Incoming goods" : "Bookings",
      kind === "incoming"
        ? "Record arrivals and keep every bilty easy to find."
        : "Manage outgoing goods, parties and transport details.",
      btn(
        kind === "incoming" ? "New incoming" : "New booking",
        "new-" + kind,
        true,
        "plus",
      ),
    ) +
    `<section class="panel">${searchBar("Search reference, truck, driver or bilty…", "", true)}${shipmentTable(d.rows,true,kind === "incoming")}${pagination(d)}</section>`
  );
}
async function customers() {
  let d = await api("customers", null, params({ group: state.group }));
  listData = d;
  state.page = d.page;
  return (
    head(
      state.group ? "Customers · " + esc(state.group) : "Customers",
      "Your customer details, organised and easy to find.",
      btn("Export this page", "export", false, "download") +
        btn("Add customer", "new-customer", true, "plus"),
    ) +
    `<section class="panel">${searchBar("Search name, code, mobile or address…", `<select class="filter" id="customer-group" aria-label="Customer group"><option value="">All customer groups</option>${["115", "116", "117", "118"].map((g) => `<option value="${g}" ${state.group === g ? "selected" : ""}>Group ${g}</option>`).join("")}</select>`)}<div class="table-scroll"><table><thead><tr><th>Customer</th><th>Contact</th><th>Area</th><th>Group</th><th>Status</th><th></th></tr></thead><tbody>${d.rows.map((r) => `<tr><td><div class="person"><span class="avatar">${esc(r.name.slice(0, 2).toUpperCase())}</span><div><button class="link" data-action="customer" data-id="${esc(r.id)}">${esc(r.name)}</button><small>${esc(r.id)}</small></div></div></td><td>${esc(r.mobile || r.phone || "—")}<small>${esc(r.email || r.contact || "")}</small></td><td>${esc(r.area || "—")}</td><td>${tag(r.group_code)}</td><td>${tag(r.status === "A" ? "Active" : "Inactive", r.status === "A" ? "green" : "gray")}</td><td><button class="icon-btn" data-action="customer" data-id="${esc(r.id)}" aria-label="Edit ${esc(r.name)}">${icon("edit")}</button></td></tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty() : ""}${pagination(d)}</section>`
  );
}

async function customerGoodsLedger() {
 const d=await api('customer_goods_ledger',null,params());listData=d;state.page=d.page;
 return head('Customer ledger','See delivered balances and approved incoming goods for each customer.')+`<section class="panel">${searchBar('Search customer, account, area or mobile…')}<p class="note" style="margin:16px 24px">Upcoming balance includes delivered and undelivered goods. Open Details for the running balance after customer credits.</p><div class="table-scroll"><table><thead><tr><th>Customer</th><th>Area</th><th class="number">Customer balance</th><th class="number">Undelivered incoming</th><th class="number">Upcoming balance</th><th class="number">Customer credit</th><th></th></tr></thead><tbody>${d.rows.map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>${esc(r.id)}</small></td><td>${esc(r.area||'—')}</td><td class="number">${cash(r.customer_balance)}</td><td class="number">${cash(r.incoming_balance)}</td><td class="number"><strong>${cash(r.upcoming_balance)}</strong></td><td class="number">${cash(r.credit)}</td><td><button class="btn small" data-goods-ledger="${esc(r.id)}">Details</button></td></tr>`).join('')}</tbody></table></div>${d.rows.length?'':empty('No customers match this search.')}${pagination(d)}</section>`;
}
let customerGoodsLedgerData=null;
async function customerGoodsLedgerDetails(id){
 const d=await api('customer_goods_ledger',null,{id});const r=d.rows[0];customerGoodsLedgerData={id,data:d};
 const analytics=d.analytics;
 const lifetime=analytics?`<h3>Customer analytics · all time</h3><div class="wasooli-detail-summary">${[['Total bilties',num(analytics.bilties)],['Total quantity',num(analytics.quantity)],['Delivered bilties',num(analytics.delivered_bilties)],['Undelivered bilties',num(analytics.undelivered_bilties)],['Total bilty amount',cash(analytics.bilty_amount)],['Total godown charges',cash(analytics.godown)],['Total loading charges',cash(analytics.loading)],['Total Suzuki charges',cash(analytics.suzuki)],['Total goods charges',cash(analytics.total_amount)]].map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>`:'';
 modal('Customer ledger · '+esc(r.name),esc(r.id),`<div class="goods-statement-filters">
  <span>Delivered due <strong>${cash(r.customer_balance)}</strong></span>
  <span>In godown <strong>${cash(r.incoming_balance)}</strong></span>
  <span>Customer credit <strong>${cash(r.credit)}</strong></span>
  <div class="goods-statement-range">
   <button type="button" class="btn small" id="goods-statement-reset">Full history</button>
   ${['From','To'].map(label=>`<label class="filter goods-statement-date">
    <span>${label}</span><strong data-date-value>Any date</strong>${icon('calendar')}
    <input type="date" id="goods-statement-${label.toLowerCase()}" aria-label="${label} date">
   </label>`).join('')}
  </div>
 </div><div id="goods-statement"></div>
 ${d.advances?.length?`<details class="goods-statement-extra"><summary>Advance allocations · ${cash(d.statement.available)} available</summary>${customerAdvanceHistory(d)}</details>`:''}
 <details class="goods-statement-extra"><summary>Customer analytics</summary>${lifetime}</details>`,btn('Close','close-modal'));
 renderGoodsStatement();
}
function goodsStatementBalance(value){
 return cash(Math.abs(value))+(value===0?'':value<0?' Cr':' Dr');
}
function renderGoodsStatement(){
 const {statement}=customerGoodsLedgerData.data;
 const from=$('#goods-statement-from').value,to=$('#goods-statement-to').value;
 const output=$('#goods-statement');
 for(const input of $$('.goods-statement-date input')){
  input.parentElement.querySelector('[data-date-value]').textContent=input.value?fmtdate(input.value):'Any date';
 }
 $('#goods-statement-reset').classList.toggle('primary',!from&&!to);
 $('#goods-statement-reset').setAttribute('aria-pressed',String(!from&&!to));
 if(from&&to&&from>to){output.textContent='Choose an end date on or after the start date.';return;}
 const rows=statement.rows.filter(row=>(!from||row.dated>=from)&&(!to||row.dated<=to));
 const prior=from?statement.rows.filter(row=>row.dated<from).at(-1):null;
 const opening=prior?.balance??statement.opening;
 const closing=rows.at(-1)?.balance??opening;
 const debit=rows.reduce((sum,row)=>sum+Number(row.debit),0);
 const credit=rows.reduce((sum,row)=>sum+Number(row.credit),0);
 output.innerHTML=`<div class="goods-statement-totals">
  <div>Opening balance<strong>${goodsStatementBalance(opening)}</strong></div>
  <div>Debit<strong>${cash(debit)}</strong></div>
  <div>Credit<strong>${cash(credit)}</strong></div>
  <div>Closing balance<strong>${goodsStatementBalance(closing)}</strong></div>
 </div><div class="table-scroll"><table class="goods-statement-table">
 <thead><tr><th>S.No</th><th>Date</th><th>Ref.</th><th>Particulars</th><th>Bilty</th><th>Qty</th><th>Godown</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead>
 <tbody>${rows.slice().reverse().map((row,index)=>`<tr class="${row.collection_id?'goods-payment':''}">
  <td>${index+1}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.reference)}</td>
  <td><strong>${esc(row.detail)}</strong>${row.note?`<small>${esc(row.note)}</small>`:''}
  ${row.advance&&row.collection_id?`<small>Paid bills ${cash(row.applied)} · Advance ${cash(row.advance)}<br>Available now ${cash(row.remaining)}</small>`:''}
  ${row.collection_id&&row.payment_total!==row.credit?`<small>Full payment ${cash(row.payment_total)}</small>`:''}</td>
  <td>${row.item_id?`<button type="button" class="link" data-statement-item="${row.item_id}" aria-label="View bilty ${esc(row.bilty)}">${esc(row.bilty)} ${icon('eye')}</button>`:'—'}</td>
  <td>${row.qty==null?'—':num(row.qty)}</td><td>${row.godown==null?'—':cash(row.godown)}</td>
  <td>${row.debit?cash(row.debit):'—'}</td><td>${row.credit?cash(row.credit):'—'}</td><td>${goodsStatementBalance(row.balance)}</td>
 </tr>`).join('')}</tbody></table></div>${rows.length?'':empty('No transactions in this period.')}`;
}
document.addEventListener('change',event=>{
 if(event.target.matches('#goods-statement-from,#goods-statement-to'))renderGoodsStatement();
});
document.addEventListener('click',event=>{
 if(event.target.closest('#goods-statement-reset')){
  $('#goods-statement-from').value=$('#goods-statement-to').value='';
  renderGoodsStatement();
  return;
 }
 const button=event.target.closest('[data-statement-item]');
 if(!button||!customerGoodsLedgerData)return;
 const {data,id}=customerGoodsLedgerData;
 for(const status of ['delivered','history','incoming']){
  const row=data[status]?.find(item=>String(item.item_id)===button.dataset.statementItem);
  if(!row)continue;
  const customer=customerGoodsLedgerData.data.rows[0];modal('Bilty '+esc(row.bilty),esc(row.reference)+' · '+fmtdate(row.dated),detailCells([['Customer',customer.name],['Party from',row.party_from],['Party to',row.party_to],['Station',row.station],['Arrival date',fmtdate(row.arrival_date)],['Contact',row.contact],['Quantity',String(row.qty??'')],['Goods category',goodsCategoryLabel(row)],['Subcategory / custom type',goodsTypeLabel(row)||'—'],['Goods detail',row.detail],['City',row.city],['Bilty amount',cash(row.bilty_amount)],['Godown charges',cash(row.godown)],['Loading',cash(row.loading)],['Suzuki kiraya',cash(row.suzuki)],['Advance',cash(row.advance)],['Loading / Suzuki advance',cash(row.service_advance)],...(status!=='incoming'?[['Discount',cash(row.discount)],['Receiver',row.receiver],['Receiver mobile',row.receiver_mobile]]:[]),['Amount due',cash(row.due)],['Paid / advance',cash(row.received)],['Remaining',cash(row.balance)],['Remarks',row.remarks]]),`<button type="button" class="btn" data-goods-ledger="${esc(customerGoodsLedgerData.id)}">Back to customer ledger</button>${btn('Close','close-modal')}`);
  break;
 }
});
document.addEventListener('click',event=>{const target=event.target.closest('[data-goods-ledger]');if(!target)return;event.preventDefault();customerGoodsLedgerDetails(target.dataset.goodsLedger).catch(error=>toast(error.message));});

async function temporaryCustomersPage() {
 const d=await api('temporary_customers',null,params()); listData=d; state.page=d.page;
 return head('Temporary customers','Customers created during incoming goods. Complete their details to add them to the main customer list.')+
 `<section class="panel">${searchBar('Search temporary customers by name or account code…')}<div class="table-scroll"><table><thead><tr><th>Customer</th><th>Incoming bilties</th><th>Quantity</th><th></th></tr></thead><tbody>${d.rows.map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>${esc(r.id)} · Temporary</small></td><td>${num(r.bilties)}</td><td>${num(r.quantity)}</td><td><div class="buttons"><button class="btn small" data-action="temporary-goods" data-id="${esc(r.id)}">View goods</button>${isSuper()?`<button class="btn small primary" data-action="temporary-convert" data-id="${esc(r.id)}">Complete customer</button>`:''}</div></td></tr>`).join('')}</tbody></table></div>${d.rows.length?'':empty('No temporary customers found.')}${pagination(d)}</section>`;
}
async function temporaryGoods(id,page=0){
 const d=await api('temporary_customer_goods',null,{id,page});
 modal('Incoming goods · '+esc(d.customer.name),'Approved incoming goods for this temporary customer.',`<div class="table-scroll"><table><thead><tr><th>Bilty / date</th><th>Incoming / station</th><th>Party to</th><th>Goods</th><th>Qty</th><th>Bilty / godown</th><th>Loading / Suzuki</th><th>Advance</th><th>Status</th></tr></thead><tbody>${d.rows.map(r=>`<tr><td><strong>${esc(r.bilty)}</strong><small>${fmtdate(r.dated)}</small></td><td>${esc(r.reference)}<small>${esc(r.station||'—')}</small></td><td>${esc(r.party_to||'—')}</td><td>${esc(r.goods_subcategory||r.goods_custom||r.detail||'—')}</td><td>${num(r.qty)}</td><td>${cash(r.bilty_amount)} / ${cash(r.godown)}</td><td>${cash(r.loading)} / ${cash(r.suzuki)}</td><td>${cash(r.advance)}</td><td>${esc(r.status)}</td></tr>`).join('')}</tbody></table></div>${d.rows.length?'':empty('No approved incoming goods yet.')}<div class="pagination"><span>${num(d.total)} bilties</span><div class="buttons"><button type="button" class="btn small" data-action="temporary-goods-page" data-id="${esc(id)}" data-page="${d.page-1}" ${d.page===0?'disabled':''}>Previous</button><button type="button" class="btn small" data-action="temporary-goods-page" data-id="${esc(id)}" data-page="${d.page+1}" ${(d.page+1)*d.page_size>=d.total?'disabled':''}>Next</button></div></div>`);
}
function temporaryConvert(id){
 const r=listData?.rows.find(a=>a.id===id);if(!r||!isSuper())return;
 modal('Complete customer · '+esc(r.name),'Add the area and phone number. Existing bilties and balances stay linked to this account.',`<form id="temporary-convert-form"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="version" value="${Number(r.version)}"><div class="form-grid">${customerAreaPicker(r.area)}${field('mobile','Phone number *',r.mobile,'tel','required maxlength="40"')}</div><div class="error" id="form-error" hidden></div><div class="form-actions"><button class="btn primary" type="submit">Add to customers</button></div></form>`);
 $('#temporary-convert-form #f-area').required=true;
}

async function bilties() {
  let d = await api(
    "bilties",
    null,
    params({
      status: state.status,
      kind: state.deliveryMode ? "incoming" : state.inquiry?.kind || "",
      station_id: state.station_id || "",
      customer_area: state.biltyArea || "",
    }),
  );
  listData = d;
  state.page = d.page;
  return (
    head(
      state.deliveryMode
        ? "Deliver goods"
        : state.inquiry?.title || "Bilty search",
      state.deliveryMode
        ? "Select pending bilties, then record who received the goods."
        : "Find a bilty by number, customer, receiver or contact.",
      state.deliveryMode
        ? btn(
            "Record delivery" +
              (selected.size ? " (" + selected.size + ")" : ""),
            "record-delivery",
            true,
            "check",
          )
        : btn("Export this page", "export", false, "download"),
    ) +
    `${selected.size ? `<div class="selection-bar"><span>${selected.size} bilty selected across your search results</span><button class="link" data-action="clear-selection">Clear selection</button></div>` : ""}<section class="panel">${searchBar("Search bilty, customer, party or contact…", `<select class="filter" id="bilty-status" aria-label="Bilty status" ${state.deliveryMode ? "disabled" : ""}><option value="">All statuses</option><option value="pending" ${state.status === "pending" ? "selected" : ""}>Awaiting delivery</option><option value="delivered" ${state.status === "delivered" ? "selected" : ""}>Delivered</option></select><select class="filter" id="station-filter" aria-label="Station"><option value="">All stations</option>${lookups.stations.map((s) => `<option value="${s.id}" ${String(state.station_id) === String(s.id) ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select><select class="filter" id="bilty-area" aria-label="Customer area"><option value="">All areas</option>${(lookups.areas||[]).map((a) => `<option value="${esc(a.area)}" ${state.biltyArea === a.area ? "selected" : ""}>${esc(a.area)}</option>`).join("")}</select>`, true)}${biltyTable(d.rows, state.deliveryMode)}${pagination(d)}</section>`
  );
}
function biltyTable(rows, selectable = false) {
  return rows.length
    ? `<div class="table-scroll"><table class="${selectable ? '' : 'bilty-search-table'}"><thead><tr>${selectable ? "<th>Select</th>" : ""}<th>Bilty / date</th><th>Customer / party to</th><th>Station</th><th class="number">Qty</th><th class="number">Bilty total</th><th>Receiving date</th><th>Receiver name</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr${selectable ? "" : ` class="${r.status === "delivered" && !r.delivery_submission_id ? "bilty-delivered" : "bilty-pending"}"`}>${selectable ? `<td><input class="row-check" type="checkbox" aria-label="Select bilty ${esc(r.bilty)}" data-select="${r.id}" ${r.delivery_submission_id ? 'disabled title="Awaiting delivery approval"' : ""} ${selected.has(r.id) ? "checked" : ""}></td>` : ""}<td><button class="link" data-action="bilty" data-id="${r.id}">${esc(r.bilty || "No number")}</button><small>${fmtdate(r.dated)}</small></td><td><strong>${esc(r.customer || r.party_from || "Not recorded")}</strong><small>To ${esc(r.party_to || "—")}</small>${r.customer_area ? `<small>Area: ${esc(r.customer_area)}</small>` : ""}</td><td>${esc(r.station || "—")}</td><td class="number">${num(r.qty)}</td><td class="number">${cash(r.total)}</td><td>${r.receiving_date ? fmtdate(r.receiving_date) : "—"}</td><td>${esc(r.receiver_name || "—")}</td><td>${tag(r.delivery_submission_id ? "Awaiting delivery approval" : r.status === "delivered" ? "Delivered" : "Pending", r.status === "delivered" ? "green" : "orange")}</td><td><button class="icon-btn" data-action="bilty" data-id="${r.id}" aria-label="Open bilty ${esc(r.bilty)}">${icon("chevron")}</button></td></tr>`).join("")}</tbody></table></div>`
    : empty();
}
async function deliveries() {
  let d = await api("deliveries", null, params());
  listData = d;
  state.page = d.page;
  return (
    head(
      "Deliveries",
      "A clear record of every handover and amount collected.",
      btn("Refresh", "refresh", false, "refresh") + btn("Deliver goods", "delivery-new", true, "plus"),
    ) +
    `${isSuper() ? '<p class="note">All users’ saved deliveries are visible here. Updates appear automatically while this screen is idle.</p>' : ""}${state.search || state.from || state.to ? `<div class="note-box warning">Filters are active. Clear them to see all deliveries. ${btn("Clear filters", "clear-delivery-filters")}</div>` : ""}<section class="panel">${searchBar("Search delivery, bilty, party, receiver or mobile…", "", true)}<div class="table-scroll"><table><thead><tr><th>Delivery</th><th>Date</th><th>Receiver</th><th>Bilties</th><th class="number">Cash recorded</th><th>Cash status</th><th></th></tr></thead><tbody>${d.rows.map((r) => `<tr><td><button class="link" data-action="delivery" data-id="${r.id}">${esc(r.reference)}</button>${r.delivery_mode==='walkin'?tag('Walk-in delivery','green'):''}${r.legacy_id ? "<small>Original record</small>" : ""}${isSuper() && r.recorded_by ? `<small>Recorded by: ${esc(r.recorded_by)}</small>` : ""}</td><td>${fmtdate(r.dated)}</td><td><strong>${esc(r.receiver)}</strong><small>${esc(r.mobile || "")}</small></td><td>${num(r.item_count)}</td><td class="number">${cash(r.collected)}</td><td>${tag(r.cash_workflow?cashStatus(r.cash_status):"Recorded previously")}</td><td><button class="icon-btn" data-action="delivery" data-id="${r.id}" aria-label="Open delivery">${icon("chevron")}</button></td></tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty() : ""}${pagination(d)}</section>`
  );
}
async function accounts() {
  let d = await api("vouchers", null, params());
  listData = d;
  state.page = d.page;
  return (
    head(
      "Accounts & vouchers",
      "Record receipts, payments and balanced journal entries.",
      btn("View a ledger", "choose-ledger", false, "report") +
        btn("New voucher", "new-voucher", true, "plus"),
    ) +
    `<div class="note-box warning" style="margin-bottom:20px">Incoming goods and bookings do not post vouchers automatically. Delivery Cash Receiving creates linked customer charges and cash receipts. Use manual vouchers for other accounting transactions.</div><section class="panel"><div class="panel-head"><div><h2>Vouchers posted in the new app</h2><p>Historical transactions are available in the account ledger.</p></div></div>${searchBar("Search voucher or description…", "", true)}<div class="table-scroll"><table><thead><tr><th>Voucher</th><th>Date</th><th>Type</th><th>Description</th><th class="number">Amount</th><th></th></tr></thead><tbody>${d.rows.map((r) => `<tr><td><button class="link" data-action="voucher" data-id="${r.id}">${esc(r.reference)}</button></td><td>${fmtdate(r.dated)}</td><td>${tag({ RV: "Receipt", PV: "Payment", JV: "Journal" }[r.kind])}</td><td>${esc(r.memo)}</td><td class="number">${cash(r.amount)}</td><td><button class="icon-btn" data-action="voucher" data-id="${r.id}" aria-label="View voucher">${icon("chevron")}</button></td></tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty("No new vouchers yet. Your historical ledger is already available.") : ""}${pagination(d)}</section>`
  );
}
function reports() {
  return (
    head(
      "Reports & insights",
      "Choose what you want to see. Filter, review and print.",
      btn("Financial Reports", "financial-dashboard", true, "wallet"),
    ) +
    `<div class="report-grid">${[
      [
        "Incoming goods register",
        "Arrivals by date, truck and station.",
        "incoming",
        "report-incoming",
      ],
      [
        "Booking register",
        "Outgoing bookings and recorded charges.",
        "booking",
        "report-booking",
      ],
      [
        "Delivered goods register",
        "Handovers, receivers and cash recorded.",
        "truck",
        "report-deliveries",
      ],
      [
        "Pending goods",
        "Incoming bilties still awaiting delivery.",
        "clock",
        "report-pending",
      ],
      [
        "Customer directory",
        "Customer groups and contact information.",
        "users",
        "report-customers",
      ],
      [
        "Account ledger",
        "Original transactions and new vouchers by account.",
        "wallet",
        "choose-ledger",
      ],
    ]
      .map(
        ([t, d, i, a]) =>
          `<button class="report-card" data-action="${a}"><div class="metric-icon">${icon(i)}</div><h2>${t} →</h2><p>${d}</p></button>`,
      )
      .join(
        "",
      )}</div><div class="note-box warning" style="margin-top:24px">Historical statements and balances require reconciliation. Delivery collections are recorded in the unified Delivery Goods workspace.</div>`
  );
}
const financialReportCards = [
  [
    "journal",
    "Journal",
    "Review journal entries and accounting adjustments.",
    "report",
    "transactions",
  ],
  [
    "vouchers",
    "Vouchers",
    "Browse receipts, payments and journal vouchers.",
    "wallet",
    "transactions",
  ],
  [
    "salesman",
    "Vouchers Salesman-Wise",
    "Review vouchers grouped by the recorded salesman.",
    "users",
    "transactions",
  ],
  [
    "ledger",
    "Ledger a/c",
    "Open the full history for a customer or account.",
    "booking",
    "transactions",
  ],
  [
    "daybook",
    "Day Book",
    "Review accounting activity for a selected day.",
    "calendar",
    "transactions",
  ],
  [
    "cashbook",
    "Cash Book",
    "View cash account transactions and balances.",
    "wallet",
    "transactions",
  ],
  [
    "bankbook",
    "Bank Book",
    "View bank account transactions and balances.",
    "wallet",
    "transactions",
  ],
  [
    "activity",
    "Account Activity",
    "Review entries for a selected account and date range.",
    "clock",
    "transactions",
  ],
  [
    "trial",
    "Trial Balance",
    "Review debit and credit balances by account.",
    "report",
    "statements",
  ],
  [
    "profit",
    "Profit and Loss",
    "Review income, costs and expenses for a period.",
    "report",
    "statements",
  ],
  [
    "expenses",
    "Expenses Summary",
    "Review expense accounts and their recorded activity.",
    "report",
    "statements",
  ],
  [
    "balances",
    "Customers Balances",
    "Review customer account balances.",
    "users",
    "customers",
  ],
  [
    "selected-balances",
    "Customers Balances with Selection",
    "Choose customer accounts for a balance report.",
    "users",
    "customers",
  ],
  [
    "cash-bank",
    "Cash and Bank Statement",
    "Review cash and bank accounts together.",
    "wallet",
    "statements",
  ],
  [
    "chart",
    "Chart of Accounts",
    "Browse the account heads used by your business.",
    "booking",
    "statements",
  ],
];
function financialReports() {
  const groups = [
    [
      "transactions",
      "Transactions & books",
      "Find entries, vouchers and account activity.",
    ],
    [
      "customers",
      "Customer reports",
      "Review customer balances and selected accounts.",
    ],
    [
      "statements",
      "Statements & account structure",
      "Find financial summaries and your chart of accounts.",
    ],
  ];
  return (
    head(
      "Financial Reports",
      "All your financial reports, organised in one place.",
      btn("All reports", "all-reports", false, "report"),
    ) +
    `<div class="dashboard-intro"><span class="metric-icon">${icon("wallet")}</span><div><b>Your financial reporting desk</b><p>Choose a report below to open its available view or report details.</p></div><span class="tag">15 reports</span></div>${groups
      .map(
        ([id, title, description]) =>
          `<section class="dashboard-section"><div class="dashboard-section-head"><h2>${title}</h2><p>${description}</p></div><div class="dashboard-grid">${financialReportCards
            .filter((r) => r[4] === id)
            .map(
              ([key, name, desc, ic]) =>
                `<button type="button" class="dashboard-tile" data-action="financial-report" data-report="${key}"><span class="tile-icon">${icon(ic)}</span><span class="tile-copy"><b>${name}</b><small>${desc}</small><em class="report-state">${["ledger", "activity", "cashbook", "bankbook", "chart", "trial", "balances", "daybook", "journal", "vouchers"].includes(key) ? "Available view" : "Awaiting implementation"}</em></span><span class="tile-arrow">${icon("arrow")}</span></button>`,
            )
            .join("")}</div></section>`,
      )
      .join("")}`
  );
}
async function expenseCategoryPage() {
 const data = await api('expense_category_ledger', null, {category:state.expenseCategory, from:state.from||today(), to:state.to||today(), __render:requestID});
 const total = data.accounts.reduce((sum, row) => sum + Number(row.debit) - Number(row.credit), 0);
 const rows = data.accounts.map(row => `<tr><td><button class="link" data-action="customer-ledger" data-ledger-mode="detail" data-from="${esc(data.from)}" data-to="${esc(data.to)}" data-id="${esc(row.id)}">${esc(row.name)}</button><small>${esc(row.id)}</small></td><td class="number">${cash(row.debit)}</td><td class="number">${cash(row.credit)}</td><td class="number"><strong>${cash(Number(row.debit)-Number(row.credit))}</strong></td></tr>`).join('');
 return head(data.name, 'Expense accounts and activity for the selected dates.') + `<div class="metrics"><div class="metric"><span>Total expenses</span><strong>${cash(total)}</strong><small>${fmtdate(data.from)} – ${fmtdate(data.to)}</small></div></div><section class="panel"><div class="toolbar"><strong>Expense accounts</strong><div class="buttons"><button type="button" class="btn" data-action="expense-category-today">Today</button><button type="button" class="btn" data-action="expense-category-history">Full history</button><input class="filter" type="date" id="filter-from" aria-label="From date" value="${esc(data.from)}"><span>–</span><input class="filter" type="date" id="filter-to" aria-label="To date" value="${esc(data.to)}"></div></div><div class="table-scroll"><table><thead><tr><th>Expense account</th><th class="number">Debit</th><th class="number">Credit</th><th class="number">Net expense</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
async function accountOverview(){
 state.from=state.from||today();state.to=state.to||today();const from=state.from,to=state.to;
 const d=await api('account_overview',null,{from,to,__render:requestID});
 const cashTotal=d.cash.reduce((sum,row)=>sum+Number(row.balance||0),0);const combinedTotal=Number(d.customer_receivable||0)+Number(d.undelivered_balance||0)+cashTotal;
 const moneyCard=(title,value,detail,action,attributes)=>`<button type="button" class="account-overview-card" data-action="${action}" ${attributes}><span>${esc(title)}</span><strong>${cash(value)}</strong><small>${esc(detail)}</small><span class="account-overview-arrow">${icon('arrow')}</span></button>`;
 return head('Sum of accounts','Account balances and activity at a glance.')+`<section class="panel account-overview-filters"><div><strong>Report period</strong><small>Cash balances are as of the end date. Income and expenses are for the selected period.</small></div><div class="buttons"><label>From <input type="date" class="filter" id="filter-from" value="${esc(from)}"></label><label>To <input type="date" class="filter" id="filter-to" value="${esc(to)}"></label></div></section><section class="panel" style="padding:24px;margin-bottom:20px"><span>Total · customer balances and cash / bank</span><h2>${cash(combinedTotal)}</h2><small>Current customer balances plus cash and bank balances as of ${fmtdate(to)}.</small></section><h2 class="account-overview-title">Customer balances</h2><div class="account-overview-grid">${moneyCard("Customer receivable · delivered",d.customer_receivable,"Current unpaid delivered balance · includes loading and Suzuki", "account-overview-customers", "")}${moneyCard("Goods in godown · undelivered",d.undelivered_balance,"Current bilty and godown balance after advances", "account-overview-customers", "")}</div><p class="note">Customer balances are current and do not change with the selected report dates.</p><h2 class="account-overview-title">Cash and bank balances</h2><div class="account-overview-grid">${d.cash.map(a=>moneyCard(a.name,a.balance,a.id+' · as of '+fmtdate(to),'customer-ledger',`data-id="${esc(a.id)}" data-ledger-mode="cashbook" data-from="${esc(from)}" data-to="${esc(to)}"`)).join('')||empty('No cash or bank accounts.')}</div><h2 class="account-overview-title">Expense categories</h2><div class="account-overview-grid">${d.expenses.map(a=>moneyCard(a.name,a.amount,'Net expense · selected period','account-overview-category',`data-category="${esc(a.group_code)}"`)).join('')||empty('No expense accounts.')}</div><h2 class="account-overview-title">Income accounts</h2><div class="account-overview-grid">${d.income.map(a=>moneyCard(a.name,a.amount,a.id+' · selected period','customer-ledger',`data-id="${esc(a.id)}" data-ledger-mode="detail" data-from="${esc(from)}" data-to="${esc(to)}"`)).join('')||empty('No income accounts.')}</div>`;
}
function openFinancialReport(key) {
  const report = financialReportCards.find((r) => r[0] === key);
  if (!report) return;
  if (["trial", "balances", "daybook", "journal", "vouchers", "profit"].includes(key)) {
    state.financialReport = key;
    if(key === "profit") state.profitDateMode = "day";
    state.from = ["daybook", "profit"].includes(key) ? today() : recentHistoryStart();
    state.to = today();
    state.search = "";
    state.page = 0;
    navigate("financial-detail", false);
    return;
  }
  if (["ledger", "activity"].includes(key)) {
    chooseLedger("detail");
    return;
  }
  if (key === "cashbook" || key === "bankbook") {
    const group = key === "cashbook" ? "101" : "106";
    const accounts = lookups.accounts.filter((a) => a.status === "A" && (key === "cashbook" ? /^1-(101|106)-/.test(a.id) : a.group_code === group));
    modal(
      report[1],
      "Choose an account to view its recorded ledger.",
      `<div class="financial-account-list">${accounts.map((a) => `<button type="button" class="quick" data-action="customer-ledger" data-ledger-mode="${key === "cashbook" ? "cashbook" : "detail"}" data-id="${esc(a.id)}"><span class="quick-icon">${icon("wallet")}</span><span><b>${esc(a.name)}</b><small>${esc(a.id)}</small></span>${icon("arrow")}</button>`).join("") || empty("No accounts are recorded in this group.")}</div>`,
    );
    return;
  }
  if (key === "chart") {
    modal(
      "Chart of Accounts",
      "All account heads currently stored in your app database.",
      `<div class="table-scroll"><table><thead><tr><th>Account code</th><th>Account name</th><th>Group</th><th>Status</th></tr></thead><tbody>${lookups.accounts.map((a) => `<tr><td>${esc(a.id)}</td><td>${esc(a.name)}</td><td>${esc(a.group_code)}</td><td>${tag(a.status === "A" ? "Active" : "Inactive", a.status === "A" ? "green" : "gray")}</td></tr>`).join("")}</tbody></table></div>`,
      btn("Print", "print-dialog", false, "print") +
        btn("Close", "close-modal"),
    );
    recordPrintContext = {
      kind: "chart",
      data: { accounts: structuredClone(lookups.accounts) },
    };
    return;
  }
  modal(
    report[1],
    report[2],
    `<div class="note-box">This report’s dedicated layout and calculations are awaiting implementation and comparison with the original system. The underlying historical entries are already stored in your database.</div><p class="note">You can review an individual account using Account Activity, or inspect the original source records through Workspace settings → Browse imported backup.</p>`,
    btn("View account activity", "financial-ledger", true, "report") +
      btn("Close", "close-modal"),
  );
}
function profitLossPage(d) {
 const income=d.income, booking=d.booking_settlements||{}, bookingExpense=Number(d.expenses.find(row=>row.id==='5-BKG-001')?.amount||0), incomeAccounts=(d.income_accounts||[]).filter(row=>!['3-301-BKC','3-301-BKL','3-301-BKG'].includes(row.id)), postedIncome=incomeAccounts.filter(r=>r.group_code!=='304').reduce((sum,r)=>sum+Number(r.posted),0), suzukiPosted=incomeAccounts.filter(r=>r.group_code==='304').reduce((sum,r)=>sum+Number(r.posted),0), gross=Object.values(income).reduce((a,b)=>a+Number(b),0)+postedIncome+Number(booking.commission||0)+Number(booking.godown||0), groups=new Map();
 for(const row of d.expenses){const group=groups.get(row.group_code)||{name:row.group_name,rows:[],total:0};if(row.id==='5-BKG-001')continue;group.rows.push(row);group.total+=Number(row.amount);groups.set(row.group_code,group);}
 const home=groups.get('503')?.total||0, suzukiExpense=groups.get('505')?.total||0, deliveryDiscount=Number(d.delivery_discount_current||0), wasooliDiscount=Number(d.wasooli_discount||0), serviceDiscountTotal=(d.service_discounts||[]).reduce((sum,row)=>sum+Number(row.amount||0),0), discountTotal=deliveryDiscount+wasooliDiscount+serviceDiscountTotal, operating=Number(groups.get('501')?.total||0)+Number(d.shah_g||0)+discountTotal;
 const godownWithdrawn=Number(d.expenses.find(row=>row.id==='5-PROFIT-GOD')?.amount||0),suzukiWithdrawn=Number(d.expenses.find(row=>row.id==='5-PROFIT-SUZ')?.amount||0);
 const line=(label,value)=>`<tr><td>${esc(label)}</td><td class="number">${cash(value)}</td></tr>`;
 const expenseSection=g=>g.rows.some(r=>Number(r.amount)!==0)?`<details class="panel profit-account-group" style="margin-top:18px"><summary class="panel-head"><h2>${esc(g.name)}</h2><strong>${cash(g.total)}</strong></summary><div class="table-scroll"><table><tbody>${g.rows.filter(r=>Number(r.amount)!==0).map(r=>line(r.name+' · '+r.id,r.amount)).join('')}</tbody></table></div></details>`:'';
 const sections=[...groups].filter(([code,g])=>code!=='505'&&code!=='PROFIT'&&!g.rows.every(row=>String(row.id).startsWith('4-'))).map(([,g])=>expenseSection(g)).join('');
 const visibleIncome=incomeAccounts.filter(r=>Number(r.posted)!==0||Number(r.original)!==0);
 const serviceDiscounts=Object.fromEntries((d.service_discounts||[]).map(r=>[r.category,Number(r.amount)]));
 return head('Profit and Loss','Review income and expenses for a day, month or date range.')+`<section class="panel profit-period"><div class="profit-period-bar"><div class="profit-period-heading"><strong>Report period</strong><small>${fmtdate(d.from)} – ${fmtdate(d.to)}</small></div><div class="profit-period-controls"><button type="button" class="btn ${state.profitDateMode!=='range'?'primary':''}" data-action="profit-day">Single day</button><button type="button" class="btn ${state.profitDateMode==='range'?'primary':''}" data-action="profit-range">Date range</button><button type="button" class="btn profit-today" data-action="profit-today">${icon('calendar')}Today</button><label class="profit-month-picker"><span class="sr-only">Month</span><input class="filter" type="month" id="profit-select-month" aria-label="Select month" value="${d.from.slice(0,7)===d.to.slice(0,7)?esc(d.from.slice(0,7)):''}"></label><div class="profit-date-range">${state.profitDateMode==='range'?`<label><span>From</span><input class="filter" type="date" id="filter-from" aria-label="From date" value="${esc(d.from)}"></label><span class="profit-range-dash" aria-hidden="true">–</span><label><span>To</span><input class="filter" type="date" id="filter-to" aria-label="To date" value="${esc(d.to)}"></label>`:`<label><span>Day</span><input class="filter" type="date" id="profit-day-date" aria-label="Profit and loss date" value="${esc(d.from)}"></label>`}</div></div></div></section>${Number(d.historical_income_count||0)||Number(d.historical_shipment_count||0)?`<div class="note-box warning profit-reconciliation-warning"><strong>Historical reconciliation required</strong><br>This period contains original ledger income or imported shipments. Original income is listed separately and excluded from the profit total until it is reconciled with the imported records.</div>`:''}<div class="metrics"><div class="metric"><span>Gross profit</span><strong>${cash(gross)}</strong></div><div class="metric"><span>Operating expenses</span><strong>${cash(operating)}</strong><small>Office ${cash(groups.get('501')?.total||0)} · SHAH G ${cash(d.shah_g||0)} · Discounts ${cash(discountTotal)}</small></div><div class="metric"><span>Net profit before home expenses</span><strong>${cash(gross-operating-bookingExpense-godownWithdrawn)}</strong></div><div class="metric"><span>After home expenses</span><strong>${cash(gross-operating-bookingExpense-godownWithdrawn-home)}</strong></div></div><section class="panel"><div class="panel-head"><h2>Incoming goods</h2></div><table><tbody>${line('Truck delivery amount',income.truck)}${line('Godown charges',income.godown)}${line('Incoming subtotal',Number(income.truck)+Number(income.godown)+Number(income.labour_bonus_addback))}</tbody></table></section><section class="panel" style="margin-top:18px"><div class="panel-head"><h2>Booking goods</h2></div><table><tbody>${line('Booking commission (15%)',booking.commission||0)}${line('Booking godown charges',booking.godown||0)}${line('Booking labour payable',booking.labour||0)}${Number(income.booking_commission)?line('Previous booking commission',income.booking_commission):''}${Number(income.booking_bilty)?line('Previous booking bilty amount',income.booking_bilty):''}${line('Bilty kharcha net of reimbursements',bookingExpense)}</tbody></table></section>${visibleIncome.length?`<details class="panel profit-account-group" style="margin-top:18px"><summary class="panel-head"><h2>Income accounts</h2><strong>${cash(postedIncome)}</strong></summary><p class="note" style="padding:0 20px">New app income is included in profit, except Suzuki, which is shown separately. Original ledger income is shown for reconciliation and excluded to avoid counting historical shipments twice.</p><div class="table-scroll"><table><thead><tr><th>Account</th><th class="number">New app</th><th class="number">Original ledger · not included</th></tr></thead><tbody>${visibleIncome.map(r=>`<tr><td>${esc(r.name)}<small>${esc(r.id)} · ${esc(r.group_name)}</small></td><td class="number">${cash(r.posted)}</td><td class="number">${cash(r.original)}</td></tr>`).join('')}</tbody></table></div></details>`:''}${sections}<section class="panel" style="margin-top:18px"><div class="panel-head"><h2>Delivery and Wasooli discounts</h2></div><p class="note" style="padding:0 20px">Delivery and Wasooli discounts are included in operating expenses.</p><table><tbody>${line('Delivery discounts excluding Wasooli',d.delivery_discount_current)}${line('Wasooli bilty discounts',d.wasooli_discount)}${line('Wasooli loading discounts',serviceDiscounts.loading||0)}${line('Wasooli Suzuki discounts',serviceDiscounts.suzuki||0)}</tbody></table></section><section class="panel" style="margin-top:18px"><div class="panel-head"><h2>Godown profit withdrawn</h2></div><table><tbody>${line('Profit withdrawn',godownWithdrawn)}</tbody></table></section><section class="panel" style="margin-top:18px"><div class="panel-head"><h2>Suzuki statement</h2></div><table><tbody>${line('Suzuki cash received · business share (50%)',Math.floor(Number(d.suzuki_received||0)/2))}${line('Posted Suzuki income',suzukiPosted)}${line('Suzuki expenses',suzukiExpense)}${line('Profit withdrawn',suzukiWithdrawn)}${line('Suzuki income less expenses and withdrawals',Math.floor(Number(d.suzuki_received||0)/2)+suzukiPosted-suzukiExpense-suzukiWithdrawn)}</tbody></table></section>${groups.get('505')?expenseSection(groups.get('505')):''}<p class="note">Truck delivery amount is the total entered on incoming shipments for the selected dates. Operating expenses include Expense Office, SHAH G (Rs 1 per incoming item) and delivery and Wasooli discounts. Labour clearance payments are tracked separately from Expense Office. Godown profit withdrawals reduce net profit; Suzuki withdrawals reduce the Suzuki statement. Godown is shown separately. Expenses are posted account activity; Suzuki is shown separately and is not included in the main profit. Only income and expense accounts with a nonzero amount in the selected period are shown. Delivery discounts use the latest saved value on the delivery date. Original ledger income is excluded from the total pending reconciliation with shipments.</p>`;
}
async function financialDetail() {
  const key = state.financialReport,
    report = financialReportCards.find((r) => r[0] === key);
  const d = await api(
    "financial_report",
    null,
    params({
      report: key,
      from: state.from || session.history_start,
      to: state.to || today(),
    }),
  );
  if(key === "profit") return profitLossPage(d);
  listData = d;
  state.page = d.page;
  const balance = ["trial", "balances"].includes(key);
  const stats = balance
    ? [
        ["Period debits", d.stats.debit],
        ["Period credits", d.stats.credit],
        ["Closing debit balances", d.stats.closing_dr],
        ["Closing credit balances", d.stats.closing_cr],
      ]
    : [
        ["Period debits", d.stats.debit],
        ["Period credits", d.stats.credit],
      ];
  return (
    head(
      report[1],
      balance
        ? "Account balances calculated from original ledger entries and new vouchers."
        : "Recorded accounting lines for your selected period.",
      btn("Financial reports", "financial-dashboard") +
        btn("Print this page", "print-page", false, "print") +
        btn("Export this page", "export", false, "download"),
    ) +
    `<div class="note-box warning" style="margin-bottom:22px">Historical balances require reconciliation. Delivery Cash Receiving posts linked customer charges and cash receipts.${balance ? " Original entries without dates or account codes cannot be included in dated account balances." : " Totals count accounting lines, rather than whole vouchers."} ${key === "vouchers" ? "This report includes only vouchers posted in the new app." : ""}</div><div class="metrics ${balance ? "" : "report-metrics"}">${stats.map(([title, value]) => `<div class="metric"><div class="metric-top">${title}</div><strong class="financial-value">${cash(value)}</strong><small>All matching records, across every page</small></div>`).join("")}</div><section class="panel">${searchBar(balance ? "Find account name or code…" : "Find reference, description or account…", "", true)}<div class="table-scroll"><table><thead><tr>${balance ? '<th>Account</th><th>Group</th><th class="number">Opening</th><th class="number">Debit</th><th class="number">Credit</th><th class="number">Closing</th>' : '<th>Date / source</th><th>Reference</th><th>Account</th><th>Description</th><th class="number">Debit</th><th class="number">Credit</th>'}</tr></thead><tbody>${d.rows.map((r) => (balance ? `<tr><td><button class="link" data-action="report-ledger" data-id="${esc(r.id)}">${esc(r.name)}</button><small>${esc(r.id)}</small></td><td>${tag(r.group_code)}</td><td class="number">${cash(Math.abs(r.opening))} ${r.opening >= 0 ? "Dr" : "Cr"}</td><td class="number">${cash(r.debit)}</td><td class="number">${cash(r.credit)}</td><td class="number"><strong>${cash(Math.abs(r.closing))} ${r.closing >= 0 ? "Dr" : "Cr"}</strong></td></tr>` : `<tr><td>${fmtdate(r.dated)}<small>${esc(r.source)}</small></td><td>${esc(r.reference)}<small>${esc(r.kind)}</small></td><td>${r.account_id ? `<button class="link" data-action="report-ledger" data-id="${esc(r.account_id)}">${esc(r.account || r.account_id)}</button>` : "Incomplete account"}<small>${esc(r.account_id || "Original code unavailable")}</small></td><td class="report-memo">${esc(r.memo || "—")}</td><td class="number">${r.debit ? cash(r.debit) : "—"}</td><td class="number">${r.credit ? cash(r.credit) : "—"}</td></tr>`)).join("")}</tbody></table></div>${!d.rows.length ? empty("No accounting records match this period and search.") : ""}${pagination(d)}</section>`
  );
}
async function ledger() {
  let d = await api("ledger", null, {
    __render: requestID,
    account_id: state.account_id,
    source: state.ledgerMode === "cashbook" ? (state.cashBookSource || "new") : "all",
    from: state.from || recentHistoryStart(),
    to: state.to || today(),
    page: state.page,
  });
  listData = d;
  state.page = d.page;
  if (state.ledgerMode === "cashbook") return cashBookView(d);
  return (
    head(
      state.ledgerMode === "detail"
        ? "Account ledger detail"
        : "Account ledger",
      esc(d.account.name) + " · " + esc(d.account.id),
      btn("Choose account", "choose-ledger") +
        btn("Print", "print-page", false, "print") +
        btn("Export this page", "export", false, "download"),
    ) +
    `<div class="note-box warning" style="margin-bottom:20px">${esc(d.notice)}</div><div class="metrics">${[
      ["Opening balance", d.opening],
      ["Period debits", d.debit],
      ["Period credits", d.credit],
      ["Closing balance", d.closing],
    ]
      .map(
        ([t, v]) =>
          `<div class="metric"><div class="metric-top">${t}</div><strong style="font-size:22px">${cash(Math.abs(v))}</strong><small>${t.includes("balance") ? (v >= 0 ? "Debit" : "Credit") : "Selected date range"}</small></div>`,
      )
      .join(
        "",
      )}</div><section class="panel ${state.ledgerMode === "summary" ? "ledger-summary" : ""}"><div class="toolbar"><span class="note">Recorded account transactions · ${num(d.all_time_count)} total</span><div class="buttons">${btn("Full history", "ledger-all-history")}<input class="filter" type="date" id="filter-from" aria-label="Start date" value="${state.from || recentHistoryStart()}"><span>–</span><input class="filter" type="date" id="filter-to" aria-label="End date" value="${state.to || today()}"></div></div><div class="table-scroll account-ledger-transactions"><table><thead><tr><th>S.No</th><th>Date / source</th><th>Reference</th><th>Particular</th><th>Bilty</th><th class="number">Qty</th><th class="number">Godown charges</th><th class="number">Debit</th><th class="number">Credit</th><th class="number">Balance</th></tr></thead><tbody>${d.rows.map((r,i) => `<tr><td>${d.page*d.page_size+i+1}</td><td>${fmtdate(r.dated)}<small>${esc(r.source)}</small></td><td>${tag(r.kind)} ${esc(r.reference)}</td><td>${esc(r.memo || "—")}</td><td>${r.goods_details?.length?r.goods_details.map(x=>esc(x.bilty||'—')).join('<br>'):'—'}</td><td class="number">${r.goods_details?.length?r.goods_details.map(x=>num(x.qty||0)).join('<br>'):'—'}</td><td class="number">${r.goods_details?.length?r.goods_details.map(x=>cash(x.godown||0)).join('<br>'):'—'}</td><td class="number">${r.debit ? cash(r.debit) : "—"}</td><td class="number">${r.credit ? cash(r.credit) : "—"}</td><td class="number">${cash(Math.abs(r.balance))} ${r.balance >= 0 ? "Dr" : "Cr"}</td></tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty(d.all_time_count ? "No entries in this date range. This account has " + num(d.all_time_count) + " entries from " + fmtdate(d.first_date) + " to " + fmtdate(d.last_date) + ". Use Full history to see them." : "No recorded transactions for this account.") : ""}${pagination(d)}</section>`
  );
}
async function loanReport() {
 const d=await api('loan_report');const loans=d.loans;const total=loans.reduce((sum,l)=>sum+Number(l.amount),0),repaid=loans.reduce((sum,l)=>sum+Number(l.repaid),0);
 return head('Loan reports','Loans received, repayments and remaining balances.')+`<section class="panel" style="padding:24px;margin-bottom:20px"><div class="wasooli-detail-summary"><div><span>Total loans received</span><strong>${cash(total)}</strong></div><div><span>Total repaid</span><strong>${cash(repaid)}</strong></div><div><span>Outstanding loans</span><strong>${cash(total-repaid)}</strong></div></div></section><section class="panel"><div class="toolbar"><strong>Loans</strong></div><div class="table-scroll"><table><thead><tr><th>Lender</th><th>Date</th><th>Received into</th><th>Notes</th><th class="number">Loan</th><th class="number">Repaid</th><th class="number">Remaining</th></tr></thead><tbody>${loans.map(l=>`<tr><td>${esc(l.lender)}</td><td>${fmtdate(l.dated)}</td><td>${esc(l.cash_account)}</td><td>${esc(l.notes||'—')}</td><td class="number">${cash(l.amount)}</td><td class="number">${cash(l.repaid)}</td><td class="number">${cash(l.outstanding)}</td></tr>`).join('')}</tbody></table></div>${loans.length?'':empty('No loans recorded.')}</section><section class="panel" style="margin-top:20px"><div class="toolbar"><strong>Repayment history</strong></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Lender</th><th>Paid from</th><th>Notes</th><th class="number">Amount</th></tr></thead><tbody>${d.repayments.map(r=>`<tr><td>${fmtdate(r.dated)}</td><td>${esc(r.lender)}</td><td>${esc(r.cash_account)}</td><td>${esc(r.notes||'—')}</td><td class="number">${cash(r.amount)}</td></tr>`).join('')}</tbody></table></div>${d.repayments.length?'':empty('No loan repayments recorded.')}</section>`;
}
function cashBookView(d) {
  const balance = value => `${cash(Math.abs(value))} ${value >= 0 ? 'Dr' : 'Cr'}`;
  const dateControls=state.cashBookDateMode==='range'?`<label>From <input class="filter" type="date" id="filter-from" aria-label="Start date" value="${esc(d.from)}"></label><label>To <input class="filter" type="date" id="filter-to" aria-label="End date" value="${esc(d.to)}"></label>`:`<label>Day <input class="filter" type="date" id="cash-book-date" aria-label="Cash Book date" value="${esc(d.from)}"></label>`;
  return head('Cash Book', esc(d.account.name) + ' · ' + esc(d.account.id), (isSuper()?btn('Add cash to cashbook','cash-book-add',true,'plus'):'') + btn('Print full report','print-page',false,'print') + btn('Export this page','export',false,'download')) +
    `<section class="panel cash-book"><div class="toolbar"><div><strong>Cash Book</strong><small>${esc(d.account.name)} · ${esc(d.account.id)} · ${d.source==='original'?'Original backup · ' + fmtdate(d.backup_date):'New app entries only'}</small></div><div class="buttons"><select class="filter" id="cash-book-account" aria-label="Cash Book account">${lookups.accounts.filter(account=>account.status==='A'&&/^1-(101|106)-/.test(account.id)).map(account=>`<option value="${esc(account.id)}" ${account.id===d.account.id?'selected':''}>${esc(account.name)} · ${esc(account.id)}</option>`).join('')}</select><select class="filter" id="cash-book-source" aria-label="Cash Book data source"><option value="new" ${d.source==='new'?'selected':''}>New app entries</option><option value="original" ${d.source==='original'?'selected':''}>Original backup</option></select><button type="button" class="btn ${state.cashBookDateMode!=='range'?'primary':''}" data-action="cash-book-day">Single day</button><button type="button" class="btn ${state.cashBookDateMode==='range'?'primary':''}" data-action="cash-book-range">Date range</button><button type="button" class="btn" data-action="cash-book-today">Today</button>${btn('Full history','ledger-all-history')}${dateControls}</div></div><div class="cash-book-opening cash-book-summary"><span>Opening balance<strong>${balance(d.opening)}</strong></span><span>Total receipts / debit<strong>${cash(d.debit)}</strong></span><span>Total payments / credit<strong>${cash(d.credit)}</strong></span><span>Net movement<strong>${cash(d.debit-d.credit)}</strong></span><span>Closing balance<strong>${balance(d.closing)}</strong></span></div><div class="table-scroll"><table><thead><tr><th>S.No</th><th>Date</th><th>Voucher no.</th><th>Particular</th><th class="number">Receipts / debit</th><th class="number">Payments / credit</th><th class="number">Balance</th></tr></thead><tbody>${d.rows.map((r,i)=>`<tr data-cash-book-row="${esc(r.reference||r.row_id)}"><td>${d.page*d.page_size+i+1}</td><td>${fmtdate(r.dated)}</td><td>${esc(r.reference||r.kind||'—')}</td><td><div class="cash-book-particular"><span>${esc(r.memo||'—')}</span><button type="button" class="icon-btn" data-action="cash-book-entry" data-source="${esc(r.source)}" data-account-id="${esc(d.account.id)}" data-row-id="${r.row_id}" aria-label="View details for ${esc(r.reference||r.kind||'cash-book entry')}" title="View details">${icon('eye')}</button></div></td><td class="number">${r.debit?cash(r.debit):'—'}</td><td class="number">${r.credit?cash(r.credit):'—'}</td><td class="number">${balance(r.balance)}</td></tr>`).join('')}</tbody></table></div>${!d.rows.length?empty('No recorded transactions in this date range.'):''}<div class="cash-book-totals"><span>Total receipts / debit <strong>${cash(d.debit)}</strong></span><span>Total payments / credit <strong>${cash(d.credit)}</strong></span><span>Net movement <strong>${cash(d.debit-d.credit)}</strong></span><span>Closing balance <strong>${balance(d.closing)}</strong></span></div>${pagination(d)}</section><p class="note cash-book-note">${d.source==='original'?'Original backup entries only. New app vouchers are shown separately. Historical balances require reconciliation.':'New app vouchers only. Opening balance excludes the original backup for imported accounts.'}</p>`;
}
async function showCashBookEntry(source,accountId,rowId) {
 const d=await api('cash_book_entry',null,{source,account_id:accountId,row_id:rowId});
 if(source==='Original'){
  const e=d.entry;
  modal(esc(e.reference||e.kind||'Original entry'),'Original backup · read-only',deliveryFacts([['Date',fmtdate(e.dated)],['Type',e.kind||'—'],['Account',accountId],['Description',e.memo||'—'],['Debit',cash(e.debit)],['Credit',cash(e.credit)]]),btn('Close','close-modal'));
  return;
 }
 const v=d.voucher,kind={RV:'Receipt',PV:'Payment',JV:'Journal'}[v.kind]||v.kind;
 const facts=deliveryFacts([['Date',fmtdate(v.dated)],['Voucher type',kind],['Description',v.memo||'—'],['Created by',v.created_by||'—'],['Cash-book account',accountId]]);
 const delivery=d.delivery?`<section class="panel" style="padding:16px;margin:16px 0"><h3>${esc(d.delivery.delivery_reference||d.delivery.reference)}</h3>${deliveryFacts([['Receiver',d.delivery.receiver||'—'],['Mobile',d.delivery.mobile||'—'],['CNIC',d.delivery.cnic||'—'],['Delivery date',fmtdate(d.delivery.delivery_dated||d.delivery.dated)],...(d.receipts?.length?[['Received date',fmtdate(d.receipts[0].dated)]]:[])])}${d.delivery.delivery_remarks?`<p class="note">${esc(d.delivery.delivery_remarks)}</p>`:''}</section>`:'';
 const items=d.items?.length?dailyDeliveryGrid(d.items,d.receipts?.[0]?.dated||''):'';
 const voucherLines=`<h3>Voucher entries</h3><div class="table-scroll"><table><thead><tr><th>Account</th><th class="number">Debit</th><th class="number">Credit</th></tr></thead><tbody>${v.lines.map(l=>`<tr><td>${esc(l.account)}<small>${esc(l.account_id)}</small></td><td class="number">${l.debit?cash(l.debit):'—'}</td><td class="number">${l.credit?cash(l.credit):'—'}</td></tr>`).join('')}</tbody></table></div>`;
 const b=d.booking;
 const booking=b?`<section class="panel" style="padding:16px;margin:16px 0"><h3>Booking BK-${num(b.id)}</h3>${deliveryFacts([
  ['Bilty number',b.bilty],['Destination station',b.station],['Quantity',num(b.qty)],['Goods details',b.detail],
  ['Sender',b.sender],['Sender mobile',b.sender_phone||'—'],['Receiver',b.receiver],['Receiver mobile',b.receiver_phone||'—'],
  ['Truck rent',cash(b.freight)],['Labour charges',cash(b.labour)],['Godown charges',cash(b.godown)],
  ['Bilty kharcha',cash(b.expense)],['Bilty amount advance',cash(b.advance)]
 ])}</section>`:'';
 modal(esc(v.reference),`${fmtdate(v.dated)} · ${kind}`,facts+booking+delivery+items+voucherLines,btn('Close','close-modal'));
}
async function settings() {
  let [d, areas, expenses] = await Promise.all([api("settings"), api("workspace_areas"), isSuper()?api("expense_settings"):Promise.resolve(null)]);
  return (
    head("Workspace settings", "Your stations, areas, backups and recent changes.") +
    `${expenses?`<section class="panel" style="margin-bottom:20px"><div class="panel-head"><div><h2>Expense accounts</h2><p class="note">Manage categories, account names and sidebar visibility.</p></div><div class="buttons">${btn('Add category','expense-settings-category-new',false,'plus')} ${btn('Add account','expense-settings-account-new',false,'plus')}</div></div><div class="expense-settings-list">${Object.entries(expenses.categories).map(([code,group])=>{const accounts=expenses.accounts.filter(a=>String(a.group_code)===String(code));return `<section class="expense-settings-group"><div class="expense-settings-group-head"><div><h3>${esc(group.name)}</h3><div class="expense-settings-meta"><span>Category ${esc(code)}</span><span class="expense-settings-status ${group.visible?'is-visible':'is-hidden'}">${group.visible?'Shown in sidebar':'Hidden from sidebar'}</span><span>${accounts.length} ${accounts.length===1?'account':'accounts'}</span></div></div><button type="button" class="btn small" data-action="expense-settings-category-edit" data-code="${esc(code)}">${icon('edit')}Edit category</button></div><details class="expense-settings-accounts"><summary>View expense accounts <span>${accounts.length}</span></summary><div class="expense-settings-account-list">${accounts.map(a=>`<div class="expense-settings-account"><div><strong>${esc(a.name)}</strong><small>${esc(a.id)}</small></div><button type="button" class="btn small" data-action="expense-settings-account-edit" data-id="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">${icon('edit')}Edit</button></div>`).join('')||'<p class="note">No accounts in this category yet.</p>'}</div></details></section>`}).join('')}</div></section>`:''}<div class="form-layout"><section class="panel"><div class="panel-head"><div><h2>Customer areas</h2><p class="note">Areas are used for customer details and Daily Wasooli.</p></div>${can("areas.manage")?btn("Add area", "new-area", false, "plus"):""}</div><div class="panel-body"><div class="field"><label for="area-settings-search">Find an area</label><input id="area-settings-search" type="search" placeholder="Search areas…" autocomplete="off"></div></div><div class="table-scroll"><table><thead><tr><th>Area</th><th></th></tr></thead><tbody>${areas.map((a)=>`<tr data-area-name="${esc(a.area.toLocaleLowerCase())}"><td><strong>${esc(a.area)}</strong></td><td>${can("areas.manage")?`<button class="icon-btn" data-action="edit-area" data-name="${esc(a.area)}" aria-label="Edit ${esc(a.area)}">${icon("edit")}</button>`:""}</td></tr>`).join("")}</tbody></table></div><div class="panel-head"><h2>Stations</h2>${btn("Add station", "new-station", false, "plus")}</div><div class="table-scroll"><table><thead><tr><th>Station</th><th>Address</th><th></th></tr></thead><tbody>${lookups.stations.map((s) => `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.address || "—")}</td><td><button class="icon-btn" data-action="station" data-id="${s.id}" aria-label="Edit station">${icon("edit")}</button></td></tr>`).join("")}</tbody></table></div><div class="panel-head"><h2>Recent activity</h2></div><div class="panel-body">${d.audit.map((a) => `<div class="activity-row">${esc(a.actor)} ${esc(a.action)} ${esc(a.entity)} ${esc(a.entity_id)}<small>${fmttime(a.created_at)}</small></div>`).join("") || '<p class="note">No changes recorded yet.</p>'}</div></section><div><section class="panel"><div class="panel-head"><h2>Backup your workspace</h2></div><div class="panel-body"><p class="note">Save a separate copy of your current customer details, new entries and vouchers to the private storage folder.</p>${btn("Create backup", "backup", true, "download")} <button class="btn" data-view="backups">Backup / Restore</button><div style="margin-top:14px">${btn("Browse imported backup", "imported-data", false, "report")}</div><p class="note" style="margin-top:18px">Original data snapshot<br><strong>${fmtdate(session.backup_date)}</strong></p></div></section><div class="note-box warning" style="margin-top:20px">Financial balances still require reconciliation before live accounting use. Access to each workspace is managed by your super admin.</div></div></div>`
  );
}
async function importedData() {
  let summary = await api("imported_tables", null, { __render: requestID });
  if (!state.archiveTable) state.archiveTable = "legacy_VRD";
  let d = await api(
    "imported_rows",
    null,
    params({ table: state.archiveTable }),
  );
  listData = d;
  state.page = d.page;
  return (
    head(
      "Imported backup data",
      "All 21 original tables are stored in your app database. These source records are read-only.",
      btn("Export this page", "export", false, "download"),
    ) +
    `<div class="note-box" style="margin-bottom:20px">Backup: ${esc(summary.source_archive)} · ${num(summary.tables.reduce((s, t) => s + t.count, 0))} source records. The original ledger includes ${num(summary.incomplete_account_rows)} entries with incomplete account codes and ${num(summary.undated_ledger_rows)} entries without dates. They are preserved here.</div><section class="panel">${searchBar("Search original source fields…", `<select class="filter" id="archive-table" aria-label="Imported table">${summary.tables.map((t) => `<option value="${esc(t.name)}" ${state.archiveTable === t.name ? "selected" : ""}>${esc(t.label)} · ${num(t.count)} records</option>`).join("")}</select>`)}<div class="table-scroll"><table><thead><tr><th>Source row</th>${d.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${d.rows.map((r) => `<tr><td>${r._source_row}</td>${d.columns.map((c) => `<td data-no-translate dir="auto">${esc(r[c] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty() : ""}${pagination(d)}</section>`
  );
}
function field(
  name,
  label,
  value = "",
  type = "text",
  extra = "",
  wide = false,
) {
  return `<div class="field ${wide ? "wide" : ""}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${type === "number" && extra.includes('step="0.01"') ? 'data-money="true"' : ""} ${extra}></div>`;
}
function selectField(name, label, options, value = "", required = false) {
  return `<div class="field"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}" ${required ? "required" : ""}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
}
function stationOptions() {
  return [
    ["", "Choose station"],
    ...lookups.stations
      .filter((s) => s.status === "A")
      .map((s) => [s.id, s.name]),
  ];
}
let modalSnapshot = "";
function modalValues() {
  const f = $("#modal form");
  return f ? JSON.stringify([...new FormData(f)]) : "";
}
function requestCloseModal() {
  if (biltyDraft) {
    closeBilty();
    return;
  }
  if (
    modalValues() !== modalSnapshot &&
    !confirm(APG.t("Discard the unsaved changes in this form?"))
  )
    return;
  closeModal();
}
function modal(title, subtitle, body, footer = "") {
  recordPrintContext = null;
  let d = $("#modal");
  d.classList.remove("bilty-dialog", "command-dialog", "user-dialog", "delivery-dialog");
  d.innerHTML = `<div class="modal-head"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div><div class="buttons"><button class="icon-btn" data-action="close-modal" aria-label="Close">${icon("close")}</button></div></div><div class="modal-body"><div class="receipt-heading">Azad Pakistan Goods</div>${body}</div>${footer ? `<div class="modal-footer">${footer}</div>` : ""}`;
  applyPermissions(d);
  if (!d.open) d.showModal();
  modalSnapshot = modalValues();
}
let customerAreaMatches=[],customerAreaIndex=-1;
function customerAreaPicker(value,{id="f-area",required=false}={}){return `<div class="field customer-picker customer-area-picker"><label for="${id}">Area${required ? " *" : ""}</label><input id="${id}" name="area" value="${esc(value||'')}" type="text" maxlength="100" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="customer-area-results" autocomplete="off" placeholder="Search or enter an area…"><div id="customer-area-results" class="customer-picker-results" role="listbox" aria-label="Area matches" hidden></div><small>Choose an existing area or enter a new one.</small></div>`;}
function customerAreaSuggestions(){const input=$('.customer-area-picker input[role=combobox]'),list=$('#customer-area-results');if(!input||!list)return;const q=input.value.trim().toLocaleLowerCase(),matches=(lookups.areas||[]).filter(row=>String(row.area||'').toLocaleLowerCase().includes(q));customerAreaMatches=matches.slice(0,7);customerAreaIndex=-1;list.innerHTML=`<div class="picker-caption">${q?'Matching areas':'Choose an area'}<span>${matches.length>7?'First 7 · type to narrow':matches.length+' found'}</span></div>${customerAreaMatches.map((row,index)=>`<button type="button" role="option" aria-selected="false" id="customer-area-option-${index}" data-area-index="${index}"><span class="avatar">${esc(row.area.slice(0,2).toUpperCase())}</span><span><b>${esc(row.area)}</b></span>${icon('chevron')}</button>`).join('')||'<div class="picker-no-results">No matching area. You can enter a new one.</div>'}`;list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');}
function customerAreaHide(){const input=$('.customer-area-picker input[role=combobox]'),list=$('#customer-area-results');if(list)list.hidden=true;if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}customerAreaIndex=-1;}
function customerAreaSelect(index,{focus=true}={}){const row=customerAreaMatches[index],input=$('.customer-area-picker input[role=combobox]');if(!row||!input)return;input.value=row.area;input.dispatchEvent(new Event('input',{bubbles:true}));if(focus)input.focus();customerAreaHide();}
document.addEventListener('focusin',event=>{if(event.target.matches('.customer-area-picker input[role=combobox]'))customerAreaSuggestions();else if(!event.target.closest('.customer-area-picker'))customerAreaHide();});
document.addEventListener('input',event=>{if(event.target.matches('.customer-area-picker input[role=combobox]'))customerAreaSuggestions();});
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.customer-area-picker'))customerAreaHide();});
document.addEventListener('pointerup',event=>{if(event.pointerType!=='touch')return;const option=event.target.closest('#customer-area-results [data-area-index]');if(option){event.preventDefault();customerAreaSelect(Number(option.dataset.areaIndex),{focus:false});}});
document.addEventListener('click',event=>{const option=event.target.closest('#customer-area-results [data-area-index]');if(option){event.preventDefault();customerAreaSelect(Number(option.dataset.areaIndex));}});
document.addEventListener('keydown',event=>{if(!event.target.matches('.customer-area-picker input[role=combobox]'))return;const list=$('#customer-area-results');if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopImmediatePropagation();customerAreaHide();return;}if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();if(list.hidden)customerAreaSuggestions();if(!customerAreaMatches.length)return;customerAreaIndex=(customerAreaIndex+(event.key==='ArrowDown'?1:-1)+customerAreaMatches.length)%customerAreaMatches.length;list.querySelectorAll('[role=option]').forEach((option,index)=>option.setAttribute('aria-selected',String(index===customerAreaIndex)));const selected=$('#customer-area-option-'+customerAreaIndex);event.target.setAttribute('aria-activedescendant',selected.id);selected.scrollIntoView({block:'nearest'});return;}if(event.key==='Enter'&&!list.hidden&&customerAreaIndex>=0){event.preventDefault();event.stopImmediatePropagation();customerAreaSelect(customerAreaIndex);}});
async function customerForm(id) {
  let r = id
    ? await api("customer", null, { id })
    : { group_code: "116", status: "A" };
  modal(
    id ? "Customer details" : "Add a customer",
    id ? esc(r.id) : "Account code will be assigned when you save.",
    `<form id="customer-form"><input type="hidden" name="id" value="${esc(r.id || "")}"><input type="hidden" name="version" value="${r.version || 1}"><div class="form-grid">${field("name", 'Customer / party name <span class="required">*</span>', r.name, "text", 'required maxlength="100"', true)}${selectField(
      "group_code",
      "Customer group",
      [
        ["115", "115 · Godown"],
        ["116", "116 · Customers"],
        ["117", "117 · Customers"],
        ["118", "118 · Customers"],
      ],
      r.group_code,
    )}${selectField(
      "status",
      "Status",
      [
        ["A", "Active"],
        ["I", "Inactive"],
      ],
      r.status,
    )}${field("mobile", "Mobile", r.mobile, "tel")}${field("phone", "Phone", r.phone, "tel")}${customerAreaPicker(r.area)}${field("contact", "Contact person", r.contact)}${field("address", "Address", r.address, "text", "", true)}${field("email", "Email", r.email, "email")}${field("cnic", "CNIC", r.cnic)}<details class="field wide"><summary>Additional contacts & Urdu details</summary><div class="form-grid">${field("mobile2", "Second mobile", r.mobile2, "tel")}${field("phone2", "Second phone", r.phone2, "tel")}${field("urdu_name", "Urdu name", r.urdu_name, "text", 'dir="auto"', true)}${field("urdu_address", "Urdu address", r.urdu_address, "text", 'dir="auto"', true)}</div><small>Older Urdu text may need conversion from the original font.</small></details></div><div class="error" id="form-error" hidden></div><div class="form-actions"><div>${id ? `<button type="button" class="btn" data-action="customer-ledger" data-id="${esc(r.id)}">${icon("report")}View ledger</button>` : ""}</div><div class="buttons">${btn("Cancel", "close-modal")}<button class="btn primary" type="submit">Save customer</button></div></div></form>`,
  );
  if (id) {
    $("#f-group_code").disabled = true;
    $("#customer-form").insertAdjacentHTML(
      "beforeend",
      `<input type="hidden" name="group_code" value="${r.group_code}">`,
    );
    modalSnapshot = modalValues();
  }
  if (!can("customers.manage")) {
    $$("#customer-form input,#customer-form select").forEach(
      (el) => (el.disabled = true),
    );
    $('#customer-form [type="submit"]').hidden = true;
    modalSnapshot = modalValues();
  }
}
let backupMode = "backup", backupKind = "automatic", backupData;
async function backupsPage() {
  if(!isSuper()) backupMode="backup";
  backupData = await api("backup_list");
  const schedule = backupData.schedule, rows = backupData.rows.filter(row=>row.kind === backupKind);
  const tabs = (values, active, action) => `<div class="buttons backup-tabs">${values.map(([value,label])=>`<button class="btn ${active===value ? "primary" : ""}" data-action="${action}" data-value="${value}" aria-pressed="${active===value}">${label}</button>`).join("")}</div>`;
  return head("Backup / Restore", "Private database snapshots, verified before they are offered for restore.") +
    tabs([["backup","Backup"],...(isSuper()?[["restore","Restore"]]:[])],backupMode,"backup-mode") +
    `<div class="note-box" style="margin:18px 0"><strong>Automatic schedule: every day at 12:00 AM Pakistan time</strong><br>${schedule.enabled ? "Scheduler enabled" : "Scheduler setup pending"} · ${esc(schedule.driver)} · Asia/Karachi<br>Last successful check: ${schedule.last_success ? esc(new Date(schedule.last_success).toLocaleString("en-PK",{timeZone:"Asia/Karachi"})) : "Not yet run"}<br>Newest 30 automatic backups are retained. Manual and pre-restore backups are retained separately. GitHub jobs may start after midnight when busy and can pause after 60 days without repository activity. Check the last successful run.${schedule.last_error ? `<p class="error">${esc(schedule.last_error)}</p>` : ""}</div>` +
    tabs([["automatic","Automatic backups"],["manual","Manual backups"]],backupKind,"backup-kind") +
    (backupMode==="backup"&&backupKind==="manual" ? `<div style="margin:18px 0">${btn("Create manual backup","backup",true,"download")}</div>` : "") +
    (backupMode==="restore" ? '<div class="note-box warning" style="margin:18px 0">Restoring replaces the current database with the selected snapshot. A safety backup is created first. All users must sign in again; your current super admin password is retained.</div>' : "") +
    `<section class="panel" style="margin-top:18px"><div class="table-scroll"><table><thead><tr><th>Created · Pakistan time</th><th>Backup</th><th>Size</th><th>Check</th><th></th></tr></thead><tbody>${rows.map(row=>`<tr><td>${esc(row.created_local)}</td><td>${esc(row.id)}<small>${esc(row.reason || row.actor)}</small></td><td>${num((row.size/1048576).toFixed(1))} MB<small>${row.compression==='gzip'?'Compressed · Database size':'Uncompressed'}${row.compression==='gzip'?' '+num((row.database_size/1048576).toFixed(1))+' MB':''}</small></td><td>${tag("Verified","green")}</td><td>${backupMode==="restore"&&isSuper() ? `<button class="btn" data-action="backup-restore" data-id="${esc(row.id)}">Restore</button>` : ""}</td></tr>`).join("")}</tbody></table></div>${!rows.length?empty("No "+backupKind+" backups yet."):""}</section>`;
}
function restoreBackupForm(id) {
  if(!isSuper()) throw Error("Only the super admin can restore backups.");
  const backup=backupData.rows.find(row=>row.id===id);if(!backup)throw Error("Backup unavailable. Refresh the list.");
  modal("Restore backup",backup.created_local,`<form id="backup-restore-form"><input type="hidden" name="backup_id" value="${esc(id)}"><div class="note-box warning">Current database records will be replaced with this snapshot. A manual safety backup will be created first. All users will be signed out. Your current super admin password stays valid.</div><div class="form-grid" style="margin-top:18px">${field("password","Current super admin password","","password",'required autocomplete="current-password"',true)}${field("confirmation","Type RESTORE to confirm","","text",'required pattern="RESTORE" autocomplete="off"',true)}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel","close-modal")}<button class="btn primary" type="submit">Restore selected backup</button></div></form>`);
}
async function pendingDeliveries() {
  const data=await api('pending_deliveries',null,{page:state.page});listData=data;
  return head('Pending delivery goods',isSuper()?'Review, correct and approve submitted deliveries.':'Your submitted deliveries appear here until the super admin approves them.',btn('Refresh','refresh',false,'refresh'))+
    `<section class="panel"><div class="table-scroll"><table><thead><tr><th>Submission</th><th>Submitted by</th><th>Date</th><th>Receiver</th><th>Bilties</th><th>Cash recorded</th><th></th></tr></thead><tbody>${data.rows.map(row=>`<tr><td>PENDING-DL-${row.id}<small>${esc(row.submitted_at)}</small></td><td>${esc(row.submitted_name)}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.receiver)}</td><td>${num(row.item_count)}</td><td>${cash(row.cash)}</td><td>${isSuper()?`<button class="btn primary" data-action="review-pending-delivery" data-id="${row.id}">Review & update</button> <button class="btn" data-action="discard-pending-delivery" data-id="${row.id}">Discard entry</button>`:tag('Awaiting approval','orange')}</td></tr>`).join('')}</tbody></table></div>${data.rows.length?'':empty('No delivery goods awaiting approval.')}${pagination(data)}</section>`;
}
async function reviewPendingDelivery(id) {
  const submission=await api('delivery_submission',null,{id});
  const p=submission.payload, proposed=new Map(p.items.map(row=>[Number(row.id),row]));
  const proposedCash=new Map((p.walkin_cash?.items||p.items).map(row=>[Number(row.id),row]));
  const hasCash=!!p.walkin_cash||[...proposedCash.values()].some(row=>Number(row.bilty_received||0)||Number(row.service_received||0));
  const cashAccounts=lookups.cash_accounts||[];
  const moneyField=(name,label,value)=>field(name,label,value,'number','min="0" step="0.01" inputmode="decimal"');
  modal('Review delivery goods · PENDING-DL-'+submission.id,submission.submitted_name,
    `<form id="pending-delivery-review-form"><div class="form-grid">${field('dated','Delivery date',p.dated,'date','required max="'+today()+'"')}${field('receiver','Receiver name',p.receiver,'text','required maxlength="100"')}${field('mobile','Mobile',p.mobile||'')}${field('cnic','CNIC',p.cnic||'')}${field('remarks','Remarks',p.remarks||'','text','maxlength="500"',true)}${hasCash?selectField('cash_account_id','Cash / bank account',cashAccounts.map(a=>[a.id,a.name]),p.walkin_cash?.cash_account_id||p.cash_account_id||cashAccounts[0]?.id,true):''}</div>
    ${submission.items.map(row=>{const line=proposed.get(Number(row.id)),payment=proposedCash.get(Number(row.id))||{};return `<section class="bilty-card"><h3>Bilty ${esc(row.bilty)}</h3><p>${esc(row.customer||'—')} · ${esc(row.station||'—')} · ${cash(row.total)}</p><div class="form-grid">${moneyField('loading_'+row.id,'Loading (Rs)',line.loading??amount(row.loading))}${moneyField('suzuki_'+row.id,'Suzuki (Rs)',line.suzuki??amount(row.suzuki))}${moneyField('discount_'+row.id,'Discount (Rs)',line.discount||'0')}${hasCash?moneyField('bilty_received_'+row.id,'Bilty received (Rs)',payment.bilty_received||'0')+moneyField('service_received_'+row.id,'Service received (Rs)',payment.service_received||'0'):''}</div></section>`;}).join('')}
    <div id="form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Update entry</button></div></form>`);
  $('#pending-delivery-review-form').submission={...submission,hasCash,requestKey:crypto.randomUUID()};
}

async function pendingIncoming() {
  const data = await api("pending_incoming", null, { page: state.page });
  listData = data;
  return head("Pending incoming goods", isSuper() ? "Review, correct and approve submitted arrivals." : "Your submitted entries appear here until the super admin approves them.") + `<section class="panel"><div class="table-scroll"><table><thead><tr><th>Submission</th><th>Submitted by</th><th>Arrival / station</th><th>Truck</th><th>Bilties</th><th></th></tr></thead><tbody>${data.rows.map(row=>`<tr><td>PENDING-${row.id}<small>${esc(row.submitted_at)}</small></td><td>${esc(row.submitted_name)}</td><td>${fmtdate(row.dated)}<small>${esc(row.station)}</small></td><td>${esc(row.truck)}</td><td>${num(row.item_count)}</td><td>${isSuper() ? `<button class="btn primary" data-action="review-incoming" data-id="${row.id}">Review & approve</button> <button class="btn" data-action="discard-incoming" data-id="${row.id}">Discard entry</button>` : tag("Awaiting approval", "orange")}</td></tr>`).join("")}</tbody></table></div>${!data.rows.length ? empty("No incoming goods awaiting approval.") : ""}${pagination(data)}</section>`;
}
async function reviewIncoming(id) {
  if (!isSuper()) throw Error("Only the super admin can approve incoming goods.");
  const submission = await api("incoming_submission", null, {id});
  const payload = submission.payload;
  currentForm = {pendingId: submission.id, pendingVersion:submission.version,updatePending:state.view==='approvals', submittedName: submission.submitted_name, kind: "incoming", step: 0, header: {...payload}, items: payload.items.map(row=>({...blankItem(),...row}))};
  delete currentForm.header.items;
  shipmentForm();
}
function detailCells(data) {
  return `<div class="detail-grid">${data.map(([k, v]) => `<div class="detail-cell"><span>${k}</span><b>${esc(v || "—")}</b></div>`).join("")}</div>`;
}
function shipmentBreakdown(items, kind, header, draft = false) {
  const cents = (value) => draft ? Math.round(Number(value || 0) * 100) : Number(value || 0);
  const sum = (key) => items.reduce((n, i) => n + cents(i[key]), 0);
  const booking = kind === "booking";
  const fields = booking
    ? [["rent", "Rent total"], ["loading", "Loading total"], ["bilty_amount", "Bilty charges total"], ["local_charge", "Local charges total"]]
    : [["bilty_amount", "Bilty charges total"], ["godown", "Godown charges total"], ["loading", "Loading total"], ["suzuki", "Suzuki total"]];
  const total = booking ? sum("rent") + sum("loading") + sum("bilty_amount") + sum("local_charge") : sum("bilty_amount") + sum("godown");
  const services = booking ? 0 : sum("loading") + sum("suzuki");
  let metrics = [
    ["Bilties", num(items.length)],
    ["Total quantity", num(items.reduce((n, i) => n + Number(i.qty || 0), 0))],
    ...fields.map(([key, label]) => [label, cash(sum(key))]),
    [booking ? "Bilties total" : "Godown charges + Bilty charges", cash(total)],
    ["All charges total", cash(total + services)],
    [booking ? "Advance total" : "Bilty advance total", cash(sum("advance"))],
    ...(!booking ? [["Loading / Suzuki advance total", cash(sum("service_advance"))]] : []),
    ["Charges less advance", cash(total + services - sum("advance") - (booking ? 0 : sum("service_advance")))],
    [booking ? "Truck rent / amount" : "Truck delivery / amount", cash(cents(header.truck_amount))],
    ...(!booking ? [["Labour Bonus", cash(cents(header.labour_bonus))], ["Munshi Bonus", cash(cents(header.munshi_bonus))]] : []),
    ...(booking ? [["Commission", cash(cents(header.commission))]] : [["Truck rent", cash(total - cents(header.truck_amount) - cents(header.labour_bonus) - cents(header.munshi_bonus) - sum("advance"))]]),
  ];
  if (isOperations() && !booking) metrics = metrics.filter(([label])=>label!=="Godown charges total");
  return `<section class="shipment-breakdown"><h2>Shipment totals & goods</h2>${detailCells(metrics)}<p class="note">${booking ? "Bilties total includes rent, loading, bilty and local charges." : "Godown charges + Bilty charges combines those two charges. All charges also includes loading and Suzuki. Truck rent = bilty and godown charges minus truck delivery, labour bonus, munshi bonus and bilty advance."} ${booking ? "Truck amount and commission are" : "Truck delivery amount and bonuses are"} shown separately. These figures are charges, not cash collected.</p></section>`;
}
function shipmentDetailTable(items, kind, draft = false) {
  const cents = (value) => draft ? Math.round(Number(value || 0) * 100) : Number(value || 0);
  let fields = kind === "booking" ? [["rent", "Rent"], ["loading", "Loading"], ["bilty_amount", "Bilty charges"], ["local_charge", "Local"]] : [["bilty_amount", "Bilty charges"], ["godown", "Godown"], ["loading", "Loading"], ["suzuki", "Suzuki"]];
  return `<div class="table-scroll shipment-detail-desktop"><table class="shipment-detail-table"><thead><tr><th>Bilty / customer</th><th>Qty</th><th>Goods type / description</th>${fields.map(([, label]) => `<th class="number">${label}</th>`).join("")}<th class="number">Bilty total</th><th class="number">Advance</th>${draft ? "" : "<th>Status</th>"}</tr></thead><tbody>${items.map(i => `<tr><td><strong>${esc(i.bilty)}</strong><small>${esc(i.customer || lookups.accounts.find(a => a.id === i.account_id)?.name || i.party_from || "—")}</small>${i.party_to ? `<small>To ${esc(i.party_to)}</small>` : ""}</td><td>${num(i.qty)}</td><td><strong>${esc(goodsTypeLabel(i)||i.detail||"—")}</strong>${i.detail && goodsTypeLabel(i) && i.detail!==goodsTypeLabel(i)?`<small>${esc(i.detail)}</small>`:""}${i.remarks ? `<small>${esc(i.remarks)}</small>` : ""}</td>${fields.map(([key]) => `<td class="number">${cash(cents(i[key]))}</td>`).join("")}<td class="number">${goodsCash(draft ? itemTotal(i) : i.total, kind)}</td><td class="number">${cash(cents(i.advance))}</td>${draft ? "" : `<td>${tag(i.status, i.status === "pending" ? "orange" : "green")}</td>`}</tr>`).join("")}</tbody></table></div><div class="shipment-detail-cards">${items.map(i=>`<article class="shipment-detail-card"><div class="shipment-detail-card-head"><div><span>Bilty</span><strong>${esc(i.bilty)}</strong></div>${draft?'':tag(i.status,i.status==='pending'?'orange':'green')}</div><div class="shipment-detail-customer">${esc(i.customer || lookups.accounts.find(a=>a.id===i.account_id)?.name || i.party_from || '—')}${i.party_to?`<small>To ${esc(i.party_to)}</small>`:''}</div><div class="shipment-detail-card-facts"><div><span>Quantity</span><strong>${num(i.qty)}</strong></div><div><span>Goods type / description</span><strong>${esc(goodsTypeLabel(i)||i.detail||'—')}</strong>${i.detail&&goodsTypeLabel(i)&&i.detail!==goodsTypeLabel(i)?`<small>${esc(i.detail)}</small>`:''}${i.remarks?`<small>${esc(i.remarks)}</small>`:''}</div>${fields.map(([key,label])=>`<div><span>${esc(label)}</span><strong>${cash(cents(i[key]))}</strong></div>`).join('')}<div><span>Bilty total</span><strong>${goodsCash(draft?itemTotal(i):i.total,kind)}</strong></div><div><span>Advance</span><strong>${cash(cents(i.advance))}</strong></div></div></article>`).join('')}</div>`;
}
async function showShipment(id) {
  let s = await api("shipment", null, { id });
  modal(
    (s.kind === "incoming" ? "Incoming goods" : "Booking") +
      " · " +
      esc(s.reference),
    fmtdate(s.dated) + (s.legacy_id ? " · Original record" : ""),
    detailCells([
      ["Station", s.station],
      ["Truck", s.truck],
      ["Driver", s.driver],
      ["Challan", s.challan],
      ["Driver mobile", s.driver_mobile],
      ["Remarks", s.remarks],
    ]) +
      shipmentBreakdown(s.items, s.kind, s) +
      `<hr class="divider"><h2 style="margin-bottom:18px">Bilties (${s.items.length})</h2>` + shipmentDetailTable(s.items, s.kind) + (s.kind === "incoming" ? goodsAnalyticsSection(s.items) : ""),
    (can(s.kind + ".edit") && !(isOperations() && s.kind === "incoming") ? `<button class="btn primary" data-action="edit-shipment" data-id="${s.id}">${icon("edit")}Edit entry</button>` : "") +
    btn("Print sheet", "print-dialog", false, "print") +
      btn("Close", "close-modal"),
  );
  recordPrintContext = { kind: "shipment", data: structuredClone(s) };
}
function showBilty(id) {
  let i = listData.rows.find((r) => String(r.id) === String(id));
  if (!i) return;
  modal(
    "Bilty " + esc(i.bilty),
    (i.kind === "booking" ? "Booking " : "Arrival ") +
      esc(i.reference) +
      " · " +
      fmtdate(i.dated),
    detailCells([
      ["Customer", i.customer],
      ["Party from", i.party_from],
      ["Party to", i.party_to],
      ["Station", i.station],
      ["Contact", i.contact],
      ["Quantity", String(i.qty ?? "")],
      ["Goods category", goodsCategoryLabel(i)],
      ["Subcategory / custom type", goodsTypeLabel(i)||"—"],
      ["Goods detail", i.detail],
      ["City", i.city],
      ["Status", i.status],
      ["Bilty amount", cash(i.bilty_amount)],
      ["Godown charges", cash(i.godown)],
      ["Loading", cash(i.loading)],
      ["Suzuki kiraya", cash(i.suzuki)],
      ["Rent", cash(i.rent)],
      ["Local charges", cash(i.local_charge)],
      ["Bilty total", goodsCash(i.total,i.kind)],
      ["Advance", cash(i.advance)],
      ...(i.kind === "incoming" ? [["Loading / Suzuki advance", cash(i.service_advance)]] : []),
      ["Remarks", i.remarks],
    ]),
    btn("Print bilty", "print-dialog", false, "print") +
      btn("Close", "close-modal"),
  );
  recordPrintContext = { kind: "bilty", data: structuredClone(i) };
}
async function showDelivery(id) {
  let d = await api("delivery", null, { id });
  modal(
    "Delivery · " + esc(d.reference),
    fmtdate(d.dated),
    detailCells([
      ["Delivery type", d.delivery_mode==='walkin'?'Walk-in delivery':'Standard delivery'],
      ["Receiver", d.receiver],
      ["Mobile", d.mobile],
      ["CNIC", d.cnic],
      ["Remarks", d.remarks],
    ]) +
      `<hr class="divider"><div class="table-scroll"><table><thead><tr><th>Bilty</th><th>Customer / party</th><th class="number">Discount</th><th class="number">Bilty cash</th><th class="number">Service cash</th></tr></thead><tbody>${d.items.map((i) => `<tr><td>${esc(i.bilty)}</td><td>${esc(i.customer || "—")}<small>Party to: ${esc(i.party_to || "—")}</small></td><td class="number">${cash(i.discount)}</td><td class="number">${cash(i.bilty_received)}</td><td class="number">${cash(i.service_received)}</td></tr>`).join("")}</tbody></table></div><div class="summary-total"><span>Total cash recorded</span><b>${cash(d.items.reduce((s, i) => s + i.bilty_received + i.service_received, 0))}</b></div>${d.cash_summary ? `<section class="shipment-breakdown">${deliveryFacts([["Cash status",cashStatus(d.cash_summary.status)],["Amount due",cash(d.cash_summary.due)],["Customer balance",cash(d.cash_summary.outstanding)],["Customer credit",cash(d.cash_summary.credit)]])}</section>` : ""}`,
    (can("deliveries.edit") ? `<button class="btn primary" data-action="edit-delivery" data-id="${d.id}">${icon("edit")}Edit delivery</button>` : "") +
    ((isSuper() || isOperations() && can("deliveries.create")) && d.cash_workflow ? `<button class="btn primary" data-action="receive-delivery-cash" data-id="${d.id}">Open / collect</button>` : "") +
    btn("Print receipt", "print-dialog", false, "print") +
      btn("Close", "close-modal"),
  );
  recordPrintContext = { kind: "delivery", data: structuredClone(d) };
}
function blankItem() {
  return {
    account_id: "",
    bilty: "",
    party_from: "",
    party_to: "",
    city: "",
    contact: "",
    qty: "1",
    detail: "",
    goods_category_id: "",
    goods_subcategory_id: "",
    goods_custom: "",
    goods_type: "",
    bilty_amount: "0",
    godown: "0",
    loading: "0",
    suzuki: "0",
    rent: "0",
    local_charge: "0",
    advance: "0",
    service_advance: "0",
    remarks: "",
  };
}
function newShipment(kind) {
  currentForm = {
    kind,
    step: 0,
    header: {
      dated: today(),
      station_id: "",
      truck: "",
      driver: "",
      truck_amount: "0",
      commission: "0",
      labour_bonus: "0",
      munshi_bonus: "0",
    },
    items: [],
  };
  shipmentForm();
  if(kind==="incoming"){
    const station=$("#shipment-form [name=station_id]");
    station.focus();
    station.dispatchEvent(new CustomEvent("apg-open-dropdown",{bubbles:true}));
  }
}
async function editShipment(id) {
  const s = await api("shipment", null, { id });
  if (!can(s.kind + ".edit") || (isOperations() && s.kind === "incoming")) throw Error("You do not have permission to edit this entry.");
  const header = { ...s };
  delete header.items;
  for (const key of ["truck_amount", "commission", "labour_bonus", "munshi_bonus"]) header[key] = amount(s[key]);
  const items = s.items.map(row => {
    const item = { ...blankItem(), ...row };
    for (const key of ["bilty_amount", "godown", "loading", "suzuki", "rent", "local_charge", "advance", "service_advance"]) item[key] = amount(row[key]);
    return item;
  });
  closeModal();
  currentForm = { id: s.id, version: s.version, kind: s.kind, step: 0, header, items };
  shipmentForm();
}
function itemTotal(i, kind = currentForm.kind) {
  const cents = (v) => Math.round(Number(v || 0) * 100);
  return kind === "incoming"
    ? cents(i.bilty_amount) + cents(i.godown)
    : cents(i.rent) +
        cents(i.loading) +
        cents(i.bilty_amount) +
        cents(i.local_charge);
}
function captureShipment() {
  if (!currentForm || currentForm.step !== 0) return;
  let form = $("#shipment-form");
  if (form)
    Object.assign(currentForm.header, Object.fromEntries(new FormData(form)));
}
function shipmentAmountWarnings() {
  const warnings = currentForm.items.filter(item => Math.round(Number(item.advance || 0) * 100) > itemTotal(item));
  return warnings.length ? `<div class="note-box warning" role="status" style="margin-bottom:18px">${warnings.map(item => `Bilty ${esc(item.bilty)}: advance is greater than its bilty total.`).join("<br>")}<br>You can continue and save these amounts.</div>` : "";
}
function shipmentTruckBalance(form) {
  if (!form.items.length) return '—';
  return cash(form.items.reduce((sum,item)=>sum+itemTotal(item,"incoming")-Math.round(Number(item.advance||0)*100),0)-["truck_amount","labour_bonus","munshi_bonus"].reduce((sum,key)=>sum+Math.round(Number(form.header[key]||0)*100),0));
}
function shipmentSidebarTotal(form) {
  return form.kind === "booking"
    ? goodsCash(form.items.reduce((sum, item) => sum + itemTotal(item, form.kind), 0), form.kind)
    : cash(Math.round(Number(form.header.truck_amount || 0) * 100));
}
function shipmentForm() {
  let f = currentForm,
    h = f.header,
    booking = f.kind === "booking";
  $("#main").innerHTML =
    head(
      f.pendingId ? (f.updatePending ? "Update incoming goods" : "Approve incoming goods") : f.id ? "Edit " + (booking ? "booking" : "incoming goods") : booking ? "New booking" : "Record incoming goods",
      "A few clear steps. One place for all the details.",
      btn("Cancel", "cancel-shipment"),
    ) +
    `${f.pendingId ? `<div class="note-box warning" style="margin-bottom:20px">Submitted by ${esc(f.submittedName)}. ${f.updatePending ? "Review and update the details before approving from the Approvals page." : "Review and correct the details before approving this arrival."}</div>` : ""}${isOperations() && !booking ? `<div class="note-box" style="margin-bottom:20px">Review and submit for super admin approval. The arrival will enter the main system after approval.</div>` : ""}${f.id ? `<div class="note-box warning" style="margin-bottom:20px">Editing ${esc(h.reference)}. Changes are recorded in the revision history. Bilties stay linked to their deliveries. Customer corrections move their linked balances and preserve recorded payments.</div>` : ""}<div class="steps">${["Shipment details", "Add bilties", isOperations() && !booking ? "Review & submit" : "Review & save"].map((s, i) => `${i ? '<span class="step-line"></span>' : ""}<div class="step ${f.step >= i ? "active" : ""}"><span>${f.step > i ? "✓" : i + 1}</span>${s}</div>`).join("")}</div><form id="shipment-form"><div class="form-layout${f.id && !booking ? " shipment-edit-layout" : ""}"><section class="panel"><div class="panel-head"><div><h2>${["Where are the goods coming from?", "Add the goods in this shipment", "Everything look right?"][f.step]}</h2><p>${["Enter the date, station and transport details.", "All bilties in one list. Add a bilty, or select a row to edit it.", "Review the details below before saving."][f.step]}</p></div></div><div class="panel-body">${f.step > 0 ? shipmentAmountWarnings() : ""}${
      f.step === 0
        ? `<div class="form-grid">${field("dated", 'Date <span class="required">*</span>', h.dated, "date", "required")}${selectField("station_id", booking ? "Destination station *" : "Origin station *", stationOptions(), h.station_id, true)}${field("truck", 'Truck number <span class="required">*</span>', h.truck, "text", 'required placeholder="e.g. ABC-123" maxlength="30"')}${field("challan", "Challan number", h.challan)}${field("driver", "Driver name", h.driver)}${field("driver_mobile", "Driver mobile", h.driver_mobile, "tel")}${field("driver_cnic", "Driver CNIC", h.driver_cnic)}${field("truck_amount", booking ? "Truck rent / amount (Rs)" : "Truck delivery / amount (Rs)", h.truck_amount, "number", 'min="0" step="0.01"')}${!booking ? field("labour_bonus", "Labour Bonus (Rs)", h.labour_bonus || "0", "number", 'min="0" step="0.01"') + field("munshi_bonus", "Munshi Bonus (Rs)", h.munshi_bonus || "0", "number", 'min="0" step="0.01"') : ""}${booking ? field("commission", "Commission amount (Rs)", h.commission, "number", 'min="0" step="0.01"') : ""}${field("remarks", "Remarks", h.remarks, "text", 'maxlength="500"', true)}</div>`
        : f.step === 1
          ? draftBiltyList()
          : detailCells([
              ["Type", booking ? "Booking" : "Incoming"],
              ["Date", fmtdate(h.dated)],
              [
                "Station",
                lookups.stations.find(
                  (s) => String(s.id) === String(h.station_id),
                )?.name,
              ],
              ["Truck", h.truck],
              ["Driver", h.driver],
              ["Challan", h.challan],
            ]) +
            shipmentBreakdown(f.items, f.kind, h, true) +
            shipmentDetailTable(f.items, f.kind, true) + (!booking ? goodsAnalyticsSection(f.items) : "") +
            `<div class="note-box" style="margin-top:20px">${isOperations() && !booking ? "Submitting sends this entry to Pending incoming goods. It will appear in goods and delivery searches only after super admin approval." : "Saving records the shipment and its bilties. It does not automatically post an accounting voucher."}</div>`
    }<div id="form-error" class="error" hidden></div></div></section><aside><section class="panel sticky"><div class="panel-head"><h2>Shipment summary</h2>${icon("box")}</div><div class="panel-body"><div class="summary-row"><span>Type</span><strong>${booking ? "Booking" : "Incoming"}</strong></div><div class="summary-row"><span>Bilties</span><strong id="sum-bilties">${f.items.length}</strong></div><div class="summary-row"><span>Quantity</span><strong id="sum-qty">${num(f.items.reduce((s, i) => s + Number(i.qty || 0), 0))}</strong></div><div class="summary-row"><span>Advance recorded</span><strong id="sum-advance">${cash(f.items.reduce((s, i) => s + Math.round(Number(i.advance || 0) * 100), 0))}</strong></div><div class="summary-total"><span>${booking ? "Bilty totals" : "Truck delivery / amount"}</span><b id="sum-total">${shipmentSidebarTotal(f)}</b></div>${!booking ? `<div class="summary-row"><span>Truck rent balance</span><strong id="sum-truck-balance">${shipmentTruckBalance(f)}</strong></div>` : ""}<p class="note" style="margin-top:22px">${booking ? "Bilty total = rent + loading + bilty amount + local charges. Truck rent and commission remain separate." : "Truck delivery amount entered in shipment details. Bilty and godown charges are not included."}</p></div></section></aside></div><div class="form-actions">${f.step ? btn("Back", "shipment-back") : btn("Cancel", "cancel-shipment")}<button class="btn primary" type="submit">${f.step === 2 ? (f.pendingId ? (f.updatePending ? "Update entry" : "Approve & save incoming goods") : isOperations() && !booking ? "Submit for approval" : "Save " + (booking ? "booking" : "incoming goods")) : "Continue"} ${icon(f.step === 2 ? "check" : "arrow")}</button></div></form>`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function draftBiltyList() {
  let items = currentForm.items;
  return `<div class="bilty-list-tools"><div><b>${items.length} ${items.length === 1 ? "bilty" : "bilties"}</b><p>Added to this shipment. Save the shipment after reviewing.</p></div>${btn("Add bilty", "add-bilty", true, "plus")}</div>${items.length ? `<div class="table-scroll draft-bilties"><table><thead><tr><th>#</th><th>Bilty / customer</th><th>Party to</th><th class="number">Qty</th><th class="number">Total</th><th class="number">Advance</th><th>Actions</th></tr></thead><tbody>${items.map((i, n) => `<tr><td>${String(n + 1).padStart(2, "0")}</td><td><button type="button" class="link" data-action="edit-bilty" data-index="${n}">${esc(i.bilty)}</button><small>${esc(lookups.accounts.find((a) => a.id === i.account_id)?.name || i.account_id)}</small></td><td><strong>${esc(i.party_to)}</strong><small>${esc(goodsTypeLabel(i)||i.detail||"")}</small>${i.detail && goodsTypeLabel(i) && i.detail!==goodsTypeLabel(i)?`<small>${esc(i.detail)}</small>`:""}</td><td class="number">${num(i.qty)}</td><td class="number">${goodsCash(itemTotal(i), currentForm.kind)}</td><td class="number">${cash(Math.round(Number(i.advance || 0) * 100))}</td><td><div class="buttons"><button type="button" class="icon-btn" data-action="edit-bilty" data-index="${n}" aria-label="Edit bilty ${esc(i.bilty)}">${icon("edit")}</button><button type="button" class="icon-btn" data-action="remove-bilty" data-index="${n}" aria-label="Remove bilty ${esc(i.bilty)}">${icon("close")}</button></div></td></tr>`).join("")}</tbody><tfoot><tr><td colspan="3">Shipment totals</td><td class="number">${num(items.reduce((n, i) => n + Number(i.qty), 0))}</td><td class="number">${goodsCash(items.reduce((n, i) => n + itemTotal(i), 0), currentForm.kind)}</td><td class="number">${cash(items.reduce((n, i) => n + Math.round(Number(i.advance || 0) * 100), 0))}</td><td></td></tr></tfoot></table></div>` : `<div class="bilty-list-empty"><span class="metric-icon">${icon("box")}</span><h3>No bilties added yet</h3><p>Add your first bilty. Each one will appear as a row in this list.</p>${btn("Add your first bilty", "add-bilty", true, "plus")}</div>`}`;
}
let biltyDraft = null,
  pickerIndex = -1,
  pickerMatches = [];
function openBilty(index = null) {
  if (!currentForm || currentForm.step !== 1) return;
  if (index === null && currentForm.items.length >= 100)
    return toast("A shipment can contain up to 100 bilties.");
  const item = index === null ? blankItem() : { ...currentForm.items[index] };
  biltyDraft = { index, initial: JSON.stringify(item) };
  const customer = lookups.accounts.find((a) => a.id === item.account_id);
  const booking = currentForm.kind === "booking";
  const f = (key, label, type = "text", extra = "", wide = false) =>
    field(key, label, item[key], type, extra, wide);
  modal(
    index === null ? "Add a bilty" : "Edit bilty " + esc(item.bilty),
    "Choose a customer, enter the goods, then save to your shipment list.",
    `<form id="bilty-form"><div class="bilty-dialog-content"><div class="bilty-main-fields"><div class="bilty-section-title"><span>01</span><h3>Customer & goods</h3></div><div class="field customer-picker"><label for="bilty-customer-search">Customer <span class="required">*</span></label><input id="bilty-customer-search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="bilty-customer-results" autocomplete="off" placeholder="Search by name, account code or phone…" value="${esc(customer?.name || "")}" required><input type="hidden" name="account_id" value="${esc(item.account_id)}"><div id="bilty-customer-results" class="customer-picker-results" role="listbox" aria-label="Customer matches" hidden></div><small id="bilty-customer-hint">${customer ? esc(customer.id) + " · Customer selected" : "Start typing, then choose a customer from the results."}</small></div><div id="quick-customer-form" class="quick-customer-form" hidden></div><div class="form-grid" style="margin-top:20px">${f("bilty", 'Bilty number <span class="required">*</span>', "text", 'required maxlength="40" placeholder="e.g. 10234"')}${f("qty", 'Quantity <span class="required">*</span>', "number", 'required min="1" max="999999" step="1"')}${!booking ? goodsPicker(item) : ""}${f("party_from", "Party from", "text", 'maxlength="100" placeholder="Sender’s name"')}${f("party_to", "Party to", "text", 'maxlength="100" placeholder="Receiver / party name"')}${f("contact", "Contact number", "tel", 'maxlength="40"')}${f("city", "City", "text", 'maxlength="80"')}${f("detail", "Goods description", "text", 'maxlength="250" placeholder="e.g. cartons, bags, spare parts"', true)}</div><details class="bilty-remarks" ${item.remarks ? "open" : ""}><summary>Remarks (optional)</summary><div class="form-grid">${f("remarks", "Remarks", "text", 'maxlength="250"', true)}</div></details></div><aside class="bilty-charge-panel"><div class="bilty-section-title"><span>02</span><h3>Charges & advance</h3></div><div class="bilty-currency">All amounts in Pakistani rupees (Rs)</div><div class="form-grid">${(booking ? ["rent", "loading", "bilty_amount", "local_charge", "advance"] : ["bilty_amount", "godown", "loading", "suzuki", "advance", "service_advance"]).map((k) => f(k, { rent: "Rent", loading: "Loading", bilty_amount: "Bilty amount", local_charge: "Local charges", godown: "Godown charges", advance: "Bilty advance", service_advance: "Loading / Suzuki advance", suzuki: "Suzuki kiraya" }[k] + " (Rs)", "number", 'required min="0" max="9999999999.99" step="0.01"')).join("")}</div><div class="bilty-amount-summary"><div><span>Bilty total</span><strong id="bilty-live-total"></strong></div><div><span>After advance</span><b id="bilty-live-remaining"></b></div></div><p class="note">${booking ? "Total = rent + loading + bilty amount + local charges." : "Total = bilty amount + godown charges. Loading and Suzuki are separate."}</p></aside></div><div class="bilty-popup-footer"><div id="bilty-warning" class="note-box warning" role="status" hidden></div><div class="error" id="form-error" role="alert" hidden></div><div class="bilty-popup-actions"><span class="bilty-draft-note">${icon("info")} Saved to the list until you save the shipment.</span><div class="buttons"><button class="btn" type="submit" name="bilty_action" value="another">Save & add another ${icon("plus")}</button><button class="btn primary" type="submit" name="bilty_action" value="save">${icon("check")}Save bilty</button>${btn("Cancel", "cancel-bilty")}</div></div></div></form>`,
  );
  $("#modal").classList.add("bilty-dialog");
  updateGoodsOptions();
  updateBiltyTotals();
  $("#bilty-customer-search").focus();
}
function readBiltyDraft() {
  const form = $("#bilty-form");
  if (!form) return null;
  const data = Object.fromEntries(new FormData(form));
  const item = blankItem();
  if (biltyDraft?.index !== null && biltyDraft?.index !== undefined) item.id = currentForm.items[biltyDraft.index].id;
  for (const k of Object.keys(item))
    if (k in data) item[k] = String(data[k]).trim();
  if(!form.elements.namedItem("goods_type") && biltyDraft?.index !== null && biltyDraft?.index !== undefined){const previous=currentForm.items[biltyDraft.index];for(const key of ["goods_category_id","goods_subcategory_id","goods_custom","goods_type"])item[key]=previous[key]??"";}
  if(form.elements.namedItem("goods_type")){
    const other=$(".goods-search-picker",form)?.dataset.mode==='other';
    if(other){item.goods_subcategory_id="";item.goods_custom=String(data.goods_custom||"").trim();item.goods_type=item.goods_custom;}
    else {item.goods_custom="";}
    if(!item.detail)item.detail=item.goods_type;
  }
  return item;
}
function updateBiltyTotals() {
  let i = readBiltyDraft();
  if (!i) return;
  let total = itemTotal(i),
    advance = Math.round(Number(i.advance || 0) * 100);
  const warning = $("#bilty-warning");
  const serviceAdvance = Math.round(Number(i.service_advance || 0) * 100);
  const serviceTotal = Math.round((Number(i.loading || 0) + Number(i.suzuki || 0)) * 100);
  const warnings = [];
  if (advance > total) warnings.push("Bilty advance is greater than the bilty total.");
  if (currentForm.kind === "incoming" && serviceAdvance > serviceTotal) warnings.push("Loading / Suzuki advance is greater than the service charges.");
  warning.hidden = !warnings.length;
  warning.textContent = warnings.join(" ") + (warnings.length ? " You can still save these amounts." : "");
  $("#bilty-live-total").textContent = goodsCash(total, currentForm.kind);
  $("#bilty-live-remaining").textContent = goodsCash(total - advance, currentForm.kind);
  $("#bilty-live-remaining").classList.toggle(
    "invalid-amount",
    advance > total,
  );
}
function customerSuggestions() {
  const input = $("#bilty-customer-search");
  if (!input) return;
  const q = input.value.trim().toLowerCase();
  const all = lookups.accounts.filter(
    (a) =>
      a.customer &&
      a.status === "A" &&
      (!q ||
        [a.name, a.id, a.mobile, a.phone, a.address, a.area].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(q),
        )),
  );
  pickerMatches = all.slice(0, 7);
  pickerIndex = -1;
  const list = $("#bilty-customer-results");
  const canCreate = q && currentForm?.kind === 'incoming' && can('incoming.create');
  const matches = pickerMatches.map((a, n) => `<button type="button" role="option" aria-selected="false" id="customer-result-${n}" data-action="select-bilty-customer" data-id="${esc(a.id)}"><span class="avatar">${esc(a.name.slice(0, 2).toUpperCase())}</span><span><b>${esc(a.name)}</b><small>${esc(a.id)}${Number(a.temporary) ? " · Temporary customer" : ""}${a.mobile || a.phone ? " · " + esc(a.mobile || a.phone) : ""}</small></span>${icon("chevron")}</button>`).join("");
  const emptyMessage = canCreate ? `<div class="picker-no-results">No customer found for “${esc(input.value.trim())}”.</div>` : '<div class="picker-no-results">No customers found. Try a name or account code.</div>';
  const createActions = canCreate ? '<div class="quick-customer-actions"><span class="note">An unselected name will be saved as a temporary customer.</span><button type="button" data-quick-customer="full">Add as a new customer</button></div>' : '';
  list.innerHTML = `<div class="picker-caption">${q ? "Matching customers" : "Choose a customer"}<span>${all.length > 7 ? "First 7 · type to narrow" : all.length + " found"}</span></div>${matches || emptyMessage}${createActions}`;
  list.hidden = false;
  input.setAttribute("aria-expanded", "true");
  input.removeAttribute("aria-activedescendant");
}
function hideCustomerSuggestions() {
  const input = $("#bilty-customer-search"),
    list = $("#bilty-customer-results");
  if (list) list.hidden = true;
  if (input) {
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  pickerIndex = -1;
}
function selectBiltyCustomer(id) {
  const a = lookups.accounts.find(
    (a) => a.id === id && a.customer && a.status === "A",
  );
  if (!a) return;
  $("#bilty-customer-search").value = a.name;
  $('#bilty-form [name="account_id"]').value = a.id;
  $("#bilty-customer-hint").textContent = a.id + (Number(a.temporary) ? " · Temporary customer selected" : " · Customer selected");
  hideCustomerSuggestions();
  $("#bilty-customer-search").focus();
  hideCustomerSuggestions();
}
function closeBilty() {
  if (!biltyDraft) {
    closeModal();
    return;
  }
  const item = readBiltyDraft();
  if (
    item &&
    JSON.stringify(item) !== biltyDraft.initial &&
    !confirm(APG.t("Discard the unsaved changes to this bilty?"))
  )
    return;
  biltyDraft = null;
  closeModal();
}
async function saveBilty(mode) {
  let i = readBiltyDraft();
  if (!i || !biltyDraft || !currentForm)
    throw Error("Reopen this bilty and try again.");
  if($(".goods-search-picker")?.dataset.mode==='other'&&!i.goods_custom)throw Error("Enter a custom goods type.");
  const goodsInput=$("#bilty-goods-search");
  if(goodsInput?.value.trim()&&!i.goods_subcategory_id&&$(".goods-search-picker")?.dataset.mode!=='other'){
    const matches=goodsCatalog().subcategories.filter(row=>row.name.toLowerCase()===goodsInput.value.trim().toLowerCase());
    if(matches.length===1){selectGoodsType(matches[0].id);i=readBiltyDraft();}
    else throw Error("Choose a goods type from the results, or select Other to enter a custom type.");
  }
  const customerName = $("#bilty-customer-search")?.value.trim() || "";
  const selectedCustomer = lookups.accounts.some(
    (a) => a.id === i.account_id && a.customer && a.status === "A",
  );
  if (!selectedCustomer && (currentForm.kind !== 'incoming' || !customerName))
    throw Error(currentForm.kind === 'incoming' ? "Enter a customer name." : "Choose a customer from the search results.");
  if (!i.bilty)
    throw Error("Bilty number is required.");
  if (!/^\d+$/.test(i.qty) || Number(i.qty) < 1 || Number(i.qty) > 999999)
    throw Error("Quantity must be a whole number greater than zero.");
  for (const k of [
    "bilty_amount",
    "godown",
    "loading",
    "suzuki",
    "rent",
    "local_charge",
    "advance",
  ])
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(i[k]))
      throw Error("Enter valid amounts with up to two decimal places.");
  if (
    currentForm.items.some(
      (r, n) => n !== biltyDraft.index && r.bilty === i.bilty,
    )
  )
    throw Error("This bilty number is already in the shipment.");
  if (!selectedCustomer) {
    const customer = await api('incoming_customer_create', {name:customerName,mode:'temporary'});
    await refreshLookups();
    i.account_id = customer.id;
  }
  if (biltyDraft.index === null) currentForm.items.push(i);
  else currentForm.items[biltyDraft.index] = i;
  biltyDraft = null;
  closeModal();
  shipmentForm();
  toast("Bilty " + i.bilty + " added to the shipment list.");
  if (mode === "another") openBilty();
  else if(currentForm.kind==="incoming")$("#shipment-form [type=submit]")?.focus();
}
function goodsCatalog() {return lookups.goods_catalog || {categories:[],subcategories:[]};}
function goodsTypeLabel(item) {return item.goods_subcategory_name || goodsCatalog().subcategories.find(row=>String(row.id)===String(item.goods_subcategory_id))?.name || item.goods_custom || item.goods_type || "";}
function goodsCategoryLabel(item) {return item.goods_category_name || goodsCatalog().categories.find(row=>String(row.id)===String(item.goods_category_id))?.name || (goodsTypeLabel(item)?"Other / custom":"Uncategorised");}
let goodsPickerMatches = [], goodsPickerIndex = -1;
function goodsPicker(item) {
 const label=goodsTypeLabel(item),custom=!!(item.goods_custom&&!item.goods_subcategory_id),mode=custom?'other':item.goods_subcategory_id?'known':'empty';
 return `<div class="goods-picker field wide customer-picker goods-search-picker" data-mode="${mode}"><label for="bilty-goods-search">Goods type</label><input id="bilty-goods-search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="bilty-goods-results" autocomplete="off" maxlength="100" placeholder="Search goods, e.g. Cotton Shoes or Bag Tea…" value="${esc(custom?'Other / custom':label)}"><input type="hidden" name="goods_category_id" value="${esc(item.goods_category_id|| (custom?'other':''))}"><input type="hidden" name="goods_subcategory_id" value="${esc(item.goods_subcategory_id||'')}"><input type="hidden" name="goods_type" value="${esc(label)}"><div id="bilty-goods-results" class="customer-picker-results" role="listbox" aria-label="Goods type matches" hidden></div><div id="goods-custom-field" class="goods-custom-field" ${custom?'':'hidden'}>${field("goods_custom","Custom goods type",item.goods_custom||"","text",`maxlength="100" placeholder="Type the goods type…" ${custom?'required':''}`)}</div><small id="goods-type-hint">${custom?'Enter your custom goods type below.':'Type to search, then choose a goods type. Choose Other for a custom entry.'}</small></div>`;
}
function hideGoodsSuggestions() {
 const input=$("#bilty-goods-search"),list=$("#bilty-goods-results");if(list)list.hidden=true;if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}goodsPickerIndex=-1;
}
function updateGoodsOptions() {hideGoodsSuggestions();}
function goodsSuggestions() {
 const input=$("#bilty-goods-search");if(!input)return;
 const picker=input.closest('.goods-search-picker'),q=(picker.dataset.mode==='other'&&input.value==='Other / custom'?'':input.value.trim()).toLowerCase();
 const all=goodsCatalog().subcategories.filter(row=>!q||row.name.toLowerCase().includes(q));
 goodsPickerMatches=[...all.slice(0,7),{id:'other',name:'Other / custom'}];goodsPickerIndex=-1;
 const list=$("#bilty-goods-results");
 list.innerHTML=`<div class="picker-caption">${q?'Matching goods types':'Choose a goods type'}<span>${all.length>7?'First 7 · type to narrow':all.length+' found'}</span></div>`+goodsPickerMatches.map((row,index)=>`<button type="button" role="option" aria-selected="false" id="goods-result-${index}" data-action="select-goods-type" data-id="${row.id}"><span class="avatar">${row.id==='other'?'+':esc(row.name.slice(0,2).toUpperCase())}</span><span><b>${esc(row.name)}</b><small>${row.id==='other'?'Type a custom goods type':'Select goods type'}</small></span>${icon('chevron')}</button>`).join('');
 list.hidden=false;input.setAttribute('aria-expanded','true');
}
function selectGoodsType(id) {
 const form=$("#bilty-form"),input=$("#bilty-goods-search");if(!form||!input)return;
 const custom=String(id)==='other',row=custom?null:goodsCatalog().subcategories.find(row=>String(row.id)===String(id));if(!custom&&!row)return;
 const picker=input.closest('.goods-search-picker'),previous=form.elements.namedItem('goods_type').value||input.dataset.previousType||'',description=form.elements.namedItem('detail'),query=input.value.trim();
 form.elements.namedItem('goods_category_id').value=custom?'other':row.category_id;
 form.elements.namedItem('goods_subcategory_id').value=custom?'':row.id;
 const customInput=form.elements.namedItem('goods_custom');
 if(custom){if(query!=='Other / custom'&&!goodsCatalog().subcategories.some(row=>row.name.toLowerCase()===query.toLowerCase()))customInput.value=query;}
 else customInput.value='';
 customInput.required=custom;$("#goods-custom-field").hidden=!custom;
 const value=custom?customInput.value:row.name;form.elements.namedItem('goods_type').value=value;
 if(previous&&description.value===previous)description.value=value;
 input.value=custom?'Other / custom':row.name;input.dataset.previousType=value;picker.dataset.mode=custom?'other':'known';
 $("#goods-type-hint").textContent=custom?'Enter your custom goods type below.':'Goods type selected.';
 hideGoodsSuggestions();if(custom)customInput.focus();else input.focus();hideGoodsSuggestions();updateBiltyTotals();
}
function goodsAnalyticsSection(rows,title="Goods analytics",includeEmpty=false) {
 const groups=new Map();
 for(const row of rows){const category=row.category || goodsCategoryLabel(row), subtype=row.subcategory || goodsTypeLabel(row) || "Uncategorised", key=(category+"|"+subtype).toLowerCase();const group=groups.get(key)||{category,subtype,quantity:0,bilties:0};group.quantity+=Number(row.quantity??row.qty??0);group.bilties+=Number(row.bilties??1);groups.set(key,group);}
 const totals=new Map(includeEmpty?goodsCatalog().categories.map(row=>[row.name,{quantity:0,bilties:0}]):[]);for(const group of groups.values()){const total=totals.get(group.category)||{quantity:0,bilties:0};total.quantity+=group.quantity;total.bilties+=group.bilties;totals.set(group.category,total);}
 return `<section class="goods-analysis"><div class="section-heading"><div><h2>${esc(title)}</h2><p>Quantity and bilty counts by category</p></div></div><div class="goods-category-metrics">${[...totals].map(([name,total])=>`<div><span>${esc(name)}</span><strong>${num(total.quantity)}</strong><small>Quantity · ${num(total.bilties)} bilties</small></div>`).join("")}</div><div class="table-scroll"><table><thead><tr><th>Main category</th><th>Subcategory / custom type</th><th class="number">Quantity</th><th class="number">Bilties</th></tr></thead><tbody>${[...groups.values()].sort((a,b)=>b.quantity-a.quantity).map(group=>`<tr><td>${esc(group.category)}</td><td>${esc(group.subtype)}</td><td class="number"><strong>${num(group.quantity)}</strong></td><td class="number">${num(group.bilties)}</td></tr>`).join("")}</tbody></table></div>${!groups.size?'<p class="note">Add bilties to see their goods breakdown.</p>':""}<p class="note">Uncategorised entries keep their original descriptions. Exact known descriptions are classified automatically.</p></section>`;
}
function goodsCategoriesPage() {
 const catalog=goodsCatalog();return head("Goods categories","Manage the main categories and searchable subcategories used in incoming goods.")+`<div class="goods-management"><section class="panel"><div class="panel-head"><h2>Add main category</h2></div><form id="goods-category-form" class="panel-body">${field("category_name","Category name","","text",'required maxlength="100"')}<div class="error" data-form-error hidden></div><button type="submit" class="btn primary">Add category</button></form></section><section class="panel"><div class="panel-head"><h2>Add subcategory</h2></div><form id="goods-subcategory-form" class="panel-body">${selectField("category_id","Main category",[["","Choose category"],...catalog.categories.map(row=>[row.id,row.name])],"",true)}${field("subcategory_name","Subcategory name","","text",'required maxlength="100"')}<div class="error" data-form-error hidden></div><button type="submit" class="btn primary">Add subcategory</button></form></section></div><div class="goods-management">${catalog.categories.map(category=>`<section class="panel"><div class="panel-head"><h2>${esc(category.name)}</h2><button class="link" data-action="edit-goods-category" data-id="${category.id}">Edit category</button><span>${catalog.subcategories.filter(row=>row.category_id===category.id).length} subcategories</span></div><div class="panel-body goods-name-list">${catalog.subcategories.filter(row=>row.category_id===category.id).map(row=>`<button class="btn" data-action="edit-goods-subcategory" data-id="${row.id}" title="Edit subcategory">${esc(row.name)} ${icon("edit")}</button>`).join("")||'<p class="note">No subcategories yet.</p>'}</div></section>`).join("")}</div>`;
}
function editGoodsCategory(id,kind) {
 if(!isSuper())throw Error("Only the super admin can edit goods categories.");
 const catalog=goodsCatalog(),row=(kind==='category'?catalog.categories:catalog.subcategories).find(row=>String(row.id)===String(id));if(!row)throw Error("Category unavailable. Refresh and try again.");
 modal(kind==='category'?"Edit category":"Edit subcategory","Existing goods keep their category links.",`<form id="goods-rename-form"><input type="hidden" name="id" value="${row.id}"><input type="hidden" name="kind" value="${kind}"><input type="hidden" name="original_name" value="${esc(row.name)}">${kind==='subcategory'?`<p class="note">Main category: ${esc(catalog.categories.find(category=>category.id===row.category_id)?.name||"—")}</p>`:""}${field("name","Name",row.name,"text",'required maxlength="100"')}<div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel","close-modal")}<button class="btn primary" type="submit">Save changes</button></div></form>`);
}
async function goodsAnalyticsPage() {
 const data=await api("goods_analytics",null,{from:state.from||"",to:state.to||"",status:state.goodsStatus||"pending"});
 return head("Goods analytics","Approved incoming goods only. Pending submissions enter these totals after approval.")+`<section class="panel"><div class="panel-body"><div class="form-grid"><div class="field"><label for="goods-analytics-status">Goods status</label><select id="goods-analytics-status"><option value="pending" ${(state.goodsStatus||'pending')==='pending'?'selected':''}>Awaiting delivery</option><option value="all" ${state.goodsStatus==='all'?'selected':''}>All arrivals</option><option value="delivered" ${state.goodsStatus==='delivered'?'selected':''}>Delivered</option></select></div><div class="field"><label for="filter-from">From date</label><input id="filter-from" type="date" value="${esc(state.from||'')}"></div><div class="field"><label for="filter-to">To date</label><input id="filter-to" type="date" value="${esc(state.to||'')}"></div></div>${detailCells([["Total quantity",num(data.totals.quantity)],["Bilties",num(data.totals.bilties)],["Shipments",num(data.totals.shipments)]])}</div></section>`+goodsAnalyticsSection(data.rows,"Goods analytics",true);
}
function deliveryFacts(rows, className = "") {
  return `<dl class="delivery-facts${className ? ` ${esc(className)}` : ""}">${rows.map(([label,value,wide])=>`<div${wide?' class="delivery-fact-wide"':''}><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`;
}
let deliveryWalkin = false;
function deliveryEntryCash() { return deliveryLegacyCash() || deliveryWalkin; }
function deliveryLegacyCash() { return !!(deliveryEdit?.id && !deliveryEdit.cash_workflow); }
function deliveryRowInput(row,key,label,value) {
  return `<input name="${key}_${row.id}" id="f-${key}_${row.id}" aria-label="${esc(label)}" data-money="true" inputmode="decimal" type="number" min="0" step="0.01" required value="${esc(value)}">`;
}
function deliveryBiltyRow(r,index) {
  const legacy=deliveryLegacyCash(),money=(key,label,value)=>`<td class="delivery-edit-cell">${deliveryRowInput(r,key,label,value)}</td>`;
  return `<tr class="delivery-entry-row" data-delivery-row="${r.id}"><td class="delivery-row-index">${index+1}</td><th scope="row"><strong>${esc(r.bilty)}</strong><small>${esc(r.station||"—")} · ${fmtdate(r.dated)}</small></th><td class="delivery-party-cell"><strong>${esc(r.customer||"—")}</strong><small>Party to: ${esc(r.party_to||"—")}</small></td><td class="delivery-goods-cell">${esc([goodsTypeLabel(r),r.detail!==goodsTypeLabel(r)?r.detail:""].filter(Boolean).join(" · ")||"Not recorded")}</td><td class="number">${num(r.qty)}</td><td class="number">${cash(r.bilty_amount)}</td><td class="number">${cash(r.godown)}</td><td class="number"><strong>${cash(Number(r.bilty_amount||0)+Number(r.godown||0))}</strong></td><td class="number">${cash(r.advance)}</td>${money('discount','Discount (Rs)','0')}${money('loading','Loading charge (Rs)',amount(r.loading))}${money('suzuki','Suzuki charge (Rs)',amount(r.suzuki))}${legacy?money('bilty_received','Bilty cash received (Rs)','0')+money('service_received','Loading / Suzuki received (Rs)','0'):''}<td class="number delivery-row-total" data-delivery-totals="${r.id}"></td><td>${deliveryEdit?'':`<button type="button" class="icon-btn" data-action="delivery-remove" data-id="${r.id}" aria-label="Remove bilty ${esc(r.bilty)}" title="Remove">${icon('close')}</button>`}</td></tr>`;
}
function deliveryEntryTable(rows) {
 const legacy=deliveryLegacyCash(),columns=legacy?16:14;
 return `<section class="delivery-entry-section"><header class="delivery-entry-heading"><div><h3 id="delivery-entry-title">Delivery items</h3></div>${deliveryEdit?'':'<button type="button" class="btn" data-action="delivery-next-row">'+icon('plus')+'Add row</button>'}</header><div class="delivery-grid-scroll" role="region" aria-label="Delivery items" tabindex="0"><table class="delivery-entry-table" aria-labelledby="delivery-entry-title"><thead><tr>${['#','Bilty / arrival','Customer / Party to','Goods type / description','Quantity','Bilty charges','Godown charges','Bilty + godown total','Advance','Discount','Loading','Suzuki',...(legacy?['Bilty cash received','Service cash received']:[]),'Row total',''].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows.map(deliveryBiltyRow).join('')}<tr class="delivery-lookup delivery-draft-row" ${deliveryEdit?'hidden':''}><td>${rows.length+1}</td><td colspan="${columns-1}"><div class="delivery-row-lookup"><label for="delivery-bilty-number">Next bilty number</label><input id="delivery-bilty-number" placeholder="Enter bilty number…" autocomplete="off" maxlength="40"><button type="button" class="btn" data-action="delivery-fetch">Fetch details</button><span>One matching arrival fills the row automatically.</span></div><div id="delivery-matches" role="status" aria-live="polite"></div></td></tr></tbody><tfoot><tr><th colspan="4" scope="row">Column totals</th>${['qty','bilty_amount','godown','bilty_godown','advance','discount','loading','suzuki',...(legacy?['bilty_received','service_received']:[]),'due'].map(key=>`<td class="number" data-delivery-column="${key}"></td>`).join('')}<td></td></tr></tfoot></table></div></section>`;
}
function addDeliveryRow(row) {
 if(!row||row.delivery_submission_id||selected.has(row.id))return;
 if(selected.size>=1000)throw Error("Save this batch before adding more bilties.");
 const values=deliveryValues();selected.set(row.id,row);++deliveryLookupSequence;
 recordDelivery(values);const input=$('[name="loading_'+row.id+'"]');if(input){input.focus();input.select();}
}
function walkinAmounts(row,values) {
 const money=key=>Math.round(Number(values[key+'_'+row.id]||0)*100);
 const biltyDue=Number(row.bilty_amount||0)+Number(row.godown||0)-Number(row.advance||0)-money('discount'),serviceDue=money('loading')+money('suzuki'),received=money('walkin_received');
 const bilty=Math.min(received,Math.max(0,biltyDue));
 return {due:biltyDue+serviceDue,received,bilty_received:bilty,service_received:received-bilty};
}
function allocateWalkinTotal(value) {
 const form=$('#delivery-form');if(!form||!deliveryWalkin)return;
 const values=deliveryValues(),rows=[...selected.values()];let remaining=Math.max(0,Math.round(Number(value||0)*100));
 rows.forEach((row,index)=>{const due=Math.max(0,walkinAmounts(row,values).due),received=index===rows.length-1?remaining:Math.min(remaining,due);form.elements.namedItem('walkin_received_'+row.id).value=amount(received);remaining-=received;});
}
function walkinCashFields(rows) {
 const accounts=lookups.cash_accounts||lookups.accounts.filter(row=>row.status==='A'&&/^1-(101|106)-/.test(row.id));
 const account=accounts.find(row=>row.id.startsWith('1-101-'))?.id||accounts[0]?.id||'';
 return `<section class="walkin-cash-section"><div class="delivery-summary-head"><div><h3>Walk-in cash collection</h3><span>${isOperations()?'Cash requires admin approval':'Saved together with this delivery'}</span></div></div><div class="form-grid three">${selectField('walkin_cash_account','Cash / bank account',accounts.map(row=>[row.id,row.name]),account)}<div class="field"><label for="f-walkin_total_received">Total cash received (Rs)</label><div class="walkin-payment-control"><input id="f-walkin_total_received" name="walkin_total_received" type="number" value="0" min="0" step="0.01" inputmode="decimal" data-money="true" required><button type="button" class="btn" data-action="walkin-pay-all">Pay in full</button></div></div>${field('walkin_cash_notes','Collection notes','','text','maxlength="500"')}</div><p class="note">Total cash is allocated from top to bottom. Adjust a row to specify who paid; any extra becomes credit on the last bilty.</p><div class="table-scroll walkin-receivables"><table><thead><tr><th>Bilty / Customer</th><th>Receivable</th><th>Cash received</th><th>Remaining balance</th><th></th></tr></thead><tbody>${rows.map(row=>`<tr><td><strong>${esc(row.bilty)}</strong><small>${esc(row.customer||'—')} · ${esc(row.party_to||'—')}</small></td><td class="number" data-walkin-due="${row.id}"></td><td>${deliveryRowInput(row,'walkin_received','Cash received (Rs)','0')}</td><td class="number" data-walkin-balance="${row.id}"></td><td><button type="button" class="link" data-action="walkin-pay-full" data-id="${row.id}">Paid in full</button></td></tr>`).join('')}</tbody><tfoot><tr><th>Totals</th><td class="number" data-walkin-total-due></td><td class="number" data-walkin-total-received></td><td class="number" data-walkin-total-balance></td><td></td></tr></tfoot></table></div></section>`;
}
let deliveryEdit = null;
async function editDelivery(id) { return unifiedOpen(id); }
function recordDelivery(values = {}, edit = null) {
 if(edit?.id)return unifiedOpen(edit.id);
 return unifiedNew([...selected.values()],values);
}
let deliveryMatches = new Map(), deliveryLookupSequence = 0, deliveryLookupTimer;
function deliveryValues() { return Object.fromEntries(new FormData($("#delivery-form"))); }
async function fetchDeliveryBilty() {
  const input = $("#delivery-bilty-number");
  if (!input) return;
  const number = input.value.trim(), sequence = ++deliveryLookupSequence;
  const box = $("#delivery-matches");
  deliveryMatches.clear();
  if (!number) { box.textContent = ""; return; }
  box.textContent = "Looking up bilty…";
  try {
    const result = await api("bilties", null, { kind: "incoming", status: "pending", bilty_exact: number });
    if (sequence !== deliveryLookupSequence || !document.contains(box) || input.value.trim() !== number) return;
    deliveryMatches = new Map(result.rows.map(row => [row.id, row]));
    if(result.total===1 && result.rows.length===1 && !selected.has(result.rows[0].id) && !result.rows[0].delivery_submission_id){addDeliveryRow(result.rows[0]);return;}
    box.innerHTML = result.rows.map(row => `<div class="delivery-match"><div><strong>Bilty ${esc(row.bilty)} · ${esc(row.customer || row.party_to || "—")}</strong><small><b>Party to:</b> ${esc(row.party_to || "—")}</small><small>${esc(row.station || "—")} · ${fmtdate(row.dated)} · ${esc(row.reference)} · Qty ${num(row.qty)} · ${cash(row.total)}</small><small>${esc(row.detail || "")}</small></div><button type="button" class="btn" data-action="delivery-add" data-id="${row.id}" ${selected.has(row.id) || row.delivery_submission_id ? "disabled" : ""}>${row.delivery_submission_id ? "Awaiting delivery approval" : selected.has(row.id) ? "Added" : "Add bilty"}</button></div>`).join("") || "No pending incoming bilty matches this number.";
    if(result.total > result.rows.length) box.insertAdjacentHTML("beforeend", '<p class="note">Many arrivals share this number. Use the pending goods list to choose an older arrival.</p>');
  } catch (error) { if (sequence === deliveryLookupSequence && document.contains(box)) box.textContent = error.message; }
}
function updateDeliveryWarnings() {
  const form = $("#delivery-form");
  if (!form) return;
  if(!(deliveryEdit?.id && !deliveryEdit.cash_workflow)){updateHandoverTotals(form);return;}
  const data = Object.fromEntries(new FormData(form));
  const warnings = [];
  for (const r of selected.values()) {
    const amount = (key) => Math.round(Number(data[key + "_" + r.id] || 0) * 100);
    if (amount("discount") + amount("bilty_received") > Math.max(0, r.total - r.advance))
      warnings.push("Bilty " + r.bilty + ": cash plus discount is greater than the remaining bilty amount.");
    if (amount("service_received") > amount("loading") + amount("suzuki"))
      warnings.push("Bilty " + r.bilty + ": service cash is greater than loading plus Suzuki charges.");
  }
  updateDeliveryTableTotals(form);
  const box = $("#delivery-warning");
  box.hidden = !warnings.length;
  box.textContent = warnings.join(" ") + (warnings.length ? " You can still save these amounts." : "");
}
function voucherForm(kind = "RV") {
  modal(
    { RV: "Receipt voucher", PV: "Payment voucher", JV: "Journal voucher" }[
      kind
    ] || "New voucher",
    "Create a balanced accounting transaction.",
    `<form id="voucher-form"><div class="form-grid">${selectField(
      "kind",
      "Voucher type",
      [
        ["RV", "Receipt · cash / bank received"],
        ["PV", "Payment · cash / bank paid"],
        ["JV", "Journal · account transfer"],
      ],
      kind,
      true,
    )}${field("dated", "Date *", today(), "date", "required")}${field("memo", "Description *", "", "text", 'required maxlength="500"', true)}</div><hr class="divider"><div id="voucher-lines">${voucherLine(0)}${voucherLine(1)}</div><button type="button" class="add-line" data-action="add-voucher-line">${icon("plus")}Add account line</button><div class="summary-total"><span id="voucher-balance">Enter matching debits and credits</span><b id="voucher-total">Rs 0</b></div><div class="note-box" style="margin-top:20px">For receipts, debit cash/bank and credit the customer. For payments, reverse these entries. Posted vouchers are kept in the activity log.</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel", "close-modal")}<button type="submit" class="btn primary">Post voucher</button></div></form>`,
  );
}
function voucherLine(n) {
  return `<div class="bilty-card voucher-line" data-line="${n}" style="padding:14px"><div class="form-grid three">${field("account_" + n, "Account *", "", "text", 'data-account-picker required autocomplete="off" placeholder="Search account name or code…"')}${field("debit_" + n, "Debit (Rs)", "0", "number", 'min="0" step="0.01"')}${field("credit_" + n, "Credit (Rs)", "0", "number", 'min="0" step="0.01"')}</div>${n > 1 ? `<button type="button" class="link" data-action="remove-voucher-line" style="margin-top:10px">Remove line</button>` : ""}</div>`;
}
async function showVoucher(id) {
  let v = await api("voucher", null, { id });
  modal(
    esc(v.reference),
    fmtdate(v.dated) +
      " · " +
      { RV: "Receipt", PV: "Payment", JV: "Journal" }[v.kind],
    `<p>${esc(v.memo)}</p><div class="table-scroll"><table><thead><tr><th>Account</th><th class="number">Debit</th><th class="number">Credit</th></tr></thead><tbody>${v.lines.map((l) => `<tr><td>${esc(l.account)}<small>${esc(l.account_id)}</small></td><td class="number">${cash(l.debit)}</td><td class="number">${cash(l.credit)}</td></tr>`).join("")}</tbody></table></div>`,
    btn("Print voucher", "print-dialog", false, "print") +
      btn("Close", "close-modal"),
  );
  recordPrintContext = { kind: "voucher", data: structuredClone(v) };
}
// Thermal printing uses a frozen, escaped record snapshot, never the desktop layout.
let recordPrintContext = null;
let thermalSnapshot = null;
function thermalWidth() {
  try {
    return localStorage.getItem("apg.thermal.width") === "58" ? "58" : "80";
  } catch {
    return "80";
  }
}
function slipText(label, value) {
  if (value === null || value === undefined || value === "") return "";
  return `<div class="slip-row"><span class="slip-label">${esc(label)}</span><strong dir="auto">${esc(value)}</strong></div>`;
}
function slipMoney(label, value, emphasis = false) {
  return `<div class="slip-money-row ${emphasis ? "slip-total" : ""}"><span class="slip-label">${esc(label)}</span><strong class="slip-amount">${esc(cash(value))}</strong></div>`;
}
function slipBalance(label, value, emphasis = false) {
  return `<div class="slip-money-row ${emphasis ? "slip-total" : ""}"><span class="slip-label">${esc(label)}</span><strong class="slip-amount">${esc(cash(Math.abs(value)))} ${Number(value) >= 0 ? "Dr" : "Cr"}</strong></div>`;
}
function slipSection(title, content) {
  return `<section class="slip-section"><h3>${esc(title)}</h3>${content}</section>`;
}
function slipEntry(title, content) {
  return `<section class="slip-entry"><h3>${esc(title)}</h3>${content}</section>`;
}
function slipNote(text) {
  return `<p class="slip-note">${esc(text)}</p>`;
}
function slipPageScope(d) {
  const first = d.rows.length ? d.page * d.page_size + 1 : 0,
    last = Math.min((d.page + 1) * d.page_size, d.total);
  return slipNote(
    `CURRENT PAGE ONLY · ${first}–${last} of ${num(d.total)} records · Page ${d.page + 1}. Totals cover all matching records.`,
  );
}
function slipHeader(title, reference, date) {
  return `<header class="slip-header"><div class="slip-brand">APG<span>.</span></div><h1>AZAD PAKISTAN GOODS</h1><p>D. I. Khan · Goods & accounts</p><h2>${esc(title)}</h2>${date ? `<p>${esc(fmtdate(date))}</p>` : ""}${reference ? `<div class="slip-reference">${esc(reference)}</div>` : ""}</header>`;
}
function slipFooter() {
  const printed = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
  return `<footer class="slip-footer">${slipText("Printed by", displayName())}${slipText("Printed on", printed + " PKT")}<p>Please retain this slip.</p><b>Thank you.</b><span>AZAD PAKISTAN GOODS</span></footer>`;
}
function originalBiltyTotal(i, kind) {
  return kind === "booking"
    ? Number(i.rent || 0) +
        Number(i.loading || 0) +
        Number(i.bilty_amount || 0) +
        Number(i.local_charge || 0)
    : Number(i.bilty_amount || 0) + Number(i.godown || 0);
}
function buildThermalRecord(context) {
  const d = context.data;
  let title = "",
    reference = "",
    date = d.dated || "",
    content = "";
  if (context.kind === "bilty") {
    title = d.kind === "booking" ? "Booking bilty" : "Incoming bilty";
    reference = d.bilty || "Bilty";
    content = slipSection(
      "Goods & party",
      slipText("Shipment", d.reference) +
        slipText("Station", d.station) +
        slipText("Customer", d.customer || d.account_id) +
        slipText("From", d.party_from) +
        slipText("To", d.party_to) +
        slipText("Contact", d.contact) +
        slipText("City", d.city) +
        slipText("Quantity", d.qty) +
        slipText("Goods category", goodsCategoryLabel(d)) + slipText("Subcategory", goodsTypeLabel(d)) + slipText("Goods", d.detail) +
        slipText("Status", d.status),
    );
    const keys =
      d.kind === "booking"
        ? ["rent", "loading", "bilty_amount", "local_charge"]
        : ["bilty_amount", "godown", "loading", "suzuki"];
    const labels = {
      rent: "Rent",
      loading: "Loading",
      bilty_amount: "Bilty amount",
      local_charge: "Local charges",
      godown: "Godown",
      suzuki: "Suzuki kiraya",
    };
    content += slipSection(
      "Recorded charges",
      keys.map((k) => slipMoney(labels[k], d[k])).join("") +
        slipMoney("Bilty total", originalBiltyTotal(d, d.kind), true) +
        slipMoney("Advance", d.advance),
    );
    content +=
      slipText("Remarks", d.remarks) +
      slipNote(
        d.kind === "booking"
          ? "Truck rent and commission are separate from the bilty total."
          : "Bilty total includes bilty amount and godown. Loading and Suzuki charges are separate.",
      );
  } else if (context.kind === "shipment") {
    title = d.kind === "booking" ? "Booking sheet" : "Incoming goods sheet";
    reference = d.reference;
    content = slipSection(
      "Transport",
      slipText("Station", d.station) +
        slipText(
          "Destination address",
          d.kind === "booking" ? d.station_address : "",
        ) +
        slipText("Truck", d.truck) +
        slipText("Challan", d.challan) +
        slipText("Driver", d.driver) +
        slipText("Driver mobile", d.driver_mobile) +
        slipText("Driver CNIC", d.driver_cnic) +
        (d.kind === "incoming"
          ? slipMoney("Truck delivery / amount", d.truck_amount) + slipMoney("Labour Bonus", d.labour_bonus || 0) + slipMoney("Munshi Bonus", d.munshi_bonus || 0)
          : ""),
    );
    content += d.items
      .map((i, n) =>
        slipEntry(
          `${n + 1}. Bilty ${i.bilty || "—"}`,
          slipText("Customer", i.customer || i.account_id || i.party_from) +
            slipText("From", i.party_from) +
            slipText("To", i.party_to) +
            slipText("Quantity", i.qty) +
            slipText("Goods category", goodsCategoryLabel(i)) + slipText("Subcategory", goodsTypeLabel(i)) + slipText("Goods", i.detail) +
            slipText("Contact", i.contact) +
            slipText("City", i.city) +
            slipText("Status", i.status) +
            (d.kind === "booking"
              ? slipMoney("Rent", i.rent) +
                slipMoney("Loading", i.loading) +
                slipMoney("Bilty amount", i.bilty_amount) +
                slipMoney("Local charges", i.local_charge)
              : slipMoney("Bilty amount", i.bilty_amount) +
                slipMoney("Godown", i.godown)) +
            slipMoney("Bilty total", originalBiltyTotal(i, d.kind)) +
            slipMoney("Advance", i.advance),
        ),
      )
      .join("");
    content +=
      slipSection(
        "Shipment summary",
        slipText("Bilties", num(d.items.length)) +
          slipText(
            "Total quantity",
            num(d.items.reduce((s, i) => s + Number(i.qty || 0), 0)),
          ) +
          slipMoney(
            d.kind === "incoming" ? "Godown charges + Bilty charges" : "Bilty totals",
            d.items.reduce((s, i) => s + originalBiltyTotal(i, d.kind), 0),
            true,
          ) +
          slipMoney(
            "Advances",
            d.items.reduce((s, i) => s + Number(i.advance || 0), 0),
          ) +
          (d.kind === "incoming"
            ? slipMoney(
                "Bilty amounts",
                d.items.reduce((s, i) => s + Number(i.bilty_amount || 0), 0),
              ) +
              slipMoney(
                "Truck rent",
                d.items.reduce((s, i) => s + originalBiltyTotal(i, "incoming") - Number(i.advance || 0), 0) -
                  Number(d.truck_amount || 0) - Number(d.labour_bonus || 0) - Number(d.munshi_bonus || 0),
              ) +
              slipNote("Truck rent = bilty + godown less truck delivery, bonuses and bilty advance.")
            : ""),
      ) +
      slipText("Remarks", d.remarks) +
      slipNote("Goods records do not automatically post accounting vouchers.");
  } else if (context.kind === "delivery") {
    const rows = d.print_items ?? d.items;
    const h = d.print_header || {
      reference: d.reference,
      dated: d.dated,
      receiver: d.receiver,
      mobile: d.mobile,
      cnic: d.cnic,
    };
    const cashSlip = context.variant === "cash";
    const previousCash = (d.previous_collections || []).reduce((sum,row)=>sum+Number(row.amount||0),0);
    title = cashSlip ? "Cash received slip" : "Delivery receipt";
    reference = h.reference || d.reference;
    date = h.dated;
    const sum = (key) => rows.reduce((n, i) => n + Number(i[key] || 0), 0);
    const totalBilty = rows.reduce(
      (n, i) => n + originalBiltyTotal(i, "incoming"),
      0,
    );
    content = slipSection(
      "Received by",
      slipText("Receiver", h.receiver) +
        slipText(
          "Received date",
          h.received_date ? fmtdate(h.received_date) : "",
        ) +
        slipText("Mobile", h.mobile) +
        slipText("CNIC", h.cnic),
    );
    content += rows
      .map((i, n) => {
        const bilty = originalBiltyTotal(i, "incoming"),
          services = Number(i.loading || 0) + Number(i.suzuki || 0);
        return slipEntry(
          `${n + 1}. Bilty ${i.bilty || "—"}`,
          slipText("Customer", i.customer || i.account_id) +
            slipText("Party to", i.party_to) +
            slipText("Quantity", i.qty) +
            slipMoney("Bilty total", bilty) +
            (cashSlip
              ? slipMoney("Services total", services) +
                slipMoney("Total", bilty + services, true) +
                slipMoney("Discount", i.discount) +
                slipMoney("Bilty cash", i.bilty_received) +
                slipMoney("Services cash", i.service_received)
              : slipMoney("Loading", i.loading) +
                slipMoney("Suzuki kiraya", i.suzuki)) +
            slipMoney("Previous Balance", i.previous_balance) +
            slipMoney("Total Receivable", i.total_receivable, true),
        );
      })
      .join("");
    if(d.delivery_mode==='walkin')content=slipText('Delivery type','Walk-in delivery')+content;
    content += cashSlip
      ? slipSection(
          "Cash summary",
          slipMoney("Bilty totals", totalBilty) +
            slipMoney("Services totals", sum("loading") + sum("suzuki")) +
            slipMoney(
              "Total charges",
              totalBilty + sum("loading") + sum("suzuki"),
            ) +
            slipMoney("Discounts", sum("discount")) +
            slipMoney("Bilty cash", sum("bilty_received")) +
            slipMoney("Services cash", sum("service_received")) +
            (previousCash ? slipMoney("Previous balance cash",previousCash) : "") +
            slipMoney(
              "Cash received",
              sum("bilty_received") + sum("service_received") + previousCash,
              true,
            ),
        )
      : slipSection(
          "Receipt totals",
          slipMoney("Bilty total", totalBilty, true) +
            slipMoney("Loading", sum("loading")) +
            slipMoney("Suzuki kiraya", sum("suzuki")),
        );
    if(cashSlip&&previousCash)content+=slipSection('Previous balance collections',(d.previous_collections||[]).map(row=>slipMoney(row.reference,row.amount)).join(''));
    if (!rows.length)
      content += slipNote(
        "No printable lines are available for this original receipt.",
      );
    content +=
      slipText("Remarks", d.remarks) +
      slipNote(
        "Printed copy of the saved delivery record.",
      );
    if(['sheet','challan'].includes(context.variant)){
      title=context.variant==='challan'?'Delivery challan':'Delivery goods sheet';
      content=slipSection('Received by',slipText('Receiver',h.receiver)+slipText('Received date',h.received_date?fmtdate(h.received_date):'')+slipText('CNIC',h.cnic))+
        rows.map((row,index)=>slipEntry(`${index+1}. Bilty ${row.bilty||'—'}`,slipText('Station',row.station)+slipText('Customer',row.customer)+slipText('Party to',row.party_to)+slipText('Quantity',row.qty)+slipMoney('Bilty amount',row.bilty_amount)+slipMoney('Godown',row.godown)+slipMoney('Bilty total',originalBiltyTotal(row,'incoming'),true)+slipMoney('Loading',row.loading)+slipMoney('Suzuki',row.suzuki)+slipMoney('Rec B Amt',row.bilty_received)+slipMoney('Rec S Amt',row.service_received)+slipMoney('Previous Balance',row.previous_balance)+slipMoney('Total Receivable',row.total_receivable,true))).join('')+
        slipSection('Delivery totals',slipText('Quantity',num(sum('qty')))+slipMoney('Bilty amount',sum('bilty_amount'))+slipMoney('Godown',sum('godown'))+slipMoney('Bilty total',totalBilty)+slipMoney('Loading',sum('loading'))+slipMoney('Suzuki',sum('suzuki'))+slipMoney('Rec B Amt',sum('bilty_received'))+slipMoney('Rec S Amt',sum('service_received'))+slipMoney('Cash received',sum('bilty_received')+sum('service_received')+previousCash,true));
      if(previousCash)content+=slipSection('Previous balance collections',(d.previous_collections||[]).map(row=>slipMoney(row.reference,row.amount)).join(''));
      content+=slipText('Remarks',d.remarks);
    }
    const printBalances=deliveryPrintBalanceTotals(rows);content+=slipSection('Customer receivables',slipMoney('Previous Balance',printBalances.previous_balance)+slipMoney('Total Receivable',printBalances.total_receivable,true))+slipNote('Previous Balance is counted once per customer in totals. Balances are current at printing.');
  } else if (context.kind === "voucher") {
    title =
      { RV: "Receipt voucher", PV: "Payment voucher", JV: "Journal voucher" }[
        d.kind
      ] || "Accounting voucher";
    reference = d.reference;
    content =
      slipText("Description", d.memo) +
      d.lines
        .map((l, n) =>
          slipEntry(
            `${n + 1}. ${l.account || l.account_id}`,
            slipText("Account code", l.account_id) +
              (l.debit ? slipMoney("Debit", l.debit) : "") +
              (l.credit ? slipMoney("Credit", l.credit) : ""),
          ),
        )
        .join("");
    content += slipSection(
      "Voucher totals",
      slipMoney(
        "Debits",
        d.lines.reduce((s, l) => s + Number(l.debit || 0), 0),
        true,
      ) +
        slipMoney(
          "Credits",
          d.lines.reduce((s, l) => s + Number(l.credit || 0), 0),
          true,
        ),
    );
  } else if (context.kind === "ledger") {
    title = d.cashbook ? "Cash Book" : "Account ledger";
    date = "";
    reference = d.account.id;
    content =
      slipText("Account", d.account.name) +
      (d.cashbook ? slipText("Data source", d.source === "original" ? "Original backup · " + fmtdate(d.backup_date) : "New app entries only") : "") +
      slipText("From", fmtdate(d.from)) +
      slipText("To", fmtdate(d.to)) +
      slipPageScope(d) +
      slipSection(
        "Period totals · all records",
        slipBalance("Opening", d.opening) +
          slipMoney(d.cashbook ? "Receipts" : "Debits", d.debit) +
          slipMoney(d.cashbook ? "Payments" : "Credits", d.credit) +
          slipBalance("Closing", d.closing, true),
      );
    content +=
      d.rows
        .map((r, n) =>
          slipEntry(
            `${d.page * d.page_size + n + 1}. ${r.reference || r.kind || "Entry"}`,
            slipText("Date", fmtdate(r.dated)) +
              slipText("Type", r.kind) +
              slipText("Source", r.source) +
              slipText("Description", r.memo) +
              (r.debit ? slipMoney(d.cashbook ? "Receipts" : "Debit", r.debit) : "") +
              (r.credit ? slipMoney(d.cashbook ? "Payments" : "Credit", r.credit) : "") +
              slipBalance("Balance", r.balance),
          ),
        )
        .join("") +
      slipNote(
        "Historical balances require reconciliation. Delivery Cash Receiving posts linked customer charges and cash receipts.",
      );
  } else if (context.kind === "financial") {
    title =
      financialReportCards.find((r) => r[0] === d.report)?.[1] ||
      "Financial report";
    date = "";
    const balances = ["trial", "balances"].includes(d.report);
    content =
      slipText("From", fmtdate(d.from)) +
      slipText("To", fmtdate(d.to)) +
      slipPageScope(d) +
      slipSection(
        "Totals · all matching records",
        slipMoney("Debits", d.stats.debit) +
          slipMoney("Credits", d.stats.credit) +
          (balances
            ? slipMoney("Closing debit", d.stats.closing_dr) +
              slipMoney("Closing credit", d.stats.closing_cr)
            : ""),
      );
    content +=
      d.rows
        .map((r, n) =>
          slipEntry(
            `${d.page * d.page_size + n + 1}. ${balances ? r.name : r.reference || r.kind || "Entry"}`,
            balances
              ? slipText("Account code", r.id) +
                  slipText("Group", r.group_code) +
                  slipBalance("Opening", r.opening) +
                  slipMoney("Debit", r.debit) +
                  slipMoney("Credit", r.credit) +
                  slipBalance("Closing", r.closing)
              : slipText("Date", fmtdate(r.dated)) +
                  slipText("Source", r.source) +
                  slipText("Type", r.kind) +
                  slipText(
                    "Account",
                    r.account || r.account_id || "Incomplete account",
                  ) +
                  slipText("Account code", r.account_id) +
                  slipText("Description", r.memo) +
                  (r.debit ? slipMoney("Debit", r.debit) : "") +
                  (r.credit ? slipMoney("Credit", r.credit) : ""),
          ),
        )
        .join("") +
      slipNote(
        "Historical balances require reconciliation. Entries without dates or account codes cannot form complete dated account balances. New delivery collections create linked vouchers.",
      ) +
      (d.report === "vouchers" ? slipNote("New-app voucher lines only.") : "");
  } else if (context.kind === "chart") {
    title = "Chart of accounts";
    date = "";
    content =
      slipText("Accounts", num(d.accounts.length)) +
      d.accounts
        .map((a, n) =>
          slipEntry(
            `${n + 1}. ${a.name}`,
            slipText("Code", a.id) +
              slipText("Group", a.group_code) +
              slipText("Status", a.status === "A" ? "Active" : "Inactive"),
          ),
        )
        .join("");
  } else {
    title = d.title || "Workspace record";
    date = "";
    content =
      d.content ||
      slipNote(
        "Open a bilty, shipment, delivery, voucher or report to print a slip.",
      );
  }
  return {
    title,
    context: structuredClone(context),
    html: `<article class="thermal-slip">${slipHeader(title, reference, date)}<main class="slip-body">${content}</main>${slipFooter()}</article>`,
  };
}
function visiblePrintContext(source) {
  if (source === "dialog" && recordPrintContext) return recordPrintContext;
  if (source === "page" && state.view === "ledger" && listData?.account)
    return { kind: "ledger", data: {...structuredClone(listData),cashbook:state.ledgerMode === "cashbook"} };
  if (source === "page" && state.view === "financial-detail" && listData?.stats)
    return { kind: "financial", data: structuredClone(listData) };
  const root = source === "dialog" ? $("#modal") : $("#main");
  if (!session?.user || !root)
    return {
      kind: "generic",
      data: {
        title: "No printable record",
        content: slipNote("Sign in and open a saved record to print a slip."),
      },
    };
  const title = APG.sourceText($("h1,h2", root)) || "Workspace record";
  let content = "";
  $$("table", root)
    .filter((table) => !table.closest("form") && table.getClientRects().length)
    .forEach((table) => {
      const headers = $$("thead th", table).map((th) => APG.sourceText(th).trim());
      content += $$("tbody tr", table)
        .map((row, n) =>
          slipEntry(
            "Record " + (n + 1),
            $$("td", row)
              .map((td, i) => {
                return slipText(
                  headers[i] || "Detail",
                  APG.sourceText(td,"button:not(.link),input,select,textarea,.avatar,img,svg").trim(),
                );
              })
              .join(""),
          ),
        )
        .join("");
    });
  if (
    source === "page" &&
    [
      "incoming",
      "booking",
      "deliveries",
      "customers",
      "accounts",
      "bilties",
      "archive",
      "users",
    ].includes(state.view) &&
    listData?.rows &&
    content
  )
    content = slipPageScope(listData) + content;
  return { kind: "generic", data: { title, content } };
}
function printFormat() {
  try { return localStorage.getItem("apg.print.format") === "a4" ? "a4" : "thermal"; } catch { return "thermal"; }
}
function printOrientation() {
  try {return localStorage.getItem("apg.print.orientation") === "landscape" ? "landscape" : "portrait";} catch {return "portrait";}
}
// Delivery layouts reconstructed from R153 (sheet/challan), R150 and R157.
function legacyDeliveryColumns(variant) {
  const cols=[['Station','station'],['Bilty no.','bilty'],['Customer','customer'],['Party to','party_to'],['Qty','qty']];
  if(variant==='receipt')return [...cols,['Bilty total','bilty_total'],['Loading','loading'],['Suzuki','suzuki'],['Previous Balance','previous_balance'],['Total Receivable','total_receivable']];
  return [...cols,['Bilty amount','bilty_amount'],['Godown','godown'],['Bilty total','bilty_total'],['Loading','loading'],['Suzuki','suzuki'],...(variant==='cash'?[['Discount','discount']]:[]),['Rec B Amt','bilty_received'],['Rec S Amt','service_received'],['Previous Balance','previous_balance'],['Total Receivable','total_receivable']];
}
function deliveryPrintBalanceTotals(rows){
 if(rows.some(row=>row.previous_balance==null||row.total_receivable==null))return {previous_balance:null,total_receivable:null};
 const customers=new Map();let current=0;for(const row of rows){customers.set(row.balance_customer_key||row.account_id||row.customer||row.bilty,Number(row.previous_balance));current+=Number(row.current_bilty_receivable||0);}
 const previous=[...customers.values()].reduce((total,value)=>total+value,0);return {previous_balance:previous,total_receivable:current+previous};
}
function legacyDeliveryRow(row){return {...row,bilty_total:Number(row.bilty_amount||0)+Number(row.godown||0)};}
function buildLegacyDeliveryA4(context,orientation) {
  const d=context.data,h=d.print_header||d,variant=context.variant||'receipt',rows=(d.print_items??d.items??[]).map(legacyDeliveryRow),cols=legacyDeliveryColumns(variant);
  const title={sheet:'Delivery goods sheet',challan:'Delivery challan',receipt:'Delivery receipt',cash:'Delivery cash summary'}[variant]||'Delivery receipt';
  const moneyKeys=new Set(['bilty_amount','godown','bilty_total','loading','suzuki','discount','bilty_received','service_received','previous_balance','total_receivable']);
  const balanceTotals=deliveryPrintBalanceTotals(rows);
  const sum=key=>key in balanceTotals?balanceTotals[key]:rows.reduce((total,row)=>total+Number(row[key]||0),0),value=(row,key)=>moneyKeys.has(key)?(key in balanceTotals&&row[key]==null?'—':num(Number(row[key]||0)/100)):key==='qty'?num(row[key]):esc(row[key]||'—');
  function table(columns){const firstAmount=columns.findIndex(([,key])=>moneyKeys.has(key)||key==='qty');return `<table class="a4-table legacy-delivery-table"><thead><tr><th>#</th>${columns.map(([label,key])=>`<th class="${moneyKeys.has(key)||key==='qty'?'legacy-money':''}">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((row,index)=>`<tr><td>${index+1}</td>${columns.map(([,key])=>`<td class="${moneyKeys.has(key)||key==='qty'?'legacy-money':''}">${value(row,key)}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><th colspan="${firstAmount+1}">Total</th>${columns.slice(firstAmount).map(([,key])=>`<td class="${moneyKeys.has(key)||key==='qty'?'legacy-money':''}">${moneyKeys.has(key)?(sum(key)==null?'—':num(sum(key)/100)):key==='qty'?num(sum(key)):''}</td>`).join('')}</tr></tfoot></table>`;}
  // The original R153 is landscape. Portrait keeps financial columns in linked tables.
  let tables;if(orientation==='portrait'&&cols.length>9){const identity=cols.slice(0,5),charges=cols.slice(5,8),rest=cols.slice(8);tables=table([...identity,...charges]);for(let start=0;start<rest.length;start+=6)tables+=table([['Bilty no.','bilty'],['Customer','customer'],...rest.slice(start,start+6)]);}else tables=table(cols);
  const previous=d.previous_collections||[],previousCash=previous.reduce((total,row)=>total+Number(row.amount||0),0);
  const cashSummary=variant!=='receipt'?`<section class="legacy-print-summary">${slipMoney('Total bilty cash received',sum('bilty_received'))}${slipMoney('Loading / Suzuki cash received',sum('service_received'))}${previousCash?slipMoney('Previous balance cash',previousCash):''}${slipMoney('Total cash collected',sum('bilty_received')+sum('service_received')+previousCash,true)}${variant==='cash'?slipMoney('Discounts',sum('discount')):''}</section>`:'';
  return `<article class="a4-document legacy-delivery-document" data-legacy-report="${variant==='receipt'?'R150':variant==='cash'?'R157':'R153'}"><header class="legacy-print-header"><div><h1>AZAD PAKISTAN GOODS</h1><p>Bannu Road, D. I. Khan</p><h2>${esc(title)}</h2></div><div><b>${esc(h.reference||d.reference)}</b><p>${esc(fmtdate(h.dated||d.dated))}</p><small>Amounts in Rs</small></div></header><section class="legacy-print-parties">${slipText('Receiver',h.receiver||d.receiver)}${slipText('Receipt date',h.received_date?fmtdate(h.received_date):'')}${slipText('Mobile',h.mobile||d.mobile)}${slipText('CNIC',h.cnic||d.cnic)}</section>${tables}<p class="slip-note">Previous Balance is counted once per customer in totals. Balances are current at printing.</p>${cashSummary}${variant!=='receipt'&&previous.length?`<section class="legacy-print-previous"><h3>Previous balance collections</h3>${previous.map(row=>slipMoney(row.reference,row.amount)).join('')}</section>`:''}${d.remarks?slipText('Remarks',d.remarks):''}<section class="legacy-print-signatures"><span>Prepared by: ${esc(displayName())}</span><span>Receiver signature: __________________</span></section><footer class="legacy-print-footer">${slipText('Printed on',new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(new Date())+' PKT')}</footer></article>`;
}
function buildCashBookA4(d){
 const balance=value=>`${cash(Math.abs(value))} ${value>=0?'Dr':'Cr'}`;
 return `<article class="a4-document cash-book-print"><header class="legacy-print-header"><div><h1>AZAD PAKISTAN GOODS</h1><p>Bannu Road, D. I. Khan</p><h2>Cash Book</h2></div><div><b>${esc(d.account.name)}</b><p>Code: ${esc(d.account.id)}</p><p>${d.source==='original'?'Original backup · '+fmtdate(d.backup_date):'New app entries only'}</p><p>From ${fmtdate(d.from)} to ${fmtdate(d.to)}</p></div></header><p>Print date: ${esc(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(new Date()))} · ${num(d.rows.length)} entries printed</p><p><b>Opening balance: ${balance(d.opening)} · Closing balance: ${balance(d.closing)}</b></p><table class="a4-table"><thead><tr><th>S.No</th><th>Date</th><th>Voucher no.</th><th>Particular</th><th>Receipts</th><th>Payments</th><th>Balance</th></tr></thead><tbody>${d.rows.map((row,i)=>`<tr><td>${d.page*d.page_size+i+1}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.reference||row.kind||'—')}</td><td>${esc(row.memo||'—')}</td><td>${row.debit?cash(row.debit):'—'}</td><td>${row.credit?cash(row.credit):'—'}</td><td>${balance(row.balance)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="4">Period totals</th><td>${cash(d.debit)}</td><td>${cash(d.credit)}</td><td>${balance(d.closing)}</td></tr></tfoot></table><p><b>Closing balance: ${balance(d.closing)}</b></p></article>`;
}
function buildAccountLedgerA4(d){
 const balance=value=>`${cash(Math.abs(value))} ${value>=0?'Dr':'Cr'}`;
 const details=(row,key)=>row.goods_details?.length?row.goods_details.map(item=>key==='bilty'?esc(item.bilty||'—'):key==='qty'?num(item.qty||0):cash(item.godown||0)).join('<br>'):'—';
 return `<article class="a4-document"><header class="legacy-print-header"><div><h1>AZAD PAKISTAN GOODS</h1><p>Bannu Road, D. I. Khan</p><h2>Ledger a/c</h2></div><div><b>${esc(d.account.name)}</b><p>Code: ${esc(d.account.id)}</p><p>From ${fmtdate(d.from)} to ${fmtdate(d.to)}</p></div></header><p><b>Opening balance: ${balance(d.opening)} · Closing balance: ${balance(d.closing)}</b></p><p>Page ${d.page+1} of ${Math.max(1,Math.ceil(d.total/d.page_size))}; totals cover the selected date range.</p><table class="a4-table"><thead><tr><th>S.No</th><th>Date</th><th>Vr#</th><th>Particular</th><th>Bilty</th><th>Qty</th><th>G/Chrg</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>${d.rows.map((row,i)=>`<tr><td>${d.page*d.page_size+i+1}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.reference||row.kind||'—')}</td><td>${esc(row.memo||'—')}</td><td>${details(row,'bilty')}</td><td>${details(row,'qty')}</td><td>${details(row,'godown')}</td><td>${row.debit?cash(row.debit):'—'}</td><td>${row.credit?cash(row.credit):'—'}</td><td>${balance(row.balance)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="7">Period totals</th><td>${cash(d.debit)}</td><td>${cash(d.credit)}</td><td>${balance(d.closing)}</td></tr></tfoot></table></article>`;
}
function buildA4Document(snapshot,orientation=printOrientation()) {
  if(snapshot.context?.kind === "delivery") return buildLegacyDeliveryA4(snapshot.context,orientation);
  if(snapshot.context?.kind === "ledger" && snapshot.context.data.cashbook) return buildCashBookA4(snapshot.context.data);
  if(snapshot.context?.kind === "ledger") return buildAccountLedgerA4(snapshot.context.data);
  const source = document.createElement("div");
  source.innerHTML = snapshot.html;
  const slip = source.querySelector(".thermal-slip");
  if (!slip) return snapshot.html;
  let output = "", entries = [];
  function flushEntries() {
    if (!entries.length) return;
    const rows = entries.map(entry => {
      const values = new Map();
      entry.querySelectorAll(".slip-row,.slip-money-row").forEach(row => {
        values.set(row.querySelector(".slip-label")?.textContent || "Detail", row.querySelector("strong")?.textContent || "—");
      });
      const notes = [...entry.querySelectorAll(".slip-note")].map(n => n.textContent).join(" · ");
      if (notes) values.set("Notes", notes);
      return {title: entry.querySelector("h3")?.textContent || "Entry", values};
    });
    const keys = [...new Set(rows.flatMap(row => [...row.values.keys()]))];
    if (!keys.length) keys.push("Detail");
    // Keep every field readable on portrait A4; continue wide records in linked tables.
    for (let start = 0; start < keys.length; start += 6) {
      const columns = keys.slice(start, start + 6);
      output += `<table class="a4-table"><thead><tr><th>Entry${start ? " (continued)" : ""}</th>${columns.map(key=>`<th>${esc(key)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr><th scope="row">${esc(row.title)}</th>${columns.map(key=>`<td dir="auto">${esc(row.values.get(key) || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    entries = [];
  }
  for (const child of [...slip.children].flatMap(child=>child.classList.contains("slip-body") ? [...child.children] : [child])) {
    if (child.classList.contains("slip-entry")) entries.push(child);
    else { flushEntries(); output += child.outerHTML; }
  }
  flushEntries();
  return `<article class="a4-document">${output}</article>`;
}
function refreshPrintLayout() {
  if (!thermalSnapshot) return;
  const format = $("#print-preview").open ? $("#print-format")?.value || printFormat() : printFormat();
  const orientation = $("#print-preview").open ? $("#print-orientation")?.value || printOrientation() : printOrientation();
  const paperWidth = orientation === "landscape" ? 297 : 210;
  const html = format === "a4" ? buildA4Document(thermalSnapshot,orientation) : thermalSnapshot.html;
  const sheet = $("#thermal-preview-sheet");
  const root = $("#thermal-print");
  if (sheet) { sheet.dataset.format = format; sheet.dataset.orientation = orientation; sheet.innerHTML = html;
    sheet.style.zoom = format === "a4" ? String(Math.min(1, Math.max(0.25, (sheet.parentElement.clientWidth - 32) / (paperWidth * 96 / 25.4)))) : "1";
  }
  root.dataset.format = format;
  root.dataset.orientation = orientation;
  root.innerHTML = html;
  if ($("#print-preview").open) {
    $("#thermal-preview-title").textContent = format === "a4" ? "A4 print preview" : "Thermal print preview";
    $("#print-preview .modal-head p").textContent = thermalSnapshot.title + (format === "a4" ? " · Standard A4 document" : " · Narrow slip layout");
    $("#thermal-width").closest(".thermal-toolbar").hidden = format === "a4";
    $("#print-orientation").closest(".thermal-toolbar").hidden = format !== "a4";
    $("#print-preview .thermal-print-help").textContent = format === "a4" ? `Select your normal printer and A4 ${orientation} paper in the browser print dialog. Use 100% scale and turn off browser headers and footers. Long documents continue onto additional pages.` : "Select your thermal printer and matching roll width in the browser print dialog. Use 100% scale, no margins, and turn off browser headers and footers.";
    $("[data-action='thermal-confirm']").innerHTML = icon("print") + (format === "a4" ? "Print A4" : "Print slip");
  }
  APG.localise();
  if (format === "a4") {
    $("#thermal-page-style").textContent = `@page { size: A4 ${orientation}; margin: 10mm; }`;
    return true;
  }
  return false;
}
function fitThermalAmounts(root) {
  if (!root) return;
  $$(".slip-amount", root).forEach((el) => {
    if (!el.clientWidth) return;
    el.style.fontSize = "";
    el.style.whiteSpace = "";
    el.style.overflowWrap = "";
    if (el.scrollWidth > el.clientWidth) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize =
        Math.max(9, (size * el.clientWidth) / el.scrollWidth - 0.2) + "px";
    }
    if (el.scrollWidth > el.clientWidth) {
      el.style.whiteSpace = "normal";
      el.style.overflowWrap = "anywhere";
    }
  });
}
function updateThermalPage() {
  const root = $("#thermal-print");
  if (!root || !thermalSnapshot) return;
  if (refreshPrintLayout()) return;
  const width = $("#print-preview").open
    ? $("#thermal-width")?.value || thermalWidth()
    : thermalWidth();
  const paper = width === "58" ? "58" : "80";
  root.dataset.paper = paper;
  const sheet = $("#thermal-preview-sheet");
  if (sheet) sheet.dataset.paper = paper;
  root.innerHTML = thermalSnapshot.html;
  APG.localise();
  root.classList.add("thermal-measuring");
  fitThermalAmounts(root);
  fitThermalAmounts(sheet);
  const height = Math.max(
    70,
    Math.min(500, Math.ceil((root.scrollHeight * 25.4) / 96) + 4),
  );
  root.classList.remove("thermal-measuring");
  $("#thermal-page-style").textContent =
    `@page { size: ${paper}mm ${height}mm; margin: 0; }`;
  try {
    localStorage.setItem("apg.thermal.width", paper);
  } catch {}
  if ($("#thermal-width-note"))
    $("#thermal-width-note").textContent =
      paper === "58"
        ? "58 mm roll · 48 mm print area"
        : "80 mm roll · 72 mm print area";
}
function openThermalPreview(source) {
  const context = visiblePrintContext(source);
  thermalSnapshot = buildThermalRecord(context);
  const dialog = $("#print-preview");
  dialog.innerHTML = `<div class="modal-head"><div><span class="section-kicker">PRINT OPTIONS</span><h2 id="thermal-preview-title">Thermal print preview</h2><p>${esc(thermalSnapshot.title)} · Narrow slip layout</p></div><button class="icon-btn" data-action="thermal-close" aria-label="Close print preview">${icon("close")}</button></div><div class="thermal-toolbar"><label for="print-format">Printer / paper type<select id="print-format"><option value="thermal">Thermal printer · Narrow slip</option><option value="a4">Normal printer · A4</option></select></label></div><div class="thermal-toolbar"><label for="print-orientation">Page orientation<select id="print-orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label></div><div class="thermal-toolbar"><label for="thermal-width">Paper width<select id="thermal-width"><option value="80">80 mm · Standard roll</option><option value="58">58 mm · Small roll</option></select></label><span id="thermal-width-note"></span></div>${context.kind === "delivery" ? '<div class="thermal-toolbar thermal-values-toolbar"><label for="thermal-values">Document type<select id="thermal-values"><option value="sheet">Delivery sheet</option><option value="challan">Delivery challan</option><option value="receipt">Receipt slip · charges</option><option value="cash">Cash summary · received</option></select></label></div>' : ""}<p class="thermal-print-help">In the printer dialog, select the same paper width, use 100% scale, no margins, and turn off browser headers and footers. Long records continue onto additional slip pages.</p><div class="thermal-preview-stage"><div id="thermal-preview-sheet">${thermalSnapshot.html}</div></div><div class="modal-footer"><button class="btn" data-action="thermal-close">Back to record</button><button class="btn primary" data-action="thermal-confirm">${icon("print")}Print slip</button></div>`;
  $("#thermal-width").value = thermalWidth();
  $("#print-format").value = printFormat();
  $("#print-orientation").value = printOrientation();
  if(context.kind === "delivery") {$("#thermal-values").value = context.variant || "receipt";if(["sheet","challan"].includes(context.variant))$("#print-orientation").value="landscape";}
  if (!dialog.open) dialog.showModal();
  updateThermalPage();
}
function closeThermalPreview() {
  const dialog = $("#print-preview");
  if (dialog?.open) dialog.close();
  thermalSnapshot = null;
  if ($("#thermal-print")) $("#thermal-print").innerHTML = "";
  $("#thermal-page-style").textContent = "";
}
$("#print-preview").addEventListener("cancel", (e) => {
  e.preventDefault();
  closeThermalPreview();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "print-orientation") {
    try {localStorage.setItem("apg.print.orientation",e.target.value);} catch {}
    updateThermalPage();
  }
  if (e.target.id === "print-format") {
    try {localStorage.setItem("apg.print.format", e.target.value);} catch {}
    updateThermalPage();
  }
  if (e.target.id === "thermal-values") {
    if(["sheet","challan"].includes(e.target.value)) $("#print-orientation").value="landscape";
    thermalSnapshot = buildThermalRecord({
      ...thermalSnapshot.context,
      variant: e.target.value,
    });
    $("#thermal-preview-sheet").innerHTML = thermalSnapshot.html;
    $("#print-preview .modal-head p").textContent =
      thermalSnapshot.title + " · Original report values";
    updateThermalPage();
  }
  if (e.target.id === "thermal-width") updateThermalPage();
});
window.addEventListener("beforeprint", () => {
  document.body.classList.remove("print-dialog", "print-page");
  if (!thermalSnapshot) {
    thermalSnapshot = buildThermalRecord(
      visiblePrintContext($("#modal").open ? "dialog" : "page"),
    );
  }
  updateThermalPage();
  APG.localise();
});
window.addEventListener("afterprint", () => {
  if (!$("#print-preview").open) closeThermalPreview();
});

function chooseLedger(mode = "") {
  state.ledgerMode = mode;
  const selected = lookups.accounts.find(a => a.id === state.account_id);
  modal(
    mode === "detail"
      ? "Ledger a/c detail"
      : mode === "summary"
        ? "Ledger a/c"
        : "View an account ledger",
    "Find a customer or account and choose your dates.",
    `<form id="ledger-form"><div class="form-grid"><div class="field wide customer-picker ledger-account-picker"><label for="ledger-account-search">Customer or account <span class="required">*</span></label><input id="ledger-account-search" name="account_search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="ledger-account-results" autocomplete="off" placeholder="Search customer or account by name or code…" value="${esc(selected?.name || '')}" required><input type="hidden" name="account_id" value="${esc(selected?.id || '')}"><div id="ledger-account-results" class="customer-picker-results" role="listbox" aria-label="Customer and account matches" hidden></div><small id="ledger-account-hint">${selected ? esc(selected.id) + ' · Selected' : 'Search by customer name, account name or code.'}</small></div>${field("from", "From date", state.from || recentHistoryStart(), "date", "required")}${field("to", "To date", state.to || today(), "date", "required")}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel", "close-modal")}<button class="btn primary" type="submit">Open ledger ${icon("arrow")}</button></div></form>`,
  );
}
let ledgerMatches=[],ledgerMatchIndex=-1;
function ledgerAccountSuggestions(){
 const input=$('#ledger-account-search'),list=$('#ledger-account-results');if(!input||!list)return;
 const q=input.value.trim().toLowerCase();const all=lookups.accounts.filter(a=>a.status==='A'&&(!q||[a.name,a.id,a.mobile,a.phone].some(v=>String(v||'').toLowerCase().includes(q))));
 ledgerMatches=all.slice(0,7);ledgerMatchIndex=-1;
 list.innerHTML=`<div class="picker-caption">${q?'Matching customers and accounts':'Choose a customer or account'}<span>${all.length>7?'First 7 · type to narrow':all.length+' found'}</span></div>`+(ledgerMatches.map((a,i)=>`<button type="button" role="option" aria-selected="false" id="ledger-account-option-${i}" data-ledger-account="${esc(a.id)}"><span class="avatar">${esc(a.name.slice(0,2).toUpperCase())}</span><span><b>${esc(a.name)}</b><small>${esc(a.id)}${Number(a.customer)?' · Customer':' · Account'}</small></span>${icon('chevron')}</button>`).join('')||'<div class="picker-no-results">No matching customers or accounts.</div>');
 list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
}
function hideLedgerAccountSuggestions(){const input=$('#ledger-account-search'),list=$('#ledger-account-results');if(list)list.hidden=true;if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}ledgerMatchIndex=-1;}
function selectLedgerAccount(id){const account=lookups.accounts.find(a=>a.id===id&&a.status==='A'),form=$('#ledger-form');if(!account||!form)return;$('#ledger-account-search').value=account.name;form.elements.account_id.value=account.id;$('#ledger-account-hint').textContent=account.id+(Number(account.customer)?' · Customer selected':' · Account selected');hideLedgerAccountSuggestions();}
document.addEventListener('focusin',event=>{if(event.target.id==='ledger-account-search')ledgerAccountSuggestions();else if(!event.target.closest('.ledger-account-picker'))hideLedgerAccountSuggestions();});
document.addEventListener('input',event=>{if(event.target.id!=='ledger-account-search')return;const form=event.target.form;form.elements.account_id.value='';$('#ledger-account-hint').textContent='Choose a customer or account from the list.';ledgerAccountSuggestions();});
document.addEventListener('pointerdown',event=>{const option=event.target.closest('[data-ledger-account]');if(option){event.preventDefault();selectLedgerAccount(option.dataset.ledgerAccount);return;}if(!event.target.closest('.ledger-account-picker'))hideLedgerAccountSuggestions();});
document.addEventListener('click',event=>{const option=event.target.closest('[data-ledger-account]');if(option){event.preventDefault();selectLedgerAccount(option.dataset.ledgerAccount);}});
document.addEventListener('keydown',event=>{if(event.target.id!=='ledger-account-search')return;const list=$('#ledger-account-results');if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopImmediatePropagation();hideLedgerAccountSuggestions();return;}if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();if(list.hidden)ledgerAccountSuggestions();if(!ledgerMatches.length)return;ledgerMatchIndex=(ledgerMatchIndex+(event.key==='ArrowDown'?1:-1)+ledgerMatches.length)%ledgerMatches.length;list.querySelectorAll('[role=option]').forEach((option,index)=>option.setAttribute('aria-selected',String(index===ledgerMatchIndex)));event.target.setAttribute('aria-activedescendant','ledger-account-option-'+ledgerMatchIndex);$('#ledger-account-option-'+ledgerMatchIndex)?.scrollIntoView({block:'nearest'});}else if(event.key==='Enter'&&!list.hidden&&ledgerMatchIndex>=0){event.preventDefault();event.stopImmediatePropagation();selectLedgerAccount(ledgerMatches[ledgerMatchIndex].id);}});
function stationForm(id) {
  let s = lookups.stations.find((s) => String(s.id) === String(id)) || {};
  modal(
    id ? "Edit station" : "Add station",
    "Save station details for your goods entries.",
    `<form id="station-form"><input type="hidden" name="id" value="${s.id || ""}"><div class="form-grid">${field("name", "Station name *", s.name, "text", "required", true)}${field("address", "Address", s.address, "text", "", true)}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel", "close-modal")}<button type="submit" class="btn primary">Save station</button></div></form>`,
  );
}
function closeModal() {
  if(deliveryEdit && $("#delivery-form")){deliveryEdit=null;selected.clear();}
  recordPrintContext = null;
  const d = $("#modal");
  if (d.open) d.close();
  biltyDraft = null;
  modalSnapshot = "";
  document.body.classList.remove("print-dialog");
}
function exportCSV() {
  let rows = listData?.rows;
  if (!rows?.length) return toast("No records to export on this page.");
  let cols = Object.keys(rows[0]);
  let quote = (v) => {
    let t = String(v ?? "");
    if (/^[=+@\-\t\r]/.test(t)) t = "'" + t;
    return '"' + t.replaceAll('"', '""') + '"';
  };
  let str = [cols, ...rows.map((r) => cols.map((k) => r[k]))]
    .map((r) => r.map(quote).join(","))
    .join("\r\n");
  let url = URL.createObjectURL(
    new Blob(["\ufeff" + str], { type: "text/csv;charset=utf-8" }),
  );
  let a = document.createElement("a");
  a.href = url;
  a.download = "APG-" + state.view + "-page-" + (state.page + 1) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const dashboardGroups = [
  {
    title: "Vouchers",
    hint: "Record money received, paid or transferred.",
    items: [
      [
        "receipt",
        "Receipt Voucher",
        "Receive cash or bank payments",
        "wallet",
        "blue",
      ],
      [
        "payment",
        "Payment Voucher",
        "Record a payment to an account",
        "wallet",
        "orange",
      ],
      [
        "journal",
        "Journal Voucher",
        "Transfer between account heads",
        "report",
        "purple",
      ],
    ],
  },
  {
    title: "Customers",
    hint: "Open the customer group you work with.",
    items: [
      [
        "customers116",
        "Customers-116",
        "Customer accounts in group 116",
        "users",
        "blue",
      ],
      [
        "customers117",
        "Customers-117",
        "Customer accounts in group 117",
        "users",
        "purple",
      ],
    ],
  },
  {
    title: "Goods & deliveries",
    hint: "Book, receive, deliver and find your goods.",
    items: [
      [
        "booking",
        "Booking",
        "Create an outgoing goods booking",
        "booking",
        "blue",
      ],
      [
        "booking-inquiry",
        "Booking Inquiry",
        "Find bookings and their bilties",
        "search",
        "blue",
      ],
      [
        "incoming",
        "Incoming Goods",
        "Record arriving goods and bilties",
        "incoming",
        "green",
      ],
      [
        "delivery",
        "Delivery",
        "Select goods and record a handover",
        "truck",
        "green",
      ],
      [
        "delivery-inquiry",
        "Delivery Inquiry",
        "Find delivered goods and parties",
        "search",
        "green",
      ],
      [
        "inquiry2",
        "Inquiry-2",
        "Search all bilties with date and station filters",
        "search",
        "orange",
      ],
    ],
  },
  {
    title: "Accounts",
    hint: "Find balances, review entries or create an account.",
    items: [
      [
        "ledger",
        "Ledger a/c",
        "Open an account’s compact ledger",
        "wallet",
        "blue",
      ],
      [
        "ledger-detail",
        "Ledger a/c Detail",
        "Review transaction descriptions and sources",
        "report",
        "purple",
      ],
      [
        "new-account",
        "New Account",
        "Create a customer or other account head",
        "plus",
        "green",
      ],
    ],
  },
];
async function dashboard() {
  if (!can("overview.view")) return restrictedDashboard();
  const d = await api("dashboard", null, {
    date: state.date,
    __render: requestID,
  });
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const max = Math.max(1, ...d.trend.map((r) => r.incoming + r.booking));
  const trendTotal = d.trend.reduce((n, r) => n + r.incoming + r.booking, 0);
  return (
    `<section class="overview-welcome">
      ${head(
        `${greeting}, ${esc(displayName())}.`,
        "Here’s what’s moving across your business.",
        `<label class="date-chip">${icon("calendar")}<input type="date" id="working-date" aria-label="Dashboard date" value="${state.date}"></label><button class="btn primary" data-dashboard="incoming">${icon("plus")}New incoming</button>`,
      )}
      ${overviewMetrics([
        ["Incoming shipments", d.incoming, "incoming", "On selected date", "incoming"],
        ["Outgoing bookings", d.bookings, "booking", "On selected date", "booking"],
        ["Deliveries completed", d.deliveries, "check", "On selected date", "deliveries"],
        ["Awaiting delivery", d.pending, "clock", "All pending incoming bilties", "bilties"],
      ])}
    </section>
 <div class="dashboard-workgrid"><section class="panel movement-panel"><div class="panel-head"><div><span class="section-kicker">THE BIG PICTURE</span><h2>Goods movement</h2><p>Shipments in the 7 days ending ${fmtdate(d.date)}</p></div><div class="chart-legend"><span><i></i>Incoming</span><span><i></i>Booking</span></div></div><div class="chart-summary"><strong>${num(trendTotal)}</strong><span>shipments recorded</span></div><div class="movement-chart" role="img" aria-label="${esc(d.trend.map((r) => fmtdate(r.dated) + ": " + r.incoming + " incoming, " + r.booking + " bookings").join("; "))}">${d.trend.map((r) => `<div class="chart-column"><div class="chart-track"><div class="chart-stack" style="height:${((r.incoming + r.booking) / max) * 100}%" title="${esc(fmtdate(r.dated))}: ${r.incoming} incoming, ${r.booking} bookings"><span class="chart-booking" style="flex:${r.booking}"></span><span class="chart-incoming" style="flex:${r.incoming}"></span></div></div><span>${fmtdate(r.dated).slice(0, 7)}</span></div>`).join("")}</div></section>
 <section class="panel pending-panel"><div class="panel-head"><div><span class="section-kicker">UP NEXT</span><h2>Delivery queue</h2><p>Pending goods by origin station</p></div><span class="count-badge">${num(d.pending)}</span></div><div class="panel-body">${d.stations.length ? d.stations.map((r, i) => `<div class="queue-station"><span class="station-symbol">${icon("pin")}</span><div><div class="station-label"><b>${esc(r.name || "Not recorded")}</b><span>${num(r.count)} bilties</span></div><div class="bar"><span style="width:${(r.count / Math.max(1, d.pending)) * 100}%"></span></div></div></div>`).join("") : '<div class="queue-clear">' + icon("check") + "<b>All caught up.</b><p>No incoming bilties are awaiting delivery.</p></div>"}<button class="btn queue-button" data-dashboard="delivery">Open delivery queue ${icon("arrow")}</button></div></section></div>
 <section class="panel recent-panel"><div class="panel-head"><div><span class="section-kicker">LATEST ACTIVITY</span><h2>Recent goods entries</h2><p>Your latest incoming shipments and bookings across all dates</p></div><button class="btn small" data-view="incoming">View incoming ${icon("arrow")}</button></div>${shipmentTable(d.recent, false)}</section>
 <div class="section-heading"><div><span class="section-kicker">LESS CLICKING. MORE DOING.</span><h2>Your everyday shortcuts</h2></div><button class="link" data-action="command">Find a task ${icon("search")}</button></div>
 ${availableGroups()
   .map(
     (g) =>
       `<section class="dashboard-section"><div class="dashboard-section-head"><h2>${g.title}</h2><p>${g.hint}</p></div><div class="dashboard-grid">${g.items.map(([key, title, desc, ic, color]) => `<button type="button" class="dashboard-tile ${color}" data-dashboard="${key}"><span class="tile-icon">${icon(ic)}</span><span class="tile-copy"><b>${title}</b><small>${desc}</small></span><span class="tile-arrow">${icon("arrow")}</span></button>`).join("")}</div></section>`,
   )
   .join(
     "",
   )}<div class="data-note">${icon("shield")}<span>Original records preserved · Backup ${fmtdate(session.backup_date)}. Goods entries do not automatically post accounting vouchers.</span><span>${num(d.customers)} customers</span></div>`
  );
}

async function openDashboard(key) {
  if (!dashboardAllowed(key))
    return toast("This action is not available for your account.");
  if (
    currentForm &&
    !confirm(APG.t("Leave this entry? Unsaved changes will be lost."))
  )
    return;
  currentForm = null;
  state.inquiry = null;
  state.deliveryMode = false;
  state.ledgerMode = "";
  state.group = "";
  state.status = "";
  state.station_id = "";
  if (["receipt", "payment", "journal"].includes(key)) {
    await navigate("accounts");
    voucherForm({ receipt: "RV", payment: "PV", journal: "JV" }[key]);
    return;
  }
  if (key === "customers116" || key === "customers117") {
    state.group = key.slice(-3);
    await navigate("customers");
    return;
  }
  if (key === "booking" || key === "incoming") {
    await navigate(key);
    if(key === "booking") return bookingForm(false);
    newShipment(key);
    return;
  }
  if (key === "delivery") {
    state.deliveryMode = true;
    state.status = "pending";
    await navigate("bilties");
    return;
  }
  const inquiries = {
    "booking-inquiry": {
      title: "Booking inquiry",
      kind: "booking",
      status: "",
    },
    "delivery-inquiry": {
      title: "Delivery inquiry",
      kind: "incoming",
      status: "delivered",
    },
    inquiry2: { title: "Inquiry-2 · All bilties", kind: "", status: "" },
  };
  if (inquiries[key]) {
    state.inquiry = inquiries[key];
    state.status = state.inquiry.status;
    await navigate("bilties");
    return;
  }
  if (key === "ledger" || key === "ledger-detail") {
    chooseLedger(key === "ledger" ? "summary" : "detail");
    return;
  }
  if (key === "new-account") {
    await accountForm();
    return;
  }
  if (key === "exit") await action("logout");
}
async function accountForm() {
  let groups = await api("account_groups");
  modal(
    "New account",
    "Choose an account group. A new code will be assigned automatically.",
    `<form id="account-form"><div class="form-grid">${field("name", "Account name *", "", "text", 'required maxlength="100"', true)}${selectField("group", "Account group *", [["", "Choose account group"], ...groups.map((g) => [g.MLCODE + "-" + g.MCODE, g.MCODE + " · " + g.MTITLE])], "", true)}${field("opening_dr", "Opening debit (Rs)", "0", "number", 'min="0" step="0.01"')}${field("opening_cr", "Opening credit (Rs)", "0", "number", 'min="0" step="0.01"')}${field("mobile", "Mobile", "", "tel")}${field("address", "Address", "", "text", "", true)}</div><p class="note">Enter an opening balance on one side only. Accounts in a customer group also appear in the customer directory.</p><div class="error" id="form-error" hidden></div><div class="form-actions">${btn("Cancel", "close-modal")}<button class="btn primary" type="submit">Create account</button></div></form>`,
  );
}

async function action(name, el) {
  if (!actionAllowed(name, el))
    return toast("This action is not available for your account.");
  switch (name) {
    case "my-profile":
      await navigate("profile");
      break;
    case "new-user":
      await userForm();
      break;
    case "edit-user":
      await userForm(el.dataset.id);
      break;
    case "choose-avatar":
      document.getElementById(el.dataset.input)?.click();
      break;
    case "remove-avatar": {
      const form = el.closest("form");
      form.querySelector('[name="avatar"]').value = "";
      form.querySelector(".photo-preview").innerHTML = avatarMarkup(
        {
          username:
            form.querySelector('[name="full_name"]')?.value || displayName(),
        },
        true,
      );
      break;
    }
    case "refresh-workspace":
      if ((currentForm || unifiedEditor?.dirty || (document.querySelector("#modal")?.open && modalValues() !== modalSnapshot)) && !confirm(APG.t("Refresh the app? Unsaved changes will be lost."))) break;
      location.reload();
      break;
    case "reload-app":
      location.reload();
      break;
    case "imported-data":
      await navigate("archive");
      break;
    case "all-reports":
      await navigate("reports");
      break;
    case "financial-ledger":
      closeModal();
      chooseLedger("detail");
      break;
    case "financial-dashboard":
      await navigate("financial-reports");
      break;
    case "account-overview-customers":
      if(canView("customer-goods-ledger")) await navigate("customer-goods-ledger");
      else toast("Customer ledger access is required to view details.");
      break;
    case "account-overview-category":
      state.expenseCategory=el.dataset.category;state.from=state.from||today();state.to=state.to||today();state.page=0;await navigate('expense-category',false);break;
    case "expense-category":
      if (el.closest('.sidebar')) toggleMenu(false);
      state.expenseCategory=el.dataset.category;state.from=state.to=today();state.page=0;
      await navigate("expense-category", false);
      break;
    case "profit-day":
      state.profitDateMode="day";state.from=state.to=state.from||today();state.page=0;await render();break;
    case "profit-range":
      state.profitDateMode="range";state.page=0;await render();break;
    case "profit-today":
      state.profitDateMode="day";state.from=state.to=today();state.page=0;await render();break;
    case "profit-month":
      state.to=today();state.from=state.to.slice(0,7)+'-01';await render();break;
    case "expense-category-today":
      state.from=state.to=today();await render();
      break;
    case "expense-category-history":
      state.from=session.history_start||"2017-10-28";state.to=today();await render();
      break;
    case "financial-report":
      if (el.closest('.sidebar')) toggleMenu(false);
      openFinancialReport(el.dataset.report);
      break;
    case "ledger-all-history":
      state.from = session.history_start || "2017-10-28";
      state.to = today();
      if(state.ledgerMode==='cashbook')state.cashBookDateMode='range';
      state.page = 0;
      await render();
      break;
    case "cash-book-day":
      state.cashBookDateMode='day';state.to=state.from||today();state.from=state.to;state.page=0;await render();
      break;
    case "cash-book-range":
      state.cashBookDateMode='range';state.page=0;await render();
      break;
    case "cash-book-today":
      state.cashBookDateMode='day';state.from=state.to=today();state.page=0;await render();
      break;
    case "dashboard-overview":
      await navigate("overview");
      break;
    case "new-account":
      await accountForm();
      break;
    case "menu":
      toggleMenu(!document.body.classList.contains("nav-open"));
      break;
    case "close-menu":
      toggleMenu(false);
      break;
    case "command":
      commandPalette();
      break;
    case "toggle-password": {
      let input = $("#f-password");
      input.type = input.type === "password" ? "text" : "password";
      el.textContent = input.type === "password" ? "Show" : "Hide";
      el.setAttribute("aria-pressed", String(input.type === "text"));
      break;
    }
    case "logout":
      await api("logout", {});
      session = await api("session");
      auth();
      break;
    case "clear-delivery-filters":
      state.search = state.from = state.to = "";
      state.page = 0;
      await render();
      break;
    case "refresh":
      render();
      break;
    case "expense-settings-category-new":
    case "expense-settings-category-edit": {
      const data=await api('expense_settings'),code=el.dataset.code||'',group=data.categories[code]||{name:'',visible:true};
      modal(code?'Edit expense category':'Add expense category','Choose whether this category appears in the Accounts sidebar.',`<form id="expense-settings-category-form"><input type="hidden" name="code" value="${esc(code)}">${field('name','Category name',group.name,'text','required maxlength="100"')}<label><input type="checkbox" name="visible" value="1" ${group.visible?'checked':''}> Show in Accounts sidebar</label><div class="error" id="form-error" hidden></div><div class="form-actions"><button class="btn primary" type="submit">Save category</button></div></form>`);break;
    }
    case "expense-settings-account-new":
    case "expense-settings-account-edit": {
      const data=await api('expense_settings'),account=data.accounts.find(a=>a.id===el.dataset.id);
      modal(account?'Edit expense account':'Add expense account',account?'The account code and category stay the same to preserve its ledger.':'Choose the category for this expense account.',`<form id="expense-settings-account-form"><input type="hidden" name="id" value="${esc(account?.id||'')}">${field('name','Account name',account?.name||'','text','required maxlength="100"')}${account?`<input type="hidden" name="group_code" value="${esc(account.group_code)}">${field('category_display','Category',data.categories[account.group_code]?.name||'','text','readonly')}`:selectField('group_code','Category',[['','Choose category'],...Object.entries(data.categories).map(([code,group])=>[code,group.name])],'',true)}<div class="error" id="form-error" hidden></div><div class="form-actions"><button class="btn primary" type="submit">Save account</button></div></form>`);break;
    }
    case "new-area":
    case "edit-area": {
      const original=el.dataset.name||'';
      modal(original?'Edit area':'Add area',original?'Customers assigned to this area will use the new name.':'Add an area for customer records and Daily Wasooli.',`<form id="workspace-area-form"><input type="hidden" name="original" value="${esc(original)}">${field('name','Area name *',original,'text','required maxlength="100"')}<div class="error" id="form-error" role="alert" hidden></div><div class="form-actions"><button class="btn primary" type="submit">Save area</button></div></form>`);
      break;
    }
    case "new-customer":
      await customerForm();
      break;
    case "customer":
      await customerForm(el.dataset.id);
      break;
    case "shipment":
      await showShipment(el.dataset.id);
      break;
    case "discard-incoming": {
      if(!isSuper()) throw Error("Only the super admin can discard pending entries.");
      const id=Number(el.dataset.id);
      if(!confirm(APG.t("Discard PENDING-"+id+"? It will be removed from Pending incoming goods."))) break;
      await api("discard_incoming",{id});
      if(currentForm?.pendingId===id) currentForm=null;
      await navigate("pending-incoming");toast("Pending entry discarded.");break;
    }
    case "review-incoming":
      await reviewIncoming(el.dataset.id);
      break;
    case "edit-shipment":
      await editShipment(el.dataset.id);
      break;
    case "new-incoming":
      newShipment("incoming");
      break;
    case "booking-tab":
      bookingTab = el.dataset.id;
      {
        const view = {dispatches:'booking-delivery',ledger:'booking-ledger'}[bookingTab] || 'booking';
        if(state.view!==view){await navigate(view);break;}
      }
      state.page = 0;
      await render();
      break;
    case "booking-goods-status":
      bookingGoodsStatus=el.dataset.id;
      state.page=0;
      await render();
      break;
    case "booking-station":
      bookingStation = String(el.dataset.id);
      state.page = 0;
      await render();
      break;
    case "booking-add":
      await bookingForm(false);
      break;
    case "booking-dispatch-add":
      await bookingForm(true);
      break;
    case "booking-receive":
      await bookingReceiveForm(el.dataset.id);
      break;
    case "booking-dispatch-detail":
      await bookingDispatchDetail(el.dataset.id);
      break;
    case "new-booking":
      await bookingForm(false);
      break;
    case "cancel-shipment":
      if (confirm(APG.t("Discard this unsaved shipment?"))) {
        currentForm = null;
        render();
      }
      break;
    case "shipment-back":
      captureShipment();
      currentForm.step--;
      shipmentForm();
      break;
    case "add-bilty":
      openBilty();
      break;
    case "edit-bilty":
      openBilty(Number(el.dataset.index));
      break;
    case "edit-goods-category":
      editGoodsCategory(el.dataset.id,"category");break;
    case "edit-goods-subcategory":
      editGoodsCategory(el.dataset.id,"subcategory");break;
    case "select-goods-type":
      selectGoodsType(el.dataset.id);
      break;
    case "temporary-goods":
    case "temporary-goods-page":
      await temporaryGoods(el.dataset.id,Number(el.dataset.page||0)); break;
    case "temporary-convert":
      temporaryConvert(el.dataset.id); break;
    case "select-bilty-customer":
      selectBiltyCustomer(el.dataset.id);
      break;
    case "cancel-bilty":
      closeBilty();
      break;
    case "remove-bilty":
      if (currentForm.items[Number(el.dataset.index)]?.id) throw Error("Existing bilties cannot be removed. Edit their details instead.");
      if (confirm(APG.t("Remove this bilty from the shipment?"))) {
        currentForm.items.splice(Number(el.dataset.index), 1);
        shipmentForm();
      }
      break;
    case "prev":
      state.page--;
      render();
      break;
    case "next":
      state.page++;
      render();
      break;
    case "delivery-new":
      selected.clear();
      recordDelivery();
      break;
    case "delivery-fetch":
      clearTimeout(deliveryLookupTimer);
      await fetchDeliveryBilty();
      break;
    case "delivery-add":
      addDeliveryRow(deliveryMatches.get(Number(el.dataset.id)));
      break;
    case "walkin-pay-full": {
      const row=selected.get(Number(el.dataset.id)),form=$('#delivery-form');if(!row||!form)break;
      form.elements.namedItem('walkin_received_'+row.id).value=amount(Math.max(0,walkinAmounts(row,deliveryValues()).due));updateDeliveryWarnings();break;
    }
    case "walkin-pay-all": {
      const values=deliveryValues(),total=[...selected.values()].reduce((sum,row)=>sum+Math.max(0,walkinAmounts(row,values).due),0);
      allocateWalkinTotal(amount(total));updateDeliveryWarnings();break;
    }
    case "delivery-next-row":
      $("#delivery-bilty-number")?.focus();
      break;
    case "delivery-remove": {
      const values = deliveryValues();
      selected.delete(Number(el.dataset.id));
      ++deliveryLookupSequence;
      recordDelivery(values);
      break;
    }
    case "report-pending":
      state.inquiry = null;
      state.deliveryMode = false;
      state.status = "pending";
      state.station_id = "";
      navigate("bilties");
      break;
    case "bilty":
      showBilty(el.dataset.id);
      break;
    case "review-munshi-submission":
      await reviewMunshiSubmission(el.dataset.id);
      break;
    case "discard-munshi-submission":
      if(!confirm(APG.t("Discard this pending entry?")))break;
      await api("discard_munshi_submission",{id:Number(el.dataset.id),version:el.dataset.version});await render();toast("Pending entry discarded.");
      break;
    case "review-pending-delivery":
      await reviewPendingDelivery(el.dataset.id);
      break;
    case "discard-pending-delivery":
      if(!confirm(APG.t("Discard this pending delivery? The bilties will be available for delivery again.")))break;
      await api('discard_delivery_submission',{id:Number(el.dataset.id)});await render();toast('Pending delivery discarded.');
      break;
    case "cash-pay-full":
    case "cash-pay-none": {
      const line=cashReceivingInvoice.lines.find(row=>row.delivery_item_id===Number(el.dataset.id));if(!line)break;
      const due=name==='cash-pay-full'?Math.max(0,line.balance):0,bilty=Math.min(due,Math.max(0,line.bilty_due-line.bilty_received));
      $('#delivery-cash-form [name="bilty_received_'+line.delivery_item_id+'"]').value=amount(bilty);
      $('#delivery-cash-form [name="service_received_'+line.delivery_item_id+'"]').value=amount(due-bilty);updateCashReceivingTotals();break;
    }
    case "review-pending-cash":
      await reviewPendingCash(el.dataset.id);
      break;
    case "discard-pending-cash":
      if(!confirm(APG.t('Discard this pending cash collection? No customer or cash balances will change.')))break;
      await api('discard_cash_collection',{id:Number(el.dataset.id)});await render();toast('Pending cash collection discarded.');
      break;
    case "previous-bilty-details":
      await showPreviousBiltyDetails(el.dataset.account,Number(el.dataset.exclude||0),Number(el.dataset.page||0));
      break;
    case "close-customer-dues":
      $('#customer-balance-dialog')?.close();
      break;
    case "refresh-customer-dues":
      await loadCustomerDues($(el.dataset.context==='cash'?'#cash-prior-balances':'#delivery-prior-balances'));
      break;
    case "view-delivery-bilties":
      await showDeliveryCashDetails(el.dataset.id,null,true);
      break;
    case "view-delivery-cash":
      await unifiedOpen(el.dataset.id);
      break;
    case "receive-delivery-cash":
      await unifiedOpen(el.dataset.id);
      break;
    case "cash-mode":
      cashMode=el.dataset.value;state.page=0;state.search='';await render();
      break;
    case "record-delivery":
      recordDelivery();
      break;
    case "edit-delivery":
      await editDelivery(el.dataset.id);
      break;
    case "delivery":
      await unifiedOpen(el.dataset.id);
      break;
    case "clear-selection":
      selected.clear();
      render();
      break;
    case "new-voucher":
      voucherForm();
      break;
    case "voucher":
      await showVoucher(el.dataset.id);
      break;
    case "cash-book-add": {
      const accounts=lookups.accounts.filter(a=>a.status==='A'&&/^1-(101|106)-/.test(a.id));
      modal('Add cash to cashbook','Record a loan received into a cash or bank account.',`<form id="cash-book-add-form"><div class="form-grid">${selectField('cash_account_id','Cash / bank account',accounts.map(a=>[a.id,a.name]),listData.account.id,true)}${field('amount','Amount (Rs)','','number','required min="0.01" step="0.01" data-money="true"')}${field('lender','Lender name','','text','required maxlength="150"',true)}${field('notes','Notes','','text','maxlength="500"',true)}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Add cash to cashbook</button></div></form>`);
      $('#cash-book-add-form').cashRequestKey=crypto.randomUUID();
      break;
    }
    case "cash-book-entry":
      await showCashBookEntry(el.dataset.source,el.dataset.accountId,Number(el.dataset.rowId));
      break;
    case "add-voucher-line": {
      let n =
        Math.max(...$$(".voucher-line").map((e) => Number(e.dataset.line))) + 1;
      $("#voucher-lines").insertAdjacentHTML("beforeend", voucherLine(n));
      break;
    }
    case "remove-voucher-line":
      el.closest(".voucher-line").remove();
      updateVoucherSummary();
      break;
    case "choose-ledger":
      chooseLedger();
      break;
    case "report-ledger":
      closeModal();
      state.account_id = el.dataset.id;
      state.ledgerMode = "detail";
      state.page = 0;
      await navigate("ledger", false);
      break;
    case "customer-ledger":
      closeModal();
      state.account_id = el.dataset.id;
      state.ledgerMode = el.dataset.ledgerMode || "";
      if(state.ledgerMode === "cashbook"){state.cashBookSource = "new";state.cashBookDateMode='day';}
      state.from = el.dataset.from || (state.ledgerMode === "cashbook" ? today() : recentHistoryStart());
      state.to = el.dataset.to || today();
      state.page = 0;
      navigate("ledger", false);
      break;
    case "close-modal":
      requestCloseModal();
      break;
    case "print-dialog":
      openThermalPreview("dialog");
      break;
    case "print-page":
      if(state.view === 'ledger' && state.ledgerMode === 'cashbook' && listData?.account){
        const original=listData,rows=[...original.rows],pages=Math.ceil(original.total/original.page_size);
        for(let page=0;page<pages;page++){if(page===original.page)continue;const data=await api('ledger',null,{account_id:original.account.id,source:original.source,from:original.from,to:original.to,page});if(data.total!==original.total||data.opening!==original.opening||data.closing!==original.closing)throw Error('The cash book changed while preparing the report. Please try printing again.');rows.push(...data.rows.map(row=>({...row,_cashbook_page:page})));}
        const pageRows=original.rows.map(row=>({...row,_cashbook_page:original.page}));rows.splice(0,original.rows.length,...pageRows);rows.sort((a,b)=>a._cashbook_page-b._cashbook_page);listData={...original,rows,page:0,page_size:Math.max(original.total,1)};
        try{openThermalPreview('page');}finally{listData=original;}
      }else openThermalPreview("page");
      break;
    case "thermal-close":
      closeThermalPreview();
      break;
    case "thermal-confirm":
      updateThermalPage();
      APG.localise();
      window.print();
      break;
    case "export":
      exportCSV();
      break;
    case "new-station":
      stationForm();
      break;
    case "station":
      stationForm(el.dataset.id);
      break;
    case "backup-mode":
      backupMode = el.dataset.value; await render(); break;
    case "backup-kind":
      backupKind = el.dataset.value; await render(); break;
    case "backup-restore":
      restoreBackupForm(el.dataset.id); break;
    case "backup": {
      el.disabled = true;
      try {
        let r = await api("backup", {});
        toast(r.message);
        if(state.view === "backups") await render();
      } finally {
        el.disabled = false;
      }
      break;
    }
    default:
      if (name.startsWith("report-")) navigate(name.slice(7));
  }
}
function updateVoucherSummary() {
  let dr = 0,
    cr = 0;
  $$(".voucher-line").forEach((el) => {
    let n = el.dataset.line;
    dr += Math.round(Number($(`[name="debit_${n}"]`).value || 0) * 100);
    cr += Math.round(Number($(`[name="credit_${n}"]`).value || 0) * 100);
  });
  $("#voucher-balance").textContent =
    dr === cr && dr > 0
      ? "Balanced ✓"
      : "Difference: " + cash(Math.abs(dr - cr));
  $("#voucher-total").textContent = cash(dr);
}
document.addEventListener("click", (e) => {
  let el = e.target.closest("[data-action],[data-view],[data-dashboard]");
  if (!el) return;
  e.preventDefault();
  if (el.dataset.view === "customers") state.group = "";
  Promise.resolve(
    el.dataset.dashboard
      ? openDashboard(el.dataset.dashboard)
      : el.dataset.view
        ? navigate(el.dataset.view)
        : action(el.dataset.action, el),
  ).catch((err) => toast(err.message));
});
let searchTimer;
document.addEventListener("input", (e) => {
  if (e.target.id === "area-settings-search") {
    const q=e.target.value.trim().toLocaleLowerCase();
    document.querySelectorAll('[data-area-name]').forEach(row=>{row.hidden=!row.dataset.areaName.includes(q);});
  }
  if (e.target.id === "list-search") {
    clearTimeout(searchTimer);
    state.search = e.target.value;
    state.page = 0;
    let start = e.target.selectionStart;
    searchTimer = setTimeout(async () => {
      await render();
      let input = $("#list-search");
      if (input) {
        input.focus();
        input.setSelectionRange(start, start);
      }
    }, 350);
  }
  if (e.target.id === "bilty-customer-search") {
    const quick=$("#quick-customer-form"); if(quick){quick.hidden=true;quick.innerHTML="";}
    $('#bilty-form [name="account_id"]').value = "";
    $("#bilty-customer-hint").textContent =
      "Choose a customer from the results below.";
    customerSuggestions();
  }
  if (e.target.closest("#bilty-form")) updateBiltyTotals();
  if (e.target.closest("#delivery-form")) {if(e.target.name==='walkin_total_received')allocateWalkinTotal(e.target.value);updateDeliveryWarnings();}
  if (e.target.id === "delivery-bilty-number") {
    clearTimeout(deliveryLookupTimer);
    deliveryLookupTimer = setTimeout(fetchDeliveryBilty, 450);
  }
  if (e.target.closest("#shipment-form") && currentForm?.step <= 1) {
    captureShipment();
    $("#sum-qty").textContent = num(
      currentForm.items.reduce((s, i) => s + Number(i.qty || 0), 0),
    );
    $("#sum-advance").textContent = cash(
      currentForm.items.reduce(
        (s, i) => s + Math.round(Number(i.advance || 0) * 100),
        0,
      ),
    );
    $("#sum-total").textContent = shipmentSidebarTotal(currentForm);
    if ($("#sum-truck-balance")) $("#sum-truck-balance").textContent = shipmentTruckBalance(currentForm);
  }
  if (e.target.closest("#voucher-lines")) updateVoucherSummary();
});
document.addEventListener("change", (e) => {
  let t = e.target;
  if(t.id==='profit-select-month'){
    const match=/^(\d{4})-(\d{2})$/.exec(t.value);if(!match)return;
    const year=Number(match[1]),month=Number(match[2]);if(year<100||month<1||month>12)return;
    const last=new Date(Date.UTC(year,month,0)).getUTCDate();state.profitDateMode='range';state.from=`${match[1]}-${match[2]}-01`;state.to=`${match[1]}-${match[2]}-${String(last).padStart(2,'0')}`;state.page=0;render();return;
  }
  if(t.id==='profit-day-date'){
    state.from=state.to=t.value||today();state.page=0;render();return;
  }
  if(t.id==='cash-book-date'){
    state.from=state.to=t.value||today();state.page=0;render();return;
  }
  if (t.dataset.select) {
    let id = Number(t.dataset.select);
    if (t.checked)
      selected.set(
        id,
        listData.rows.find((r) => r.id === id),
      );
    else selected.delete(id);
    let b = $('[data-action="record-delivery"]');
    if (b)
      b.innerHTML =
        icon("check") +
        "Record delivery" +
        (selected.size ? " (" + selected.size + ")" : "");
    return;
  }
  const changes = {
    "cash-book-source": "cashBookSource",
    "cash-book-account": "account_id",
    "archive-table": "archiveTable",
    "customer-group": "group",
    "filter-from": "from",
    "filter-to": "to",
    "bilty-status": "status",
    "station-filter": "station_id",
    "bilty-area": "biltyArea",
    "working-date": "date",
  };
  if (changes[t.id]) {
    state[changes[t.id]] = t.value;
    if(((state.view==='ledger'&&state.ledgerMode==='cashbook')||state.view==='expense-category'||state.view==='account-overview'||(state.view==='financial-detail'&&state.financialReport==='profit'))&&state.from&&state.to&&state.from>state.to){if(t.id==='filter-from')state.to=state.from;else if(t.id==='filter-to')state.from=state.to;}
    state.page = 0;
    render();
  }
});
function validCustomerPhone(value) {
  const phone = String(value || '').trim();
  const digits = phone.replace(/\D/g, '');
  return /^\+?[0-9 ()-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
}
async function submitForm(form, submitter) {
  if (form.dataset.photoLoading)
    throw Error("Wait for your photo preview to finish loading.");
  let data = Object.fromEntries(new FormData(form));
  switch (form.getAttribute("id")) {
    case "pending-delivery-review-form": {
      const review=form.submission,p=review.payload;
      const items=review.items.map(row=>({id:row.id,loading:data['loading_'+row.id],suzuki:data['suzuki_'+row.id],discount:data['discount_'+row.id],bilty_received:'0',service_received:'0'}));
      const payload={...p,dated:data.dated,receiver:data.receiver,mobile:data.mobile,cnic:data.cnic,remarks:data.remarks,items,pending_id:review.id,pending_version:review.version};
      if(review.hasCash){
        payload.delivery_mode='walkin';
        payload.walkin_cash={request_key:review.requestKey,cash_account_id:data.cash_account_id,notes:p.walkin_cash?.notes||p.notes||'',items:review.items.map(row=>({id:row.id,bilty_received:data['bilty_received_'+row.id],service_received:data['service_received_'+row.id]}))};
      }
      await api('update_pending_delivery',payload);modalSnapshot=null;closeModal();await render();toast('Entry updated.');
      break;
    }
    case "booking-filter":
      bookingStation = data.station_id ?? bookingStation;
      bookingSearch = data.search ?? bookingSearch;
      bookingDriverSearch = data.driver_search ?? bookingDriverSearch;
      bookingDriverStatus = data.driver_status ?? bookingDriverStatus;
      bookingTripSearch = data.trip_search ?? bookingTripSearch;
      bookingTripStatus = data.trip_status ?? bookingTripStatus;
      state.page = 0;
      await render();
      break;
    case "booking-add-form": {
      const result=await api('booking_goods_save',{...data,request_key:form.bookingKey});
      bookingTab='goods';bookingGoodsStatus='awaiting';bookingStation='';bookingSearch='';state.page=0;
      closeModal();await navigate('booking');toast(result.pending?'Booking submitted for approval.':'Booking saved.');
      break;
    }
    case "booking-receive-form": {
      const result=await api('booking_driver_receive',{...data,request_key:form.bookingKey});
      closeModal();await render();toast(result.pending?'Driver payment submitted for approval.':'Driver payment saved to Cash Book.');
      break;
    }
    case "booking-dispatch-form": {
      const items=new FormData(form).getAll('items');
      const payload={...data,items};
      if(form.bookingReview){
        const result=await api('booking_dispatch_save',{...payload,review_version:form.bookingReview,request_key:form.bookingKey});
        bookingTab='dispatches';bookingStation='';state.page=0;
        closeModal();await navigate('booking-delivery');toast(result.pending?'Booking delivery submitted for approval.':'Booking delivery settled.');
      }else{
        const review=await api('booking_review',payload);
        if(JSON.stringify(new FormData(form).getAll('items'))!==JSON.stringify(items)||form.elements.station_id.value!==data.station_id||['dated','driver','driver_mobile','driver_cnic'].some(name=>form.elements[name].value!==data[name]))return;
        form.bookingReview=review.version;
        const due=Math.max(0,Number(review.totals.driver_net));
        const previous=Number(review.previous.outstanding);
        const payment=due>0 ? `<div class="form-grid">${field('cash_received','Cash received for this trip (Rs) *','','number',`required min="0" max="${due/100}" step="0.01" inputmode="decimal" placeholder="Enter 0 if unpaid"`)}<div class="field"><label for="booking-receivable-preview">Total driver outstanding after payment</label><output id="booking-receivable-preview">${cash(previous+due)}</output></div></div>` : '';
        $('#booking-review',form).innerHTML='<h3>Review driver settlement</h3>'+bookingSettlement(review.totals)+bookingSettlementMetrics([['Previous driver outstanding',previous],['Current trip outstanding',due],['Total driver outstanding',previous+due]])+payment;
        form.elements.cash_received?.addEventListener('input',event=>{
          const received=Math.round(Number(event.target.value)*100);
          $('#booking-receivable-preview',form).textContent=cash(previous+Math.max(0,due-received));
        });
        form.elements.cash_received?.focus({preventScroll:true});
        $('[type="submit"]',form).textContent='Confirm and settle';
        $('#booking-review',form).scrollIntoView({block:'nearest'});
      }
      break;
    }
    case "cash-book-add-form": {
      await api('save_cashbook_deposit',{...data,request_key:form.cashRequestKey});
      modalSnapshot=null;closeModal();await render();toast('Cash added to cashbook.');break;
    }
    case "profile-form": {
      await api("save_profile", data);
      session = await api("session");
      shell();
      await navigate("profile");
      toast("Your profile is updated.");
      break;
    }
    case "password-form": {
      if (data.new_password !== data.confirm_password)
        throw Error("The new passwords do not match.");
      await api("change_password", {
        current_password: data.current_password,
        new_password: data.new_password,
      });
      session = await api("session");
      form.reset();
      modalSnapshot = modalValues();
      toast("Password changed. Other sessions have been signed out.");
      break;
    }
    case "user-form": {
      const permissions = $$('[name="permission"]:checked', form).map(
        (el) => el.value,
      );
      delete data.permission;
      await api("save_user", { ...data, permissions });
      closeModal();
      session = await api("session");
      shell();
      await navigate("users");
      toast("User and permissions saved.");
      break;
    }

    case "expense-settings-category-form":
    case "expense-settings-account-form":
      await api(form.id==='expense-settings-category-form'?'save_expense_category_settings':'save_expense_account_settings',data);await refreshLookups();closeModal();shell();await render();toast('Expense settings saved.');break;
    case "workspace-area-form":
      await api('save_workspace_area',data);await refreshLookups();closeModal();await render();toast('Area saved.');break;
    case "goods-rename-form":
      await api("update_goods_category",data);closeModal();await refreshLookups();await render();toast("Name updated.");break;
    case "goods-category-form":
      await api("save_goods_category",{name:data.category_name});await refreshLookups();await render();toast("Category added.");break;
    case "goods-subcategory-form":
      await api("save_goods_category",{name:data.subcategory_name,category_id:data.category_id});await refreshLookups();await render();toast("Subcategory added.");break;
    case "backup-restore-form": {
      const result = await api("backup_restore",data);
      closeModal();currentForm=null;selected.clear();session=await api("session");auth();toast(result.message);break;
    }
    case "auth-form":
      await api(session.setup ? "setup" : "login", data);
      session = await api("session");
      await refreshLookups();
      shell();
      await navigate(initialView(), false);
      break;
    case "global-search":
      if (
        currentForm &&
        !confirm(APG.t("Leave this entry? Unsaved changes will be lost."))
      )
        return;
      currentForm = null;
      state.inquiry = null;
      state.deliveryMode = false;
      state.status = "";
      state.station_id = "";
      state.page = 0;
      state.search = data.q;
      await navigate("bilties", false);
      break;
    case "account-form": {
      let r = await api("save_account", data);
      await refreshLookups();
      closeModal();
      toast("Account " + r.id + " created.");
      state.account_id = r.id;
      state.ledgerMode = "detail";
      await navigate("ledger");
      break;
    }
    case "temporary-convert-form":
      if (!validCustomerPhone(data.mobile)) throw Error('Enter a valid phone number with 7 to 15 digits.');
      await api('promote_temporary_customer',data); await refreshLookups(); closeModal(); toast('Customer added to the main list.'); await render(); break;
    case "customer-form":
      await api("save_customer", data);
      await refreshLookups();
      closeModal();
      toast("Customer saved.");
      await render();
      break;
    case "bilty-form":
      await saveBilty(submitter?.value || "save");
      break;
    case "shipment-form":
      captureShipment();
      if (currentForm.step < 2) {
        if (currentForm.step === 1) {
          if (!currentForm.items.length)
            throw Error("Add at least one bilty before continuing.");
          for (let i of currentForm.items) {
            if (
              !lookups.accounts.some(
                (a) => a.id === i.account_id && a.customer && a.status === "A",
              )
            )
              throw Error(
                "Choose a customer from the suggestions for every bilty.",
              );

          }
        }
        currentForm.step++;
        shipmentForm();
      } else {
        let r = await api("save_shipment", {
          ...currentForm.header,
          id: currentForm.id,
          version: currentForm.version,
          pending_id: currentForm.pendingId,
          ...(currentForm.pendingId?{update_pending:currentForm.updatePending,pending_version:currentForm.pendingVersion}:{}),
          kind: currentForm.kind,
          items: currentForm.items,
        });
        let kind = currentForm.kind,updated=!!currentForm.updatePending;
        currentForm = null;
        if(updated){await navigate(state.view==='approvals'?'approvals':'pending-incoming');toast('Entry updated.');break;}
        if(r.pending){await navigate("pending-incoming");toast(r.reference + " submitted for approval.");break;}
        await navigate(kind);
        toast(r.reference + " saved." + (r.warnings?.length ? " Warning: " + r.warnings.join(" ") : ""));
        await showShipment(r.id);
      }
      break;
    case "delivery-form": {
      if (!selected.size) throw Error("Add at least one bilty before saving.");
      if($("#delivery-bilty-number",form)?.value.trim())throw Error("Fetch and add the entered bilty before saving, or clear its number.");
      let items = [...selected.values()].map((r) => ({
        id: r.id,
        discount: data["discount_" + r.id],
        bilty_received: deliveryEdit?.id && !deliveryEdit.cash_workflow ? data["bilty_received_" + r.id] : "0",
        service_received: deliveryEdit?.id && !deliveryEdit.cash_workflow ? data["service_received_" + r.id] : "0",
        loading: data["loading_" + r.id],
        suzuki: data["suzuki_" + r.id],
      }));
      const walkinCash=deliveryWalkin?{request_key:data.walkin_request_key,cash_account_id:data.walkin_cash_account,notes:data.walkin_cash_notes,items:[...selected.values()].map(row=>{const split=walkinAmounts(row,data);return {id:row.id,bilty_received:amount(split.bilty_received),service_received:amount(split.service_received)};})}:null;
      let r = await api(deliveryEdit?.id ? "update_delivery" : "save_delivery", {
        ...(deliveryEdit || {}),
        delivery_mode: data.delivery_mode || 'standard',
        ...(walkinCash?{walkin_cash:walkinCash}:{}),
        dated: data.dated,
        receiver: data.receiver,
        mobile: data.mobile,
        cnic: data.cnic,
        remarks: data.remarks,
        items,
      });
      deliveryEdit=null;
      selected.clear();
      closeModal();
      if(r.pending){await navigate("pending-deliveries");toast(r.reference + " submitted for approval.");break;}
      await navigate("deliveries");
      if(r.pending_cash){await navigate('pending-cash');toast('Walk-in delivery saved. Cash submitted for admin approval.');break;}
      if(r.cash_recorded){toast('Walk-in delivery and cash saved.');await showDelivery(r.id);break;}
      toast(r.reference + " saved." + (r.warnings?.length ? " Warning: " + r.warnings.join(" ") : ""));
      await showDelivery(r.id);
      break;
    }
    case "delivery-cash-form": {
      const invoice=cashReceivingInvoice,items=invoice.lines.map(line=>({id:line.delivery_item_id,bilty_received:data['bilty_received_'+line.delivery_item_id],service_received:data['service_received_'+line.delivery_item_id]}));
      const total=items.reduce((sum,line)=>sum+Number(line.bilty_received||0)+Number(line.service_received||0),0);
      if(!total&&!confirm(APG.t('No cash entered. Leave the full unpaid amount on the customer account?')))break;
      const result=await api(cashReview?'update_pending_cash':'receive_delivery_cash',{delivery_id:invoice.header.id,version:invoice.version,request_key:cashReceivingKey,...(cashReview?{pending_id:cashReview.id,pending_version:cashReview.version}:{}),dated:data.dated,cash_account_id:data.cash_account_id,notes:data.notes,items});
      cashReview=null;closeModal();
      if(result.pending){await navigate('approvals');toast('Entry updated.');break;}
      await navigate('delivery-cash');toast('Delivery cash recorded. Customer balances updated.');await receiveDeliveryCash(invoice.header.id);
      break;
    }
    case "voucher-form": {
      let lines = $$(".voucher-line", form).map((el) => {
        let n = el.dataset.line;
        return {
          account_id: accountID(data["account_" + n]),
          debit: data["debit_" + n],
          credit: data["credit_" + n],
        };
      });
      let r = await api("save_voucher", {
        kind: data.kind,
        dated: data.dated,
        memo: data.memo,
        lines,
      });
      closeModal();
      await navigate("accounts");
      toast(r.reference + " posted.");
      await showVoucher(r.id);
      break;
    }
    case "ledger-form":
      if (!lookups.accounts.some((a) => a.id === data.account_id && a.status === 'A'))
        throw Error("Choose a customer or account from the suggestions.");
      if (data.from > data.to)
        throw Error("Start date must be before end date.");
      state.account_id = data.account_id;
      state.from = data.from;
      state.to = data.to;
      state.page = 0;
      closeModal();
      await navigate("ledger", false);
      break;
    case "station-form":
      await api("save_station", data);
      await refreshLookups();
      closeModal();
      toast("Station saved.");
      await render();
      break;
  }
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target,
    buttons = $$('[type="submit"]', form);
  if (form.dataset.busy) return;
  form.dataset.busy = "1";
  buttons.forEach((b) => (b.disabled = true));
  let err = $("#form-error, [data-form-error]", form);
  if (err) err.hidden = true;
  try {
    await submitForm(form, e.submitter);
  } catch (error) {
    if (err?.isConnected) {
      err.textContent = error.message;
      err.hidden = false;
      err.scrollIntoView({ block: "nearest" });
    } else toast(error.message);
  } finally {
    delete form.dataset.busy;
    buttons.forEach((b) => (b.disabled = false));
  }
});

function incomingFocusNext(field, backwards = false) {
  const form=field.form;
  const fields=[...form.querySelectorAll('input:not([type=hidden]),select,textarea,[type=submit]')]
    .filter(control=>!control.disabled&&!control.readOnly&&control.getClientRects().length&&!control.closest('[hidden]'));
  const next=fields[fields.indexOf(field)+(backwards?-1:1)];
  if(next){next.focus();if(['text','tel','search','number'].includes(next.type))next.select?.();}
}
document.addEventListener('keydown',event=>{
  if(currentForm?.kind!=='incoming'||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
  const field=event.target;
  if(!field.matches('#shipment-form input:not([type=hidden]),#shipment-form select,#bilty-form input:not([type=hidden]),#bilty-form select'))return;
  if(event.key!=='Enter'&&event.key!=='Tab')return;
  if(event.key==='Enter'&&event.shiftKey)return;
  if(field.matches('select')&&event.key==='Enter'&&(!field.value||field.dataset.dropdownOpen==='true'))return;
  if(field.closest('#quick-customer-form')&&!field.closest('#quick-customer-form[hidden]'))return;
  if(event.key==='Enter'){
    if(field.id==='bilty-customer-search'&&!$('#bilty-customer-results').hidden&&pickerIndex>=0&&pickerMatches[pickerIndex]){
      selectBiltyCustomer(pickerMatches[pickerIndex].id);
    }
    if(field.id==='bilty-goods-search'&&!$('#bilty-goods-results').hidden&&goodsPickerMatches.length){
      const match=goodsPickerMatches[Math.max(0,goodsPickerIndex)];
      selectGoodsType(match.id);
      if(String(match.id)==='other'){event.preventDefault();event.stopImmediatePropagation();return;}
    }
  }
  if(field.id==='bilty-customer-search')hideCustomerSuggestions();
  if(field.id==='bilty-goods-search')hideGoodsSuggestions();
  event.preventDefault();event.stopImmediatePropagation();
  if(event.repeat)return;
  if(event.key==='Enter'&&field.matches('#bilty-form [name="detail"]')){
    $('#bilty-form [name="bilty_amount"]').focus();
    return;
  }
  incomingFocusNext(field,event.key==='Tab'&&event.shiftKey);
},true);

document.addEventListener("keydown", (e) => {
  if (
    e.key === "Enter" &&
    e.target.closest("#bilty-form") &&
    e.target.id !== "bilty-customer-search" &&
    e.target.id !== "bilty-goods-search" &&
    e.target.tagName === "INPUT"
  ) {
    e.preventDefault();
    $("#bilty-form").requestSubmit($('#bilty-form [value="save"]'));
  }
});
document.addEventListener("focusin", (e) => {
  if (e.target.id === "bilty-customer-search") customerSuggestions();
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".customer-picker")) hideCustomerSuggestions();
});
document.addEventListener("keydown", (e) => {
  if (e.target.id !== "bilty-customer-search") return;
  const list = $("#bilty-customer-results");
  if (e.key === "Escape" && list && !list.hidden) {
    e.preventDefault();
    e.stopPropagation();
    hideCustomerSuggestions();
    return;
  }
  if (["ArrowDown", "ArrowUp"].includes(e.key)) {
    e.preventDefault();
    if (list.hidden) customerSuggestions();
    pickerIndex = Math.max(
      0,
      Math.min(
        pickerMatches.length - 1,
        pickerIndex + (e.key === "ArrowDown" ? 1 : -1),
      ),
    );
    $$('[role="option"]', list).forEach((o, n) => {
      o.setAttribute("aria-selected", String(n === pickerIndex));
      if (n === pickerIndex) {
        e.target.setAttribute("aria-activedescendant", o.id);
        o.scrollIntoView({ block: "nearest" });
      }
    });
  }
  if (e.key === "Enter" && list && !list.hidden) {
    e.preventDefault();
    if (pickerIndex >= 0 && pickerMatches[pickerIndex])
      selectBiltyCustomer(pickerMatches[pickerIndex].id);
    else {
      hideCustomerSuggestions();
      $("#f-bilty")?.focus();
    }
  }
});
$("#modal").addEventListener("cancel", (e) => {
  e.preventDefault();
  requestCloseModal();
});

window.addEventListener("afterprint", () =>
  document.body.classList.remove("print-dialog", "print-page"),
);
window.addEventListener("beforeunload", (e) => {
  if (currentForm || unifiedEditor?.dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
let userDirectory;
function photoFields(user, id) {
  return `<div class="profile-photo-editor"><div class="photo-preview">${avatarMarkup(user, true)}</div><div><b>Profile photo</b><p>JPEG, PNG or WebP. Your photo is cropped to a square.</p><div class="buttons"><button type="button" class="btn small" data-action="choose-avatar" data-input="${id}">${icon("plus")}Choose photo</button><input type="file" class="photo-upload" id="${id}" hidden accept="image/jpeg,image/png,image/webp"><button type="button" class="btn small" data-action="remove-avatar">Remove</button></div></div><input type="hidden" name="avatar" value="${esc(user.avatar || "")}"></div>`;
}
function personalFields(user) {
  return `<div class="form-grid">${field("full_name", "Full name *", user.full_name || user.username || "", "text", 'required maxlength="100"', true)}${field("job_title", "Job title", user.job_title, "text", 'maxlength="80"')}${field("email", "Email", user.email, "email", 'maxlength="120"')}${field("phone", "Phone", user.phone, "tel", 'maxlength="40"')}${field("bio", "About / notes", user.bio, "text", 'maxlength="500"', true)}</div>`;
}
async function profilePage() {
  const user = await api("profile");
  return (
    head("My profile", "The person behind your workspace.") +
    `<div class="profile-layout"><aside class="panel profile-summary">${avatarMarkup(user, true)}<h2>${esc(user.full_name || user.username)}</h2><p>${esc(user.job_title || "APG workspace member")}</p><span class="tag ${user.role === "super_admin" ? "orange" : "green"}">${icon("shield")}${esc(roleLabel(user.role))}</span><div class="profile-facts"><div><span>Username</span><b>${esc(user.username)}</b></div><div><span>Account status</span><b>Active</b></div><div><span>Workspace</span><b>Azad Pakistan Goods</b></div></div><div class="note-box">${user.role === "super_admin" ? "You have full access. Your super admin account cannot be disabled or demoted." : "Your super admin manages your role and permissions. Profile changes do not change your access."}</div></aside><div class="profile-main"><section class="panel"><div class="panel-head"><div><span class="section-kicker">MAKE IT YOURS</span><h2>Personal details</h2><p>Your photo and details appear with your account.</p></div></div><form id="profile-form" class="panel-body">${photoFields(user, "profile-photo")}${personalFields(user)}<div class="error" id="form-error" role="alert" hidden></div><div class="form-actions"><span class="note">Username and access are managed separately.</span><button type="submit" class="btn primary">${icon("check")}Save profile</button></div></form></section><section class="panel password-panel"><div class="panel-head"><div><span class="section-kicker">ACCOUNT SECURITY</span><h2>Change password</h2><p>Other sessions are signed out when you change your password.</p></div></div><form id="password-form" class="panel-body"><div class="form-grid">${field("current_password", "Current password *", "", "password", 'required autocomplete="current-password" maxlength="128"', true)}${field("new_password", "New password *", "", "password", 'required autocomplete="new-password" minlength="10" maxlength="72"')}${field("confirm_password", "Confirm new password *", "", "password", 'required autocomplete="new-password" minlength="10" maxlength="72"')}</div><div class="error" id="password-form-error" data-form-error role="alert" hidden></div><div class="form-actions"><span class="note">Use at least 10 characters.</span><button class="btn" type="submit">${icon("shield")}Update password</button></div></form></section></div></div>`
  );
}
async function usersPage() {
  const d = await api("users", null, params());
  userDirectory = d;
  listData = d;
  state.page = d.page;
  return (
    head(
      "People & permissions",
      "Give every person the right tools for their work.",
      btn("Add user", "new-user", true, "plus"),
      "YOUR TEAM, YOUR CONTROL",
    ) +
    `<section class="team-banner"><span class="team-banner-icon">${icon("shield")}</span><div><h2>A place for everyone.<br>The right access for each person.</h2><p>You control who can view, create and manage records. Your super admin access stays protected.</p></div><span class="tag">SUPER ADMIN WORKSPACE</span></section><div class="metrics team-metrics">${[
      ["Total people", d.counts.total, "users"],
      ["Active accounts", d.counts.active, "check"],
      ["Inactive accounts", d.counts.inactive, "shield"],
    ]
      .map(
        ([title, value, ic]) =>
          `<div class="metric"><div class="metric-top"><span>${title}</span><span class="metric-icon">${icon(ic)}</span></div><strong>${num(value)}</strong><small>${title === "Inactive accounts" ? "Sign-in is disabled" : "Across your workspace"}</small></div>`,
      )
      .join(
        "",
      )}</div><section class="panel">${searchBar("Find a person by name, username or email…")}<div class="table-scroll"><table><thead><tr><th>Person</th><th>Role</th><th>Access</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody>${d.rows.map((user) => `<tr><td><div class="person">${avatarMarkup(user)}<div><strong>${esc(user.full_name || user.username)}</strong><small>@${esc(user.username)}${user.email ? " · " + esc(user.email) : ""}</small></div></div></td><td>${tag(roleLabel(user.role), user.role === "super_admin" ? "orange" : "")}</td><td><span class="permission-total">${user.role === "super_admin" ? "Full access" : user.permissions.length + " permissions"}</span><small>${esc(user.job_title || "Workspace member")}</small></td><td>${tag(Number(user.active) ? "Active" : "Inactive", Number(user.active) ? "green" : "gray")}</td><td>${user.last_login ? fmttime(user.last_login) : "Not signed in yet"}</td><td>${user.role === "super_admin" ? `<button class="btn small" data-view="profile">My profile ${icon("arrow")}</button>` : `<button class="btn small" data-action="edit-user" data-id="${user.id}">${icon("edit")}Manage access</button>`}</td></tr>`).join("")}</tbody></table></div>${!d.rows.length ? empty("No people match this search.") : ""}${pagination(d)}</section><div class="data-note">${icon("shield")}<span>Permissions are checked on the server for every request. Munshi incoming goods require super admin approval; only the incoming shipment’s godown charges total and direct editing are restricted for that role. Deactivated users and reset passwords invalidate existing sessions.</span></div>`
  );
}
function permissionChecklist(selected) {
  const catalog = userDirectory.catalog;
  const groups = [...new Set(Object.values(catalog).map((item) => item[2]))];
  return groups
    .map(
      (group) =>
        `<section class="permission-group"><div class="permission-group-title"><h3>${esc(group)}</h3><span>${Object.values(catalog).filter((item) => item[2] === group).length} controls</span></div><div class="permission-grid">${Object.entries(
          catalog,
        )
          .filter(([, value]) => value[2] === group)
          .map(
            ([key, [label, description]]) =>
              `<label class="permission-choice"><input type="checkbox" name="permission" value="${esc(key)}" ${selected.includes(key) ? "checked" : ""}><span><b>${esc(label)}</b><small>${esc(description)}</small></span></label>`,
          )
          .join("")}</div></section>`,
    )
    .join("");
}
async function userForm(id) {
  if (!userDirectory) userDirectory = await api("users");
  const user = id
    ? await api("user", null, { id })
    : {
        role: "operations",
        active: 1,
        permissions: userDirectory.roles.operations.permissions,
      };
  if (user.role === "super_admin") {
    await navigate("profile");
    return;
  }
  modal(
    id ? "Manage team member" : "Add a team member",
    id
      ? "Update details, account status and individual permissions."
      : "Create a login, then choose exactly what this person can access.",
    `<form id="user-form"><input type="hidden" name="id" value="${user.id || ""}"><input type="hidden" name="version" value="${user.version || 1}"><div class="user-form-section">${photoFields(user, "user-photo")}${personalFields(user)}<hr class="divider"><div class="form-grid">${field("username", "Username *", user.username, "text", `required minlength="3" maxlength="40" autocomplete="off" ${id ? "readonly" : ""}`)}${selectField(
      "active",
      "Account status",
      [
        ["1", "Active · can sign in"],
        ["0", "Inactive · sign-in disabled"],
      ],
      String(user.active),
      true,
    )}${field("password", id ? "Reset password (optional)" : "Initial password *", "", "password", `${id ? "" : "required"} minlength="10" maxlength="72" autocomplete="new-password"`, true)}</div><p class="note user-password-note">${id ? "Leave the password empty to keep it. Setting a new password signs out this user on every device." : "Use at least 10 characters. Share the login securely with this team member."}</p></div><section class="access-editor"><div class="access-editor-head"><div><span class="section-kicker">THE RIGHT TOOLS</span><h2>Role & permissions</h2><p>A role supplies a starting point. The selected permissions below are the actual access granted.</p></div><span class="count-badge" id="permission-count">${user.permissions.length}</span></div><div class="role-picker">${selectField(
      "role",
      "Role preset",
      Object.entries(userDirectory.roles).map(([key, role]) => [
        key,
        role.label,
      ]),
      user.role,
      true,
    )}<div class="note-box">Creating records also grants their required viewing permissions. Unchecking a required view removes the dependent create permission.</div></div><div id="permission-checklist">${permissionChecklist(user.permissions)}</div></section><div class="error" id="form-error" role="alert" hidden></div><div class="form-actions user-form-footer"><span class="note">Only you can manage users and access.</span><div class="buttons">${btn("Cancel", "close-modal")}<button class="btn primary" type="submit">${icon("check")}${id ? "Save changes" : "Create user"}</button></div></div></form>`,
  );
  $("#modal").classList.add("user-dialog");
}
function updatePermissionChoices(changed) {
  const boxes = $$('#user-form [name="permission"]');
  const selected = new Set(
    boxes.filter((box) => box.checked).map((box) => box.value),
  );
  const dependencies = userDirectory.dependencies;
  let again;
  do {
    again = false;
    for (const [key, required] of Object.entries(dependencies)) {
      if (!selected.has(key)) continue;
      for (const permission of required) {
        if (selected.has(permission)) continue;
        if (changed?.checked) {
          selected.add(permission);
        } else {
          selected.delete(key);
        }
        again = true;
      }
    }
  } while (again);
  boxes.forEach((box) => (box.checked = selected.has(box.value)));
  $("#permission-count").textContent = selected.size;
}
document.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.matches('#user-form [name="role"]')) {
    const preset = userDirectory.roles[el.value];
    $$('#user-form [name="permission"]').forEach(
      (box) => (box.checked = preset.permissions.includes(box.value)),
    );
    updatePermissionChoices({ checked: true });
  }
  if (el.matches('#user-form [name="permission"]')) updatePermissionChoices(el);
  if (!el.matches(".photo-upload")) return;
  const file = el.files[0];
  if (!file) return;
  const form = el.closest("form");
  form.dataset.photoLoading = "1";
  try {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    )
      throw Error("Choose a JPEG, PNG or WebP image smaller than 8 MB.");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 256, 256);
      const size = Math.min(image.width, image.height);
      ctx.drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        256,
        256,
      );
      const avatar = canvas.toDataURL("image/jpeg", 0.85);
      form.querySelector('[name="avatar"]').value = avatar;
      form.querySelector(".photo-preview").innerHTML = avatarMarkup(
        {
          avatar,
          username:
            form.querySelector('[name="full_name"]')?.value || "Profile",
        },
        true,
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (error) {
    toast(error.message);
  } finally {
    delete form.dataset.photoLoading;
    el.value = "";
  }
});

function auth() {
  closeThermalPreview();
  requestID++;
  closeModal();
  const setup = session.setup;
  toggleMenu(false);
  $("#app").innerHTML =
    `<div class="auth-layout"><div class="auth-art"><div class="brand"><div class="brand-mark">${icon("box")}</div><div><b>APG<span>.</span></b><small>AZAD PAKISTAN GOODS</small></div></div><div class="auth-story"><span class="hero-label"><span class="dot"></span> YOUR BUSINESS, IN GOOD HANDS</span><h1>Goods in motion.<br>Business in order.</h1><p>A clear path from incoming goods to delivery.<br>One workspace for the people who keep it moving.</p><div class="auth-journey"><span>${icon("incoming")}Receive</span><i></i><span>${icon("box")}Organise</span><i></i><span>${icon("truck")}Deliver</span></div></div><footer><span>${icon("pin")} D. I. Khan, Pakistan</span><span>AZAD PAKISTAN GOODS</span></footer></div><div class="auth-side">${APG.picker()}<div class="auth-form"><span class="auth-overline">WELCOME TO YOUR WORKSPACE</span><div class="auth-mark">${icon("box")}</div><h1>${setup ? "A fresh start." : "Welcome back."}</h1><p class="subtitle">${setup ? "Create an administrator login to get started." : "Sign in and pick up where you left off."}</p><form id="auth-form">${setup?"":`<div class="login-shortcuts"><button type="button" class="btn" data-login-email="waqas@gmail.com">Super admin</button><button type="button" class="btn" data-login-email="tanveer@gmail.com">Munshi</button></div>`}${field("username", "Username", "", "text", 'required autocomplete="username" maxlength="40" placeholder="Enter your username"')}${field("password", setup ? "Create a password" : "Password", "", "password", `required autocomplete="${setup ? "new-password" : "current-password"}" ${setup ? 'minlength="10"' : ""} maxlength="128" placeholder="Enter your password"`)}<button type="button" class="password-toggle" data-action="toggle-password" aria-pressed="false" aria-controls="f-password">Show</button>${setup ? '<p class="note">Use at least 10 characters.</p>' : ""}<div class="error" id="form-error" role="alert" hidden></div><button type="submit" class="btn primary auth-submit">${setup ? "Create workspace" : "Sign in to workspace"} ${icon("arrow")}</button></form><div class="auth-trust">${icon("shield")}<span>Your goods, customers and accounts.<br>All together. All in one place.</span></div></div><div class="auth-bottom">Azad Pakistan Goods <span>•</span> Goods & accounts</div></div></div>`;
}
document.addEventListener("click",event=>{
  const button=event.target.closest("#auth-form [data-login-email]");
  if(!button)return;
  const form=button.form;
  form.elements.username.value=button.dataset.loginEmail;
  form.elements.password.value="";
  form.elements.password.focus();
});
function startupError(message) {
  $("#app").innerHTML =
    `<div class="startup-error"><div class="brand-mark">${icon("box")}</div><h1>Your workspace isn’t ready yet.</h1><p>${esc(message)}</p><button type="button" class="btn primary" data-action="reload-app">${icon("refresh")}Try again</button><small>If this continues, ask your administrator to check the database and hosting configuration.</small></div>`;
}
function commandPalette() {
  if (!session?.user) return;
  modal(
    "What would you like to do?",
    "Search tasks, screens and customer ledgers.",
    `<div class="command-search">${icon("search")}<input id="command-search" aria-label="Search tasks and customers" placeholder="Try “delivery”, “receipt” or a customer name…" autocomplete="off"></div><div id="command-results" class="command-results"></div><div class="command-footer"><kbd>↑</kbd><kbd>↓</kbd> to move <kbd>Enter</kbd> to open <kbd>Esc</kbd> to close</div>`,
  );
  $("#modal").classList.add("command-dialog");
  renderCommands("");
  $("#command-search").focus();
}
function renderCommands(value) {
  const q = value.trim().toLowerCase();
  const tasks = availableGroups().flatMap((g) =>
    g.items.map(([key, title, desc, ic]) => ({ key, title, desc, ic })),
  );
  const matches = tasks.filter((t) =>
    (t.title + " " + t.desc + " " + APG.t(t.title) + " " + APG.t(t.desc)).toLowerCase().includes(q),
  );
  const screens = navs
    .filter(([v]) => canView(v))
    .filter(([v, ic, title]) => (title + " " + APG.t(title)).toLowerCase().includes(q));
  const customers =
    q.length >= 2 && can("ledger.view")
      ? lookups.accounts
          .filter(
            (a) =>
              a.customer && (a.name + " " + a.id).toLowerCase().includes(q),
          )
          .slice(0, 5)
      : [];
  $("#command-results").innerHTML =
    (matches.length
      ? '<div class="command-label">QUICK ACTIONS</div>' +
        matches
          .map(
            (t) =>
              `<button class="command-option" data-dashboard="${t.key}">${icon(t.ic)}<span><b>${esc(t.title)}</b><small>${esc(t.desc)}</small></span>${icon("arrow")}</button>`,
          )
          .join("")
      : "") +
      (screens.length
        ? '<div class="command-label">GO TO</div>' +
          screens
            .map(
              ([v, ic, title]) =>
                `<button class="command-option" data-view="${v}">${icon(ic)}<span><b>${esc(title)}</b></span>${icon("arrow")}</button>`,
            )
            .join("")
        : "") +
      (customers.length
        ? '<div class="command-label">CUSTOMER LEDGERS</div>' +
          customers
            .map(
              (a) =>
                `<button class="command-option" data-action="customer-ledger" data-id="${esc(a.id)}">${icon("users")}<span><b>${esc(a.name)}</b><small>${esc(a.id)}</small></span>${icon("arrow")}</button>`,
            )
            .join("")
        : "") || empty("No matches. Try another task or customer name.");
}
document.addEventListener("input", (e) => {
  if (e.target.id === "command-search") renderCommands(e.target.value);
});
document.addEventListener("keydown", (e) => {
  const shortcut=(e.code.startsWith("Key")?e.code.slice(3):e.key).toLowerCase();
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&session?.user&&shortcut==="a"&&currentForm?.kind==="incoming"&&currentForm.step===1){
    e.preventDefault();
    if(!e.repeat&&!$("#modal").open&&!$("#print-preview").open&&!biltyDraft)openBilty();
    return;
  }
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&session?.user&&shortcut==="n"){
    e.preventDefault();
    if(e.repeat||$("#modal").open||$("#print-preview").open)return;
    toggleMenu(true);
    $("#navigation nav .nav-link")?.focus();
    return;
  }
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&["ArrowUp","ArrowDown"].includes(e.key)&&e.target.matches("#navigation nav .nav-link")){
    e.preventDefault();
    const links=$$("#navigation nav .nav-link").filter(link=>!link.disabled&&link.getClientRects().length);
    const index=links.indexOf(e.target);
    const next=Math.max(0,Math.min(links.length-1,index+(e.key==="ArrowDown"?1:-1)));
    links[next]?.focus();
    return;
  }
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&session?.user&&["h","i","d","e","b","c","w","r","l"].includes(shortcut)){
    e.preventDefault();
    if(e.repeat)return;
    if(shortcut==="c"){
      if(!can("ledger.view")){toast("Your account does not have access to this screen.");return;}
      if(currentForm&&!confirm(APG.t("Leave this entry? Unsaved changes will be lost.")))return;
      currentForm=null;
      openFinancialReport("cashbook");
      return;
    }
    const views={h:"navigation",i:"incoming",d:"deliveries",e:"daily-expense",b:"booking",w:"admin-expense",r:"daily-wasooli",l:"daily-labour-expense"};
    void navigate(views[shortcut]);
    return;
  }
  const taskPaletteShortcut =
    e.code === "KeyK" &&
    !e.altKey &&
    ((e.metaKey && !e.ctrlKey) ||
      (e.ctrlKey && !e.metaKey && !e.shiftKey));
  if (taskPaletteShortcut && session?.user) {
    e.preventDefault();
    if (!$("#modal").open) commandPalette();
    return;
  }
  if (e.key === "Escape") toggleMenu(false);
  if (
    e.target.closest(".command-dialog") &&
    ["ArrowDown", "ArrowUp", "Enter"].includes(e.key)
  ) {
    const options = $$(".command-option");
    if (!options.length) return;
    const current = options.indexOf(document.activeElement);
    if (e.key === "Enter") {
      if (current < 0) {
        e.preventDefault();
        options[0].click();
      }
      return;
    }
    e.preventDefault();
    const next =
      e.key === "ArrowDown"
        ? Math.min(options.length - 1, current + 1)
        : Math.max(0, current - 1);
    options[next].focus();
  }
});

(async () => {
  try {
    session = await api("session");
    if (!session.user) return auth();
    await refreshLookups();
    shell();
    await navigate(initialView(), false);
  } catch (e) {
    startupError(e.message);
  }
})();

document.addEventListener("keydown", (event) => {
  if (event.target.id === "delivery-bilty-number" && event.key === "Enter") {
    event.preventDefault(); clearTimeout(deliveryLookupTimer); fetchDeliveryBilty();
  }
});

// Treat default monetary zeros as placeholders while editing.
function normalizeMoneyInput(input, focused = false) {
  const original = input.value;
  if (focused && /^0+(?:\.0+)?$/.test(original)) input.value = "";
  else if (!focused && original === "" && !input.validity.badInput) input.value = "0";
  else input.value = original.replace(/^0+(?=\d)/, "");
  if (input.value !== original) input.dispatchEvent(new Event("input", { bubbles: true }));
}
document.addEventListener("focusin", (event) => {
  if (event.target.matches('input[data-money="true"]')) normalizeMoneyInput(event.target, true);
});
document.addEventListener("focusout", (event) => {
  if (event.target.matches('input[data-money="true"]')) normalizeMoneyInput(event.target);
});

window.addEventListener("resize", () => { if ($("#print-preview").open) updateThermalPage(); });

document.addEventListener("change",event=>{if(event.target.id==='goods-analytics-status'){state.goodsStatus=event.target.value;render();}});
document.addEventListener("focusin",event=>{if(event.target.id==='bilty-goods-search'){hideCustomerSuggestions();goodsSuggestions();}});
document.addEventListener("pointerdown",event=>{if(!event.target.closest('.goods-search-picker'))hideGoodsSuggestions();});
document.addEventListener("input",event=>{
 if(event.target.id==='bilty-goods-search'){
  const form=event.target.closest('form'),picker=event.target.closest('.goods-search-picker');
  if(form.elements.namedItem('goods_type').value)event.target.dataset.previousType=form.elements.namedItem('goods_type').value;
  for(const name of ['goods_category_id','goods_subcategory_id','goods_type'])form.elements.namedItem(name).value='';
  picker.dataset.mode='empty';$('#goods-type-hint').textContent='Choose a goods type from the results, or select Other.';form.elements.namedItem('goods_custom').required=false;$("#goods-custom-field").hidden=true;goodsSuggestions();
 }
 if(event.target.name==='goods_custom'&&event.target.closest('#bilty-form')){
  const form=event.target.closest('form'),previous=form.elements.namedItem('goods_type').value,description=form.elements.namedItem('detail');
  if(previous&&description.value===previous)description.value=event.target.value;form.elements.namedItem('goods_type').value=event.target.value;
 }
});
document.addEventListener("keydown",event=>{
 if(event.target.id!=='bilty-goods-search')return;
 const list=$("#bilty-goods-results");
 if(event.key==='Escape'){event.preventDefault();hideGoodsSuggestions();return;}
 if(['ArrowDown','ArrowUp'].includes(event.key)){
  event.preventDefault();if(list.hidden)goodsSuggestions();goodsPickerIndex=Math.max(0,Math.min(goodsPickerMatches.length-1,goodsPickerIndex+(event.key==='ArrowDown'?1:-1)));
  $$('[role="option"]',list).forEach((option,index)=>{option.setAttribute('aria-selected',String(index===goodsPickerIndex));if(index===goodsPickerIndex){event.target.setAttribute('aria-activedescendant',option.id);option.scrollIntoView({block:'nearest'});}});
 }
 if(event.key==='Enter'){event.preventDefault();if(!list.hidden&&goodsPickerMatches.length)selectGoodsType(goodsPickerMatches[Math.max(0,goodsPickerIndex)].id);}
});



document.addEventListener("focusout",event=>{
 if(event.target.id==='bilty-goods-search'&&!event.target.closest('.goods-search-picker').contains(event.relatedTarget))hideGoodsSuggestions();
});

window.addEventListener("apg-language-change", () => { if (thermalSnapshot) updateThermalPage(); });

// Refresh shared admin views after changes from another account. Never replace a draft or open record.
let workspaceRevision = null, workspaceRefreshBusy = false;
function workspaceRefreshSafe() {
  return session?.user && (isSuper()||(isOperations()&&state.view==='daily-wasooli')) && !document.hidden && !currentForm && !unifiedEditor && !selected.size &&
    !$('#modal').open && !$('#print-preview').open &&
    !document.activeElement?.closest('input,textarea,select,[contenteditable="true"]');
}
async function refreshSharedWorkspace() {
  if (workspaceRefreshBusy || !workspaceRefreshSafe()) return;
  workspaceRefreshBusy = true;
  const view = state.view, request = requestID;
  try {
    const change = await api('workspace_changes',null,isSuper()?{}:{scope:'wasooli'});
    if (!workspaceRefreshSafe() || state.view !== view || requestID !== request) return;
    if (workspaceRevision !== change.revision) {
      if(view==='approvals'){
        const latest=await api('approvals');
        if (!workspaceRefreshSafe() || state.view !== view || requestID !== request) return;
        showApprovalChanges(latest.rows);
        workspaceRevision=change.revision;
        return;
      }
      if(isSuper())await refreshLookups();
      if (!workspaceRefreshSafe() || state.view !== view || requestID !== request) return;
      workspaceRevision = change.revision;
      await render();
    }
  } catch { /* A temporary offline connection is retried on the next check. */ }
  finally { workspaceRefreshBusy = false; }
}
setInterval(refreshSharedWorkspace, 20000);
window.addEventListener('focus', refreshSharedWorkspace);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSharedWorkspace(); });

function currentDeliveryBalanceLines(context) {
 const cashForm=context==='cash',form=$(cashForm?'#delivery-cash-form':'#delivery-form');if(!form)return [];
 const values=Object.fromEntries([...form.elements].filter(input=>input.name).map(input=>[input.name,input.value])),money=(key,id)=>Math.round(Number(values[key+'_'+id]||0)*100);
 return (cashForm?cashReceivingInvoice?.lines||[]:[...selected.values()]).map(row=>{
  const id=cashForm?row.delivery_item_id:row.id;
  const due=cashForm?Number(row.balance):Number(row.bilty_amount||0)+Number(row.godown||0)+money('loading',id)+money('suzuki',id)-Number(row.advance||0)-money('discount',id);
  const received=!cashForm&&deliveryWalkin?money('walkin_received',id):cashForm||deliveryEntryCash()?money('bilty_received',id)+money('service_received',id):deliveryEdit?.cash_started?Number(row.bilty_received||0)+Number(row.service_received||0):0;
  return {account_id:row.account_id,customer:row.customer||row.account_id,due:Math.max(0,due),remaining:Math.max(0,due-received)};
 });
}
function renderCustomerDues(container) {
 if(!container?.isConnected||!container.balanceData)return;
 const groups=new Map(),old=new Map(container.balanceData.customers.map(row=>[row.account_id,row]));
 for(const row of currentDeliveryBalanceLines(container.dataset.context)){const group=groups.get(row.account_id)||{account_id:row.account_id,customer:row.customer,due:0,remaining:0};group.due+=row.due;group.remaining+=row.remaining;groups.set(row.account_id,group);}
 const rows=[...groups.values()].map(row=>({...row,...{previous:old.get(row.account_id)?.outstanding||0,credit:old.get(row.account_id)?.credit||0,bilties:old.get(row.account_id)?.bilties||0}}));
 container.hidden=!rows.some(row=>row.previous||row.credit);if(container.hidden){container.innerHTML='';return;}
 const previous=rows.reduce((n,row)=>n+row.previous,0),combined=previous+rows.reduce((n,row)=>n+row.due,0),remaining=previous+rows.reduce((n,row)=>n+row.remaining,0);
 container.innerHTML=`<div class="delivery-summary-head"><h3>Customer balance summary</h3><button type="button" class="link" data-action="refresh-customer-dues" data-context="${container.dataset.context}">${icon('refresh')}Refresh balances</button></div>${rows.map(row=>`<section class="customer-due-card" data-customer-dues="${esc(row.account_id)}"><header><strong>${esc(row.customer)}</strong>${row.bilties?`<button type="button" class="btn" data-action="previous-bilty-details" data-account="${esc(row.account_id)}" data-exclude="${container.dataset.exclude}">${icon('eye')}Balance details</button>`:''}</header>${deliveryFacts([['Previous unpaid balance',cash(row.previous)],['Current delivery amount',cash(row.due)],['Total customer due',cash(row.previous+row.due)],...(row.credit?[['Previous customer credit',cash(row.credit)]]:[])])}</section>`).join('')}<div class="delivery-total-banner"><span>Total due including previous balances</span><strong data-combined-customer-due>${cash(combined)}</strong></div>${deliveryWalkin||container.dataset.context==='cash'?`<div class="summary-row"><span>Remaining after this collection</span><strong data-combined-customer-remaining>${cash(remaining)}</strong></div>`:''}<p class="note">Cash entered here pays this delivery only. Previous balances remain on their original invoices; credits are shown separately.</p>`;
}
async function loadCustomerDues(container) {
 if(!container)return;
 const ids=[...new Set(currentDeliveryBalanceLines(container.dataset.context).map(row=>row.account_id).filter(Boolean))];
 if(!ids.length){container.hidden=true;return;}container.hidden=false;container.textContent='Loading customer balances…';container.balanceData=null;
 const request=(container.balanceRequest||0)+1;container.balanceRequest=request;
 try{const data=await api('delivery_customer_dues',{account_ids:ids,exclude_delivery_id:Number(container.dataset.exclude||0)});if(!container.isConnected||container.balanceRequest!==request)return;container.balanceData=data;renderCustomerDues(container);}
 catch(error){if(container.isConnected&&container.balanceRequest===request)container.innerHTML=`<p class="note">${esc(error.message)}</p><button type="button" class="btn" data-action="refresh-customer-dues" data-context="${container.dataset.context}">Refresh balances</button>`;}
}
async function showPreviousBiltyDetails(account,exclude,page=0) {
 let dialog=$('#customer-balance-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='customer-balance-dialog';dialog.className='customer-balance-dialog';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});}
 dialog.innerHTML=`<div class="modal-head"><div><h2>Previous unpaid bilties</h2></div><button type="button" class="icon-btn" data-action="close-customer-dues" aria-label="Close">${icon('close')}</button></div><div class="modal-body"><p>Loading customer balances…</p></div>`;
 if(!dialog.open)dialog.showModal();const request=(dialog.balanceRequest||0)+1;dialog.balanceRequest=request;
 try{const data=await api('delivery_customer_dues',{account_ids:[account],exclude_delivery_id:Number(exclude),details:true,page});if(!dialog.isConnected||dialog.balanceRequest!==request)return;const customer=data.customers[0];
  $('.modal-body',dialog).innerHTML=`<h3>${esc(customer.customer)}</h3><div class="delivery-total-banner"><span>Previous unpaid balance</span><strong>${cash(customer.outstanding)}</strong></div><div class="table-scroll"><table><thead><tr>${['Delivery','Date','Bilty','Party to','Bilty charges','Godown charges','Amount due','Cash received','Remaining balance'].map(label=>`<th>${label}</th>`).join('')}</tr></thead><tbody>${data.rows.map(row=>`<tr><td>${esc(row.reference)}${row.pending_cash?tag('Pending cash approval'):''}</td><td>${fmtdate(row.dated)}</td><td><strong>${esc(row.bilty)}</strong></td><td>${esc(row.party_to||'—')}</td><td class="number">${cash(row.bilty_amount)}</td><td class="number">${cash(row.godown)}</td><td class="number">${cash(row.due)}</td><td class="number">${cash(row.received)}</td><td class="number"><strong>${cash(row.balance)}</strong></td></tr>`).join('')}</tbody></table></div>${!data.rows.length?'<p class="note">No previous unpaid bilties.</p>':''}<div class="form-actions"><button type="button" class="btn" data-action="previous-bilty-details" data-account="${esc(account)}" data-exclude="${exclude}" data-page="${Math.max(0,data.page-1)}" ${data.page===0?'disabled':''}>Previous</button><span>${num(data.total)} bilties · ${data.page+1} / ${Math.max(1,Math.ceil(data.total/data.page_size))}</span><button type="button" class="btn" data-action="previous-bilty-details" data-account="${esc(account)}" data-exclude="${exclude}" data-page="${data.page+1}" ${(data.page+1)*data.page_size>=data.total?'disabled':''}>Next</button></div>`;
  for(const container of $$('[data-customer-balance-context]')){if(container.balanceData&&Number(container.dataset.exclude||0)===Number(exclude)){const index=container.balanceData.customers.findIndex(row=>row.account_id===account);if(index>=0){container.balanceData.customers[index]=customer;renderCustomerDues(container);}}}
 }catch(error){if(dialog.isConnected&&dialog.balanceRequest===request)$('.modal-body',dialog).textContent=error.message;}
}
function updateDeliveryTableTotals(form) {
 const data=Object.fromEntries(new FormData(form)),amount=(key,id)=>Math.round(Number(data[key+'_'+id]||0)*100);
 const totals={qty:0,bilty_amount:0,godown:0,bilty_godown:0,advance:0,loading:0,suzuki:0,discount:0,bilty_received:0,service_received:0,due:0,outstanding:0,credit:0};
 let receivable=0;
 for(const row of selected.values()){
  const line={};for(const key of ['qty','bilty_amount','godown','advance'])line[key]=Number(row[key]||0);
  for(const key of ['loading','suzuki','discount','bilty_received','service_received'])line[key]=amount(key,row.id);
  if(deliveryWalkin){const split=walkinAmounts(row,data);line.bilty_received=split.bilty_received;line.service_received=split.service_received;}
  line.bilty_godown=line.bilty_amount+line.godown;
  line.due=line.bilty_godown+line.loading+line.suzuki-line.advance-line.discount;
  receivable+=Math.max(0,line.due);
  line.outstanding=Math.max(0,line.due-line.bilty_received-line.service_received);line.credit=Math.max(0,line.bilty_received+line.service_received-line.due);
  for(const key of Object.keys(totals))totals[key]+=line[key];
  const el=$('[data-delivery-totals="'+row.id+'"]',form);if(el)el.textContent=cash(line.due);
  if(deliveryWalkin){$('[data-walkin-due="'+row.id+'"]',form).textContent=cash(Math.max(0,line.due));$('[data-walkin-balance="'+row.id+'"]',form).textContent=line.credit?'Customer credit: '+cash(line.credit):cash(line.outstanding);}
 }
 for(const [key,value] of Object.entries(totals)){const el=$('[data-delivery-column="'+key+'"]',form);if(el)el.textContent=key==='qty'?num(value):cash(value);}
 if(deliveryWalkin){const received=totals.bilty_received+totals.service_received,input=form.elements.namedItem('walkin_total_received');if(document.activeElement!==input)input.value=amount(received);$('[data-walkin-total-due]',form).textContent=cash(receivable);$('[data-walkin-total-received]',form).textContent=cash(received);$('[data-walkin-total-balance]',form).textContent=cash(totals.outstanding);}
 const breakdown=[['Bilty charges',totals.bilty_amount],['Godown charges',totals.godown],['Bilty + godown total',totals.bilty_godown],['Loading',totals.loading],['Suzuki',totals.suzuki],['Advance',totals.advance],['Discount',totals.discount],...(!deliveryWalkin?[['Total bilty cash received',totals.bilty_received],['Loading / Suzuki cash received',totals.service_received]]:[]),['Total cash received',totals.bilty_received+totals.service_received]];
 $('#delivery-combined').innerHTML=`<div class="delivery-summary-head"><h3>Delivery totals</h3><span>${num(selected.size)} bilties · Quantity ${num(totals.qty)}</span></div><div class="delivery-totals-breakdown">${deliveryFacts(breakdown.map(([label,value])=>[label,cash(value)]))}</div><div class="delivery-total-banner delivery-grand-total"><div><span>Grand total</span><small>Bilty + godown + loading + Suzuki − advance − discount</small></div><strong>${cash(totals.due)}</strong></div>${deliveryEntryCash()?deliveryFacts([['Remaining customer balance',cash(totals.outstanding)],['Customer credit',cash(totals.credit)]]):'<p class="note">Cash for standard deliveries is collected separately in Delivery Cash Receiving.</p>'}`;
 renderCustomerDues($('#delivery-prior-balances'));
}
function updateHandoverTotals(form) {
 updateDeliveryTableTotals(form);$('#delivery-warning').hidden=true;
}
let cashMode='invoices',cashStatusFilter='',cashReceivingInvoice=null,cashReceivingKey='',cashReview=null;
function cashStatus(status){return {pending_approval:'Pending cash approval',awaiting_cash:'Awaiting cash',customer_due:'Customer balance due',customer_credit:'Customer credit',paid:'Paid'}[status]||status;}
function cashBiltyPreview(row) {
 const preview=row.bilty_preview||[];
 return `<div class="cash-bilty-preview">${preview.map(number=>`<span class="cash-bilty-chip">${esc(number)}</span>`).join('')}${Number(row.bilties)>3?`<button type="button" class="cash-bilty-more" data-action="view-delivery-bilties" data-id="${row.id}" aria-label="View all bilties" title="View all bilties">${icon('eye')}<span>+${num(Number(row.bilties)-3)}</span></button>`:''}</div>`;
}
function paidWalkin(invoice) {return invoice.header.delivery_mode==='walkin'&&invoice.receipts.length>0&&invoice.outstanding<=0;}
function cashInvoiceAction(row) {
 const settled=row.delivery_mode==='walkin'&&Number(row.receipts)>0&&Number(row.outstanding)<=0&&!row.pending_cash;
 return `<button class="btn ${settled?'':'primary'} cash-invoice-action" data-action="${settled?'view-delivery-cash':'receive-delivery-cash'}" data-id="${row.id}">${icon(settled?'eye':'wallet')}${settled?'View details':'Receive cash'}</button>`;
}
function cashInvoiceLines(invoice) {
 return invoice.lines.map(line=>({...line,goods:[goodsTypeLabel(line),line.detail!==goodsTypeLabel(line)?line.detail:''].filter(Boolean).join(' · ')||'Not recorded',bilty_total:Number(line.bilty_amount)+Number(line.godown),due:Number(line.bilty_due)+Number(line.service_due),received:Number(line.bilty_received)+Number(line.service_received),outstanding:Math.max(0,line.balance),credit:Math.max(0,-line.balance)}));
}
function cashInvoiceBreakdown(invoice) {
 const lines=cashInvoiceLines(invoice),columns=[['bilty','Bilty / arrival'],['customer','Customer / Party to'],['goods','Goods type / description'],['qty','Quantity'],['bilty_amount','Bilty charges'],['godown','Godown charges'],['bilty_total','Bilty + godown total'],['advance','Advance'],['discount','Discount'],['loading','Loading'],['suzuki','Suzuki'],['due','Amount due'],['received','Cash received'],['outstanding','Customer balance']];
 const cell=(line,key)=>key==='bilty'?`<strong>${esc(line.bilty)}</strong><small>${esc(line.station||'—')} · ${fmtdate(line.arrival_date)}</small>`:key==='customer'?`<strong>${esc(line.customer)}</strong><small>Party to: ${esc(line.party_to||'—')}</small>`:key==='goods'?esc(line.goods):key==='qty'?num(line.qty):key==='received'?`<strong>${cash(line.received)}</strong><small><span>Bilty cash</span>: ${cash(line.bilty_received)}</small><small><span>Service cash</span>: ${cash(line.service_received)}</small>`:key==='outstanding'?`<strong>${cash(line.outstanding)}</strong>${line.credit?`<small><span>Customer credit</span>: ${cash(line.credit)}</small>`:''}`:cash(line[key]);
 return `<div class="table-scroll cash-invoice-breakdown" role="region" aria-label="Bilty charge breakdown" tabindex="0"><table><thead><tr>${columns.map(([key,label])=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${lines.map(line=>`<tr>${columns.map(([key])=>`<td class="${['bilty','customer','goods'].includes(key)?'':'number'}" data-cash-detail="${key}">${cell(line,key)}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><th colspan="3" scope="row">Column totals</th>${columns.slice(3).map(([key])=>`<td class="number"><strong>${key==='qty'?num(lines.reduce((n,line)=>n+Number(line[key]||0),0)):cash(lines.reduce((n,line)=>n+Number(line[key]||0),0))}</strong></td>`).join('')}</tr></tfoot></table></div>`;
}
function cashCollectionHistory(invoice) {
 return `<section class="cash-collection-history"><h3>Collection history</h3>${invoice.receipts.map(receipt=>`<div class="summary-row"><span>${fmtdate(receipt.dated)} · ${esc(receipt.created_by)}<small>${esc(receipt.cash_account||'Customer account')} · ${esc(receipt.notes)}</small></span><strong>${cash(receipt.amount)}</strong></div>`).join('')||'<p class="note">No cash recorded yet.</p>'}</section>`;
}
function setCashPrintContext(invoice) {
 recordPrintContext={kind:'generic',data:{title:'Delivery cash statement',content:slipText('Delivery',invoice.header.reference)+slipText('Delivery type',invoice.header.delivery_mode==='walkin'?'Walk-in delivery':'Standard delivery')+slipText('Receiver',invoice.header.receiver)+cashInvoiceLines(invoice).map(line=>slipEntry('Bilty '+line.bilty,slipText('Customer',line.customer)+slipText('Party to',line.party_to)+slipText('Quantity',line.qty)+slipText('Goods type',line.goods)+slipMoney('Bilty charges',line.bilty_amount)+slipMoney('Godown charges',line.godown)+slipMoney('Bilty + godown total',line.bilty_total)+slipMoney('Advance',line.advance)+slipMoney('Discount',line.discount)+slipMoney('Loading',line.loading)+slipMoney('Suzuki',line.suzuki)+slipMoney('Amount due',line.due)+slipMoney('Bilty cash',line.bilty_received)+slipMoney('Service cash',line.service_received)+slipMoney('Cash received',line.received)+slipMoney('Customer balance',line.outstanding)+slipMoney('Customer credit',line.credit))).join('')+invoice.receipts.map(receipt=>slipEntry('Collection '+receipt.id,slipText('Date',fmtdate(receipt.dated))+slipText('Cash / bank account',receipt.cash_account)+slipMoney('Cash received',receipt.amount))).join('')}};
}
async function showDeliveryCashDetails(id,invoice=null,biltiesOnly=false) {
 invoice=invoice||await api('delivery_cash_invoice',null,{id});cashReview=null;cashReceivingInvoice=null;
 modal((biltiesOnly?'All bilties · ':invoice.header.delivery_mode==='walkin'?'Walk-in delivery details · ':'Delivery details · ')+esc(invoice.header.reference),esc(invoice.header.receiver),detailCells([['Delivery date',fmtdate(invoice.header.dated)],['Receiver mobile',invoice.header.mobile||'—'],['Receiver CNIC',invoice.header.cnic||'—'],['Remarks',invoice.header.remarks||'—']])+`<div class="delivery-total-banner">${deliveryFacts([['Amount due',cash(invoice.due)],['Cash received',cash(invoice.received)],['Customer balance',cash(invoice.outstanding)],['Customer credit',cash(invoice.credit)]])}</div>`+cashInvoiceBreakdown(invoice)+cashCollectionHistory(invoice),btn('Print cash statement','print-dialog',false,'print')+btn('Close','close-modal'));
 $('#modal').classList.add('delivery-dialog');setCashPrintContext(invoice);
}
async function deliveryCashPage(){
 if(!isSuper())cashMode='invoices';
 const tabs=`<div class="buttons backup-tabs"><button class="btn ${cashMode==='invoices'?'primary':''}" data-action="cash-mode" data-value="invoices">Delivery invoices</button>${isSuper()?`<button class="btn ${cashMode==='customers'?'primary':''}" data-action="cash-mode" data-value="customers">Customer balances</button>`:''}</div>`;
 if(cashMode==='customers'){
  const data=await api('delivery_customer_balances',null,{search:state.search});listData=data;
  return head('Delivery Cash Receiving','Unpaid delivery amounts by customer and Party to.')+tabs+`<p class="note">Awaiting cash amounts are listed for collection. Customer ledgers update when cash receiving is confirmed.</p><section class="panel" style="margin-top:18px">${searchBar('Search customer or party…')}<div class="table-scroll"><table><thead><tr><th>Customer</th><th>Party to</th><th>Bilties</th><th>Amount due</th><th>Cash received</th><th>Customer balance</th><th>Customer credit</th><th></th></tr></thead><tbody>${data.rows.map(row=>`<tr><td>${esc(row.customer)}<small>${esc(row.account_id)}</small></td><td>${esc(row.party_to||'—')}</td><td>${num(row.bilties)}</td><td>${cash(row.due)}</td><td>${cash(row.received)}</td><td><strong>${cash(Math.max(0,row.balance))}</strong>${row.awaiting_cash?`<small>Awaiting cash: ${cash(row.awaiting_cash)}</small>`:''}</td><td>${cash(Math.max(0,-row.balance))}</td><td><button class="btn" data-action="report-ledger" data-id="${esc(row.account_id)}">View ledger</button></td></tr>`).join('')}</tbody></table></div>${data.rows.length?'':empty('No outstanding delivery balances.')}</section>`;
 }
 const data=await api('delivery_cash_list',null,params({status:cashStatusFilter}));listData=data;state.page=data.page;
 return head('Delivery Cash Receiving','Record cash after handover. Part payments leave a traceable balance against each customer.',btn('Refresh','refresh',false,'refresh'))+tabs+`<div class="metrics" style="margin-top:18px">${[['Amount due',data.stats.due],['Cash received',data.stats.received],['Customer balance',data.stats.outstanding],['Customer credit',data.stats.credit]].map(([label,value])=>`<div class="metric"><span>${label}</span><strong>${cash(value)}</strong></div>`).join('')}</div><section class="panel">${searchBar('Search delivery, bilty or customer…',`<select id="cash-status" class="filter" aria-label="Cash status">${[['','All statuses'],['awaiting','Awaiting cash'],['outstanding','Customer balance due'],['paid','Paid / credit']].map(([value,label])=>`<option value="${value}" ${cashStatusFilter===value?'selected':''}>${label}</option>`).join('')}</select>`,true)}<div class="table-scroll"><table><thead><tr><th>Delivery</th><th>Date</th><th>Receiver</th><th>Amount due</th><th>Cash received</th><th>Customer balance</th><th>Status</th><th></th></tr></thead><tbody>${data.rows.map(row=>`<tr><td>${esc(row.reference)}${row.delivery_mode==='walkin'?tag('Walk-in delivery','green'):''}<small>${num(row.bilties)} bilties</small>${cashBiltyPreview(row)}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.receiver)}</td><td>${cash(row.due)}</td><td>${cash(row.received)}</td><td><strong>${cash(row.outstanding)}</strong>${row.credit?`<small>Customer credit: ${cash(row.credit)}</small>`:''}</td><td>${tag(cashStatus(row.pending_cash?'pending_approval':!row.receipts?'awaiting_cash':row.outstanding>0?'customer_due':row.credit>0?'customer_credit':'paid'))}</td><td>${cashInvoiceAction(row)}</td></tr>`).join('')}</tbody></table></div>${data.rows.length?'':empty('No delivery cash invoices yet.')}${pagination(data)}</section><p class="note">Only deliveries created with the new cash flow appear here. Earlier receipts remain unchanged in Deliveries.</p>`;
}
async function receiveDeliveryCash(id,review=null){
 const invoice=await api('delivery_cash_invoice',null,{id});if(invoice.pending_cash&&!review){if(isSuper()||invoice.pending_cash.submitted_name===session.user)return reviewPendingCash(invoice.pending_cash.id);toast('A cash collection is already awaiting approval for this delivery.');return;}if(!review&&paidWalkin(invoice))return showDeliveryCashDetails(id,invoice);cashReview=review;cashReceivingInvoice=invoice;cashReceivingKey=crypto.randomUUID();
 const accounts=invoice.cash_accounts||lookups.accounts.filter(row=>row.status==='A'&&(/^1-(101|106)-/.test(row.id))),defaultAccount=accounts.find(row=>row.id.startsWith('1-101-'))?.id||accounts[0]?.id||'';
 modal((invoice.header.delivery_mode==='walkin'?'Walk-in delivery · ':'')+(review?'Pending cash collection · ':'Delivery Cash Receiving · ')+esc(invoice.header.reference),esc(invoice.header.receiver),`${review?`<div class="note-box">Submitted by: ${esc(review.submitted_name)}. Pending approval; these amounts are not posted yet.</div>`:''}<div class="delivery-total-banner">${deliveryFacts([['Amount due',cash(invoice.due)],['Cash received',cash(invoice.received)],['Customer balance',cash(invoice.outstanding)],['Customer credit',cash(invoice.credit)]])}</div><form id="delivery-cash-form"><div class="form-grid">${field('dated','Received date',today(),'date','required')}${selectField('cash_account_id','Cash / bank account',accounts.map(row=>[row.id,row.name]),defaultAccount)}${field('notes','Notes','','text','maxlength="500"',true)}</div>${invoice.lines.map(line=>`<section class="bilty-card"><h3>Bilty ${esc(line.bilty)}</h3><p><strong>${esc(line.customer)}</strong> · ${esc(line.account_id)}</p><p>Party to: ${esc(line.party_to||'—')}</p>${deliveryFacts([['Bilty charges',cash(line.bilty_amount)],['Godown charges',cash(line.godown)],['Bilty + godown total',cash(Number(line.bilty_amount)+Number(line.godown))],['Advance',cash(line.advance)],['Discount',cash(line.discount)],['Loading',cash(line.loading)],['Suzuki',cash(line.suzuki)],['Amount due',cash(Number(line.bilty_due)+Number(line.service_due))],['Cash received',cash(line.bilty_received+line.service_received)],['Customer balance',cash(Math.max(0,line.balance))],['Customer credit',cash(Math.max(0,-line.balance))]])}<div class="buttons"><button type="button" class="btn" data-action="cash-pay-full" data-id="${line.delivery_item_id}">Paid in full</button><button type="button" class="btn" data-action="cash-pay-none" data-id="${line.delivery_item_id}">No payment</button></div><div class="form-grid">${field('bilty_received_'+line.delivery_item_id,'Bilty cash received (Rs)','0','number','min="0" step="0.01"')}${field('service_received_'+line.delivery_item_id,'Loading / Suzuki received (Rs)','0','number','min="0" step="0.01"')}</div><div data-cash-line-feedback="${line.delivery_item_id}" class="delivery-line-totals" aria-live="polite"></div></section>`).join('')}<div id="cash-collect-summary" class="shipment-breakdown" aria-live="polite"></div><section id="cash-prior-balances" class="customer-prior-balances" data-customer-balance-context data-context="cash" data-exclude="${invoice.header.id}" hidden></section><div class="note-box">Any amount not collected stays on the selected bilty customer’s account. You can collect it later here. Amounts above the balance create customer credit.</div><div id="form-error" class="error" hidden></div><div class="form-actions">${btn('Close','close-modal')}<button class="btn primary" type="submit">${review?'Update entry':'Record cash / leave balance on account'}</button></div></form><hr><h3>Collection history</h3>${invoice.receipts.map(receipt=>`<div class="summary-row"><span>${fmtdate(receipt.dated)} · ${esc(receipt.created_by)}<small>${esc(receipt.cash_account||'Customer account')} · ${esc(receipt.notes)}</small></span><strong>${cash(receipt.amount)}</strong></div>`).join('')||'<p class="note">No cash recorded yet.</p>'}`);
 if(review){const form=$('#delivery-cash-form');for(const [name,value] of Object.entries(review.payload)){if(name==='items')continue;const input=form.elements.namedItem(name);if(input)input.value=value;}for(const line of review.payload.items)for(const key of ['bilty_received','service_received']){const input=form.elements.namedItem(key+'_'+line.id);if(input)input.value=line[key];}if(!isSuper()){$$('input,select,button[data-action="cash-pay-full"],button[data-action="cash-pay-none"],button[type="submit"]',form).forEach(input=>input.disabled=true);$('button[type="submit"]',form).textContent='Awaiting approval';}}
 updateCashReceivingTotals();loadCustomerDues($('#cash-prior-balances'));modalSnapshot=modalValues();
 setCashPrintContext(invoice);
 $('#modal').insertAdjacentHTML('beforeend',`<div class="modal-footer">${btn('Print cash statement','print-dialog',false,'print')}</div>`);
}
function updateCashReceivingTotals(){
 const form=$('#delivery-cash-form');if(!form||!cashReceivingInvoice)return;const values=Object.fromEntries([...form.elements].filter(input=>input.name).map(input=>[input.name,input.value]));let received=0,outstanding=0,credit=0,biltyCash=0,serviceCash=0;
 for(const row of cashReceivingInvoice.lines){biltyCash+=Math.round(Number(values['bilty_received_'+row.delivery_item_id]||0)*100);serviceCash+=Math.round(Number(values['service_received_'+row.delivery_item_id]||0)*100);const amount=Math.round(Number(values['bilty_received_'+row.delivery_item_id]||0)*100)+Math.round(Number(values['service_received_'+row.delivery_item_id]||0)*100);received+=amount;outstanding+=Math.max(0,row.balance-amount);credit+=Math.max(0,amount-row.balance);const el=$('[data-cash-line-feedback="'+row.delivery_item_id+'"]',form);if(el)el.innerHTML=deliveryFacts([['After this collection',row.balance-amount<0?'Customer credit':row.balance-amount===0?'Paid in full':amount>0?'Part payment':'Unpaid'],['Remaining customer balance',cash(Math.max(0,row.balance-amount))]]);}
 $('#cash-collect-summary').innerHTML=deliveryFacts([['Bilty cash receiving now',cash(biltyCash)],['Loading / Suzuki cash receiving now',cash(serviceCash)],['Cash receiving now',cash(received)],['Remaining customer balance',cash(outstanding)],['Customer credit',cash(credit)]]);
 renderCustomerDues($('#cash-prior-balances'));
}
document.addEventListener('input',event=>{if(event.target.closest('#delivery-cash-form'))updateCashReceivingTotals();});
document.addEventListener('change',event=>{if(event.target.id==='cash-status'){cashStatusFilter=event.target.value;state.page=0;render();}});

async function pendingCashCollections(){
 const data=await api('pending_cash_collections',null,{page:state.page});listData=data;
 return head('Pending cash collections',isSuper()?'Review munshi cash collections before posting customer and cash balances.':'Your cash submissions stay here until admin approval.',btn('Refresh','refresh',false,'refresh'))+`<section class="panel"><div class="table-scroll"><table><thead><tr><th>Submission</th><th>Delivery</th><th>Submitted by</th><th>Date</th><th>Receiver</th><th>Cash submitted</th><th></th></tr></thead><tbody>${data.rows.map(row=>`<tr><td>PENDING-CASH-${row.id}<small>${esc(row.submitted_at)}</small></td><td>${esc(row.reference)}${row.delivery_mode==='walkin'?tag('Walk-in delivery','green'):''}</td><td>${esc(row.submitted_name)}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.receiver)}</td><td><strong>${cash(row.amount)}</strong></td><td><button class="btn primary" data-action="review-pending-cash" data-id="${row.id}">${isSuper()?'Review & update':'View submission'}</button>${isSuper()?` <button class="btn" data-action="discard-pending-cash" data-id="${row.id}">Discard entry</button>`:''}</td></tr>`).join('')}</tbody></table></div>${data.rows.length?'':empty('No cash collections awaiting approval.')}${pagination(data)}</section>`;
}
async function reviewPendingCash(id){const review=await api('cash_collection_submission',null,{id});await unifiedOpen(review.delivery_id,id);}

function updateDeliveryModeButton(form){const type=form.elements.namedItem('delivery_mode');if(type)$('button[type="submit"]',form).innerHTML=icon('check')+(type.value==='walkin'?('Save delivery & receive cash'):'Save delivery');}
document.addEventListener('change',event=>{if(event.target.name==='delivery_mode'&&event.target.closest('#delivery-form'))recordDelivery(deliveryValues(),deliveryEdit);});

// Create a customer without closing or losing the current bilty draft.
document.addEventListener('click', async event => {
 const choice=event.target.closest('[data-quick-customer]');
 const save=event.target.closest('[data-quick-customer-save]');
 if(!choice&&!save)return;
 event.preventDefault();
 const panel=$('#quick-customer-form'), input=$('#bilty-customer-search');
 if(!panel||!input)return;
 if(choice){
  const mode=choice.dataset.quickCustomer;hideCustomerSuggestions();
  panel.hidden=false;
  panel.innerHTML=mode==='full' ? `<div class="quick-customer-title"><strong>New customer · ${esc(input.value.trim())}</strong><small>Add their area and phone number.</small></div><div class="form-grid">${customerAreaPicker("",{id:"quick-customer-area",required:true})}<div class="field"><label for="quick-customer-phone">Phone number *</label><input id="quick-customer-phone" type="tel" inputmode="tel" maxlength="40" autocomplete="tel" aria-describedby="quick-customer-phone-hint"><small id="quick-customer-phone-hint">Enter 7 to 15 digits. Spaces and dashes are allowed.</small></div></div><div class="error" id="quick-customer-error" role="alert" hidden></div><div class="buttons"><button type="button" class="btn primary" data-quick-customer-save="full">Add customer</button><button type="button" class="btn" data-quick-customer-cancel>Cancel</button></div>` : `<div class="quick-customer-title"><strong>Temporary customer · ${esc(input.value.trim())}</strong><small>A super admin can add their area and phone later.</small></div><div class="error" id="quick-customer-error" role="alert" hidden></div><div class="buttons"><button type="button" class="btn primary" data-quick-customer-save="temporary">Add temporary customer</button><button type="button" class="btn" data-quick-customer-cancel>Cancel</button></div>`;
  (mode==='full'?$('#quick-customer-area'):panel.querySelector('[data-quick-customer-save]')).focus();return;
 }
 const error=$('#quick-customer-error'), mode=save.dataset.quickCustomerSave;
 const area=$('#quick-customer-area')?.value.trim()||'',mobile=$('#quick-customer-phone')?.value.trim()||'';
 if(mode==='full'&&(!area||!mobile)){error.textContent='Enter an area and phone number.';error.hidden=false;return;}
 if(mode==='full'&&!validCustomerPhone(mobile)){error.textContent='Enter a valid phone number with 7 to 15 digits.';error.hidden=false;$('#quick-customer-phone').focus();return;}
 save.disabled=true;error.hidden=true;
 try{
  const result=await api('incoming_customer_create',{name:input.value.trim(),mode,area,mobile});
  await refreshLookups();panel.hidden=true;panel.innerHTML='';selectBiltyCustomer(result.id);toast(mode==='full'?'Customer added.':'Temporary customer added.');
 }catch(err){error.textContent=err.message;error.hidden=false;save.disabled=false;}
});
document.addEventListener('click',event=>{if(event.target.closest('[data-quick-customer-cancel]')){const panel=$('#quick-customer-form');if(panel){panel.hidden=true;panel.innerHTML='';}$('#bilty-customer-search')?.focus();}});
