(() => {
  const referral = new URLSearchParams(window.location.search);
  const campaignFields = ["utm_source", "utm_medium", "utm_campaign"];
  const explicitCampaign = campaignFields.map((field) => referral.get(field)?.trim());
  let values = explicitCampaign;

  // Attribute clean publisher links only on the resource they point to,
  // and only when the browser supplies the corresponding referrer.
  const placement = document.documentElement.dataset.referralPlacement;
  const referrerPath = document.referrer.toLowerCase().split(/[?#]/, 1)[0];
  const datasetPublisher = [
    ["https://github.com/okhosting/awesome-open-data", "awesome_open_data"],
    ["https://github.com/jovanipink/awesome-economic-data", "awesome_economic_data"],
  ].find(([repository]) =>
    referrerPath === repository || referrerPath.startsWith(repository + "/"),
  )?.[1];
  const publisher = [
    ["apple-community-bookmarks", "https://cbookmarks.github.io/", "apple_community_bookmarks", "macos_rmm_pilot_matrix"],
    ["alert-escalation-matrix", "https://shiftctl.com/", "shiftctl", "rmm_alert_management"],
    ["alert-escalation-matrix", "https://github.com/adriannovegil/awesome-observability", "awesome_observability", "alert_ownership_matrix"],
    ["network-device-monitoring", "https://github.com/adriannovegil/awesome-observability", "awesome_observability", "network_monitoring_acceptance"],
    ["alert-escalation-matrix", "https://github.com/", "github", "alert_ownership_matrix"],
    ["rmm-pricing-dataset", "https://github.com/", datasetPublisher ?? "github", "rmm_pricing_dataset"],
    ["windows-patch-failure-triage", "https://github.com/unixorn/sysadmin-reading-list", "sysadmin_reading_list", "windows_patch_failure_triage"],
    ["rmm-vendor-due-diligence", "https://github.com/traztech-inc/awesome-soc2", "awesome_soc2", "rmm_vendor_due_diligence"],
  ].find(([name, origin]) => {
    const prefix = origin.endsWith("/") ? origin : origin + "/";
    return name === placement && (referrerPath === origin || referrerPath.startsWith(prefix));
  });
  if (publisher && campaignFields.every((field) => !referral.has(field))) {
    values = [publisher[2], "referral", publisher[3]];
  }
  if (
    placement === "windows-patch-maintenance-window" &&
    referral.size === 0 &&
    referrerPath.startsWith("https://fmhy.net/")
  ) {
    values = ["fmhy", "referral", "patch_maintenance_window_calculator"];
  }
  // AppAgg’s published developer note passes this exact legacy marker.
  if (placement === "first-day-trial-plan" &&
      referral.size === 1 && referral.get("src") === "AppAgg.com") {
    values = ["appagg", "referral", "ios_field_triage"];
  }
  // Identify the directory only when the browser reports its origin.
  const feedSource = [
    ["https://rss.mobi/", "rss_mobi"],
    ["https://rssamp.com/", "rssamp"],
    ["https://forrss.com/", "forrss"],
  ].find(([origin]) => document.referrer.startsWith(origin))?.[1];
  const [source, medium, campaign] = explicitCampaign;
  const isIntuneFeed = source === "nizlo_intune_feed" && campaign === "intune_field_notes";
  const isResourceFeed = source === "nizlo_resource_feed" && Boolean(campaign);
  const cleanFeedCampaign = document.documentElement.dataset.resourceFeedCampaign;

  if (feedSource && medium === "rss" && (isIntuneFeed || isResourceFeed)) {
    values = [feedSource, "referral", campaign];
  } else if (
    feedSource &&
    cleanFeedCampaign &&
    campaignFields.every((field) => !referral.has(field))
  ) {
    values = [feedSource, "referral", cleanFeedCampaign];
  }
  if (!values.every(Boolean)) return;

  // Leave the destination's plan and link placement intact.
  for (const link of document.querySelectorAll("a[data-trial-campaign]")) {
    const destination = new URL(link.href);
    for (const [index, field] of campaignFields.entries()) {
      destination.searchParams.set(field, values[index]);
    }
    link.href = destination.href;
  }
})();
