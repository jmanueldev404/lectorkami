// ============================================================================
// ARCHIVO: carousel-gestures.js
// QUÉ HACE: Habilita el arrastre con ratón y deslizamiento táctil horizontal en
//           cualquier carrusel sin interferir con clics en enlaces o botones.
// SECCIONES:
//   1. Constantes de umbral y cálculo de dirección
//   2. Enlace de eventos de puntero (ratón) y tacto (pantalla táctil)
// ============================================================================

// === SECCIÓN 1: CONSTANTES DE UMBRAL Y DIRECCIÓN ===
const DRAG_THRESHOLD = 5;
const SWIPE_THRESHOLD = 45;

function getSwipeDirection(distance) {
  if (Math.abs(distance) <= SWIPE_THRESHOLD) return 0;
  return distance < 0 ? 1 : -1;
}

// === SECCIÓN 2: CONTROLADOR DE GESTOS REUTILIZABLE ===
export function bindCarouselGestures(
  element,
  { ignoreSelector, onDragStart, onDrag, onDragEnd, onSwipe } = {},
) {
  if (!element) return () => {};

  let pointerDrag = null;
  let touchDrag = null;
  let suppressClick = false;

  function isIgnoredTarget(target) {
    return (
      ignoreSelector &&
      target instanceof Element &&
      target.closest(ignoreSelector)
    );
  }

  function suppressNextClick() {
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);
  }

  // --- Gestos con ratón ---
  function startPointerDrag(event) {
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      isIgnoredTarget(event.target)
    ) {
      return;
    }

    pointerDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      hasMoved: false,
    };
    element.classList.add("is-dragging");
    onDragStart?.(event);
  }

  function movePointerDrag(event) {
    if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;

    const distance = event.clientX - pointerDrag.startX;
    if (Math.abs(distance) > DRAG_THRESHOLD) {
      pointerDrag.hasMoved = true;
      event.preventDefault();
    }

    if (pointerDrag.hasMoved) onDrag?.(distance);
  }

  function finishPointerDrag(event, cancelled = false) {
    if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;

    const { startX, hasMoved } = pointerDrag;
    const distance = event.clientX - startX;
    pointerDrag = null;
    element.classList.remove("is-dragging");

    if (!hasMoved) return;
    suppressNextClick();

    const direction = cancelled ? 0 : getSwipeDirection(distance);
    onDragEnd?.(direction, "mouse");
    if (!cancelled && direction) onSwipe?.(direction, "mouse");
  }

  function cancelPointerDrag(event) {
    finishPointerDrag(event, true);
  }

  // --- Gestos táctiles ---
  function startTouch(event) {
    const touch = event.changedTouches[0];
    if (
      event.touches.length !== 1 ||
      !touch ||
      isIgnoredTarget(event.target)
    ) {
      cancelTouch();
      return;
    }

    touchDrag = {
      startX: touch.clientX,
      startY: touch.clientY,
      axis: null,
      hasMoved: false,
    };
  }

  function moveTouch(event) {
    if (!touchDrag) return;

    const touch = event.touches[0];
    if (!touch) return;

    const distanceX = touch.clientX - touchDrag.startX;
    const distanceY = touch.clientY - touchDrag.startY;

    if (touchDrag.axis === null) {
      if (Math.max(Math.abs(distanceX), Math.abs(distanceY)) <= DRAG_THRESHOLD) {
        return;
      }

      touchDrag.axis =
        Math.abs(distanceX) > Math.abs(distanceY) ? "horizontal" : "vertical";
      if (touchDrag.axis === "horizontal") {
        element.classList.add("is-dragging");
        onDragStart?.(event);
      }
    }

    if (touchDrag.axis !== "horizontal") return;

    touchDrag.hasMoved = true;
    event.preventDefault();
    onDrag?.(distanceX);
  }

  function finishTouch(event) {
    if (!touchDrag) return;

    const touch = event.changedTouches[0];
    if (!touch) {
      cancelTouch();
      return;
    }

    const distanceX = touch.clientX - touchDrag.startX;
    const distanceY = touch.clientY - touchDrag.startY;
    let { axis, hasMoved } = touchDrag;
    touchDrag = null;
    element.classList.remove("is-dragging");

    if (
      axis === null &&
      Math.abs(distanceX) > SWIPE_THRESHOLD &&
      Math.abs(distanceX) > Math.abs(distanceY)
    ) {
      axis = "horizontal";
      hasMoved = true;
      onDragStart?.(event);
      onDrag?.(distanceX);
    }

    if (axis !== "horizontal" || !hasMoved) return;

    suppressNextClick();
    const direction = getSwipeDirection(distanceX);
    onDragEnd?.(direction, "touch");
    if (direction) onSwipe?.(direction, "touch");
  }

  function cancelTouch() {
    const shouldSnapBack = touchDrag?.axis === "horizontal" && touchDrag.hasMoved;
    touchDrag = null;
    element.classList.remove("is-dragging");
    if (shouldSnapBack) onDragEnd?.(0, "touch");
  }

  function suppressDraggedClick(event) {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }

  function preventNativeDrag(event) {
    event.preventDefault();
  }

  // --- Registro y limpieza de eventos ---
  element.addEventListener("pointerdown", startPointerDrag);
  element.addEventListener("dragstart", preventNativeDrag);
  element.addEventListener("click", suppressDraggedClick, true);
  window.addEventListener("pointermove", movePointerDrag);
  window.addEventListener("pointerup", finishPointerDrag);
  window.addEventListener("pointercancel", cancelPointerDrag);

  if (onSwipe || onDrag || onDragEnd) {
    element.addEventListener("touchstart", startTouch, { passive: true });
    element.addEventListener("touchmove", moveTouch, { passive: false });
    element.addEventListener("touchend", finishTouch, { passive: true });
    element.addEventListener("touchcancel", cancelTouch, { passive: true });
  }

  return () => {
    element.removeEventListener("pointerdown", startPointerDrag);
    element.removeEventListener("dragstart", preventNativeDrag);
    element.removeEventListener("click", suppressDraggedClick, true);
    window.removeEventListener("pointermove", movePointerDrag);
    window.removeEventListener("pointerup", finishPointerDrag);
    window.removeEventListener("pointercancel", cancelPointerDrag);

    if (onSwipe || onDrag || onDragEnd) {
      element.removeEventListener("touchstart", startTouch);
      element.removeEventListener("touchmove", moveTouch);
      element.removeEventListener("touchend", finishTouch);
      element.removeEventListener("touchcancel", cancelTouch);
    }
  };
}
