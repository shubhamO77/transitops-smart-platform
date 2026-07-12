const STORAGE_KEY = "transitops-demo-v1";
const SESSION_KEY = "transitops-session-v1";

const permissions = {
  "Fleet Manager": [
    "dashboard",
    "vehicles",
    "drivers",
    "trips",
    "maintenance",
    "finance",
    "reports",
  ],
  Driver: ["dashboard", "trips"],
  "Safety Officer": ["dashboard", "drivers", "maintenance", "reports"],
  "Financial Analyst": ["dashboard", "finance", "reports"],
};

let state = loadState();
let session = loadSession();
let activeSection = "dashboard";
let dom = {};

document.addEventListener("DOMContentLoaded", init);

function init() {
  cacheDom();
  bindEvents();
  syncSessionView();
  render();
  updateClock();
  window.setInterval(updateClock, 30000);
}

function cacheDom() {
  dom.loginView = document.getElementById("loginView");
  dom.appView = document.getElementById("appView");
  dom.loginForm = document.getElementById("loginForm");
  dom.email = document.getElementById("email");
  dom.password = document.getElementById("password");
  dom.navTabs = document.getElementById("navTabs");
  dom.sessionMeta = document.getElementById("sessionMeta");
  dom.summaryLine = document.getElementById("summaryLine");
  dom.alertsBar = document.getElementById("alertsBar");
  dom.kpiGrid = document.getElementById("kpiGrid");
  dom.utilizationBars = document.getElementById("utilizationBars");
  dom.recentActivity = document.getElementById("recentActivity");
  dom.clockChip = document.getElementById("clockChip");
  dom.toastStack = document.getElementById("toastStack");
  dom.filterType = document.getElementById("filterType");
  dom.filterStatus = document.getElementById("filterStatus");
  dom.filterRegion = document.getElementById("filterRegion");
  dom.vehicleForm = document.getElementById("vehicleForm");
  dom.driverForm = document.getElementById("driverForm");
  dom.tripForm = document.getElementById("tripForm");
  dom.maintenanceForm = document.getElementById("maintenanceForm");
  dom.fuelForm = document.getElementById("fuelForm");
  dom.expenseForm = document.getElementById("expenseForm");
  dom.vehiclesTable = document.getElementById("vehiclesTable");
  dom.driversTable = document.getElementById("driversTable");
  dom.tripsTable = document.getElementById("tripsTable");
  dom.maintenanceTable = document.getElementById("maintenanceTable");
  dom.fuelTable = document.getElementById("fuelTable");
  dom.expensesTable = document.getElementById("expensesTable");
  dom.analyticsTable = document.getElementById("analyticsTable");
  dom.reportHighlights = document.getElementById("reportHighlights");
  dom.fuelSummaryLine = document.getElementById("fuelSummaryLine");
  dom.expenseSummaryLine = document.getElementById("expenseSummaryLine");
}

function bindEvents() {
  dom.loginForm.addEventListener("submit", handleLogin);
  dom.navTabs.addEventListener("click", handleNavClick);
  document.addEventListener("click", handleGlobalClick);
  document.getElementById("logoutBtn").addEventListener("click", logout);
  document.getElementById("resetDataBtn").addEventListener("click", resetDemoData);
  document.getElementById("dashboardFilters").addEventListener("change", renderDashboard);
  dom.vehicleForm.addEventListener("submit", saveVehicle);
  dom.driverForm.addEventListener("submit", saveDriver);
  dom.tripForm.addEventListener("submit", saveTrip);
  dom.maintenanceForm.addEventListener("submit", saveMaintenance);
  dom.fuelForm.addEventListener("submit", saveFuelLog);
  dom.expenseForm.addEventListener("submit", saveExpense);
  document
    .getElementById("cancelVehicleEdit")
    .addEventListener("click", resetVehicleForm);
  document
    .getElementById("cancelDriverEdit")
    .addEventListener("click", resetDriverForm);
}

function handleLogin(event) {
  event.preventDefault();
  const email = dom.email.value.trim().toLowerCase();
  const password = dom.password.value.trim();
  const user = state.users.find(
    (item) => item.email.toLowerCase() === email && item.password === password,
  );

  if (!user) {
    toast("Invalid email or password.", true);
    return;
  }

  session = { userId: user.id };
  saveSession();
  activeSection = permissions[user.role][0];
  syncSessionView();
  render();
  toast(`Welcome back, ${user.name}.`);
}

function handleNavClick(event) {
  const button = event.target.closest("[data-section]");
  if (!button || !session) {
    return;
  }
  const requested = button.dataset.section;
  if (!getAllowedSections().includes(requested)) {
    toast("This role cannot access that section.", true);
    return;
  }
  activeSection = requested;
  renderSectionsVisibility();
  renderNavigation();
}

function handleGlobalClick(event) {
  const demoAccount = event.target.closest(".demo-account");
  if (demoAccount) {
    dom.email.value = demoAccount.dataset.email;
    dom.password.value = demoAccount.dataset.password;
    dom.loginForm.requestSubmit();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) {
    return;
  }

  const { action, id, export: exportType } = actionButton.dataset;

  switch (action) {
    case "edit-vehicle":
      populateVehicleForm(id);
      break;
    case "delete-vehicle":
      deleteVehicle(id);
      break;
    case "retire-vehicle":
      retireVehicle(id);
      break;
    case "edit-driver":
      populateDriverForm(id);
      break;
    case "delete-driver":
      deleteDriver(id);
      break;
    case "toggle-driver":
      toggleDriverStatus(id);
      break;
    case "dispatch-trip":
      dispatchTrip(id);
      break;
    case "complete-trip":
      completeTrip(id);
      break;
    case "cancel-trip":
      cancelTrip(id);
      break;
    case "close-maintenance":
      closeMaintenance(id);
      break;
    case "export":
      exportCsv(exportType);
      break;
    default:
      break;
  }
}

function render() {
  syncSessionView();
  renderNavigation();
  renderSectionsVisibility();

  if (!session) {
    return;
  }

  const user = getCurrentUser();
  if (!user) {
    logout();
    return;
  }

  const allowed = getAllowedSections();
  if (!allowed.includes(activeSection)) {
    activeSection = allowed[0];
    renderSectionsVisibility();
    renderNavigation();
  }

  dom.summaryLine.textContent =
    `${user.role} view with ${state.vehicles.length} vehicles, ` +
    `${state.drivers.length} drivers, and ${state.trips.length} tracked trips.`;

  renderDashboard();
  renderVehicles();
  renderDrivers();
  renderTrips();
  renderMaintenance();
  renderFinance();
  renderReports();
  renderAlerts();
}

function syncSessionView() {
  const loggedIn = Boolean(session && getCurrentUser());
  dom.loginView.classList.toggle("hidden", loggedIn);
  dom.appView.classList.toggle("hidden", !loggedIn);

  if (!loggedIn) {
    return;
  }

  const user = getCurrentUser();
  dom.sessionMeta.innerHTML = `
    <div class="eyebrow">Signed In</div>
    <h3>${escapeHtml(user.name)}</h3>
    <div class="role-pill">${escapeHtml(user.role)}</div>
    <p>${escapeHtml(user.email)}</p>
  `;
}

function renderNavigation() {
  const allowed = getAllowedSections();
  Array.from(dom.navTabs.querySelectorAll(".nav-tab")).forEach((button) => {
    const section = button.dataset.section;
    const isAllowed = allowed.includes(section);
    button.classList.toggle("hidden", !isAllowed);
    button.classList.toggle("active", section === activeSection);
  });
}

function renderSectionsVisibility() {
  const allowed = getAllowedSections();
  document.querySelectorAll(".page-section").forEach((section) => {
    const isAllowed = allowed.includes(section.id);
    const isActive = section.id === activeSection;
    section.classList.toggle("hidden", !isAllowed);
    section.classList.toggle("active", isAllowed && isActive);
  });
}

function renderDashboard() {
  populateDashboardFilters();

  const filteredVehicles = getFilteredVehicles();
  const filteredIds = new Set(filteredVehicles.map((vehicle) => vehicle.id));
  const activeVehicles = filteredVehicles.filter(
    (vehicle) => vehicle.status !== "Retired",
  ).length;
  const availableVehicles = filteredVehicles.filter(
    (vehicle) => vehicle.status === "Available",
  ).length;
  const inMaintenance = filteredVehicles.filter(
    (vehicle) => vehicle.status === "In Shop",
  ).length;
  const activeTrips = state.trips.filter((trip) => trip.status === "Dispatched").length;
  const pendingTrips = state.trips.filter((trip) => trip.status === "Draft").length;
  const driversOnDuty = state.drivers.filter(
    (driver) =>
      !isLicenseExpired(driver) &&
      (driver.status === "Available" || driver.status === "On Trip"),
  ).length;
  const eligibleFleet = filteredVehicles.filter(
    (vehicle) => vehicle.status !== "Retired",
  ).length;
  const onTripCount = filteredVehicles.filter(
    (vehicle) => vehicle.status === "On Trip",
  ).length;
  const utilization = eligibleFleet
    ? `${Math.round((onTripCount / eligibleFleet) * 100)}%`
    : "0%";

  dom.kpiGrid.innerHTML = [
    buildKpiCard("Active Vehicles", activeVehicles, "Non-retired fleet in service"),
    buildKpiCard("Available Vehicles", availableVehicles, "Ready for dispatch"),
    buildKpiCard("Vehicles In Maintenance", inMaintenance, "Currently in shop"),
    buildKpiCard("Active Trips", activeTrips, "Trips in dispatched state"),
    buildKpiCard("Pending Trips", pendingTrips, "Trips waiting to dispatch"),
    buildKpiCard("Drivers On Duty", driversOnDuty, "Available or driving now"),
    buildKpiCard("Fleet Utilization", utilization, "On trip / active vehicles"),
    buildKpiCard(
      "Visible Fleet",
      filteredVehicles.length,
      "Vehicles matching your filters",
    ),
  ].join("");

  const typeMap = new Map();
  filteredVehicles.forEach((vehicle) => {
    const bucket = typeMap.get(vehicle.type) || { total: 0, onTrip: 0 };
    bucket.total += 1;
    if (vehicle.status === "On Trip") {
      bucket.onTrip += 1;
    }
    typeMap.set(vehicle.type, bucket);
  });

  const utilizationRows = Array.from(typeMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([type, bucket]) => {
      const ratio = bucket.total ? Math.round((bucket.onTrip / bucket.total) * 100) : 0;
      return `
        <div class="util-row">
          <div class="activity-item">
            <div>
              <strong>${escapeHtml(type)}</strong>
              <div class="activity-meta">${bucket.onTrip} on trip / ${bucket.total} total</div>
            </div>
            <strong>${ratio}%</strong>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${ratio}%"></div></div>
        </div>
      `;
    });
  dom.utilizationBars.innerHTML =
    utilizationRows.join("") || `<div class="empty-state">No vehicles to visualize.</div>`;

  const activities = getRecentActivity(filteredIds).slice(0, 6);
  dom.recentActivity.innerHTML =
    activities
      .map(
        (item) => `
        <div class="activity-item">
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <div class="activity-meta">${escapeHtml(item.detail)}</div>
          </div>
          <div class="activity-meta">${escapeHtml(item.date)}</div>
        </div>
      `,
      )
      .join("") || `<div class="empty-state">No recent activity yet.</div>`;
}

function renderVehicles() {
  dom.vehiclesTable.innerHTML =
    state.vehicles
      .map(
        (vehicle) => `
        <tr>
          <td class="mono">${escapeHtml(vehicle.regNo)}</td>
          <td>${escapeHtml(vehicle.model)}</td>
          <td>${escapeHtml(vehicle.type)}</td>
          <td>${formatNumber(vehicle.capacityKg)} kg</td>
          <td>${statusPill(vehicle.status)}</td>
          <td>${escapeHtml(vehicle.region)}</td>
          <td>
            <div class="action-row">
              <button class="mini-btn" data-action="edit-vehicle" data-id="${vehicle.id}">Edit</button>
              <button class="mini-btn warn" data-action="retire-vehicle" data-id="${vehicle.id}">Retire</button>
              <button class="mini-btn danger" data-action="delete-vehicle" data-id="${vehicle.id}">Delete</button>
            </div>
          </td>
        </tr>
      `,
      )
      .join("") || `<tr><td colspan="7" class="empty-state">No vehicles found.</td></tr>`;
}

function renderDrivers() {
  dom.driversTable.innerHTML =
    state.drivers
      .map((driver) => {
        const expired = isLicenseExpired(driver);
        const status = expired ? "Expired" : driver.status;
        const toggleLabel = driver.status === "Suspended" ? "Restore" : "Suspend";
        return `
          <tr>
            <td>${escapeHtml(driver.name)}</td>
            <td class="mono">${escapeHtml(driver.licenseNumber)}</td>
            <td>${escapeHtml(driver.licenseExpiry)}</td>
            <td>${formatNumber(driver.safetyScore)}</td>
            <td>${statusPill(status)}</td>
            <td>
              <div class="action-row">
                <button class="mini-btn" data-action="edit-driver" data-id="${driver.id}">Edit</button>
                <button class="mini-btn warn" data-action="toggle-driver" data-id="${driver.id}">${toggleLabel}</button>
                <button class="mini-btn danger" data-action="delete-driver" data-id="${driver.id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="6" class="empty-state">No drivers found.</td></tr>`;
}

function renderTrips() {
  populateTripOptions();
  dom.tripsTable.innerHTML =
    sortByNewest(state.trips)
      .map((trip) => {
        const vehicle = findVehicle(trip.vehicleId);
        const driver = findDriver(trip.driverId);
        return `
          <tr>
            <td>
              <strong>${escapeHtml(trip.source)} → ${escapeHtml(trip.destination)}</strong>
              <div class="activity-meta">${escapeHtml(trip.dispatchDate || "Awaiting dispatch")}</div>
            </td>
            <td>${escapeHtml(vehicle ? vehicle.regNo : "Unassigned")}</td>
            <td>${escapeHtml(driver ? driver.name : "Unassigned")}</td>
            <td>${formatNumber(trip.cargoWeightKg)} kg</td>
            <td>${statusPill(trip.status)}</td>
            <td>${formatNumber(trip.plannedDistanceKm)} km</td>
            <td>
              <div class="action-row">
                ${
                  trip.status === "Draft"
                    ? `<button class="mini-btn success" data-action="dispatch-trip" data-id="${trip.id}">Dispatch</button>`
                    : ""
                }
                ${
                  trip.status === "Dispatched"
                    ? `<button class="mini-btn" data-action="complete-trip" data-id="${trip.id}">Complete</button>`
                    : ""
                }
                ${
                  trip.status === "Draft" || trip.status === "Dispatched"
                    ? `<button class="mini-btn danger" data-action="cancel-trip" data-id="${trip.id}">Cancel</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="7" class="empty-state">No trips created yet.</td></tr>`;
}

function renderMaintenance() {
  populateMaintenanceOptions();
  dom.maintenanceTable.innerHTML =
    sortByNewest(state.maintenances)
      .map((record) => {
        const vehicle = findVehicle(record.vehicleId);
        return `
          <tr>
            <td>${escapeHtml(vehicle ? vehicle.regNo : "Unknown")}</td>
            <td>
              <strong>${escapeHtml(record.title)}</strong>
              <div class="activity-meta">${escapeHtml(record.description || "No description")}</div>
            </td>
            <td>${escapeHtml(record.startDate)}</td>
            <td>${formatCurrency(record.cost)}</td>
            <td>${statusPill(record.status)}</td>
            <td>
              <div class="action-row">
                ${
                  record.status === "Active"
                    ? `<button class="mini-btn success" data-action="close-maintenance" data-id="${record.id}">Close</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="6" class="empty-state">No maintenance records yet.</td></tr>`;
}

function renderFinance() {
  populateFinanceOptions();

  const totalFuelCost = state.fuelLogs.reduce((sum, item) => sum + item.cost, 0);
  const totalExpenseCost = state.expenses.reduce((sum, item) => sum + item.amount, 0);

  dom.fuelSummaryLine.textContent = `${formatCurrency(totalFuelCost)} total fuel spend`;
  dom.expenseSummaryLine.textContent = `${formatCurrency(totalExpenseCost)} total non-fuel expenses`;

  dom.fuelTable.innerHTML =
    sortByNewest(state.fuelLogs)
      .slice(0, 8)
      .map((log) => {
        const vehicle = findVehicle(log.vehicleId);
        return `
          <tr>
            <td>${escapeHtml(vehicle ? vehicle.regNo : "Unknown")}</td>
            <td>${formatNumber(log.liters)} L</td>
            <td>${formatCurrency(log.cost)}</td>
            <td>${escapeHtml(log.date)}</td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="4" class="empty-state">No fuel logs recorded.</td></tr>`;

  dom.expensesTable.innerHTML =
    sortByNewest(state.expenses)
      .slice(0, 8)
      .map((expense) => {
        const vehicle = findVehicle(expense.vehicleId);
        return `
          <tr>
            <td>${escapeHtml(vehicle ? vehicle.regNo : "Unknown")}</td>
            <td>${escapeHtml(expense.category)}</td>
            <td>${formatCurrency(expense.amount)}</td>
            <td>${escapeHtml(expense.date)}</td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="4" class="empty-state">No expenses recorded.</td></tr>`;
}

function renderReports() {
  const analytics = buildVehicleAnalytics();
  dom.analyticsTable.innerHTML =
    analytics
      .map(
        (item) => `
        <tr>
          <td>${escapeHtml(item.vehicle)}</td>
          <td>${formatNumber(item.distance)} km</td>
          <td>${item.fuelEfficiency ? `${item.fuelEfficiency.toFixed(2)} km/L` : "N/A"}</td>
          <td>${formatCurrency(item.fuelCost)}</td>
          <td>${formatCurrency(item.maintenanceCost)}</td>
          <td>${formatCurrency(item.operationalCost)}</td>
          <td>${formatCurrency(item.revenue)}</td>
          <td>${item.roi.toFixed(2)}%</td>
        </tr>
      `,
      )
      .join("") || `<tr><td colspan="8" class="empty-state">No analytics yet.</td></tr>`;

  const totalOperationalCost = analytics.reduce(
    (sum, item) => sum + item.operationalCost,
    0,
  );
  const roiLeader = analytics.reduce(
    (best, item) => (item.roi > best.roi ? item : best),
    { roi: -Infinity, vehicle: "N/A" },
  );
  const avgEfficiency = analytics.filter((item) => item.fuelEfficiency > 0);
  const avgFuelEfficiency = avgEfficiency.length
    ? avgEfficiency.reduce((sum, item) => sum + item.fuelEfficiency, 0) /
      avgEfficiency.length
    : 0;
  const expiringSoon = state.drivers.filter((driver) => daysUntil(driver.licenseExpiry) <= 30);

  dom.reportHighlights.innerHTML = [
    buildKpiCard(
      "Operational Cost",
      formatCurrency(totalOperationalCost),
      "Fuel + maintenance spend across the fleet",
    ),
    buildKpiCard(
      "Average Fuel Efficiency",
      avgFuelEfficiency ? `${avgFuelEfficiency.toFixed(2)} km/L` : "N/A",
      "Distance traveled per liter across reporting vehicles",
    ),
    buildKpiCard("Best ROI Vehicle", roiLeader.vehicle, `${roiLeader.roi.toFixed(2)}% ROI`),
    buildKpiCard("Licenses Expiring Soon", expiringSoon.length, "Within the next 30 days"),
  ].join("");
}

function renderAlerts() {
  const expiredDrivers = state.drivers.filter((driver) => isLicenseExpired(driver));
  const expiringSoon = state.drivers.filter(
    (driver) => !isLicenseExpired(driver) && daysUntil(driver.licenseExpiry) <= 30,
  );
  const activeMaintenance = state.maintenances.filter(
    (record) => record.status === "Active",
  ).length;
  const dispatchedTrips = state.trips.filter((trip) => trip.status === "Dispatched").length;

  const alerts = [];
  if (expiredDrivers.length) {
    alerts.push({
      tone: "danger",
      text: `${expiredDrivers.length} driver license(s) are expired and blocked from dispatch.`,
    });
  }
  if (expiringSoon.length) {
    alerts.push({
      tone: "warning",
      text: `${expiringSoon.length} driver license(s) expire within 30 days.`,
    });
  }
  if (activeMaintenance) {
    alerts.push({
      tone: "warning",
      text: `${activeMaintenance} vehicle(s) are in active maintenance and removed from dispatch.`,
    });
  }
  if (dispatchedTrips) {
    alerts.push({
      tone: "default",
      text: `${dispatchedTrips} dispatched trip(s) are currently using fleet capacity.`,
    });
  }
  if (!alerts.length) {
    alerts.push({
      tone: "default",
      text: "All core workflows are healthy. No urgent operational alerts right now.",
    });
  }

  dom.alertsBar.innerHTML = alerts
    .map(
      (alert) =>
        `<div class="alert-item ${alert.tone}"><strong>Alert:</strong> ${escapeHtml(alert.text)}</div>`,
    )
    .join("");
}

function saveVehicle(event) {
  event.preventDefault();
  if (!ensurePermission("vehicles")) {
    return;
  }

  const formData = new FormData(dom.vehicleForm);
  const vehicleId = formData.get("vehicleId");
  const regNo = formData.get("regNo").trim().toUpperCase();
  const duplicate = state.vehicles.find(
    (vehicle) => vehicle.regNo === regNo && vehicle.id !== vehicleId,
  );

  if (duplicate) {
    toast("Vehicle registration number must be unique.", true);
    return;
  }

  const payload = {
    regNo,
    model: formData.get("model").trim(),
    type: formData.get("type").trim(),
    region: formData.get("region").trim(),
    capacityKg: Number(formData.get("capacityKg")),
    odometerKm: Number(formData.get("odometerKm")),
    acquisitionCost: Number(formData.get("acquisitionCost")),
    status: formData.get("vehicleStatus"),
  };

  if (vehicleId) {
    const vehicle = findVehicle(vehicleId);
    Object.assign(vehicle, payload);
    toast("Vehicle updated.");
  } else {
    state.vehicles.unshift({
      id: createId("veh"),
      ...payload,
      createdAt: today(),
    });
    toast("Vehicle added.");
  }

  persistAndRender();
  resetVehicleForm();
}

function saveDriver(event) {
  event.preventDefault();
  if (!ensurePermission("drivers")) {
    return;
  }

  const formData = new FormData(dom.driverForm);
  const driverId = formData.get("driverId");

  const payload = {
    name: formData.get("driverName").trim(),
    licenseNumber: formData.get("licenseNumber").trim().toUpperCase(),
    licenseCategory: formData.get("licenseCategory").trim(),
    licenseExpiry: formData.get("licenseExpiry"),
    phone: formData.get("contactNumber").trim(),
    safetyScore: Number(formData.get("safetyScore")),
    status: formData.get("driverStatus"),
  };

  if (driverId) {
    Object.assign(findDriver(driverId), payload);
    toast("Driver updated.");
  } else {
    state.drivers.unshift({
      id: createId("drv"),
      ...payload,
      createdAt: today(),
    });
    toast("Driver added.");
  }

  persistAndRender();
  resetDriverForm();
}

function saveTrip(event) {
  event.preventDefault();
  if (!ensurePermission("trips")) {
    return;
  }

  const formData = new FormData(dom.tripForm);
  const vehicle = findVehicle(formData.get("tripVehicleId"));
  const driver = findDriver(formData.get("tripDriverId"));
  const cargoWeightKg = Number(formData.get("cargoWeightKg"));

  if (!vehicle || !driver) {
    toast("Please choose an available vehicle and driver.", true);
    return;
  }

  if (cargoWeightKg > vehicle.capacityKg) {
    toast("Cargo weight exceeds the vehicle maximum load capacity.", true);
    return;
  }

  state.trips.unshift({
    id: createId("trip"),
    source: formData.get("tripSource").trim(),
    destination: formData.get("tripDestination").trim(),
    vehicleId: vehicle.id,
    driverId: driver.id,
    cargoWeightKg,
    plannedDistanceKm: Number(formData.get("plannedDistanceKm")),
    revenue: Number(formData.get("tripRevenue")),
    status: "Draft",
    dispatchDate: "",
    completedDate: "",
    actualDistanceKm: 0,
    fuelConsumedLiters: 0,
    createdAt: today(),
  });

  persistAndRender();
  dom.tripForm.reset();
  toast("Draft trip created.");
}

function saveMaintenance(event) {
  event.preventDefault();
  if (!ensurePermission("maintenance")) {
    return;
  }

  const formData = new FormData(dom.maintenanceForm);
  const vehicle = findVehicle(formData.get("maintenanceVehicleId"));

  if (!vehicle) {
    toast("Select a valid vehicle.", true);
    return;
  }
  if (vehicle.status === "Retired" || vehicle.status === "On Trip") {
    toast("Retired or on-trip vehicles cannot enter maintenance now.", true);
    return;
  }
  if (hasActiveMaintenance(vehicle.id)) {
    toast("That vehicle already has an active maintenance record.", true);
    return;
  }

  state.maintenances.unshift({
    id: createId("mnt"),
    vehicleId: vehicle.id,
    title: formData.get("maintenanceTitle").trim(),
    description: formData.get("maintenanceDescription").trim(),
    cost: Number(formData.get("maintenanceCost")),
    startDate: formData.get("maintenanceStartDate"),
    endDate: "",
    status: "Active",
  });

  vehicle.status = "In Shop";
  persistAndRender();
  dom.maintenanceForm.reset();
  setDefaultFormDates();
  toast("Maintenance record created and vehicle moved to In Shop.");
}

function saveFuelLog(event) {
  event.preventDefault();
  if (!ensurePermission("finance")) {
    return;
  }

  const formData = new FormData(dom.fuelForm);
  state.fuelLogs.unshift({
    id: createId("fuel"),
    vehicleId: formData.get("fuelVehicleId"),
    tripId: formData.get("fuelTripId") || "",
    liters: Number(formData.get("fuelLiters")),
    cost: Number(formData.get("fuelCost")),
    date: formData.get("fuelDate"),
  });

  persistAndRender();
  dom.fuelForm.reset();
  setDefaultFormDates();
  toast("Fuel log added.");
}

function saveExpense(event) {
  event.preventDefault();
  if (!ensurePermission("finance")) {
    return;
  }

  const formData = new FormData(dom.expenseForm);
  state.expenses.unshift({
    id: createId("exp"),
    vehicleId: formData.get("expenseVehicleId"),
    category: formData.get("expenseCategory").trim(),
    amount: Number(formData.get("expenseAmount")),
    date: formData.get("expenseDate"),
    note: formData.get("expenseNote").trim(),
  });

  persistAndRender();
  dom.expenseForm.reset();
  document.getElementById("expenseCategory").value = "Toll";
  setDefaultFormDates();
  toast("Expense added.");
}

function populateVehicleForm(id) {
  const vehicle = findVehicle(id);
  if (!vehicle) {
    return;
  }

  document.getElementById("vehicleId").value = vehicle.id;
  document.getElementById("regNo").value = vehicle.regNo;
  document.getElementById("model").value = vehicle.model;
  document.getElementById("type").value = vehicle.type;
  document.getElementById("region").value = vehicle.region;
  document.getElementById("capacityKg").value = vehicle.capacityKg;
  document.getElementById("odometerKm").value = vehicle.odometerKm;
  document.getElementById("acquisitionCost").value = vehicle.acquisitionCost;
  document.getElementById("vehicleStatus").value = vehicle.status;
  activeSection = "vehicles";
  renderSectionsVisibility();
  renderNavigation();
}

function populateDriverForm(id) {
  const driver = findDriver(id);
  if (!driver) {
    return;
  }

  document.getElementById("driverId").value = driver.id;
  document.getElementById("driverName").value = driver.name;
  document.getElementById("licenseNumber").value = driver.licenseNumber;
  document.getElementById("licenseCategory").value = driver.licenseCategory;
  document.getElementById("licenseExpiry").value = driver.licenseExpiry;
  document.getElementById("contactNumber").value = driver.phone;
  document.getElementById("safetyScore").value = driver.safetyScore;
  document.getElementById("driverStatus").value = driver.status;
  activeSection = "drivers";
  renderSectionsVisibility();
  renderNavigation();
}

function resetVehicleForm() {
  dom.vehicleForm.reset();
  document.getElementById("vehicleId").value = "";
  document.getElementById("vehicleStatus").value = "Available";
}

function resetDriverForm() {
  dom.driverForm.reset();
  document.getElementById("driverId").value = "";
  document.getElementById("driverStatus").value = "Available";
}

function deleteVehicle(id) {
  if (!ensurePermission("vehicles")) {
    return;
  }
  const assignedTrip = state.trips.find(
    (trip) =>
      trip.vehicleId === id &&
      (trip.status === "Draft" || trip.status === "Dispatched"),
  );
  if (assignedTrip) {
    toast("Vehicle is still attached to an active or pending trip.", true);
    return;
  }
  state.vehicles = state.vehicles.filter((vehicle) => vehicle.id !== id);
  state.maintenances = state.maintenances.filter((record) => record.vehicleId !== id);
  state.fuelLogs = state.fuelLogs.filter((log) => log.vehicleId !== id);
  state.expenses = state.expenses.filter((expense) => expense.vehicleId !== id);
  persistAndRender();
  toast("Vehicle deleted.");
}

function retireVehicle(id) {
  if (!ensurePermission("vehicles")) {
    return;
  }
  const vehicle = findVehicle(id);
  if (!vehicle) {
    return;
  }
  if (vehicle.status === "On Trip") {
    toast("Vehicle cannot be retired while on a trip.", true);
    return;
  }
  vehicle.status = "Retired";
  persistAndRender();
  toast("Vehicle retired.");
}

function deleteDriver(id) {
  if (!ensurePermission("drivers")) {
    return;
  }
  const assignedTrip = state.trips.find(
    (trip) =>
      trip.driverId === id &&
      (trip.status === "Draft" || trip.status === "Dispatched"),
  );
  if (assignedTrip) {
    toast("Driver is still attached to an active or pending trip.", true);
    return;
  }
  state.drivers = state.drivers.filter((driver) => driver.id !== id);
  persistAndRender();
  toast("Driver deleted.");
}

function toggleDriverStatus(id) {
  if (!ensurePermission("drivers")) {
    return;
  }
  const driver = findDriver(id);
  if (!driver) {
    return;
  }
  if (driver.status === "On Trip") {
    toast("Driver cannot be suspended while on a trip.", true);
    return;
  }
  driver.status = driver.status === "Suspended" ? "Available" : "Suspended";
  persistAndRender();
  toast(`Driver status changed to ${driver.status}.`);
}

function dispatchTrip(id) {
  if (!ensurePermission("trips")) {
    return;
  }
  const trip = findTrip(id);
  if (!trip || trip.status !== "Draft") {
    return;
  }

  const vehicle = findVehicle(trip.vehicleId);
  const driver = findDriver(trip.driverId);
  const errors = validateTrip(trip, vehicle, driver);
  if (errors.length) {
    toast(errors[0], true);
    return;
  }

  trip.status = "Dispatched";
  trip.dispatchDate = today();
  vehicle.status = "On Trip";
  driver.status = "On Trip";
  persistAndRender();
  toast("Trip dispatched. Vehicle and driver moved to On Trip.");
}

function completeTrip(id) {
  if (!ensurePermission("trips")) {
    return;
  }
  const trip = findTrip(id);
  if (!trip || trip.status !== "Dispatched") {
    return;
  }
  const vehicle = findVehicle(trip.vehicleId);
  const driver = findDriver(trip.driverId);
  const actualDistanceInput = window.prompt(
    "Enter final distance in km",
    String(trip.plannedDistanceKm),
  );
  const fuelLitersInput = window.prompt("Enter fuel consumed in liters", "0");
  const fuelCostInput = window.prompt("Enter fuel cost", "0");

  if (
    actualDistanceInput === null ||
    fuelLitersInput === null ||
    fuelCostInput === null
  ) {
    toast("Trip completion cancelled.");
    return;
  }

  const actualDistance = Number(actualDistanceInput);
  const fuelLiters = Number(fuelLitersInput);
  const fuelCost = Number(fuelCostInput);

  if (
    Number.isNaN(actualDistance) ||
    Number.isNaN(fuelLiters) ||
    Number.isNaN(fuelCost) ||
    actualDistance < 0 ||
    fuelLiters < 0 ||
    fuelCost < 0
  ) {
    toast("Completion values must be valid non-negative numbers.", true);
    return;
  }

  trip.status = "Completed";
  trip.completedDate = today();
  trip.actualDistanceKm = actualDistance;
  trip.fuelConsumedLiters = fuelLiters;

  if (vehicle) {
    vehicle.status = vehicle.status === "Retired" ? "Retired" : "Available";
    vehicle.odometerKm += actualDistance;
  }
  if (driver) {
    driver.status = "Available";
  }

  if (fuelLiters || fuelCost) {
    state.fuelLogs.unshift({
      id: createId("fuel"),
      vehicleId: trip.vehicleId,
      tripId: trip.id,
      liters: fuelLiters,
      cost: fuelCost,
      date: today(),
    });
  }

  persistAndRender();
  toast("Trip completed and resource statuses restored.");
}

function cancelTrip(id) {
  if (!ensurePermission("trips")) {
    return;
  }
  const trip = findTrip(id);
  if (!trip || (trip.status !== "Draft" && trip.status !== "Dispatched")) {
    return;
  }
  const vehicle = findVehicle(trip.vehicleId);
  const driver = findDriver(trip.driverId);
  const wasDispatched = trip.status === "Dispatched";
  trip.status = "Cancelled";
  if (wasDispatched) {
    if (vehicle) {
      vehicle.status = vehicle.status === "Retired" ? "Retired" : "Available";
    }
    if (driver) {
      driver.status = "Available";
    }
  }
  persistAndRender();
  toast("Trip cancelled.");
}

function closeMaintenance(id) {
  if (!ensurePermission("maintenance")) {
    return;
  }
  const record = state.maintenances.find((item) => item.id === id);
  if (!record || record.status !== "Active") {
    return;
  }
  record.status = "Closed";
  record.endDate = today();
  const vehicle = findVehicle(record.vehicleId);
  if (vehicle && vehicle.status !== "Retired") {
    vehicle.status = "Available";
  }
  persistAndRender();
  toast("Maintenance closed and vehicle restored to service.");
}

function validateTrip(trip, vehicle, driver) {
  const errors = [];
  if (!vehicle) {
    errors.push("Vehicle no longer exists.");
  }
  if (!driver) {
    errors.push("Driver no longer exists.");
  }
  if (errors.length) {
    return errors;
  }
  if (vehicle.status === "Retired" || vehicle.status === "In Shop") {
    errors.push("Retired or in-shop vehicles cannot be dispatched.");
  }
  if (hasActiveMaintenance(vehicle.id)) {
    errors.push("Vehicle has active maintenance and is blocked from dispatch.");
  }
  if (vehicle.status === "On Trip") {
    errors.push("Vehicle is already on another trip.");
  }
  if (driver.status === "Suspended") {
    errors.push("Suspended drivers cannot be assigned.");
  }
  if (driver.status === "On Trip") {
    errors.push("Driver is already on another trip.");
  }
  if (driver.status !== "Available") {
    errors.push("Only available drivers can be assigned.");
  }
  if (isLicenseExpired(driver)) {
    errors.push("Driver license is expired.");
  }
  if (trip.cargoWeightKg > vehicle.capacityKg) {
    errors.push("Cargo exceeds vehicle capacity.");
  }
  return errors;
}

function populateDashboardFilters() {
  const typeValue = dom.filterType.value || "all";
  const regionValue = dom.filterRegion.value || "all";
  const types = uniqueValues(state.vehicles.map((vehicle) => vehicle.type));
  const regions = uniqueValues(state.vehicles.map((vehicle) => vehicle.region));

  dom.filterType.innerHTML = `<option value="all">All types</option>${types
    .map((type) => `<option value="${escapeAttribute(type)}">${escapeHtml(type)}</option>`)
    .join("")}`;
  dom.filterRegion.innerHTML = `<option value="all">All regions</option>${regions
    .map(
      (region) => `<option value="${escapeAttribute(region)}">${escapeHtml(region)}</option>`,
    )
    .join("")}`;

  dom.filterType.value = types.includes(typeValue) ? typeValue : "all";
  dom.filterRegion.value = regions.includes(regionValue) ? regionValue : "all";
}

function populateTripOptions() {
  const vehicleSelect = document.getElementById("tripVehicleId");
  const driverSelect = document.getElementById("tripDriverId");

  vehicleSelect.innerHTML = getDispatchableVehicles()
    .map(
      (vehicle) =>
        `<option value="${vehicle.id}">${escapeHtml(vehicle.regNo)} • ${escapeHtml(vehicle.model)}</option>`,
    )
    .join("");
  driverSelect.innerHTML = getDispatchableDrivers()
    .map(
      (driver) =>
        `<option value="${driver.id}">${escapeHtml(driver.name)} • ${escapeHtml(driver.licenseCategory)}</option>`,
    )
    .join("");
}

function populateMaintenanceOptions() {
  const select = document.getElementById("maintenanceVehicleId");
  select.innerHTML = state.vehicles
    .filter((vehicle) => vehicle.status !== "Retired" && vehicle.status !== "On Trip")
    .map(
      (vehicle) =>
        `<option value="${vehicle.id}">${escapeHtml(vehicle.regNo)} • ${escapeHtml(vehicle.model)}</option>`,
    )
    .join("");
}

function populateFinanceOptions() {
  const vehicleOptions = state.vehicles
    .map(
      (vehicle) =>
        `<option value="${vehicle.id}">${escapeHtml(vehicle.regNo)} • ${escapeHtml(vehicle.model)}</option>`,
    )
    .join("");
  document.getElementById("fuelVehicleId").innerHTML = vehicleOptions;
  document.getElementById("expenseVehicleId").innerHTML = vehicleOptions;

  document.getElementById("fuelTripId").innerHTML =
    `<option value="">No linked trip</option>` +
    state.trips
      .filter((trip) => trip.status === "Completed" || trip.status === "Dispatched")
      .map(
        (trip) =>
          `<option value="${trip.id}">${escapeHtml(trip.source)} → ${escapeHtml(trip.destination)}</option>`,
      )
      .join("");
}

function exportCsv(type) {
  const fileBuilders = {
    vehicles: () => ({
      filename: "transitops-vehicles.csv",
      rows: state.vehicles.map((vehicle) => ({
        registration: vehicle.regNo,
        model: vehicle.model,
        type: vehicle.type,
        capacityKg: vehicle.capacityKg,
        odometerKm: vehicle.odometerKm,
        acquisitionCost: vehicle.acquisitionCost,
        status: vehicle.status,
        region: vehicle.region,
      })),
    }),
    drivers: () => ({
      filename: "transitops-drivers.csv",
      rows: state.drivers.map((driver) => ({
        name: driver.name,
        licenseNumber: driver.licenseNumber,
        category: driver.licenseCategory,
        expiry: driver.licenseExpiry,
        phone: driver.phone,
        safetyScore: driver.safetyScore,
        status: driver.status,
      })),
    }),
    trips: () => ({
      filename: "transitops-trips.csv",
      rows: state.trips.map((trip) => ({
        source: trip.source,
        destination: trip.destination,
        vehicle: findVehicle(trip.vehicleId)?.regNo || "",
        driver: findDriver(trip.driverId)?.name || "",
        cargoWeightKg: trip.cargoWeightKg,
        plannedDistanceKm: trip.plannedDistanceKm,
        actualDistanceKm: trip.actualDistanceKm,
        revenue: trip.revenue,
        status: trip.status,
      })),
    }),
    analytics: () => ({
      filename: "transitops-analytics.csv",
      rows: buildVehicleAnalytics(),
    }),
  };

  const builder = fileBuilders[type];
  if (!builder) {
    return;
  }
  const { filename, rows } = builder();
  downloadCsv(filename, rows);
  toast(`${filename} downloaded.`);
}

function buildVehicleAnalytics() {
  return state.vehicles.map((vehicle) => {
    const completedTrips = state.trips.filter(
      (trip) => trip.vehicleId === vehicle.id && trip.status === "Completed",
    );
    const fuelLogs = state.fuelLogs.filter((log) => log.vehicleId === vehicle.id);
    const maintenanceLogs = state.maintenances.filter(
      (record) => record.vehicleId === vehicle.id,
    );
    const totalDistance = completedTrips.reduce(
      (sum, trip) => sum + (trip.actualDistanceKm || trip.plannedDistanceKm),
      0,
    );
    const totalFuelLiters = fuelLogs.reduce((sum, log) => sum + log.liters, 0);
    const fuelCost = fuelLogs.reduce((sum, log) => sum + log.cost, 0);
    const maintenanceCost = maintenanceLogs.reduce((sum, log) => sum + log.cost, 0);
    const operationalCost = fuelCost + maintenanceCost;
    const revenue = completedTrips.reduce((sum, trip) => sum + trip.revenue, 0);
    const fuelEfficiency = totalFuelLiters ? totalDistance / totalFuelLiters : 0;
    const roi = vehicle.acquisitionCost
      ? ((revenue - operationalCost) / vehicle.acquisitionCost) * 100
      : 0;
    return {
      vehicle: vehicle.regNo,
      distance: totalDistance,
      fuelEfficiency,
      fuelCost,
      maintenanceCost,
      operationalCost,
      revenue,
      roi,
    };
  });
}

function getRecentActivity(filteredIds) {
  const items = [
    ...state.trips
      .filter((trip) => !filteredIds || filteredIds.has(trip.vehicleId))
      .map((trip) => ({
        title: `Trip ${trip.status}`,
        detail: `${trip.source} → ${trip.destination}`,
        date: trip.completedDate || trip.dispatchDate || trip.createdAt,
      })),
    ...state.maintenances
      .filter((record) => !filteredIds || filteredIds.has(record.vehicleId))
      .map((record) => ({
        title: `Maintenance ${record.status}`,
        detail: `${findVehicle(record.vehicleId)?.regNo || "Vehicle"} • ${record.title}`,
        date: record.endDate || record.startDate,
      })),
    ...state.fuelLogs
      .filter((log) => !filteredIds || filteredIds.has(log.vehicleId))
      .map((log) => ({
        title: "Fuel Logged",
        detail: `${findVehicle(log.vehicleId)?.regNo || "Vehicle"} • ${formatNumber(log.liters)} L`,
        date: log.date,
      })),
    ...state.expenses
      .filter((expense) => !filteredIds || filteredIds.has(expense.vehicleId))
      .map((expense) => ({
        title: "Expense Captured",
        detail: `${expense.category} • ${findVehicle(expense.vehicleId)?.regNo || "Vehicle"}`,
        date: expense.date,
      })),
  ];

  return items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function buildKpiCard(label, value, detail) {
  return `
    <article class="kpi-card">
      <div class="kpi-value">${escapeHtml(String(value))}</div>
      <div class="kpi-label"><strong>${escapeHtml(label)}</strong></div>
      <div class="activity-meta">${escapeHtml(detail)}</div>
    </article>
  `;
}

function getFilteredVehicles() {
  const type = dom.filterType.value || "all";
  const status = dom.filterStatus.value || "all";
  const region = dom.filterRegion.value || "all";

  return state.vehicles.filter((vehicle) => {
    const typeMatch = type === "all" || vehicle.type === type;
    const statusMatch = status === "all" || vehicle.status === status;
    const regionMatch = region === "all" || vehicle.region === region;
    return typeMatch && statusMatch && regionMatch;
  });
}

function getDispatchableVehicles() {
  return state.vehicles.filter(
    (vehicle) =>
      vehicle.status === "Available" &&
      vehicle.status !== "Retired" &&
      vehicle.status !== "In Shop" &&
      !hasActiveMaintenance(vehicle.id),
  );
}

function getDispatchableDrivers() {
  return state.drivers.filter(
    (driver) =>
      driver.status === "Available" &&
      driver.status !== "Suspended" &&
      !isLicenseExpired(driver),
  );
}

function getAllowedSections() {
  const user = getCurrentUser();
  return user ? permissions[user.role] || ["dashboard"] : [];
}

function getCurrentUser() {
  return session ? state.users.find((user) => user.id === session.userId) : null;
}

function ensurePermission(section) {
  const allowed = getAllowedSections();
  if (!allowed.includes(section)) {
    toast("This role cannot modify that section.", true);
    return false;
  }
  return true;
}

function resetDemoData() {
  state = createSeedState();
  saveState();
  resetVehicleForm();
  resetDriverForm();
  setDefaultFormDates();
  render();
  toast("Demo data reset.");
}

function logout() {
  session = null;
  saveSession();
  syncSessionView();
  render();
}

function persistAndRender() {
  saveState();
  render();
  setDefaultFormDates();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createSeedState();
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    return createSeedState();
  }
}

function saveSession() {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return;
  }
  localStorage.removeItem(SESSION_KEY);
}

function loadSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function createSeedState() {
  return {
    users: [
      {
        id: "user-fleet",
        name: "Ava Reynolds",
        email: "fleet@transitops.com",
        password: "demo123",
        role: "Fleet Manager",
      },
      {
        id: "user-driver",
        name: "Nikhil Shah",
        email: "driver@transitops.com",
        password: "demo123",
        role: "Driver",
      },
      {
        id: "user-safety",
        name: "Mira Thomas",
        email: "safety@transitops.com",
        password: "demo123",
        role: "Safety Officer",
      },
      {
        id: "user-finance",
        name: "Rohan Verma",
        email: "finance@transitops.com",
        password: "demo123",
        role: "Financial Analyst",
      },
    ],
    vehicles: [
      {
        id: "veh-1001",
        regNo: "MH12TX5012",
        model: "Van-05",
        type: "Van",
        capacityKg: 500,
        odometerKm: 18420,
        acquisitionCost: 720000,
        status: "Available",
        region: "West",
        createdAt: "2026-07-11",
      },
      {
        id: "veh-1002",
        regNo: "DL09TR8821",
        model: "Truck-21",
        type: "Truck",
        capacityKg: 2200,
        odometerKm: 64010,
        acquisitionCost: 1950000,
        status: "On Trip",
        region: "North",
        createdAt: "2026-07-10",
      },
      {
        id: "veh-1003",
        regNo: "KA04VX1108",
        model: "Mini Fleet-8",
        type: "Mini Truck",
        capacityKg: 900,
        odometerKm: 32860,
        acquisitionCost: 1180000,
        status: "In Shop",
        region: "South",
        createdAt: "2026-07-09",
      },
      {
        id: "veh-1004",
        regNo: "GJ18LN7714",
        model: "Carrier-11",
        type: "Truck",
        capacityKg: 1800,
        odometerKm: 88500,
        acquisitionCost: 1760000,
        status: "Retired",
        region: "West",
        createdAt: "2026-07-08",
      },
      {
        id: "veh-1005",
        regNo: "TN22EV2250",
        model: "Urban Swift",
        type: "EV Van",
        capacityKg: 650,
        odometerKm: 9620,
        acquisitionCost: 980000,
        status: "Available",
        region: "South",
        createdAt: "2026-07-12",
      },
    ],
    drivers: [
      {
        id: "drv-1001",
        name: "Alex Mercer",
        licenseNumber: "LIC-ALEX-5521",
        licenseCategory: "LMV",
        licenseExpiry: "2027-04-18",
        phone: "+91 98765 43210",
        safetyScore: 91,
        status: "Available",
        createdAt: "2026-07-11",
      },
      {
        id: "drv-1002",
        name: "Sara Khan",
        licenseNumber: "LIC-SARA-1187",
        licenseCategory: "HMV",
        licenseExpiry: "2026-12-01",
        phone: "+91 98989 12345",
        safetyScore: 88,
        status: "On Trip",
        createdAt: "2026-07-10",
      },
      {
        id: "drv-1003",
        name: "Imran Patel",
        licenseNumber: "LIC-IMRAN-8902",
        licenseCategory: "LMV",
        licenseExpiry: "2026-07-02",
        phone: "+91 90000 88991",
        safetyScore: 74,
        status: "Available",
        createdAt: "2026-07-09",
      },
      {
        id: "drv-1004",
        name: "Priya Nair",
        licenseNumber: "LIC-PRIYA-7003",
        licenseCategory: "Transport",
        licenseExpiry: "2026-08-03",
        phone: "+91 97777 45678",
        safetyScore: 95,
        status: "Suspended",
        createdAt: "2026-07-08",
      },
      {
        id: "drv-1005",
        name: "Jatin Sethi",
        licenseNumber: "LIC-JATIN-4401",
        licenseCategory: "LMV",
        licenseExpiry: "2027-01-19",
        phone: "+91 98123 45670",
        safetyScore: 86,
        status: "Off Duty",
        createdAt: "2026-07-12",
      },
    ],
    trips: [
      {
        id: "trip-1001",
        source: "Mumbai",
        destination: "Pune",
        vehicleId: "veh-1002",
        driverId: "drv-1002",
        cargoWeightKg: 1400,
        plannedDistanceKm: 152,
        revenue: 54000,
        status: "Dispatched",
        dispatchDate: "2026-07-12",
        completedDate: "",
        actualDistanceKm: 0,
        fuelConsumedLiters: 0,
        createdAt: "2026-07-12",
      },
      {
        id: "trip-1002",
        source: "Bengaluru",
        destination: "Mysuru",
        vehicleId: "veh-1005",
        driverId: "drv-1001",
        cargoWeightKg: 420,
        plannedDistanceKm: 144,
        revenue: 26000,
        status: "Draft",
        dispatchDate: "",
        completedDate: "",
        actualDistanceKm: 0,
        fuelConsumedLiters: 0,
        createdAt: "2026-07-12",
      },
      {
        id: "trip-1003",
        source: "Ahmedabad",
        destination: "Vadodara",
        vehicleId: "veh-1001",
        driverId: "drv-1001",
        cargoWeightKg: 360,
        plannedDistanceKm: 111,
        revenue: 18000,
        status: "Completed",
        dispatchDate: "2026-07-10",
        completedDate: "2026-07-10",
        actualDistanceKm: 118,
        fuelConsumedLiters: 18,
        createdAt: "2026-07-10",
      },
    ],
    maintenances: [
      {
        id: "mnt-1001",
        vehicleId: "veh-1003",
        title: "Brake pad replacement",
        description: "Front axle brake wear inspection and replacement.",
        cost: 18500,
        startDate: "2026-07-11",
        endDate: "",
        status: "Active",
      },
      {
        id: "mnt-1002",
        vehicleId: "veh-1001",
        title: "Oil change",
        description: "Preventive service completed.",
        cost: 4200,
        startDate: "2026-07-03",
        endDate: "2026-07-03",
        status: "Closed",
      },
    ],
    fuelLogs: [
      {
        id: "fuel-1001",
        vehicleId: "veh-1001",
        tripId: "trip-1003",
        liters: 18,
        cost: 1944,
        date: "2026-07-10",
      },
      {
        id: "fuel-1002",
        vehicleId: "veh-1002",
        tripId: "trip-1001",
        liters: 42,
        cost: 4788,
        date: "2026-07-12",
      },
    ],
    expenses: [
      {
        id: "exp-1001",
        vehicleId: "veh-1001",
        category: "Toll",
        amount: 450,
        date: "2026-07-10",
        note: "Expressway toll booth",
      },
      {
        id: "exp-1002",
        vehicleId: "veh-1005",
        category: "Parking",
        amount: 180,
        date: "2026-07-12",
        note: "City center loading bay",
      },
    ],
  };
}

function findVehicle(id) {
  return state.vehicles.find((vehicle) => vehicle.id === id);
}

function findDriver(id) {
  return state.drivers.find((driver) => driver.id === id);
}

function findTrip(id) {
  return state.trips.find((trip) => trip.id === id);
}

function hasActiveMaintenance(vehicleId) {
  return state.maintenances.some(
    (record) => record.vehicleId === vehicleId && record.status === "Active",
  );
}

function statusPill(status) {
  return `<span class="status-pill status-${status.replace(/\s+/g, "-")}">${escapeHtml(status)}</span>`;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 1,
  }).format(value || 0);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function daysUntil(dateString) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateString);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - now) / 86400000);
}

function isLicenseExpired(driver) {
  return daysUntil(driver.licenseExpiry) < 0;
}

function uniqueValues(values) {
  return [...new Set(values)].filter(Boolean).sort((a, b) => a.localeCompare(b));
}

function sortByNewest(collection) {
  return [...collection].sort((a, b) =>
    String(
      b.completedDate ||
        b.dispatchDate ||
        b.endDate ||
        b.startDate ||
        b.date ||
        b.createdAt ||
        "",
    ).localeCompare(
      String(
        a.completedDate ||
          a.dispatchDate ||
          a.endDate ||
          a.startDate ||
          a.date ||
          a.createdAt ||
          "",
      ),
    ),
  );
}

function createId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function toast(message, isError = false) {
  const toastEl = document.createElement("div");
  toastEl.className = `toast${isError ? " error" : ""}`;
  toastEl.textContent = message;
  dom.toastStack.appendChild(toastEl);
  window.setTimeout(() => {
    toastEl.remove();
  }, 3200);
}

function downloadCsv(filename, rows) {
  if (!rows.length) {
    toast("No data available for export.", true);
    return;
  }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((header) => `"${String(row[header] ?? "").replace(/"/g, '""')}"`)
        .join(","),
    ),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function updateClock() {
  if (!dom.clockChip) {
    return;
  }
  dom.clockChip.textContent = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  setDefaultFormDates();
}

function setDefaultFormDates() {
  [
    "maintenanceStartDate",
    "fuelDate",
    "expenseDate",
  ].forEach((id) => {
    const input = document.getElementById(id);
    if (input && !input.value) {
      input.value = today();
    }
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
