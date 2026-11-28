'use strict';
/* The launcher page. On open it checks GitHub; if a newer release is out (or nothing is installed yet) it downloads
   it straight away, with no click needed, then offers Play. Offline or with GitHub unreachable, an installed game
   still plays. */
const $ = id => document.getElementById(id);
const ui = {
  headline: $('headline'),
  detail: $('detail'),
  bar: $('bar'),
  fill: $('fill'),
  primary: $('primary'),
  secondary: $('secondary'),
  recheck: $('recheck'),
  folder: $('folder'),
  page: $('page'),
  version: $('version'),
};

let installed = null; // the release on this machine, or null
let latest = null; // the newest release on GitHub, or null
let working = false; // a download or an unpack is under way

const mb = bytes => (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0) + ' MB';

function say(headline, detail = '', tone = '') {
  ui.headline.textContent = headline;
  ui.headline.className = 'headline' + (tone ? ' ' + tone : '');
  ui.detail.textContent = detail;
  ui.detail.title = detail;
}

/* each button gets one job at a time: a label and what a click does (null hides the second button) */
function buttons(primary, secondary = null) {
  ui.primary.textContent = primary.label;
  ui.primary.disabled = !primary.run;
  ui.primary.onclick = primary.run;
  ui.secondary.hidden = !secondary;
  if (secondary) {
    ui.secondary.textContent = secondary.label;
    ui.secondary.onclick = secondary.run;
  }
  ui.recheck.disabled = working;
  if (!working) ui.primary.focus();
}

function progress(fraction) {
  ui.bar.hidden = fraction === null;
  ui.bar.classList.toggle('working', fraction === 'working');
  ui.fill.style.width = typeof fraction === 'number' ? (fraction * 100).toFixed(1) + '%' : '';
}

const playButton = { label: 'Play', run: play };

async function check() {
  working = false;
  progress(null);
  say('Checking for updates...');
  buttons({ label: 'Please wait' });
  const { release, error } = await window.launcher.check();
  latest = release || null;
  if (error) {
    if (installed) {
      say(`Ready to play: ${installed.name}`, `Couldn't check for updates. ${error.message}`);
      return buttons(playButton, { label: 'Try again', run: check });
    }
    say("Couldn't get the game", error.message, 'bad');
    return buttons({ label: 'Try again', run: check });
  }
  if (!latest) {
    if (installed) {
      say(`Ready to play: ${installed.name}`, 'No newer release has been published.');
      return buttons(playButton);
    }
    say('No release yet', "The game hasn't been published for download yet. Check back soon.", 'bad');
    return buttons({ label: 'Try again', run: check });
  }
  if (!installed || installed.tag !== latest.tag) return install();
  say(`Ready to play: ${installed.name}`, 'The game is up to date.', 'good');
  buttons(playButton);
}

async function install() {
  if (!latest) return;
  working = true;
  say(installed ? `Updating to ${latest.name}` : `Installing ${latest.name}`, `${mb(latest.size)} download...`);
  progress(0);
  buttons({ label: 'Downloading' }, { label: 'Cancel', run: () => window.launcher.cancel() });
  const { installed: record, error } = await window.launcher.install(latest);
  working = false;
  progress(null);
  if (record) {
    const updated = !!installed;
    installed = record;
    say(`Ready to play: ${record.name}`, updated ? 'Updated to the newest version.' : 'Installed.', 'good');
    return buttons(playButton);
  }
  if (error.code === 'cancelled') {
    if (installed) {
      say(`Ready to play: ${installed.name}`, `Update to ${latest.name} cancelled.`);
      return buttons(playButton, { label: 'Update', run: install });
    }
    say('Install cancelled', '', 'bad');
    return buttons({ label: 'Install', run: install });
  }
  say(installed ? "The update didn't finish" : "The install didn't finish", error.message, 'bad');
  buttons({ label: 'Try again', run: install }, installed ? { label: 'Play this version', run: play } : null);
}

window.launcher.onProgress(p => {
  if (!working) return;
  if (p.stage === 'unpack') {
    progress('working');
    say(ui.headline.textContent, 'Unpacking...');
    return buttons({ label: 'Installing' });
  }
  const fraction = p.total ? p.done / p.total : 0;
  progress(fraction);
  ui.detail.textContent = p.total
    ? `${mb(p.done)} of ${mb(p.total)} (${Math.floor(fraction * 100)}%)`
    : `${mb(p.done)} downloaded`;
});

async function play() {
  buttons({ label: 'Starting...' });
  const { error } = await window.launcher.play();
  if (error) {
    say("The game couldn't start", error.message, 'bad');
    return buttons({ label: 'Try again', run: check });
  }
  say('Starting Dead Draw...', 'The launcher closes itself now.', 'good');
}

ui.recheck.onclick = () => !working && check();
ui.folder.onclick = () => window.launcher.openFolder();
ui.page.onclick = () => window.launcher.openPage();

window.launcher.state().then(state => {
  installed = state.installed;
  ui.version.textContent = `Launcher ${state.version}`;
  check();
});
