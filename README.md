A Chrome extension that keeps the YouTube video floating, draggable, and resizable while scrolling through comments.

# YouTube Sticky Player

유튜브 시청 중 댓글이나 추천 영상을 보기 위해 스크롤을 내릴 때, 영상 플레이어가 화면 위에 떠 있도록 고정해 주는 크롬 확장프로그램입니다.

A lightweight Chrome Extension (Manifest V3) that detaches and floats the YouTube video player when scrolling down to read comments, complete with drag-and-drop positioning, resizing, and per-mode toggles.

---

## 주요 기능 (Features)

* **스크롤 시 자동 플로팅 (Auto-Floating on Scroll):** 댓글창 영역으로 스크롤을 내리면 영상이 화면 우측 하단(기본값)에 자동으로 고정되며, 다시 위로 올리면 원래 위치로 자연스럽게 복귀합니다.
* **자유로운 위치 이동 및 크기 조절 (Draggable & Resizable):**
  * 플로팅 창 상단의 드래그 바(`⋮⋮ 드래그하여 이동 ⋮⋮`)를 마우스로 끌어 화면 원하는 곳 어디든 배치할 수 있습니다.
  * 우측 하단 모서리를 드래그하여 플레이어 크기를 자유롭게 조절할 수 있습니다.
  * 변경한 위치와 크기는 브라우저(`chrome.storage`)에 자동 저장되어 다음 시청 시에도 유지됩니다.
* **시청 모드별 개별 ON/OFF (Per-Mode Toggles):** 확장프로그램 아이콘 클릭 시 열리는 팝업 메뉴에서 **일반 보기 / 영화관 모드 / 전체화면 모드** 각각의 활성화 여부를 개별적으로 켜고 끌 수 있습니다.
* **끊김 없는 DOM 재할당 (Seamless Reparenting):** 유튜브 상위 컨테이너의 CSS 간섭(`transform`, `overflow`)을 우회하기 위해 재생 중인 `#movie_player` 노드를 최상위 루트(`document.body`)로 직접 이동시켜 영상 끊김이나 버퍼링 없이 작동합니다.

---

## 설치 방법 (Installation)

이 프로젝트는 크롬 웹 스토어 등록 전 로컬 개발자 모드로 바로 설치하여 사용할 수 있습니다.

1. 이 레포지토리를 클론하거나 우측 상단 **`<> Code` → `Download ZIP`**을 눌러 다운로드하고 압축을 해제합니다.
   ```bash
   git clone [https://github.com/Horang-21a/youtube-sticky-player.git](https://github.com/Horang-21a/youtube-sticky-player.git)
