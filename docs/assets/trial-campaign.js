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
    ["rmm-incident-runbook", "https://github.com/adriannovegil/awesome-sre", "awesome_sre", "rmm_incident_runbook"],
    ["rmm-incident-runbook", "https://github.com/the-art-of-hacking/h4cker", "h4cker_dfir", "rmm_incident_runbook"],
    ["rmm-incident-runbook", "https://github.com/", "github", "rmm_incident_runbook"],
    ["alert-escalation-matrix", "https://github.com/", "github", "alert_ownership_matrix"],
    ["rmm-pricing-dataset", "https://github.com/", datasetPublisher ?? "github", "rmm_pricing_dataset"],
    ["windows-patch-failure-triage", "https://github.com/unixorn/sysadmin-reading-list", "sysadmin_reading_list", "windows_patch_failure_triage"],
    ["rmm-vendor-due-diligence", "https://github.com/traztech-inc/awesome-soc2", "awesome_soc2", "rmm_vendor_due_diligence"],
    // A GitHub origin alone cannot identify the referring repository.
    ["windows-patch-failure-triage", "https://github.com/", "github", "windows_patch_failure_triage"],
    ["rmm-vendor-due-diligence", "https://github.com/", "github", "rmm_vendor_due_diligence"],
  ].find(([name, origin]) => {
    const prefix = origin.endsWith("/") ? origin : origin + "/";
    return name === placement && (referrerPath === origin || referrerPath.startsWith(prefix));
  });
  if (publisher && campaignFields.every((field) => !referral.has(field))) {
    values = [publisher[2], "referral", publisher[3]];
  }
  if (placement === "windows-patch-maintenance-window" && referral.size === 0) {
    const calculatorPublisher = [
      ["https://fmhy.net/", "fmhy"],
      ["https://public.tools/", "public_tools"],
    ].find(([origin]) => referrerPath.startsWith(origin));
    if (calculatorPublisher) {
      values = [calculatorPublisher[1], "referral", "patch_maintenance_window_calculator"];
    }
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
  const isIntuneFeed = source === "nizlo_intune_feed" &&
    (campaign === "intune_field_notes" ||
      (campaign === "windows_11_26h2" && referral.get("utm_content") === "managed_feature_pilot" &&
        placement === "windows-patch-policy-review"));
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

  // On these homepage pilot paths, the signup content records the guide
  // selected by the reader. It does not identify the eventual device OS.
  const inboundContent = referral.get("utm_content");
  const guideByContent = {
    companion_installer_readiness: "rmm-trial-first-24-hours-plan.html",
    companion_ubuntu_pilot: "rmm-trial-first-24-hours-plan.html",
    companion_mac_pilot: "macos-rmm-pilot-evaluation-matrix.html",
  };
  const homepagePilot = source === "github_pages" && medium === "resource_hub" &&
    campaign === "published_articles" && referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1) &&
    Object.hasOwn(guideByContent, inboundContent) &&
    window.location.pathname.endsWith("/" + guideByContent[inboundContent]);

  const patchScopeFeed = source === "nizlo_resource_feed" && medium === "rss" &&
    campaign === "patch_compliance_denominator" &&
    ["end_of_support_scope", "windows_26h1_scope", "server_and_handheld_scope"].includes(inboundContent) &&
    referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-patch-compliance-calculator.html");

  const schoolBundle = referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-ticketing-stack-cost-calculator.html") &&
    ((source === "nizlo_resource_feed" && medium === "rss" &&
      campaign === "school_rmm_split_pilot" && inboundContent === "tech_pro_quote") ||
     (source === "reddit" && medium === "community" &&
      campaign === "msp_weekly_promo" && inboundContent === "senso_tech_pro_quote"));

  const server2016Feed = source === "nizlo_resource_feed" && medium === "rss" &&
    campaign === "cve_remediation_register" && inboundContent === "windows_server_2016_exit" &&
    referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/msp-cve-remediation-evidence-register.html");

  const businessPremiumTrial = campaign === "business_premium_tool_replacement" &&
    referral.size === 4 && campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-vs-remote-support-vs-mdm-vs-endpoint-management.html") &&
    window.location.hash === "#business-premium-tool-replacement" &&
    ((source === "reddit" && medium === "community" && inboundContent === "vendor_thread") ||
      (isResourceFeed && medium === "rss" && inboundContent === "tenant_and_app_checks"));

  const redditRemoteSupportCampaign = source === "reddit" && medium === "community" &&
    campaign === "msp_weekly_promo_2026_12_14" && inboundContent === "remote_support_pilot" &&
    referral.size === 4 && campaignFields.every((field) => referral.getAll(field).length === 1);
  const redditRemoteSupportPilot = redditRemoteSupportCampaign &&
    window.location.pathname.endsWith("/rmm-vs-remote-desktop-software.html") &&
    window.location.hash === "#integrated-remote-access-pilot";
  const redditReadinessPilot = redditRemoteSupportCampaign &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#check-windows-agent-before-signup";

  const producerPreview = source === "echannelnews" && medium === "editorial" &&
    campaign === "rmm_first_endpoint_proof" && inboundContent === "producer_preview" &&
    referral.size === 4 && campaignFields.every((field) => referral.getAll(field).length === 1);
  const producerPreviewVideo = producerPreview &&
    window.location.pathname.endsWith("/rmm-first-endpoint-acceptance-checklist.html") &&
    window.location.hash === "#nizlo-one-endpoint-tour";
  const producerPreviewPlan = producerPreview &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html");

  const onboardingPilot = campaign === "msp_client_onboarding" &&
    inboundContent === "first_checkin_after_change" && referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#trial-plan-choices" &&
    ((source === "github_pages" && medium === "resource") ||
      (source === "nizlo_resource_feed" && medium === "rss"));

  // Carry this exact feed section through its first-day pilot link.
  const invoicePeriodCampaign = campaign === "rmm_migration_cost" &&
    inboundContent === "invoice_periods" && referral.size === 4 &&
    campaignFields.every((field) => referral.getAll(field).length === 1);
  const invoicePeriodArticle = invoicePeriodCampaign && isResourceFeed && medium === "rss" &&
    window.location.pathname.endsWith("/rmm-migration-cost-calculator.html") &&
    window.location.hash === "#migration-overlap-invoice-periods";
  const invoicePeriodPilot = invoicePeriodCampaign &&
    ((isResourceFeed && medium === "rss") ||
     (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral")) &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#trial-plan-choices";

  const quotePilotSections = {
    first_year_retained_psa: "#first-year-cost-with-retained-psa",
    level_fifty_device_peak: "#level-fifty-device-monthly-peak",
  };
  const quotePilotCampaign = campaign === "rmm_quote_comparison" &&
    Object.hasOwn(quotePilotSections, inboundContent) && referral.size === 4 &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    ((isResourceFeed && medium === "rss") ||
     (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral") ||
     (source === "github_pages" && medium === "resource"));
  const quotePilotArticle = quotePilotCampaign &&
    window.location.pathname.endsWith("/rmm-quote-comparison-worksheet.html") &&
    window.location.hash === quotePilotSections[inboundContent];
  const quotePilotLanding = quotePilotCampaign &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#check-windows-agent-before-signup";

  const fleetTablePilot = source === "github_pages" && medium === "dataset" &&
    campaign === "rmm_pricing_transparency" && inboundContent === "fleet_table_pilot" &&
    referral.size === 4 && campaignFields.every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#trial-plan-choices";

  const discountExamples = ["discount-covers-support", "discount-excludes-support"];
  const isDiscountExample = window.location.hash === "#calculator-form" &&
    discountExamples.includes(referral.get("example"));
  const discountFeed = campaign === "rmm_quote_normalization" && inboundContent === "discount_scope" &&
    window.location.pathname.endsWith("/rmm-quote-normalization-calculator.html") &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    ((referral.size === 4 && window.location.hash === "#excluded-discount-fees" &&
      isResourceFeed && medium === "rss") ||
     (referral.size === 5 && isDiscountExample &&
      ((isResourceFeed && medium === "rss") ||
       (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral"))));

  const networkQuoteExample = source === "github" && medium === "readme" &&
    campaign === "rmm_network_quote" &&
    ["retained", "bundled"].includes(inboundContent) &&
    referral.size === 5 &&
    [...campaignFields, "utm_content", "example"].every((field) => referral.getAll(field).length === 1) &&
    referral.get("example") === "50-endpoints-" + inboundContent + "-network" &&
    window.location.pathname.endsWith("/rmm-quote-normalization-calculator.html") &&
    window.location.hash === "#calculator-form";

  const dattoInventoryReferral = campaign === "datto_migration_inventory" &&
    referral.size === 4 && [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    window.location.pathname.endsWith("/rmm-migration-workbook-template.html") &&
    window.location.hash === "#datto-device-list-export-reconciliation" &&
    ((source === "spotontech" && medium === "referral" && inboundContent === "asset_handoff") ||
     (inboundContent === "device_list_export" &&
      ((isResourceFeed && medium === "rss") || (source === "github" && medium === "readme"))));

  const toolHandoffCampaign = campaign === "msp_tool_maintenance" &&
    inboundContent === "owner_handoff" &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1);
  const toolHandoffReddit = source === "reddit" && medium === "community";
  const toolHandoffArticle = toolHandoffCampaign &&
    window.location.pathname.endsWith("/rmm-ticketing-stack-cost-calculator.html") &&
    window.location.hash === "#internal-tool-owner-handoff" &&
    referral.size === 5 && referral.get("example") === "build-or-buy-maintenance" &&
    ((isResourceFeed && medium === "rss") || toolHandoffReddit);
  const toolHandoffPilot = toolHandoffCampaign && referral.size === 4 &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#check-windows-agent-before-signup" &&
    ((isResourceFeed && medium === "rss") || toolHandoffReddit ||
      (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral"));

  const boundaryRegisterCampaign = source === "github" && medium === "founder_profile" &&
    campaign === "rmm_boundary_register" && inboundContent === "publisher_byline" &&
    referral.size === 4 && [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1);
  const boundaryRegisterArticle = boundaryRegisterCampaign &&
    window.location.pathname.endsWith("/rmm-technician-access-review-matrix.html") &&
    window.location.hash === "#boundary-register-example";
  const boundaryRegisterPilot = boundaryRegisterCampaign &&
    window.location.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
    window.location.hash === "#check-windows-agent-before-signup";

  // Keep the original reference distinct through the published first-day plan.
  const remoteUpdateCampaign = campaign === "remote_access_recovery" &&
    inboundContent === "platform_update" && referral.size === 4 &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    ((source === "nizlo_resource_feed" && medium === "rss") ||
     (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral"));
  const gistBootCampaign = source === "github_gist" && medium === "referral" &&
    campaign === "remote_access_triage" && referral.size === 3 &&
    campaignFields.every((field) => referral.getAll(field).length === 1);
  const firstDayPlanPath = "/rmm-trial-first-24-hours-plan.html";
  const readinessSection = "#check-windows-agent-before-signup";
  const firstPatchFeed = campaign === "windows_patch_policy" &&
    inboundContent === "nizlo_trial_first_patch" && referral.size === 4 &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    ((source === "nizlo_resource_feed" && medium === "rss") ||
     (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral"));
  const firstPatchArticle = firstPatchFeed &&
    window.location.pathname.endsWith("/windows-patch-policy-review-checklist.html") &&
    window.location.hash === "#nizlo-trial-first-patch";
  const firstPatchReadiness = firstPatchFeed &&
    window.location.pathname.endsWith(firstDayPlanPath) && window.location.hash === readinessSection;
  const remoteAccessGuide = window.location.pathname.endsWith(
    "/rmm-remote-access-not-connecting-troubleshooting-checklist.html",
  );
  const remoteEvidenceArticle = remoteAccessGuide &&
    ((remoteUpdateCampaign && window.location.hash === "#agent-disconnects-during-platform-update") ||
     (gistBootCampaign && window.location.hash === "#boot-or-connect"));
  const remoteEvidencePilot = (remoteUpdateCampaign || gistBootCampaign) &&
    window.location.pathname.endsWith(firstDayPlanPath) && window.location.hash === readinessSection;
  const quotedPlanFeed = campaign === "rmm_demo_questions" &&
    inboundContent === "quoted_plan_entitlement" && referral.size === 4 &&
    [...campaignFields, "utm_content"].every((field) => referral.getAll(field).length === 1) &&
    ((source === "nizlo_resource_feed" && medium === "rss") ||
     (["rss_mobi", "rssamp", "forrss"].includes(source) && medium === "referral")) &&
    window.location.pathname.endsWith("/rmm-vendor-demo-questions-checklist.html") &&
    window.location.hash === "#compare-demo-and-paid-plan";

  // Leave the destination's plan and link placement intact for other traffic.
  for (const link of document.querySelectorAll("a[data-trial-campaign]")) {
    const destination = new URL(link.href);
    for (const [index, field] of campaignFields.entries()) {
      destination.searchParams.set(field, values[index]);
    }
    const invoicePeriodHandoff = invoicePeriodArticle &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
      destination.hash === "#trial-plan-choices";
    const quotePilotHandoff = quotePilotArticle &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
      destination.hash === "#check-windows-agent-before-signup";
    const discountExampleHandoff = discountFeed && destination.origin === window.location.origin &&
      destination.pathname === window.location.pathname && destination.hash === "#calculator-form" &&
      discountExamples.includes(destination.searchParams.get("example"));
    const redditReadinessHandoff = redditRemoteSupportPilot &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
      destination.hash === "#check-windows-agent-before-signup";
    const producerPreviewHandoff = producerPreviewVideo &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html");
    const networkQuotePricing = networkQuoteExample &&
      destination.origin === "https://nizlo.com" && destination.pathname === "/pricing";
    const toolHandoff = toolHandoffArticle &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
      destination.hash === "#check-windows-agent-before-signup";
    const boundaryRegisterHandoff = boundaryRegisterArticle &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith("/rmm-trial-first-24-hours-plan.html") &&
      destination.hash === "#check-windows-agent-before-signup";
    const remoteEvidenceHandoff = remoteEvidenceArticle &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith(firstDayPlanPath) && destination.hash === readinessSection;
    const firstPatchHandoff = firstPatchArticle && link.id === "first-patch-readiness" &&
      destination.origin === window.location.origin &&
      destination.pathname.endsWith(firstDayPlanPath) && destination.hash === readinessSection;
    if (firstPatchHandoff || (firstPatchReadiness &&
        destination.origin === "https://app.nizlo.com" && destination.pathname === "/signup")) {
      destination.searchParams.set("utm_content", inboundContent);
    }
    if (quotedPlanFeed && link.id === "demo-scale-trial" &&
        destination.origin === "https://app.nizlo.com" && destination.pathname === "/signup" &&
        destination.searchParams.get("plan") === "scale") {
      destination.searchParams.set("utm_content", inboundContent);
    }
    if (remoteEvidenceHandoff || (remoteEvidencePilot &&
        destination.origin === "https://app.nizlo.com" && destination.pathname === "/signup")) {
      if (remoteUpdateCampaign) {
        destination.searchParams.set("utm_content", inboundContent);
      } else {
        destination.searchParams.delete("utm_content");
        if (remoteEvidencePilot) destination.searchParams.set("utm_content", "boot_or_connect");
      }
    }
    if (boundaryRegisterHandoff || toolHandoff || invoicePeriodHandoff || quotePilotHandoff || discountExampleHandoff || redditReadinessHandoff || producerPreviewHandoff || networkQuotePricing ||
        ((producerPreviewVideo || producerPreviewPlan || homepagePilot || patchScopeFeed || schoolBundle || server2016Feed || invoicePeriodPilot || quotePilotLanding || toolHandoffPilot || boundaryRegisterPilot || fleetTablePilot || businessPremiumTrial ||
          redditRemoteSupportPilot || redditReadinessPilot || onboardingPilot || discountFeed || dattoInventoryReferral) &&
         destination.origin === "https://app.nizlo.com" && destination.pathname === "/signup")) {
      destination.searchParams.set("utm_content", inboundContent);
    }
    link.href = destination.href;
  }
})();
