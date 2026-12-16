const inputIds = [
  "endpoints", "batch", "concurrency", "window", "elapsed", "download", "install",
  "reboot", "validation", "failure", "retry", "reserve",
];
const inputs = Object.fromEntries(
  inputIds.map((id) => [id, document.getElementById(id)]),
);
const endpointLimit = Number.MAX_SAFE_INTEGER;
let latest;

function numberInput(id) {
  const value = Number.parseFloat(inputs[id].value);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function countInput(id) {
  return Math.min(endpointLimit, Math.max(1, Math.floor(numberInput(id))));
}

function format(value, digits = 0) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
  }).format(value);
}

function duration(minutes) {
  return format(minutes) + " min (" + format(minutes / 60, 1) + " hr)";
}

function model(endpointCount, settings) {
  const { batch, concurrency, cycle, failure, retryCycle, reserve } = settings;
  const fullBatches = Math.floor(endpointCount / batch);
  const partialBatch = endpointCount % batch;
  const batches = fullBatches + Number(partialBatch > 0);
  const waves =
    fullBatches * Math.ceil(batch / concurrency) +
    Math.ceil(partialBatch / concurrency);
  const retryEndpoints = Math.ceil(endpointCount * failure);
  const retryWaves = Math.ceil(retryEndpoints / concurrency);
  const base = waves * cycle;
  const retries = retryWaves === 0 ? 0 : retryWaves * retryCycle;
  return {
    endpointCount,
    batches,
    waves,
    retryEndpoints,
    base,
    retries,
    total: base + retries + reserve,
  };
}

function maxEndpoints(endpointCount, windowMinutes, settings) {
  if (settings.reserve > windowMinutes) return 0;
  if (settings.cycle === 0 && (settings.failure === 0 || settings.retryCycle === 0)) {
    return null;
  }

  let low = 0;
  let high = Math.max(endpointCount, 100);
  while (high < endpointLimit && model(high, settings).total <= windowMinutes) {
    low = high;
    high = Math.min(endpointLimit, high * 2);
  }

  while (low < high) {
    const middle = low + Math.ceil((high - low) / 2);
    if (model(middle, settings).total <= windowMinutes) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

function maximumLabel(maximum) {
  if (maximum === null) return "No time-based limit in this model";
  if (maximum === 0) return "No capacity in this window";
  const prefix = maximum === endpointLimit ? "At least " : "";
  return prefix + format(maximum) + " endpoints";
}

function update() {
  const endpointCount = countInput("endpoints");
  const windowMinutes = Math.max(1, numberInput("window"));
  const elapsedMinutes = numberInput("elapsed");
  const availableMinutes = windowMinutes - elapsedMinutes;
  const timings = {
    download: numberInput("download"),
    install: numberInput("install"),
    reboot: numberInput("reboot"),
    validation: numberInput("validation"),
    retry: numberInput("retry"),
  };
  const settings = {
    batch: countInput("batch"),
    concurrency: countInput("concurrency"),
    cycle: timings.download + timings.install + timings.reboot + timings.validation,
    failure: Math.min(100, numberInput("failure")) / 100,
    retryCycle: timings.retry + timings.validation,
    reserve: numberInput("reserve"),
  };
  const result = model(endpointCount, settings);
  const balance = availableMinutes - result.total;
  const maximum = maxEndpoints(endpointCount, availableMinutes, settings);
  const fit = balance >= 0;
  const retryLabel = result.retryEndpoints === 1 ? " endpoint" : " endpoints";

  latest = { ...result, ...settings, timings, balance, windowMinutes, elapsedMinutes, availableMinutes, fit, maximum };
  document.getElementById("batches").textContent = format(result.batches);
  document.getElementById("waves").textContent = format(result.waves);
  document.getElementById("base").textContent = duration(result.base);
  document.getElementById("retries").textContent =
    duration(result.retries) + " · " + format(result.retryEndpoints) + retryLabel;
  document.getElementById("total").textContent = duration(result.total);
  document.getElementById("fit").textContent = fit ? "Fits modeled window" : "Modeled overrun";
  document.getElementById("fitCard").className = "result " + (fit ? "good" : "warn");
  document.getElementById("balance").textContent =
    (fit ? "Remaining " : "Over by ") + duration(Math.abs(balance));
  document.getElementById("maximum").textContent = maximumLabel(maximum);
}

function summary() {
  const result = latest;
  return [
    "Windows patch maintenance-window model",
    "Endpoints: " + format(result.endpointCount),
    "Batch size: " + format(result.batch),
    "Concurrency: " + format(result.concurrency),
    "Administrative batches: " + format(result.batches),
    "Concurrency waves: " + format(result.waves),
    "Pilot timing per wave: download " + format(result.timings.download, 2) +
      " min, install " + format(result.timings.install, 2) +
      " min, reboot and recovery " + format(result.timings.reboot, 2) +
      " min, validation " + format(result.timings.validation, 2) + " min",
    "Retry assumptions: " + format(result.failure * 100, 2) +
      "% of endpoints, " + format(result.timings.retry, 2) + " min remediation plus validation",
    "Base deployment time: " + duration(result.base),
    "Retry allowance: " + duration(result.retries) +
      " for " + format(result.retryEndpoints) + " modeled retry " +
      (result.retryEndpoints === 1 ? "endpoint" : "endpoints"),
    "Safety reserve: " + duration(result.reserve),
    "Total modeled duration: " + duration(result.total),
    "Approved window: " + duration(result.windowMinutes),
    "Time already elapsed: " + duration(result.elapsedMinutes),
    "Available window: " + duration(Math.max(0, result.availableMinutes)),
    "Window fit: " + (result.fit ? "fits" : "modeled overrun"),
    (result.fit ? "Time remaining: " : "Over by: ") + duration(Math.abs(result.balance)),
    "Modeled maximum: " + maximumLabel(result.maximum),
    "",
    "Fill in before approving the change:",
    "Site, time zone, and approved window:",
    "Latest start time for the next wave:",
    "Stop condition and decision owner:",
    "Application check and recovery owner:",
    "Planning estimate only. Validate timing, concurrency, failure rate, rollback, and stop conditions on representative systems.",
  ].join("\n");
}

for (const input of Object.values(inputs)) {
  input.addEventListener("input", update);
}

document.getElementById("copy").addEventListener("click", async () => {
  const status = document.getElementById("status");
  try {
    await navigator.clipboard.writeText(summary());
    status.textContent = "Maintenance summary copied.";
  } catch {
    status.textContent = "Copy was blocked. Select and copy the visible results instead.";
  }
});

function enableHandoffCopy(buttonId, handoffId, statusId) {
  const button = document.getElementById(buttonId);
  const handoff = document.getElementById(handoffId);
  const status = document.getElementById(statusId);
  if (!button || !handoff || !status || !navigator.clipboard?.writeText) return;
  button.hidden = false;
  button.addEventListener("click", async () => {
    const note = Array.from(handoff.children, (line) => line.textContent.trim()).join("\n");
    try {
      await navigator.clipboard.writeText(note);
      status.textContent = "Übergabevermerk kopiert.";
    } catch {
      status.textContent = "Kopieren fehlgeschlagen. Markieren und kopieren Sie den Vermerk oben.";
    }
  });
}

enableHandoffCopy("copy-deferred-wave-handoff", "deferred-wave-handoff", "deferred-wave-copy-status");
enableHandoffCopy(
  "copy-deferred-wave-handoff-template",
  "deferred-wave-handoff-template",
  "deferred-wave-template-copy-status",
);

function setExampleInputs(example) {
  inputs.elapsed.value = "0";
  for (const [field, value] of Object.entries(example)) {
    inputs[field].value = String(value);
  }
}

function loadExample(example) {
  setExampleInputs(example);
  update();
  document.getElementById("result-heading").focus();
}

const intuneKioskPilot = {
  endpoints: 10, batch: 10, concurrency: 10, window: 120,
  download: 0, install: 16, reboot: 12, validation: 9,
  failure: 10, retry: 15, reserve: 10,
};

const intuneKioskLateStart = { ...intuneKioskPilot, elapsed: 50 };

document.getElementById("load-intune-kiosk-pilot").addEventListener("click", () => {
  loadExample(intuneKioskPilot);
});

document.getElementById("load-intune-kiosk-late-start").addEventListener("click", () => {
  loadExample(intuneKioskLateStart);
});

const lastWave = {
  endpoints: 4, batch: 4, concurrency: 4, window: 50,
  download: 0, install: 15, validation: 8,
  failure: 0, retry: 0, reserve: 10,
};

document.getElementById("load-last-wave-normal").addEventListener("click", () => {
  loadExample({ ...lastWave, reboot: 12 });
});

document.getElementById("load-last-wave-delayed").addEventListener("click", () => {
  loadExample({ ...lastWave, reboot: 20 });
});

document.getElementById("load-spring-clock-change").addEventListener("click", () => {
  loadExample({ ...lastWave, window: 45, reboot: 20 });
});

document.getElementById("load-fall-clock-change-early")?.addEventListener("click", () => {
  loadExample({ ...lastWave, window: 30, reboot: 20 });
});

document.getElementById("load-fall-clock-change-late")?.addEventListener("click", () => {
  loadExample({ ...lastWave, window: 90, reboot: 20 });
});

document.getElementById("load-client-patch-window").addEventListener("click", () => {
  loadExample({
    endpoints: 10, batch: 5, concurrency: 5, window: 45,
    download: 4, install: 8, reboot: 6, validation: 4,
    failure: 10, retry: 8, reserve: 10,
  });
});
if (window.location.hash === "#intune-kiosk-pilot") {
  setExampleInputs(intuneKioskPilot);
} else if (window.location.hash === "#intune-kiosk-start-delay") {
  setExampleInputs(intuneKioskLateStart);
}
update();
