let isSticky = false;
let placeholder = null;
let floatingBox = null;
let playerWrap = null;
let originalParent = null;
let moviePlayer = null;
let wasDragged = false; // 드래그 직후 오작동 클릭(일시정지) 방지 플래그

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
  const defaultW = 420;
  const defaultH = 236; // 순수 16:9 비율
  floatingBox.style.width = `${defaultW}px`;
  floatingBox.style.height = `${defaultH}px`;
  floatingBox.style.left = `${Math.max(10, window.innerWidth - defaultW - 24)}px`;
  floatingBox.style.top = `${Math.max(64, window.innerHeight - defaultH - 24)}px`;
}

// 영상 화면 자체를 눌러 드래그 이동 (클릭 일시정지와 구분)
function setupDirectDrag(box, area) {
  let isPointerDown = false;
  let isDragging = false;
  let startX, startY, initialLeft, initialTop;

  area.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // 좌클릭만 허용
    // 리사이즈 핸들이나 하단 컨트롤바/프로그레스바 클릭 시에는 드래그 시작 안 함
    if (e.target.classList.contains('yt-sticky-resizer') ||
        e.target.closest('.ytp-chrome-bottom') ||
        e.target.closest('.ytp-cued-thumbnail-overlay')) {
      return;
    }

    isPointerDown = true;
    isDragging = false;
    wasDragged = false;
    startX = e.clientX;
    startY = e.clientY;
    const rect = box.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isPointerDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    // 5px 이상 움직여야 드래그로 인식 (단순 클릭과 구분)
    if (!isDragging && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      isDragging = true;
      wasDragged = true;
      box.classList.add('is-dragging');
    }

    if (isDragging) {
      const maxLeft = window.innerWidth - box.offsetWidth;
      const maxTop = window.innerHeight - box.offsetHeight;
      const newLeft = Math.min(Math.max(0, initialLeft + dx), Math.max(0, maxLeft));
      const newTop = Math.min(Math.max(0, initialTop + dy), Math.max(0, maxTop));

      box.style.left = `${newLeft}px`;
      box.style.top = `${newTop}px`;
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isPointerDown) return;
    isPointerDown = false;

    if (isDragging) {
      isDragging = false;
      box.classList.remove('is-dragging');
      customPos = {
        left: parseInt(box.style.left, 10),
        top: parseInt(box.style.top, 10)
      };
      chrome.storage.local.set({ customPos });
    }
  });

  // 드래그를 마치고 마우스를 뗄 때 발생하는 click 이벤트를 가로채서 영상이 멈추지 않게 보호
  area.addEventListener('click', (e) => {
    if (wasDragged) {
      e.stopPropagation();
      e.preventDefault();
      wasDragged = false;
    }
  }, true);
}

// 8방향(상·하·좌·우 + 4개 모서리) 커스텀 리사이즈 설정
function setup8WayResize(box) {
  const directions = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const minW = 260;
  const minH = 146;

  directions.forEach((dir) => {
    const resizer = document.createElement('div');
    resizer.className = `yt-sticky-resizer ${dir}`;
    box.appendChild(resizer);

    resizer.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      const rect = box.getBoundingClientRect();
      const startW = rect.width;
      const startH = rect.height;
      const startLeft = rect.left;
      const startTop = rect.top;

      function onMouseMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        let newW = startW;
        let newH = startH;
        let newLeft = startLeft;
        let newTop = startTop;

        if (dir.includes('e')) {
          newW = Math.max(minW, Math.min(startW + dx, window.innerWidth - startLeft));
        }
        if (dir.includes('s')) {
          newH = Math.max(minH, Math.min(startH + dy, window.innerHeight - startTop));
        }
        if (dir.includes('w')) {
          const possibleW = startW - dx;
          if (possibleW >= minW && startLeft + dx >= 0) {
            newW = possibleW;
            newLeft = startLeft + dx;
          }
        }
        if (dir.includes('n')) {
          const possibleH = startH - dy;
          if (possibleH >= minH && startTop + dy >= 0) {
            newH = possibleH;
            newTop = startTop + dy;
          }
        }

        box.style.width = `${newW}px`;
        box.style.height = `${newH}px`;
        box.style.left = `${newLeft}px`;
        box.style.top = `${newTop}px`;
        window.dispatchEvent(new Event('resize'));
      }

      function onMouseUp() {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);

        customSize = { width: box.offsetWidth, height: box.offsetHeight };
        customPos = { left: parseInt(box.style.left, 10), top: parseInt(box.style.top, 10) };
        chrome.storage.local.set({ customSize, customPos });
      }

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });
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

    playerWrap = document.createElement('div');
    playerWrap.id = 'yt-sticky-player-wrap';

    floatingBox.appendChild(playerWrap);

    setupDirectDrag(floatingBox, playerWrap);
    setup8WayResize(floatingBox);
  }

  document.body.appendChild(floatingBox);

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

// 플로팅 상태에서 스페이스바 재생/일시정지 지원
window.addEventListener('keydown', (e) => {
  if (!isSticky || e.code !== 'Space') return;

  // 댓글 작성창, 검색창 등 텍스트 입력 중일 때는 스페이스바 정상 입력 허용
  const activeTag = document.activeElement?.tagName.toLowerCase();
  const isEditable = document.activeElement?.isContentEditable;
  if (activeTag === 'input' || activeTag === 'textarea' || isEditable) {
    return;
  }

  // 플레이어 자체에 이미 포커스가 있다면 유튜브 기본 스페이스바 동작에 맡김 (중복 토글 방지)
  if (floatingBox && floatingBox.contains(document.activeElement)) {
    return;
  }

  const video = floatingBox?.querySelector('video');
  if (video) {
    e.preventDefault(); // 페이지가 아래로 스크롤되는 기본 동작 차단
    e.stopPropagation();
    if (video.paused) {
      video.play();
    } else {
      video.pause();
    }
  }
}, true);

window.addEventListener('yt-navigate-start', () => {
  if (isSticky) disableSticky();
});

requestAnimationFrame(updateStickyLoop);