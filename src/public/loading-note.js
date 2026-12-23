// How long a download may take before the note offers to try again.
const SLOW_AFTER = 15000;

// Controls the small note over the map. The page starts with "Loading pins…" in it. CSS shows that text on phones only, and not on fast loads.
export function createLoadingNote(element = document.querySelector("#map-loading")) {
  if (!element) return { loading() {}, fail() {}, hide() {} };
  const text = element.querySelector("span");
  const button = element.querySelector("button");
  let slowTimer;
  const show = (message, onRetry) => {
    window.clearTimeout(slowTimer);
    text.textContent = message;
    button.hidden = !onRetry;
    button.onclick = onRetry;
    element.hidden = false;
  };
  return {
    loading(onRetry) {
      element.dataset.started = "true";
      element.classList.remove("is-failed", "is-slow");
      show("Loading pins…");
      slowTimer = window.setTimeout(() => {
        element.classList.add("is-slow");
        show("Still loading. The connection may be slow.", onRetry);
      }, SLOW_AFTER);
    },
    fail(message, onRetry) {
      element.classList.add("is-failed");
      show(message, onRetry);
    },
    hide() {
      window.clearTimeout(slowTimer);
      element.hidden = true;
    },
  };
}
