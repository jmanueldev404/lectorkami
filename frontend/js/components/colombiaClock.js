const timeZone = "America/Bogota";
const colombiaTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone,
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

// Keep the sidebar clock in Colombia's time zone.
export function initColombiaClock() {
  const clock = document.getElementById("colombiaClock");
  const hour = clock?.querySelector('[data-clock-part="hour"]');
  const minute = clock?.querySelector('[data-clock-part="minute"]');
  const second = clock?.querySelector('[data-clock-part="second"]');
  const dayPeriod = clock?.querySelector('[data-clock-part="dayPeriod"]');
  if (!clock || !hour || !minute || !second || !dayPeriod) return;

  const updateClock = () => {
    if (document.visibilityState !== "visible") return;
    const now = new Date();
    const parts = Object.fromEntries(
      colombiaTimeFormatter
        .formatToParts(now)
        .map(({ type, value }) => [type, value]),
    );
    clock.dateTime = now.toISOString();
    hour.textContent = parts.hour;
    minute.textContent = parts.minute;
    second.textContent = parts.second;
    dayPeriod.textContent = parts.dayPeriod;
  };

  updateClock();
  const timerId = window.setInterval(updateClock, 1000);
  document.addEventListener("visibilitychange", updateClock);
  window.addEventListener("pagehide", () => window.clearInterval(timerId), { once: true });
}
