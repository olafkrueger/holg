// Applies the chosen HOLG theme before the page paints. Load it as a plain (blocking) script in <head>, after tokens.css.
// Order: the choice made on this device, then the installation's default (remembered from config.json), then the system's dark mode.
(function () {
  var THEMES = ['sand', 'nacht', 'wald', 'konfetti', 'kontrast'];
  function read(key) { try { return localStorage.getItem(key); } catch (error) { return null; } }
  function write(key, value) { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch (error) { /* private mode */ } }
  function valid(theme) { return THEMES.indexOf(theme) >= 0 ? theme : null; }
  function system() { return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'nacht' : 'sand'; }
  function current() { return valid(read('holg-theme')) || valid(read('holg-theme-default')) || system(); }
  function apply(theme) {
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);
    var colour = getComputedStyle(root).getPropertyValue('--md-sys-color-surface').trim();
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && colour) meta.setAttribute('content', colour);
  }
  apply(current());
  window.holgTheme = {
    list: THEMES.slice(),
    get: current,
    chosen: function () { return valid(read('holg-theme')); },
    set: function (theme) { write('holg-theme', valid(theme)); apply(current()); document.dispatchEvent(new CustomEvent('holg:theme', { detail: current() })); },
    setDefault: function (theme) { write('holg-theme-default', valid(theme)); apply(current()); }
  };
  document.addEventListener('DOMContentLoaded', function () { apply(current()); });
  window.addEventListener('storage', function (event) { if (event.key === 'holg-theme') apply(current()); });
})();
