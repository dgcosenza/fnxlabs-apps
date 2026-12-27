/* FNX Labs Pre-Paint Theme Initializer
 * Synchronous strict-CSP external script (<script src="/shared/theme-init.js">)
 * Applies saved cross-subdomain preference or OS color scheme BEFORE first paint.
 */
(function initFnxTheme() {
  var THEME_KEY = "fnx-theme";
  var IGNIS_KEY = "fnxlabs_ignis_sandbox_v104";
  var LIGHT_IGNIS = { "paper-light": "#F4F7FB", "gazette-light": "#F6F1E7" };
  var DARK_IGNIS = {
    "midnight-sapphire": "#0B1020",
    "midnight-arctic": "#08151D",
    "midnight-jade": "#081617",
    "midnight-emerald": "#071612",
    "midnight-amber": "#171208",
    "midnight-ember": "#1A0E0B",
    "midnight-crimson": "#1B0B12",
    "midnight-amethyst": "#130C21",
    "midnight-nord": "#141A24",
    "midnight-obsidian": "#101216",
    "one-dark": "#21252B",
    "tron": "#0A111A"
  };

  function readCookie(name) {
    try {
      var parts = document.cookie ? document.cookie.split(";") : [];
      var prefix = name + "=";
      for (var i = 0; i < parts.length; i += 1) {
        var part = parts[i].trim();
        if (part.indexOf(prefix) === 0) {
          var val = decodeURIComponent(part.slice(prefix.length));
          if (val === "light" || val === "dark") {
            return val;
          }
        }
      }
    } catch (_err) {
      // Ignore restricted cookie contexts
    }
    return null;
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  var saved = readCookie(THEME_KEY);
  if (!saved) {
    var ls = readStorage(THEME_KEY);
    if (ls === "light" || ls === "dark") {
      saved = ls;
    }
  }

  var theme = saved;
  if (!theme) {
    theme =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
  }

  var root = document.documentElement;
  root.dataset.theme = theme;

  var metaColor = theme === "light" ? "#f8fafc" : "#0b1020";
  var isRetro =
    root.getAttribute("data-app-theme") === "retro" ||
    window.location.hostname === "retro.danielcosenza.com";

  if (isRetro) {
    metaColor = theme === "light" ? "#f6f5f0" : "#090c11";
  } else if (root.hasAttribute("data-ignis-theme")) {
    var ignisThemeId = theme === "light" ? "paper-light" : "midnight-sapphire";
    try {
      var raw = readStorage(IGNIS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (theme === "light") {
          if (parsed && LIGHT_IGNIS[parsed.themeId]) {
            ignisThemeId = parsed.themeId;
          } else if (parsed && LIGHT_IGNIS[parsed.lastLightThemeId]) {
            ignisThemeId = parsed.lastLightThemeId;
          }
        } else {
          if (parsed && DARK_IGNIS[parsed.themeId]) {
            ignisThemeId = parsed.themeId;
          } else if (parsed && DARK_IGNIS[parsed.lastDarkThemeId]) {
            ignisThemeId = parsed.lastDarkThemeId;
          }
        }
      }
    } catch (_err) {
      // Fallback to polarity default
    }
    root.setAttribute("data-ignis-theme", ignisThemeId);
    metaColor = LIGHT_IGNIS[ignisThemeId] || DARK_IGNIS[ignisThemeId] || metaColor;
  }

  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", metaColor);
  }
})();
