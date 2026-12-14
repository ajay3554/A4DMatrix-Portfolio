(() => {
  const body = document.body;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  let resetWorkDemoTransition = () => {};

  const setupSmoothScroll = () => {
    const anchors = document.querySelectorAll('a[href^="#"]');
    let scrollFrame = null;

    const stopPageScroll = () => {
      if (scrollFrame === null) return;
      window.cancelAnimationFrame(scrollFrame);
      scrollFrame = null;
    };

    const easeOutQuint = (progress) => 1 - Math.pow(1 - progress, 5);

    const scrollToSection = (top) => {
      stopPageScroll();

      if (prefersReducedMotion) {
        window.scrollTo({ top, behavior: "auto" });
        return;
      }

      const startTop = window.scrollY;
      const distance = top - startTop;
      const duration = Math.min(920, Math.max(460, Math.abs(distance) * 0.34));
      const startedAt = performance.now();

      const step = (time) => {
        const progress = Math.min((time - startedAt) / duration, 1);
        window.scrollTo({
          top: startTop + distance * easeOutQuint(progress),
          behavior: "auto"
        });

        if (progress < 1) {
          scrollFrame = window.requestAnimationFrame(step);
        } else {
          scrollFrame = null;
        }
      };

      scrollFrame = window.requestAnimationFrame(step);
    };

    ["wheel", "touchstart", "pointerdown"].forEach((eventName) => {
      window.addEventListener(eventName, stopPageScroll, { passive: true });
    });

    window.addEventListener("keydown", (event) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
        stopPageScroll();
      }
    });

    anchors.forEach((anchor) => {
      anchor.addEventListener("click", (event) => {
        const targetId = anchor.getAttribute("href");
        if (!targetId || targetId === "#") return;

        const target = document.querySelector(targetId);
        if (!target) return;

        event.preventDefault();

        // Wait until the mobile menu closes and page scrolling is restored.
        window.requestAnimationFrame(() => {
          const offset = Math.max(
            86,
            document.getElementById("navbar")?.offsetHeight || 0
          ) + 26;

          const top =
            target.getBoundingClientRect().top + window.scrollY - offset;

          scrollToSection(top);
        });
      });
    });
  };

  const setupMobileMenu = () => {
    const menuButton = document.getElementById("menuButton");
    const navLinks = document.getElementById("navLinks");

    if (!menuButton || !navLinks) return;

    const mobileQuery = window.matchMedia("(max-width: 820px)");
    const logoLink = document.querySelector(".navbar .logo");
    const pageRegions = [document.querySelector("main"), document.querySelector(".footer")].filter(Boolean);
    let savedScrollY = 0;
    let bodyStyles = null;
    let previousInertStates = [];
    let isOpen = false;

    navLinks.setAttribute("aria-hidden", String(mobileQuery.matches));

    const setBackgroundInert = (inert) => {
      const regions = [...pageRegions, logoLink].filter(Boolean);

      if (inert) {
        previousInertStates = regions.map((region) => region.inert);
        regions.forEach((region) => {
          region.inert = true;
        });
      } else {
        regions.forEach((region, index) => {
          region.inert = previousInertStates[index] || false;
        });
        previousInertStates = [];
      }
    };

    const lockPageScroll = () => {
      savedScrollY = window.scrollY;

      bodyStyles = {
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width
      };

      body.classList.add("menu-open");
      body.style.position = "fixed";
      body.style.top = `-${savedScrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
    };

    const unlockPageScroll = () => {
      body.classList.remove("menu-open");

      if (bodyStyles) {
        Object.entries(bodyStyles).forEach(([property, value]) => {
          body.style[property] = value;
        });
      }

      bodyStyles = null;
      window.scrollTo({ top: savedScrollY, behavior: "instant" });
    };

    const closeMenu = (restoreFocus = false) => {
      if (!isOpen) return;

      isOpen = false;
      navLinks.classList.remove("open");
      navLinks.setAttribute("aria-hidden", "true");
      menuButton.classList.remove("open");
      menuButton.setAttribute("aria-label", "Open navigation");
      menuButton.setAttribute("aria-expanded", "false");

      setBackgroundInert(false);
      unlockPageScroll();

      if (restoreFocus) {
        menuButton.focus({ preventScroll: true });
      }
    };

    menuButton.addEventListener("click", () => {
      if (isOpen) {
        closeMenu(true);
        return;
      }

      if (!mobileQuery.matches) return;

      isOpen = true;
      lockPageScroll();
      setBackgroundInert(true);

      navLinks.classList.add("open");
      navLinks.setAttribute("aria-hidden", "false");
      menuButton.classList.add("open");
      menuButton.setAttribute("aria-label", "Close navigation");
      menuButton.setAttribute("aria-expanded", "true");

      navLinks.querySelector("a[href]")?.focus({ preventScroll: true });
    });

    navLinks.querySelectorAll("a[href]").forEach((link) => {
      link.addEventListener("click", () => closeMenu(false));
    });

    document.addEventListener("keydown", (event) => {
      if (!isOpen) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (event.key !== "Tab") return;

      const focusableItems = [...navLinks.querySelectorAll("a[href]"), menuButton];
      const firstItem = focusableItems[0];
      const lastItem = focusableItems[focusableItems.length - 1];

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    });

    const syncNavigationMode = () => {
      if (!mobileQuery.matches && isOpen) closeMenu(false);
      navLinks.setAttribute("aria-hidden", String(mobileQuery.matches && !isOpen));
    };

    mobileQuery.addEventListener("change", syncNavigationMode);
    window.addEventListener("resize", syncNavigationMode, { passive: true });
  };

  const setupRevealObserver = () => {
    const revealItems = document.querySelectorAll(".reveal-on-scroll, main section[id]");

    if (!revealItems.length) return;

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });

      revealItems.forEach((item, index) => {
        item.style.transitionDelay = `${Math.min(index * 30, 180)}ms`;

        if (!item.classList.contains("reveal-on-scroll")) {
          item.classList.add("reveal-on-scroll");
        }

        observer.observe(item);
      });
    } else {
      revealItems.forEach((item) => item.classList.add("visible"));
    }
  };

  const setupNavHighlight = () => {
    const sections = document.querySelectorAll("main section[id]");
    const navItems = document.querySelectorAll('.nav-links a[href^="#"]');

    if (!sections.length || !navItems.length) return;

    const updateActiveLink = () => {
      const isAtPageBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;

      if (isAtPageBottom) {
        navItems.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === "#contact");
        });
        return;
      }

      const viewportCenter = window.innerHeight * 0.35;
      let activeId = "home";

      sections.forEach((section) => {
        const rect = section.getBoundingClientRect();

        if (rect.top <= viewportCenter && rect.bottom >= viewportCenter) {
          activeId = section.id;
        }
      });

      navItems.forEach((link) => {
        const isActive = link.getAttribute("href") === `#${activeId}`;
        link.classList.toggle("active", isActive);
      });
    };

    let updatePending = false;

    const scheduleActiveLinkUpdate = () => {
      if (updatePending) return;

      updatePending = true;

      window.requestAnimationFrame(() => {
        updateActiveLink();
        updatePending = false;
      });
    };

    updateActiveLink();
    window.addEventListener("scroll", scheduleActiveLinkUpdate, { passive: true });
    window.addEventListener("resize", scheduleActiveLinkUpdate);
  };

  const setupCardGlow = () => {
    document.querySelectorAll(".project-card, .team-card").forEach((card) => {
      const setCardGlow = (event) => {
        const rect = card.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const offsetY = event.clientY - rect.top;

        card.style.setProperty("--mx", `${offsetX}px`);
        card.style.setProperty("--my", `${offsetY}px`);
      };

      card.addEventListener("pointermove", setCardGlow);

      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "50%");
      });
    });
  };
    const setupProjectThreeDemo = () => {
    const modal = document.getElementById("projectThreeDemo");
    const video = document.getElementById("projectThreeDemoVideo");

    if (!modal || !video) return () => {};

    let isOpen = false;
    let returnScrollPosition = 0;

    const hideDemo = () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      video.pause();
      video.currentTime = 0;
      document.body.classList.remove("project-demo-open");
      isOpen = false;
    };

    const closeDemo = () => {
      if (!isOpen) return;

      if (window.history.state?.projectThreeDemo) {
        window.history.back();
        return;
      }

      hideDemo();
    };

    modal.querySelectorAll("[data-demo-close]").forEach((control) => {
      control.addEventListener("click", closeDemo);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modal.classList.contains("is-open")) {
        closeDemo();
      }
    });

    window.addEventListener("popstate", () => {
      if (!isOpen) return;

      hideDemo();
      resetWorkDemoTransition();
      window.scrollTo({ top: returnScrollPosition, behavior: "auto" });
    });

    return () => {
      if (isOpen) return;

      returnScrollPosition = window.scrollY;

      window.history.pushState(
        { ...(window.history.state || {}), projectThreeDemo: true },
        "",
        window.location.href
      );

      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("project-demo-open");

      video.muted = true;
      video.currentTime = 0;
      video.load();

      const startVideo = () => {
        video.play().catch((error) => {
          console.warn("Project 3 demo could not autoplay:", error);
        });
      };

      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        startVideo();
      } else {
        video.addEventListener("loadeddata", startVideo, { once: true });
      }

      isOpen = true;
    };
  };

  const openProjectThreeDemo = setupProjectThreeDemo();

  const setupWorkScroll = () => {
    const stage = document.querySelector(".work-grid");
    const originalCards = stage
      ? Array.from(stage.querySelectorAll(".project-card"))
      : [];

    const scrollButtons = document.querySelectorAll("[data-work-scroll]");

    if (!stage || !originalCards.length) return;

    let activeTransitionImage = null;
    let transitionTimeout = null;

    const clearTransition = () => {
      if (transitionTimeout !== null) {
        window.clearTimeout(transitionTimeout);
        transitionTimeout = null;
      }

      if (activeTransitionImage) {
        activeTransitionImage.remove();
        activeTransitionImage = null;
      }

      document.body.classList.remove("project-transition-active");
    };

    resetWorkDemoTransition = clearTransition;

    window.addEventListener("pagehide", clearTransition);
    window.addEventListener("pageshow", clearTransition);

    const restoreKey = "a4dm-return-to-work";

    const restoreWorkPosition = () => {
      const savedPosition = sessionStorage.getItem(restoreKey);

      if (!savedPosition) return;

      sessionStorage.removeItem(restoreKey);

      const scrollPosition = Number(savedPosition);

      if (!Number.isFinite(scrollPosition)) return;

      window.requestAnimationFrame(() => {
        window.scrollTo({ top: scrollPosition, behavior: "auto" });
      });
    };

    stage.addEventListener("click", (event) => {
      const imageLink = event.target.closest(".project-image");

      if (!imageLink || !stage.contains(imageLink)) return;

      const destination = imageLink.getAttribute("href");

      if (!destination || destination === "#") return;

      const projectCard = imageLink.closest(".project-card");
      const isProjectThree = imageLink.classList.contains("image-three");
      const isProjectFourNoZoom = projectCard?.classList.contains("project-no-zoom");

      event.preventDefault();
      clearTransition();

      sessionStorage.setItem(restoreKey, String(window.scrollY));

      if (isProjectFourNoZoom || prefersReducedMotion) {
        if (isProjectThree) {
          openProjectThreeDemo();
          return;
        }

        window.location.assign(destination);
        return;
      }

      const imageBounds = imageLink.getBoundingClientRect();
      const transitionImage = document.createElement("div");

      activeTransitionImage = transitionImage;

      const imageClone = imageLink.querySelector("img")?.cloneNode(true);

      const transitionPhoneWidth = Math.min(window.innerWidth * 0.64, 260);
      const transitionPhoneHeight = transitionPhoneWidth * 19.5 / 9;

      transitionImage.className =
        `project-image-transition${isProjectThree ? " project-three-transition" : ""}`;

      transitionImage.style.setProperty("--transition-top", `${imageBounds.top}px`);
      transitionImage.style.setProperty("--transition-left", `${imageBounds.left}px`);
      transitionImage.style.setProperty("--transition-width", `${imageBounds.width}px`);
      transitionImage.style.setProperty("--transition-height", `${imageBounds.height}px`);

      if (isProjectThree) {
        transitionImage.style.setProperty(
          "--transition-target-top",
          `${(window.innerHeight - transitionPhoneHeight) / 2}px`
        );

        transitionImage.style.setProperty(
          "--transition-target-left",
          `${(window.innerWidth - transitionPhoneWidth) / 2}px`
        );

        transitionImage.style.setProperty(
          "--transition-target-width",
          `${transitionPhoneWidth}px`
        );

        transitionImage.style.setProperty(
          "--transition-target-height",
          `${transitionPhoneHeight}px`
        );
      }

      transitionImage.style.background = getComputedStyle(imageLink).background;

      if (imageClone) {
        transitionImage.appendChild(imageClone);
      }

      let hasStartedLoading = false;

      transitionImage.addEventListener("transitionend", (event) => {
        if (
          event.target !== transitionImage ||
          (!isProjectThree && event.propertyName !== "transform") ||
          hasStartedLoading
        ) {
          return;
        }

        hasStartedLoading = true;

        const loadingIndicator = document.createElement("span");
        loadingIndicator.className = "project-loading-indicator";
        loadingIndicator.textContent = "Loading project...";

        transitionImage.appendChild(loadingIndicator);
        transitionImage.classList.add("is-loading");

        if (isProjectThree) {
          transitionTimeout = window.setTimeout(() => {
            transitionTimeout = null;
            openProjectThreeDemo();
            clearTransition();
          }, 100);

          return;
        }

        transitionTimeout = window.setTimeout(() => {
          transitionTimeout = null;
          clearTransition();
          window.location.assign(destination);
        }, 100);
      });

      document.body.appendChild(transitionImage);
      document.body.classList.add("project-transition-active");

      window.requestAnimationFrame(() => {
        transitionImage.classList.add("is-expanding");
      });
    });

    const prependCards = originalCards.map((card) => card.cloneNode(true));
    const appendCards = originalCards.map((card) => card.cloneNode(true));

    prependCards.reverse().forEach((card) => stage.prepend(card));
    appendCards.forEach((card) => stage.append(card));

    const cards = Array.from(stage.querySelectorAll(".project-card"));

    let cardMetrics = [];
    let pendingDragFrame = false;

    const cacheCardMetrics = () => {
      cardMetrics = cards.map((card) => ({
        offsetLeft: card.offsetLeft,
        offsetWidth: card.offsetWidth
      }));
    };

    cacheCardMetrics();

    const trackStart =
      cards[originalCards.length].offsetLeft - cards[0].offsetLeft;

    const autoSpeed = 0.032;
    const mobileAutoSpeed = 0.045;
    const mobileHoldDuration = 140;
    const manualScrollHoldDuration = 950;

    const mobileQuery = window.matchMedia("(max-width: 768px)");

    let lastTime = performance.now();
    let isDragging = false;
    let dragIntent = null;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let dragStartScroll = 0;
    let holdUntil = 0;
    let heldCard = null;

    const normalizeScroll = () => {
      while (stage.scrollLeft >= trackStart * 2) {
        stage.scrollLeft -= trackStart;
      }

      while (stage.scrollLeft < trackStart) {
        stage.scrollLeft += trackStart;
      }
    };

    scrollButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const direction = Number(button.dataset.workScroll);

        if (!Number.isFinite(direction) || direction === 0) return;

        const centeredCard = cards.reduce((closest, card, index) => {
          const center = card.offsetLeft + card.offsetWidth / 2;
          const stageCenter = stage.scrollLeft + stage.clientWidth / 2;

          if (!closest || Math.abs(center - stageCenter) < closest.distance) {
            return {
              index,
              distance: Math.abs(center - stageCenter)
            };
          }

          return closest;
        }, null);

        const targetCard = cards[centeredCard.index + direction];

        if (!targetCard) return;

        heldCard = targetCard;
        holdUntil = performance.now() + manualScrollHoldDuration;

        stage.scrollTo({
          left:
            targetCard.offsetLeft +
            targetCard.offsetWidth / 2 -
            stage.clientWidth / 2,
          behavior: prefersReducedMotion ? "auto" : "smooth"
        });
      });
    });

    const updateCards = () => {
      const stageCenter = stage.scrollLeft + stage.clientWidth / 2;
      const isMobile = mobileQuery.matches;
      const focusRange = stage.clientWidth * (isMobile ? 0.66 : 0.56);
      const minOpacity = isMobile ? 0.78 : 0.72;

      cards.forEach((card, index) => {
        const cardCenter =
          cardMetrics[index].offsetLeft + cardMetrics[index].offsetWidth / 2;

        const signedDistance = Math.max(
          -1,
          Math.min(1, (cardCenter - stageCenter) / focusRange)
        );

        const distance = Math.abs(signedDistance);
        const surfaceDepth = Math.sqrt(Math.max(0, 1 - signedDistance * signedDistance));
        const translateZ = surfaceDepth * 34;

        card.style.setProperty("--arc-x", `${(signedDistance * 9).toFixed(2)}px`);
        card.style.setProperty("--arc-y", "0px");
        card.style.setProperty("--arc-z", `${translateZ.toFixed(2)}px`);

        card.style.setProperty(
          "--arc-rotate",
          `${(signedDistance * -8).toFixed(2)}deg`
        );

        const scale = 1 - 0.22 * Math.pow(distance, 1.35);

        card.style.setProperty("--arc-scale", scale.toFixed(3));

        card.style.setProperty(
          "--arc-opacity",
          (minOpacity + surfaceDepth * (1 - minOpacity)).toFixed(3)
        );
      });
    };

    let animationFrame = null;

    const animate = (time) => {
      animationFrame = null;

      const elapsed = Math.min(time - lastTime, 50);
      lastTime = time;

      if (!prefersReducedMotion && !isDragging) {
        const stageCenter = stage.scrollLeft + stage.clientWidth / 2;

        let centeredCard = null;
        let centeredDistance = Infinity;

        cardMetrics.forEach((metric, index) => {
          const distance = Math.abs(
            metric.offsetLeft + metric.offsetWidth / 2 - stageCenter
          );

          if (distance < centeredDistance) {
            centeredCard = cards[index];
            centeredDistance = distance;
          }
        });

        if (
          time >= holdUntil &&
          centeredDistance <= 0.75 &&
          centeredCard !== heldCard
        ) {
          heldCard = centeredCard;
          holdUntil = time + (mobileQuery.matches ? mobileHoldDuration : 700);
        } else if (time >= holdUntil) {
          stage.scrollLeft +=
            (mobileQuery.matches ? mobileAutoSpeed : autoSpeed) * elapsed;

          if (centeredDistance > 2) {
            heldCard = null;
          }
        }
      }

      normalizeScroll();
      updateCards();

      if (!document.hidden && !prefersReducedMotion) {
        animationFrame = window.requestAnimationFrame(animate);
      }
    };

    const startAnimation = () => {
      if (animationFrame !== null || document.hidden || prefersReducedMotion) return;

      lastTime = performance.now();
      animationFrame = window.requestAnimationFrame(animate);
    };

    const stopAnimation = () => {
      if (animationFrame === null) return;

      window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
    };

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopAnimation();
      } else {
        startAnimation();
      }
    });

    stage.addEventListener("scroll", () => {
      normalizeScroll();
      updateCards();
    }, { passive: true });

    stage.addEventListener("wheel", (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      if (!event.deltaX) return;

      event.preventDefault();

      holdUntil = performance.now() + 420;
      heldCard = null;

      stage.scrollLeft += event.deltaX;

      normalizeScroll();
      updateCards();
    }, { passive: false });

    stage.addEventListener("pointerdown", (event) => {
      if (!mobileQuery.matches || !isTouchDevice || event.pointerType === "mouse") return;

      isDragging = true;
      holdUntil = performance.now() + 420;
      heldCard = null;
      dragIntent = null;

      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
      dragStartScroll = stage.scrollLeft;
      lastTime = performance.now();
    }, { passive: true });

    stage.addEventListener("pointermove", (event) => {
      if (!isDragging) return;

      const deltaX = event.clientX - pointerStartX;
      const deltaY = event.clientY - pointerStartY;

      if (!dragIntent && (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6)) {
        dragIntent =
          Math.abs(deltaX) > Math.abs(deltaY) * 1.15
            ? "horizontal"
            : "vertical";

        if (dragIntent === "horizontal" && stage.setPointerCapture) {
          stage.setPointerCapture(event.pointerId);
        }
      }

      if (dragIntent !== "horizontal") return;

      event.preventDefault();

      stage.scrollLeft = dragStartScroll - deltaX * 1.12;

      if (!pendingDragFrame) {
        pendingDragFrame = true;

        window.requestAnimationFrame(() => {
          normalizeScroll();
          updateCards();
          pendingDragFrame = false;
        });
      }
    }, { passive: false });

    const stopDrag = (event) => {
      if (!isDragging) return;

      if (dragIntent === "horizontal" && stage.releasePointerCapture) {
        try {
          stage.releasePointerCapture(event.pointerId);
        } catch (error) {
          /* Pointer capture may already be released by the browser. */
        }
      }

      isDragging = false;
      dragIntent = null;
      lastTime = performance.now();
      holdUntil = lastTime + 520;

      normalizeScroll();
      updateCards();
    };

    stage.addEventListener("pointerup", stopDrag, { passive: true });
    stage.addEventListener("pointercancel", stopDrag, { passive: true });
    stage.addEventListener("lostpointercapture", stopDrag, { passive: true });

    stage.scrollLeft = trackStart;
    updateCards();
    restoreWorkPosition();

    window.addEventListener("resize", () => {
      cacheCardMetrics();
      updateCards();
    });

    startAnimation();
  };
    const setupServicesScroll = () => {
    const section = document.querySelector(".services-section");
    const stage = section ? section.querySelector(".services-grid") : null;
    const cards = stage
      ? Array.from(stage.querySelectorAll(".service-card"))
      : [];

    if (!section || !stage || !cards.length) return;

    let sectionHeight = 0;
    let viewportHeight = window.innerHeight;
    let radiusY = 0;
    let radiusX = 0;
    let arcAngle = 0;

    const refreshMeasurements = () => {
      sectionHeight = section.offsetHeight;
      viewportHeight = window.innerHeight;

      const computedStage = getComputedStyle(stage);

      radiusY =
        parseFloat(computedStage.getPropertyValue("--service-radius-y")) || 258;

      radiusX =
        (parseFloat(computedStage.getPropertyValue("--service-radius-x")) || 24) / 100;

      arcAngle =
        (parseFloat(computedStage.getPropertyValue("--service-angle")) || 55) *
        Math.PI / 180;
    };

    const getActivePosition = () => {
      const scrollDistance = Math.max(sectionHeight - viewportHeight, 1);

      const progress = Math.max(
        0,
        Math.min(1, -section.getBoundingClientRect().top / scrollDistance)
      );

      const holdPortion =
        window.innerWidth <= 720 ? 0.25 :
        window.innerWidth <= 950 ? 0.29 : 0.34;

      const timelineLength = cards.length - 1 + holdPortion;
      const timelinePosition = progress * timelineLength;

      const sceneIndex = Math.min(
        Math.floor(timelinePosition),
        cards.length - 1
      );

      const sceneProgress = timelinePosition - sceneIndex;

      return sceneProgress <= holdPortion
        ? sceneIndex
        : sceneIndex +
          Math.min((sceneProgress - holdPortion) / (1 - holdPortion), 1);
    };

    const renderCards = (activePosition) => {
      cards.forEach((card, index) => {
        const distance = index - activePosition;
        const absoluteDistance = Math.min(Math.abs(distance), 1.8);

        const scale = Math.max(0.86, 1 - absoluteDistance * 0.07);
        const opacity = Math.max(0.04, 1 - absoluteDistance * 0.78);
        const blur = Math.max(0, (absoluteDistance - 0.08) * 0.65);

        const angle = Math.max(
          -Math.PI / 2,
          Math.min(Math.PI / 2, distance * arcAngle)
        );

        const x = (1 - Math.cos(angle)) * stage.clientWidth * radiusX;

        const outerOffset =
          Math.max(0, Math.abs(distance) - 1) * 120 * Math.sign(distance);

        const y = Math.sin(angle) * radiusY + outerOffset;
        const z = -((1 - Math.cos(angle)) * 100);
        const rotate = angle * 180 / Math.PI * 0.18;

        card.style.setProperty("--service-x", `${x.toFixed(2)}px`);
        card.style.setProperty("--service-y", `${y.toFixed(2)}px`);
        card.style.setProperty("--service-z", `${z.toFixed(2)}px`);
        card.style.setProperty("--service-scale", scale.toFixed(3));
        card.style.setProperty("--service-opacity", opacity.toFixed(3));
        card.style.setProperty("--service-blur", `${blur.toFixed(2)}px`);
        card.style.setProperty("--service-rotate", `${rotate.toFixed(2)}deg`);

        card.style.zIndex = String(100 - Math.round(absoluteDistance * 10));
        card.classList.toggle("service-active", Math.abs(distance) < 0.5);
      });
    };

    let targetPosition = 0;
    let renderedPosition = 0;
    let renderFrame = null;
    let previousRenderTime = 0;

    const render = (time) => {
      const elapsed = Math.min(
        Math.max(time - previousRenderTime, 0),
        64
      );

      previousRenderTime = time;

      const smoothing = prefersReducedMotion
        ? 1
        : 1 - Math.exp(-elapsed / 72);

      renderedPosition +=
        (targetPosition - renderedPosition) * smoothing;

      renderCards(renderedPosition);

      if (Math.abs(targetPosition - renderedPosition) > 0.001) {
        renderFrame = window.requestAnimationFrame(render);
      } else {
        renderedPosition = targetPosition;
        renderCards(renderedPosition);
        renderFrame = null;
      }
    };

    const requestRender = () => {
      targetPosition = getActivePosition();

      if (renderFrame !== null) return;

      previousRenderTime = performance.now();
      renderFrame = window.requestAnimationFrame(render);
    };

    let scrollUpdatePending = false;

    window.addEventListener("scroll", () => {
      if (scrollUpdatePending) return;

      scrollUpdatePending = true;

      window.requestAnimationFrame(() => {
        requestRender();
        scrollUpdatePending = false;
      });
    }, { passive: true });

    window.addEventListener("resize", () => {
      refreshMeasurements();

      targetPosition = getActivePosition();
      renderedPosition = targetPosition;

      renderCards(renderedPosition);
    });

    refreshMeasurements();

    targetPosition = getActivePosition();
    renderedPosition = targetPosition;

    renderCards(renderedPosition);
  };

  const validateField = (field) => {
    const value = field.value.trim();
    let message = "";

    if (field.required && !value) {
      message = field.name === "message"
        ? "Project description is required."
        : field.name === "name"
          ? "Name is required."
          : field.name === "email"
            ? "Email is required."
            : "This field is required.";
    } else if (
      field.type === "email" &&
      value &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ) {
      message = "Please enter a valid email address.";
    } else if (
      field.name === "name" &&
      !/^[A-Za-z ]+$/.test(value)
    ) {
      message = "Name can contain letters and spaces only.";
    } else if (
      field.name === "phone" &&
      value &&
      !/^[6-9]\d{9}$/.test(value)
    ) {
      message = "Invalid phone number";
    }

    field.setCustomValidity(message);

    field.style.borderColor = message
      ? "rgba(255, 118, 118, 0.7)"
      : "";

    field.setAttribute("aria-invalid", String(Boolean(message)));

    const errorElement = field.nextElementSibling;

    if (errorElement && errorElement.classList.contains("field-error")) {
      errorElement.textContent = message;
      errorElement.hidden = !message;
    }

    return !message;
  };

  const setupProjectForm = () => {
    const form = document.getElementById("projectForm");
    const formNote = document.getElementById("formNote");

    if (!form || !formNote) return;

    const fields = Array.from(
      form.querySelectorAll("input, select, textarea")
    );

    fields.forEach((field) => {
      const errorElement = document.createElement("span");

      errorElement.className = "field-error";
      errorElement.hidden = true;
      errorElement.setAttribute("role", "alert");

      field.insertAdjacentElement("afterend", errorElement);

      field.setAttribute(
        "aria-describedby",
        "project-form-error-" + field.name
      );

      errorElement.id = "project-form-error-" + field.name;

      field.addEventListener("blur", () => validateField(field));
      field.addEventListener("input", () => validateField(field));

      if (field.tagName === "INPUT") {
        field.addEventListener("keydown", (event) => {
          if (event.key !== "Enter") return;

          const nextFieldName = {
            name: "email",
            email: "phone",
            phone: "subject",
            subject: "message"
          }[field.name];

          const nextField =
            nextFieldName && form.elements.namedItem(nextFieldName);

          if (!nextField) return;

          event.preventDefault();
          nextField.focus();

          const supportsSelection =
            nextField.tagName === "TEXTAREA" ||
            ["password", "search", "tel", "text", "url"].includes(nextField.type);

          if (supportsSelection) {
            nextField.setSelectionRange(
              nextField.value.length,
              nextField.value.length
            );
          }
        });
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      formNote.classList.remove("is-fading");

      let valid = true;

      fields.forEach((field) => {
        field.value = field.value.trim();

        if (!validateField(field)) {
          valid = false;
        }
      });

      if (!valid) {
        formNote.textContent =
          "Please fix the highlighted fields and try again.";

        formNote.style.color = "rgba(255, 146, 146, 0.9)";
        return;
      }

      const submitButton = form.querySelector(".submit-button");

      // Show sending state
      submitButton.disabled = true;
      submitButton.innerHTML = 'Sending... <span>↗</span>';

      formNote.textContent = "";

      try {
        await emailjs.sendForm(
          "service_dp3mhh7",
          "template_lvsl8pn",
          form
        );

        // Success
        formNote.textContent =
          "Thank you. Your enquiry has been sent successfully. We will get back to you shortly.";

        formNote.style.color = "rgba(164, 233, 194, 0.9)";

        window.setTimeout(() => {
          formNote.classList.add("is-fading");

          window.setTimeout(() => {
            formNote.textContent = "";
            formNote.classList.remove("is-fading");
          }, 350);
        }, 2500);

        form.reset();

      } catch (error) {
        console.error("EmailJS Error:", error);

        formNote.textContent =
          "Sorry, we couldn't send your enquiry. Please try again.";

        formNote.style.color = "rgba(255, 146, 146, 0.9)";

      } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = 'Send Message <span>↗</span>';
      }
    });
  };

  // ========================================
  // INITIALIZE ALL FEATURES
  // ========================================

  setupSmoothScroll();
  setupMobileMenu();
  setupRevealObserver();
  setupNavHighlight();
  setupCardGlow();
  setupWorkScroll();
  setupServicesScroll();
  setupProjectForm();

})();