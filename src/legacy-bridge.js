// Keep the existing read-only dashboard data layer while the visual shell is migrated.
import "../app.js";

document.addEventListener("aria:navigate", event => {
  const page = event.detail?.page;
  if (!page) return;
  const target = document.querySelector(`.nav-item[data-page="${CSS.escape(page)}"]`);
  if (target) target.click();
});

