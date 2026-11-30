const defaultSettings = {
  enableNormal: true,
  enableTheater: false,
  enableFullscreen: false
};

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(defaultSettings, (items) => {
    document.getElementById('enableNormal').checked = items.enableNormal;
    document.getElementById('enableTheater').checked = items.enableTheater;
    document.getElementById('enableFullscreen').checked = items.enableFullscreen;
  });

  ['enableNormal', 'enableTheater', 'enableFullscreen'].forEach((id) => {
    document.getElementById(id).addEventListener('change', (e) => {
      chrome.storage.local.set({ [id]: e.target.checked });
    });
  });

  document.getElementById('resetPos').addEventListener('click', () => {
    chrome.storage.local.remove(['customPos', 'customSize']);
  });
});