let isSticky = false;
let placeholder = null;
let floatingBox = null;
let playerWrap = null;
let originalParent = null;
let moviePlayer = null;

// 사용자 설정 및 저장된 위치
let settings = {
  enableNormal: true,
  enableTheater: false,
  enableFullscreen: false
};
let customPos = null;  // { left, top }
let customSize = null; // { width, height }

// 초기 설정 불러오기
chrome.storage.local.get(['enableNormal', 'enableTheater', 'enableFullscreen', 'customPos', 'customSize'], (res) => {
  if (res.enableNormal !== undefined) settings.enableNormal = res.enableNormal;
  if (res.enableTheater !== undefined) settings.enableTheater = res.enableTheater;
  if (res.enableFullscreen !== undefined) settings.enableFullscreen = res.enableFullscreen;
  if (res.customPos) customPos = res.customPos;
  if (res.customSize) customSize = res.customSize;
});

// 팝업에서 설정 변경 시 실시간 반영
chrome.storage.onChanged.addListener((changes) => {
  if (changes.enableNormal) settings.enableNormal = changes.enableNormal.newValue;
  if (changes.enableTheater) settings.enableTheater = changes.enableTheater.newValue;
  if (changes.enableFullscreen) settings.enableFullscreen = changes.enableFullscreen.newValue;

  if (changes.customPos) {
    customPos = changes.customPos.newValue || null;
    if (isSticky && floatingBox && !customPos) applyDefaultPosition();
  }
  if (changes.customSize) {
    customSize = changes.customSize.newValue || null;
    if (isSticky && floatingBox && !customSize) applyDefaultPosition();
  }
});

// 현재 시청 모드 판별 ('fullscreen' | 'theater' | 'normal')
function getCurrentViewMode() {
  if (document.fullscreenElement) return 'fullscreen';
  const watchFlexy = document.querySelector('ytd-watch-flexy');
  if (watchFlexy && watchFlexy.hasAttribute('theater')) return 'theater';
  return 'normal';
}

// 현재 모드에서 기능이 켜져 있는지 확인
function isAllowedInCurrentMode() {
  const mode = getCurrentViewMode();
  if (mode === 'fullscreen') return settings.enableFullscreen;
  if (mode === 'theater') return settings.enableTheater;
  return settings.enableNormal;
}

function getTargetContainer() {
  const fullBleed = document.querySelector('#full-bleed-container');
  if (fullBleed && fullBleed.offsetHeight > 0 && fullBleed.querySelector('#movie_player')) {
    return fullBleed;
  }
  const normalPlayer = document.querySelector('#player');
  if (normalPlayer && normalPlayer.offsetHeight > 0 && normalPlayer.querySelector('#movie_player')) {
    return normalPlayer;
  }
  return null;
}

function updateStickyLoop() {
  requestAnimationFrame(updateStickyLoop);

  if (!window.location.pathname.startsWith('/watch') ||
      document.querySelector('ytd-miniplayer[active]') ||
      !isAllowedInCurrentMode()) {
    if (isSticky) disableSticky();
    return;
  }

  if (!isSticky) {
    const container = getTargetContainer();
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // 상단 검색바(56px) 위로 플레이어가 일정 부분 넘어가면 고정 시작
    if (rect.top < 0 && rect.bottom < 200) {
      enableSticky(container);
    }
  } else {
    if (!placeholder || !document.body.contains(placeholder)) {
      disableSticky();
      return;
    }

    const rect = placeholder.getBoundingClientRect();
    if (rect.bottom >= 200) {
      disableSticky();
    }
  }
}

function applyDefaultPosition() {
  if (!floatingBox) return;
  // 기본 크기: 420x258 (드래그바 22px 포함 16:9 비율), 기본 위치: 우측 하단 (댓글창 안 가림)
  const defaultW = 420;
  const defaultH = 258;
  floatingBox.style.width = `${defaultW}px`;
  floatingBox.style.height = `${defaultH}px`;
  floatingBox.style.left = `${Math.max(10, window.innerWidth - defaultW - 24)}px`;
  floatingBox.style.top = `${Math.max(64, window.innerHeight - defaultH - 24)}px`;
}

function makeDraggable(box, handle) {
  let isDragging = false;
  let startX, startY, initialLeft, initialTop;

  handle.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = box.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    // 화면 밖으로 완전히 나가지 않도록 제한
    const maxLeft = window.innerWidth - box.offsetWidth;
    const maxTop = window.innerHeight - box.offsetHeight;
    const newLeft = Math.min(Math.max(0, initialLeft + dx), Math.max(0, maxLeft));
    const newTop = Math.min(Math.max(0, initialTop + dy), Math.max(0, maxTop));

    box.style.left = `${newLeft}px`;
    box.style.top = `${newTop}px`;
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    // 이동한 최종 위치 저장
    customPos = {
      left: parseInt(box.style.left, 10),
      top: parseInt(box.style.top, 10)
    };
    chrome.storage.local.set({ customPos });
  });
}

function enableSticky(container) {
  const playerEl = container.querySelector('#movie_player');
  if (!playerEl) return;

  isSticky = true;
  moviePlayer = playerEl;
  originalParent = playerEl.parentNode;

  if (!placeholder) {
    placeholder = document.createElement('div');
    placeholder.id = 'yt-sticky-placeholder';
  }
  placeholder.style.height = `${container.offsetHeight}px`;
  placeholder.classList.add('active');
  originalParent.appendChild(placeholder);

  if (!floatingBox) {
    floatingBox = document.createElement('div');
    floatingBox.id = 'yt-sticky-floating-box';

    const dragHandle = document.createElement('div');
    dragHandle.id = 'yt-sticky-drag-handle';
    dragHandle.textContent = '⋮⋮ 드래그하여 이동 ⋮⋮';

    playerWrap = document.createElement('div');
    playerWrap.id = 'yt-sticky-player-wrap';

    floatingBox.appendChild(dragHandle);
    floatingBox.appendChild(playerWrap);

    makeDraggable(floatingBox, dragHandle);

    // 우측 하단 모서리 드래그로 크기 조절 시 사이즈 저장 및 내부 플레이어 리사이즈
    const resizeObserver = new ResizeObserver(() => {
      if (!isSticky || !floatingBox) return;
      customSize = {
        width: floatingBox.offsetWidth,
        height: floatingBox.offsetHeight
      };
      chrome.storage.local.set({ customSize });
      window.dispatchEvent(new Event('resize'));
    });
    resizeObserver.observe(floatingBox);
  }

  document.body.appendChild(floatingBox);

  // 저장된 위치/크기가 있으면 복원, 없으면 우측 하단 기본 배치
  if (customSize && customPos) {
    floatingBox.style.width = `${customSize.width}px`;
    floatingBox.style.height = `${customSize.height}px`;
    floatingBox.style.left = `${Math.min(customPos.left, window.innerWidth - 100)}px`;
    floatingBox.style.top = `${Math.min(customPos.top, window.innerHeight - 100)}px`;
  } else {
    applyDefaultPosition();
  }

  playerWrap.appendChild(moviePlayer);
  window.dispatchEvent(new Event('resize'));
}

function disableSticky() {
  if (!isSticky) return;
  isSticky = false;

  if (moviePlayer && originalParent && document.body.contains(originalParent)) {
    originalParent.appendChild(moviePlayer);
  }

  if (placeholder) {
    placeholder.classList.remove('active');
    placeholder.remove();
  }

  if (floatingBox) {
    floatingBox.remove();
  }

  moviePlayer = null;
  originalParent = null;

  window.dispatchEvent(new Event('resize'));
}

window.addEventListener('yt-navigate-start', () => {
  if (isSticky) disableSticky();
});

requestAnimationFrame(updateStickyLoop);