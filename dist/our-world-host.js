/* Mount the local atlas into this document. No iframe and no birthday-route commit. */
const dialog = document.getElementById("winter-our-world-dialog");
const surface = document.getElementById("winter-our-world-surface");
const loading = document.getElementById("winter-our-world-loading");
const status = document.getElementById("winter-our-world-status");
const shell = document.getElementById("main");
const cosmos = document.getElementById("winter-cosmos-dialog");
const entries = [...document.querySelectorAll("[data-open-our-world]")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let world = null,
  mounting = null,
  phase = "closed",
  serial = 0,
  animations = [],
  restore = null,
  ownEntry = false,
  skipHash = "",
  returning = null;
const url = () => location.pathname + location.search + location.hash;
const isWorld = () => /^#our-world(?:\/|$)/.test(location.hash);
const placeFromHash = () => {
  try {
    return decodeURIComponent(location.hash.replace(/^#our-world\/?/, ""));
  } catch {
    return "";
  }
};

function animate(element, frames, options = {}) {
  if (!element) return;
  const a = element.animate(frames, {
    duration: reduced.matches ? 120 : 680,
    easing: "cubic-bezier(.18,.76,.24,1)",
    fill: "both",
    ...options,
  });
  animations.push(a);
  a.finished.catch(() => {});
  return a;
}
function cancel() {
  for (const a of animations) a.cancel();
  animations = [];
}
function snapshot() {
  return {
    url: url(),
    state: history.state,
    focus: document.activeElement,
    scroll: [
      ...document.querySelectorAll(
        "#main,.page-content,.page-panel,.journey-page,.afterword-page,.birthday-finale,#winter-cosmos-dialog,.cosmos-stage",
      ),
    ].map((el) => [el, el.scrollLeft, el.scrollTop]),
  };
}
function suspendBackground() {
  document.body.dataset.ourWorldOpen = "true";
  document
    .getElementById("night-bloom-frame")
    ?.contentWindow?.winterBloom?.setActive(false);
  if (cosmos.open && cosmos.dataset.motion !== "off")
    cosmos.dataset.motion = "off";
}
function resumeBackground() {
  delete document.body.dataset.ourWorldOpen;
  delete document.body.dataset.ourWorldSettled;
  if (cosmos.open)
    cosmos.dataset.motion = shell.dataset.motion === "off" ? "off" : "on";
  const photos = document.getElementById("home-photographs");
  document
    .getElementById("night-bloom-frame")
    ?.contentWindow?.winterBloom?.setActive(
      shell.dataset.page === "home" && !photos?.open,
    );
  if (restore) {
    for (const [el, x, y] of restore.scroll) {
      if (el.isConnected && (el.scrollLeft !== x || el.scrollTop !== y)) {
        el.scrollLeft = x;
        el.scrollTop = y;
      }
    }
    restore.focus?.focus?.({ preventScroll: true });
  }
}
async function mount() {
  if (world) return world;
  if (!mounting) {
    mounting = import("./our-world/index.js")
      .then(({ mountOurWorld }) =>
        mountOurWorld(surface, {
          onExit: () => closeWorld(),
          onLocationChange: (id) => {
            if (dialog.open)
              history.replaceState(
                history.state,
                "",
                id ? "#our-world/" + encodeURIComponent(id) : "#our-world",
              );
          },
        }),
      )
      .then((api) => {
        world = api;
        window.WINTER_WORLD = api;
        loading.hidden = true;
        return api;
      })
      .catch((error) => {
        console.error("Our World could not load", error);
        mounting = null;
        status.textContent = "地图暂时未能载入。可以点重试，或返回刚才的页面。";
        document.getElementById("winter-world-retry").hidden = false;
        throw error;
      });
  }
  return mounting;
}
async function openWorld({ push = true, place = "" } = {}) {
  if (returning) await returning;
  if (phase === "open" || phase === "entering" || phase === "loading") {
    if (place && world) world.openPlace(place);
    return;
  }
  const ticket = ++serial;
  cancel();
  if (!dialog.open) {
    restore = snapshot();
    // A cold deep link rests over Home. An in-document deep link retains its current chapter.
    if (isWorld())
      restore.url =
        history.state?.winterOurWorld?.returnUrl ||
        location.pathname +
          location.search +
          "#" +
          (shell.dataset.route || "home");
    if (push) {
      ownEntry = true;
      history.pushState(
        { ...history.state, winterOurWorld: { returnUrl: restore.url } },
        "",
        "#our-world",
      );
    } else ownEntry = Boolean(history.state?.winterOurWorld);
    dialog.showModal();
  }
  phase = world ? "entering" : "loading";
  entries.forEach((button) => button.setAttribute("aria-expanded", "true"));
  suspendBackground();
  const foreground = cosmos.open
    ? cosmos.querySelector(".cosmos-stage.is-active")
    : document.getElementById("page-content");
  animate(foreground, [
    { opacity: 1, scale: "1" },
    { opacity: 0.32, scale: reduced.matches ? "1" : ".987" },
  ]);
  const entrance = animate(dialog, [
    {
      opacity: 0,
      scale: reduced.matches ? "1" : "1.035",
      translate: reduced.matches ? "0 0" : "0 12px",
    },
    { opacity: 1, scale: "1", translate: "0 0" },
  ]);
  entrance?.finished
    .then(() => {
      if (ticket === serial && dialog.open)
        document.body.dataset.ourWorldSettled = "true";
    })
    .catch(() => {});
  try {
    const api = await mount();
    if (ticket !== serial || !dialog.open) return;
    if (place) api.openPlace(place);
    api.setActive(true);
    phase = "open";
    surface.shadowRoot
      ?.querySelector("[data-exit-world]")
      ?.focus({ preventScroll: true });
  } catch {}
}
async function closeWorld({ historyBack = true } = {}) {
  if (phase === "closed" || phase === "leaving") return;
  const ticket = ++serial;
  phase = "leaving";
  delete document.body.dataset.ourWorldSettled;
  cancel();
  world?.setActive(false);
  const foreground = cosmos.open
    ? cosmos.querySelector(".cosmos-stage.is-active")
    : document.getElementById("page-content");
  animate(
    foreground,
    [
      { opacity: 0.32, scale: reduced.matches ? "1" : ".987" },
      { opacity: 1, scale: "1" },
    ],
    { duration: reduced.matches ? 120 : 560 },
  );
  const outgoing = animate(
    dialog,
    [
      { opacity: 1, scale: "1" },
      { opacity: 0, scale: reduced.matches ? "1" : "1.025" },
    ],
    { duration: reduced.matches ? 120 : 470 },
  );
  await outgoing?.finished.catch(() => {});
  if (ticket !== serial) return;
  dialog.close();
  cancel();
  entries.forEach((button) => button.setAttribute("aria-expanded", "false"));
  resumeBackground();
  if (historyBack && isWorld()) {
    if (ownEntry) {
      skipHash = restore?.url || "";
      ownEntry = false;
      // Resolve the public close() only once the URL is restored. A second opening
      // must not race the browser's asynchronous back navigation.
      returning = new Promise((resolve) => {
        const finish = (event) => {
          if (event && isWorld()) return;
          event?.stopImmediatePropagation();
          clearTimeout(timer);
          window.removeEventListener("popstate", finish, true);
          resolve();
        };
        const timer = setTimeout(() => {
          if (isWorld())
            history.replaceState(
              restore?.state || null,
              "",
              restore?.url || "#home",
            );
          finish();
        }, 1200);
        window.addEventListener("popstate", finish, true);
        history.back();
      });
      await returning;
      returning = null;
    } else
      history.replaceState(restore?.state || null, "", restore?.url || "#home");
  }
  if (ticket === serial) phase = "closed";
}
entries.forEach((button) =>
  button.addEventListener("click", () => openWorld()),
);
document
  .getElementById("winter-world-loading-close")
  .addEventListener("click", () => closeWorld());
document.getElementById("winter-world-retry").addEventListener("click", () => {
  status.textContent = "正在展开我们的地图…";
  document.getElementById("winter-world-retry").hidden = true;
  mount()
    .then((api) => {
      if (dialog.open) {
        api.setActive(true);
        phase = "open";
      }
    })
    .catch(() => {});
});
dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (!world?.dismissTop()) closeWorld();
});
dialog.addEventListener("keydown", (event) => event.stopPropagation());
window.addEventListener(
  "hashchange",
  (event) => {
    if (isWorld()) {
      event.stopImmediatePropagation();
      openWorld({ push: false, place: placeFromHash() });
    } else if (skipHash === url()) {
      event.stopImmediatePropagation();
      skipHash = "";
    } else if (dialog.open) closeWorld({ historyBack: false });
  },
  true,
);
window.addEventListener(
  "popstate",
  (event) => {
    if (isWorld()) {
      event.stopImmediatePropagation();
      openWorld({ push: false, place: placeFromHash() });
    } else if (dialog.open) {
      skipHash = url();
      closeWorld({ historyBack: false });
    }
  },
  true,
);
// The original camera may remain authorised, but cannot act on the birthday behind this room.
document.addEventListener(
  "winter:hand-frame",
  (event) => {
    if (dialog.open) event.stopImmediatePropagation();
  },
  true,
);
new MutationObserver(() => {
  if (dialog.open) suspendBackground();
}).observe(cosmos, { attributes: true, attributeFilter: ["data-motion"] });
window.addEventListener("pagehide", () => world?.setActive(false));
window.addEventListener("pageshow", () => {
  if (dialog.open) {
    world?.setActive(true);
    suspendBackground();
  }
});
window.WINTER_OUR_WORLD = {
  open: () => openWorld(),
  close: () => closeWorld(),
  handlesHistory: () =>
    phase !== "closed" || Boolean(skipHash && skipHash === url()),
  diagnostics: () => ({
    phase,
    sourceRoute: shell.dataset.route,
    ...world?.diagnostics(),
  }),
};
if (isWorld()) openWorld({ push: false, place: placeFromHash() });

// The flower engine can finish its first load after the atlas has already opened.
const flowerFrame = document.getElementById("night-bloom-frame");
flowerFrame?.addEventListener("load", () =>
  queueMicrotask(() => {
    if (dialog.open) suspendBackground();
  }),
);
new MutationObserver(() => {
  if (dialog.open) queueMicrotask(suspendBackground);
}).observe(shell, {
  attributes: true,
  attributeFilter: ["data-page", "data-destination"],
});
