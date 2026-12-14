import { initColombiaClock } from "./colombiaClock.js";
import { initHeader } from "./header.js";
import { initSidebar } from "./sidebar.js";

// Starts the shared navigation and clock on each page.
export function initPageShell() {
  initSidebar();
  initHeader();
  initColombiaClock();
}
