(() => {
  const intro = document.getElementById("cinematicIntro");
  const skipButton = document.getElementById("skipCinematicIntro");
  const root = document.documentElement;
  const completionKey = "a4dm-cinematic-intro-complete";
  const introDuration = 5300;
  const fadeDuration = 620;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!intro || !root.classList.contains("cinematic-intro-pending") || reducedMotion.matches) {
    root.classList.remove("cinematic-intro-pending");
    return;
  }

  let isFinishing = false;
  let finishTimer = null;
  const backgroundElements = [...document.body.children].filter((element) =>
    element !== intro && element instanceof HTMLElement && element.tagName !== "SCRIPT"
  );
  const previousInertStates = backgroundElements.map((element) => element.inert);
  const previousFocus = document.activeElement;

  backgroundElements.forEach((element) => {
    element.inert = true;
  });

  intro.setAttribute("aria-hidden", "false");
  intro.classList.add("is-running");
  skipButton?.focus({ preventScroll: true });

  const completeSession = () => {
    try {
      sessionStorage.setItem(completionKey, "true");
    } catch (error) {
      // The intro still completes when storage is unavailable.
    }
  };

  const finishIntro = () => {
    if (isFinishing) return;
    isFinishing = true;
    window.clearTimeout(finishTimer);
    completeSession();
    intro.setAttribute("aria-hidden", "true");
    intro.classList.add("is-leaving");

    window.setTimeout(() => {
      root.classList.remove("cinematic-intro-pending");
      intro.classList.remove("is-running", "is-leaving");
      backgroundElements.forEach((element, index) => {
        element.inert = previousInertStates[index];
      });
      if (previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    }, fadeDuration);
  };

  skipButton?.addEventListener("click", finishIntro, { once: true });
  reducedMotion.addEventListener?.("change", (event) => {
    if (event.matches) finishIntro();
  });
  finishTimer = window.setTimeout(finishIntro, introDuration);
})();
