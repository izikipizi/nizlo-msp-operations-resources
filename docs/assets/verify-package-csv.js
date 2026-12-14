(() => {
  const verifier = document.getElementById("package-file-verifier");
  const picker = document.getElementById("package-csv");
  const result = document.getElementById("package-csv-result");
  if (!globalThis.crypto?.subtle) return;

  let selection = 0;
  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    const current = ++selection;
    const report = (message) => {
      if (current === selection) result.textContent = message;
    };
    if (!file) {
      report("Choose an unchanged CSV downloaded from this library.");
      return;
    }

    report("Checking against the live Data Package.");
    try {
      const response = await fetch("datapackage.json", { cache: "no-cache" });
      if (!response.ok) throw new Error("Data Package unavailable");
      const manifest = await response.json();
      const resource = manifest.resources.find(
        (entry) => entry.path.split("/").at(-1) === file.name,
      );
      if (!resource) {
        report("This filename is absent from Data Package " + manifest.version
          + ". Use the original filename or check the manifest for its release.");
        return;
      }
      if (file.size !== resource.bytes) {
        report("Size differs from Data Package " + manifest.version + " for "
          + resource.path + ". Expected " + resource.bytes + " bytes. Selected "
          + file.size + " bytes.");
        return;
      }
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      if ("sha256:" + hash !== resource.hash) {
        report("SHA-256 differs from Data Package " + manifest.version + " for "
          + resource.path + ". Download a fresh copy or check the manifest for its release.");
        return;
      }
      report("Matches Data Package " + manifest.version + ". " + resource.path
        + " · " + file.size + " bytes · SHA-256 " + hash);
    } catch {
      report("Could not verify the file. Try again or use the manual verification steps.");
    }
  });
  verifier.hidden = false;
})();
