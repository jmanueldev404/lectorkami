// ============================================================================
// ARCHIVO: colombia-clock.js
// QUÉ HACE: Mantiene actualizado en tiempo real el reloj del pie de la barra
//           lateral en la zona horaria America/Bogota.
// SECCIONES:
//   1. Formateador de hora para Colombia
//   2. Actualización periódica optimizada por visibilidad de pestaña
// ============================================================================

// === SECCIÓN 1: FORMATEADOR DE HORA ===
const TIME_ZONE = "America/Bogota";
const colombiaTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

// === SECCIÓN 2: ACTUALIZACIÓN PERIÓDICA ===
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
