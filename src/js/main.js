'use strict';
// DEADRAW: placeholder title screen until the game itself is built.
// It shows the build's version so you can see the launcher bring in each new release.
(async () => {
  const version = document.getElementById('version');
  const quit = document.getElementById('quit');
  if (window.desktop) {
    version.textContent = 'v' + (await window.desktop.version());
    quit.onclick = () => window.desktop.quit();
  } else {
    quit.hidden = true;
  }
})();
