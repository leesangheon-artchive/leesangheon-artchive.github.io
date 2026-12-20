/* ==========================================================================
   ar't'cade (게임 페이지 전용 파일)
   - 사이드바 하단 검은 반원 & 물결 차오름 인터랙션
   - 전체 화면 검은색 전환 및 홈페이지 복귀 모션 + 브라우저 탭 제목 전환
   - 조작 키 기호(Space, ←, →, ↑, ↓) 인터랙션
   - 공용 게임 실행 상태 관리 (모든 게임 실행 중 화살표/스페이스 스크롤 차단)
   - 공용 버튼 눌림 인터랙션 & 게임 중 버튼 클릭 시 자연스러운 즉시 종료
   - 화면 색 반전 시 캔버스 내부 색상 실시간 완벽 동기화
   - 1번째 게임 (세모-네모 슈팅 게임, 개별 적 무작위 탄속)
   - 2번째 게임 (오각형~다각형 회전 타이밍 게임, 삼각형~칠각형 5종 + 레벨별 패턴)
   - 3번째 게임 (원 버튼 한국 당구 4구 게임, 현실 탄성 물리 + 턴별 AI 난이도 상승)
   - 우측 고정 ★ 버튼 & 게임별 1~10등 점수 보드 페이지 (구글 스프레드시트 연동 구조)
   ========================================================================== */
(function () {
    const app = window.PortfolioApp;
    if (!app || !app.sidebar) return;

    const sidebar = app.sidebar;
    const ARCHIVE_TITLE = document.title || "leesangheon ar't'chive";
    const ARTCADE_TITLE = "leesangheon ar't'cade";
    const HEADER_LOGO_URL = 'https://d2w9rnfcy7mm78.cloudfront.net/54278954/original_06a9ecea13ad2ceaa67c3e074ddd145b.png?1797162607?bc=0';

    // === 구글 스프레드시트(Apps Script 웹 앱) 연동 주소 ===
    // 아래 따옴표 안에 Google Apps Script 웹 앱 URL을 붙여넣으면 실시간 연동됩니다.
    // 비워두면 브라우저 localStorage에 임시 저장되어 연동 전에도 테스트할 수 있습니다.
    const SCOREBOARD_API_URL = 'https://script.google.com/macros/s/AKfycbyay5Qrh0m0MG5mFrwTlnShjl0raiB_a5j3__YAoWdils9-rPGC92ti-R6iTZxUT8TG/exec';
    const SCOREBOARD_LOCAL_KEY = 'artcadeLocalScoreboard_v1';
    const SCOREBOARD_MAX_ROWS = 10;
    const SCOREBOARD_GAMES = [
        { id: 'game1', label: 'game 1', shape: 'triangle' },
        { id: 'game2', label: 'game 2', shape: 'pentagon' },
        { id: 'game3', label: 'game 3', shape: 'circle' }
    ];

    // 1. ar't'cade 전용 스타일 주입
    const styleEl = document.createElement('style');
    styleEl.textContent = `
        :root {
            /* 강한 후반 감속(Expo-Out 계열) 모션 커브 */
            --ease-out-heavy: cubic-bezier(0.10, 0.94, 0.06, 1);
            --ease-out-exit: cubic-bezier(0.06, 0.92, 0.04, 1);
            --ease-out-text: cubic-bezier(0.12, 0.92, 0.06, 1);
            --ease-invert: cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* === 하단 검은 반원 & 물결 차오름 인터랙션 캔버스 === */
        .arcade-wave-canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            z-index: 20;
            pointer-events: none;
            display: block;
        }

        /* 검은색으로 채워진 후 중앙에 나타나는 ar't'cade 텍스트 오버레이 */
        .arcade-overlay {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 24;
            pointer-events: none;
            user-select: none;
        }
        .arcade-label {
            color: #fff;
            font-size: 24px;
            font-weight: 500;
            letter-spacing: 0.5px;
            opacity: 0;
            transition: opacity 0.45s var(--ease-out-text);
        }
        .sidebar.arcade-filled .arcade-label {
            opacity: 1;
            transition: opacity 1.1s var(--ease-out-text);
        }
        .sidebar.arcade-entering .arcade-label {
            opacity: 0;
            transition: opacity 0.75s var(--ease-out-text);
        }

        /* === ar't'cade 전체 화면 검은색 게임 페이지 === */
        /* 복귀(퇴장) 시 2.5초 동안 초반 빠르게 열리다 후반에 크게 감속 */
        .arcade-screen {
            --tri-size: 28px;
            position: fixed;
            inset: 0;
            background-color: #000;
            color: #fff;
            z-index: 1000; /* Back Button과 GNB바를 포함해 화면 전체를 덮음 (커스텀 포인터 99999 아래) */
            overflow: hidden;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition:
                opacity 2.5s var(--ease-out-exit),
                visibility 0s linear 2.5s,
                background-color 1.25s var(--ease-invert),
                color 1.25s var(--ease-invert);
        }
        /* 진입(암전) 시 1.55초 동안 강한 후반 감속으로 암전 */
        .arcade-screen.active {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
            transition:
                opacity 1.55s var(--ease-out-heavy),
                visibility 0s linear 0s,
                background-color 1.25s var(--ease-invert),
                color 1.25s var(--ease-invert);
        }
        /* 오각형 버튼 완전 노출 시 전체 화면 색 반전 (검은 배경 -> 흰 배경, 흰 요소 -> 검은 요소) */
        .arcade-screen.inverted {
            background-color: #fff;
            color: #000;
        }
        .arcade-screen.instant,
        .arcade-screen.instant * {
            transition: none !important;
        }

        /* ar't'cade 내부 버튼·스크롤·캔버스 영역의 브라우저 기본 포커스 테두리 완전 제거 */
        .arcade-screen button,
        .arcade-screen button:focus,
        .arcade-screen button:focus-visible,
        .arcade-screen button:active,
        .arcade-scroll,
        .arcade-scroll:focus,
        .arcade-scroll:focus-visible,
        .arcade-game-canvas,
        .arcade-game-canvas:focus,
        .arcade-game-canvas:focus-visible,
        .arcade-game2-canvas,
        .arcade-game2-canvas:focus,
        .arcade-game2-canvas:focus-visible,
        .arcade-game3-canvas,
        .arcade-game3-canvas:focus,
        .arcade-game3-canvas:focus-visible {
            outline: none !important;
            box-shadow: none !important;
            -webkit-tap-highlight-color: transparent;
        }

        /* 원래 GNB바(250px) 정중앙 위치에 고정되는 이미지 HEADER 버튼 (스크롤해도 제자리 유지) */
        .arcade-header-btn {
            position: absolute;
            left: 125px;
            top: 50%;
            transform: translate(-50%, -50%);
            background: none;
            border: none;
            padding: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            user-select: none;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.9s var(--ease-out-exit);
            z-index: 25;
        }
        .arcade-screen.revealed .arcade-header-btn {
            opacity: 1;
            pointer-events: auto;
            transition: opacity 1.65s var(--ease-out-text);
        }
        .arcade-header-logo {
            display: block;
            width: auto;
            height: auto;
            max-width: 372px;
            max-height: 156px;
            object-fit: contain;
            user-select: none;
            -webkit-user-drag: none;
            filter: invert(1);
            transition: filter 1.25s var(--ease-invert);
        }
        .arcade-screen.inverted .arcade-header-logo {
            filter: invert(0);
        }

        /* HEADER 반대편(화면 우측 정중앙)에 고정되는 ★ 점수 보드 버튼 (게임 시작 버튼과 동일 크기·눌림 모션) */
        .arcade-star-btn {
            position: absolute;
            right: 125px;
            top: 50%;
            transform: translate(50%, -50%);
            width: calc(var(--tri-size) * 1.12);
            height: calc(var(--tri-size) * 1.12);
            padding: 0;
            background: none;
            border: none;
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            user-select: none;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.9s var(--ease-out-exit), color 1.25s var(--ease-invert);
            z-index: 25;
        }
        .arcade-screen.revealed .arcade-star-btn {
            opacity: 1;
            pointer-events: auto;
            transition: opacity 1.65s var(--ease-out-text), color 1.25s var(--ease-invert);
        }
        .arcade-screen.inverted .arcade-star-btn {
            color: #000;
        }
        .arcade-star-inner {
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            will-change: transform;
        }
        .arcade-star-svg {
            width: 100%;
            height: 100%;
            display: block;
        }

        /* ar't'cade 게임 플레이 스크롤 영역 (HEADER·★ 버튼과 분리되어 독립 스크롤) */
        .arcade-scroll {
            position: absolute;
            inset: 0;
            overflow-y: hidden;
            overflow-x: hidden;
            z-index: 10;
            opacity: 1;
            transform: translateY(0);
            transition:
                opacity 0.72s var(--ease-out-heavy) 0.16s,
                transform 0.78s var(--ease-out-heavy) 0.16s;
            scrollbar-width: thin;
            scrollbar-color: #333 #000;
        }
        .arcade-screen.revealed .arcade-scroll {
            overflow-y: auto;
        }
        .arcade-screen.scoreboard-open .arcade-scroll {
            opacity: 0;
            transform: translateY(-12px);
            pointer-events: none;
            overflow-y: hidden;
            transition:
                opacity 0.52s var(--ease-out-heavy) 0s,
                transform 0.58s var(--ease-out-heavy) 0s;
        }

        /* === ar't'cade 점수 보드 페이지 (모던 에디토리얼 레이아웃, HEADER·★ 버튼 미침범) === */
        .arcade-scoreboard {
            position: absolute;
            inset: 0;
            z-index: 15;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 56px 220px;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transform: translateY(14px);
            transition:
                opacity 0.52s var(--ease-out-heavy) 0s,
                transform 0.58s var(--ease-out-heavy) 0s,
                visibility 0s linear 0.58s;
            scrollbar-width: thin;
            scrollbar-color: #333 #000;
        }
        .arcade-screen.inverted .arcade-scoreboard {
            scrollbar-color: #ccc #fff;
        }
        .arcade-scoreboard::-webkit-scrollbar {
            width: 6px;
        }
        .arcade-scoreboard::-webkit-scrollbar-track {
            background: transparent;
        }
        .arcade-scoreboard::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.22);
        }
        .arcade-screen.inverted .arcade-scoreboard::-webkit-scrollbar-thumb {
            background: rgba(0, 0, 0, 0.22);
        }
        .arcade-screen.scoreboard-open .arcade-scoreboard {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
            transform: translateY(0);
            transition:
                opacity 0.82s var(--ease-out-heavy) 0.2s,
                transform 0.88s var(--ease-out-heavy) 0.2s,
                visibility 0s linear 0s;
        }
        .arcade-sb-inner {
            width: min(540px, 100%);
            margin: auto 0;
            color: inherit;
        }
        .arcade-sb-tabs {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 42px;
            margin-bottom: 44px;
        }
        .arcade-sb-tab {
            position: relative;
            background: none;
            border: none;
            padding: 6px 10px 14px 10px;
            color: inherit;
            cursor: pointer;
            user-select: none;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0.24;
            transition: opacity 0.45s var(--ease-out-text), transform 0.38s var(--ease-out-heavy);
        }
        .arcade-sb-tab:hover {
            opacity: 0.62;
        }
        .arcade-sb-tab.active {
            opacity: 1;
        }
        .arcade-sb-tab:active {
            transform: scale(0.86);
        }
        .arcade-sb-tab::after {
            content: '';
            position: absolute;
            left: 50%;
            bottom: 0;
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background-color: currentColor;
            transform: translateX(-50%) scale(0);
            opacity: 0;
            transition: transform 0.45s var(--ease-out-heavy), opacity 0.35s ease;
        }
        .arcade-sb-tab.active::after {
            transform: translateX(-50%) scale(1);
            opacity: 1;
        }
        .arcade-sb-tab-svg {
            width: calc(var(--tri-size) * 0.8);
            height: calc(var(--tri-size) * 0.8);
            display: block;
        }
        .arcade-sb-table {
            width: 100%;
            display: flex;
            flex-direction: column;
            gap: 4px;
            font-variant-numeric: tabular-nums;
            transition: opacity 0.26s ease;
        }
        .arcade-sb-table.is-switching {
            opacity: 0.14;
        }
        .arcade-sb-row {
            position: relative;
            display: grid;
            grid-template-columns: 44px minmax(0, 1fr) auto;
            align-items: baseline;
            gap: 18px;
            padding: 11px 18px;
            letter-spacing: 0.25px;
            transition: transform 0.42s var(--ease-out-heavy), opacity 0.38s ease;
            animation: arcadeSbRowIn 0.62s var(--ease-out-heavy) both;
            animation-delay: calc(var(--row-idx, 0) * 28ms);
        }
        /* 미세 호버 배경 (currentColor 기반으로 흑/백 반전 완벽 동기화) */
        .arcade-sb-row::before {
            content: '';
            position: absolute;
            inset: 0;
            background-color: currentColor;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.32s ease;
        }
        .arcade-sb-row:not(.is-empty):hover::before {
            opacity: 0.045;
        }
        .arcade-sb-row:not(.is-empty):hover .arcade-sb-col-name {
            transform: translateX(3px);
        }
        /* 행 하단의 아주 옅은 구분선 (1위 카드와 마지막 행 제외) */
        .arcade-sb-row:not(.is-top1):not(:last-child)::after {
            content: '';
            position: absolute;
            left: 18px;
            right: 18px;
            bottom: 0;
            height: 1px;
            background-color: currentColor;
            opacity: 0.08;
            pointer-events: none;
        }

        /* 1위 하이라이트: 절제된 헤어라인 프레임 + 여유로운 타이포그래피 위계 */
        .arcade-sb-row.is-top1:not(.is-empty) {
            padding: 18px 20px;
            margin-bottom: 12px;
        }
        .arcade-sb-row.is-top1:not(.is-empty)::after {
            content: '';
            position: absolute;
            inset: 0;
            border: 1px solid currentColor;
            opacity: 0.28;
            pointer-events: none;
            transition: opacity 0.35s ease;
        }
        .arcade-sb-row.is-top1:not(.is-empty):hover::after {
            opacity: 0.52;
        }
        .arcade-sb-row.is-top1:not(.is-empty) .arcade-sb-col-rank {
            font-size: 13px;
            opacity: 0.9;
        }
        .arcade-sb-row.is-top1:not(.is-empty) .arcade-sb-col-name {
            font-size: 17px;
            font-weight: 600;
        }
        .arcade-sb-row.is-top1:not(.is-empty) .arcade-sb-col-score {
            font-size: 19px;
            font-weight: 600;
        }

        /* 빈 순위 행: 시각적 노이즈를 최소화한 여백 표현 */
        .arcade-sb-row.is-empty {
            padding: 9px 18px;
            opacity: 0.24;
        }
        .arcade-sb-row.is-empty .arcade-sb-col-rank {
            opacity: 0.72;
        }
        .arcade-sb-row.is-empty .arcade-sb-empty-line {
            height: 1px;
            width: 16px;
            background-color: currentColor;
            opacity: 0.45;
            align-self: center;
        }
        .arcade-sb-row.is-empty .arcade-sb-col-score {
            font-size: 12px;
            opacity: 0.55;
        }

        .arcade-sb-col-rank {
            text-align: left;
            font-size: 12px;
            font-style: italic;
            letter-spacing: 0.6px;
            opacity: 0.48;
            user-select: none;
        }
        .arcade-sb-main {
            min-width: 0;
            display: flex;
            align-items: baseline;
            gap: 12px;
        }
        .arcade-sb-col-name {
            font-size: 15px;
            font-weight: 400;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            transition: transform 0.38s var(--ease-out-heavy);
        }
        .arcade-sb-col-date {
            flex-shrink: 0;
            font-size: 11.5px;
            letter-spacing: 0.4px;
            opacity: 0.44;
        }
        .arcade-sb-col-score {
            text-align: right;
            font-size: 15px;
            font-weight: 500;
            letter-spacing: 0.5px;
            white-space: nowrap;
        }
        @keyframes arcadeSbRowIn {
            0% {
                opacity: 0;
                transform: translateY(8px);
            }
            100% {
                opacity: 1;
                transform: translateY(0);
            }
        }
        .arcade-screen.inverted .arcade-scroll {
            scrollbar-color: #ccc #fff;
        }
        .arcade-scroll::-webkit-scrollbar {
            width: 6px;
        }
        .arcade-scroll::-webkit-scrollbar-track {
            background: #000;
            transition: background-color 1.25s var(--ease-invert);
        }
        .arcade-scroll::-webkit-scrollbar-thumb {
            background: #333;
            transition: background-color 1.25s var(--ease-invert);
        }
        .arcade-screen.inverted .arcade-scroll::-webkit-scrollbar-track {
            background: #fff;
        }
        .arcade-screen.inverted .arcade-scroll::-webkit-scrollbar-thumb {
            background: #ccc;
        }

        /* 1화면: 중앙 ar't'cade 타이틀 영역 */
        .arcade-hero {
            height: 100vh;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }
        .arcade-center-title {
            color: #fff;
            font-size: 32px;
            font-weight: 500;
            letter-spacing: 0.5px;
            user-select: none;
            opacity: 0;
            transition: opacity 0.9s var(--ease-out-exit), color 1.25s var(--ease-invert);
        }
        .arcade-screen.revealed .arcade-center-title {
            opacity: 1;
            transition: opacity 1.65s var(--ease-out-text), color 1.25s var(--ease-invert);
        }
        .arcade-screen.inverted .arcade-center-title {
            color: #000;
        }

        /* 1.5화면: ar't'cade와 세모 버튼 사이 간격 2배 확보 + 가로 키 기호(Space, ←, →, ↑, ↓) */
        .arcade-keys-section {
            height: 132vh;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }
        .arcade-keys-row {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: calc(var(--tri-size) * 1.45);
            opacity: 0;
            transition: opacity 0.9s var(--ease-out-exit);
            user-select: none;
        }
        .arcade-screen.revealed .arcade-keys-row {
            opacity: 1;
            transition: opacity 1.65s var(--ease-out-text);
        }
        .arcade-key-item {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            height: var(--tri-size);
            width: var(--tri-size);
            color: #fff;
            opacity: 0.34;
            transform: scale(1);
            transition:
                opacity 0.55s var(--ease-out-text),
                transform 0.55s var(--ease-out-heavy),
                color 1.25s var(--ease-invert),
                filter 0.55s var(--ease-out-text);
            will-change: transform, opacity, filter;
        }
        .arcade-key-item[data-key="Space"] {
            width: calc(var(--tri-size) * 1.48);
        }
        .arcade-screen.inverted .arcade-key-item {
            color: #000;
        }
        .arcade-key-svg {
            width: 100%;
            height: 100%;
            display: block;
            overflow: visible;
        }

        /* 키 입력 시 감각적인 광학 깜빡임 + 미세 펄스 링 */
        .arcade-key-item::after {
            content: '';
            position: absolute;
            top: 50%;
            left: 50%;
            width: calc(var(--tri-size) * 1.35);
            height: calc(var(--tri-size) * 1.35);
            border: 1px solid currentColor;
            border-radius: 50%;
            transform: translate(-50%, -50%) scale(0.55);
            opacity: 0;
            pointer-events: none;
        }
        .arcade-key-item[data-key="Space"]::after {
            width: calc(var(--tri-size) * 1.85);
            height: calc(var(--tri-size) * 1.15);
            border-radius: 999px;
        }
        .arcade-key-item.is-held {
            opacity: 0.95;
            transform: scale(0.92);
        }
        .arcade-key-item.is-blinking {
            animation: arcadeKeyBlink 0.72s var(--ease-out-heavy) forwards;
        }
        .arcade-key-item.is-blinking::after {
            animation: arcadeKeyRipple 0.85s var(--ease-out-heavy) forwards;
        }

        @keyframes arcadeKeyBlink {
            0% {
                opacity: 1;
                transform: scale(0.84);
                filter: drop-shadow(0 0 10px currentColor);
            }
            16% {
                opacity: 0.14;
                transform: scale(0.98);
                filter: drop-shadow(0 0 2px currentColor);
            }
            34% {
                opacity: 1;
                transform: scale(1.09);
                filter: drop-shadow(0 0 12px currentColor);
            }
            56% {
                opacity: 0.62;
                transform: scale(1.02);
                filter: drop-shadow(0 0 5px currentColor);
            }
            100% {
                opacity: 0.34;
                transform: scale(1);
                filter: drop-shadow(0 0 0 transparent);
            }
        }
        @keyframes arcadeKeyRipple {
            0% {
                opacity: 0.72;
                transform: translate(-50%, -50%) scale(0.62);
            }
            100% {
                opacity: 0;
                transform: translate(-50%, -50%) scale(1.95);
            }
        }

        /* 2화면(아래로 스크롤 시 노출): 화면 정중앙에 배치되는 1번째 게임 공간 (좌측 HEADER 버튼 미침범) */
        .arcade-game-section {
            min-height: 100vh;
            width: 100%;
            padding: 40px 0;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .arcade-game-box {
            /* 화면 정중앙 정렬 유지 + 양쪽 최소 220px 여백 확보로 HEADER(중심 125px)와 절대 겹치지 않음 */
            width: min(calc(100vw - 440px), calc((100vh - 80px) * 1.3636));
            min-width: 280px;
            aspect-ratio: 900 / 660;
            background-color: transparent;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.9s var(--ease-out-exit);
        }
        .arcade-screen.revealed .arcade-game-box {
            opacity: 1;
            transition: opacity 1.65s var(--ease-out-text);
        }
        /* filter: invert 대신 캔버스 내부가 .arcade-screen의 실시간 배경·전경색을 직접 그려 색 전환 속도 100% 일치 */
        .arcade-game-canvas {
            width: 100%;
            height: 100%;
            display: block;
            background-color: transparent;
        }

        /* 3화면(1번째 게임에서 더 아래로 스크롤 시 노출): 2번째 게임 오각형 버튼 및 타이밍 게임 영역 */
        .arcade-game2-section {
            min-height: 100vh;
            width: 100%;
            margin-top: 90vh;
            padding: 40px 0;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }
        .arcade-game2-box {
            /* 첫번째 게임 박스보다 살짝 작은 정사각형 스테이지 (HEADER 버튼 미침범) */
            width: min(calc(100vw - 460px), calc(100vh - 110px));
            min-width: 260px;
            aspect-ratio: 1 / 1;
            background-color: transparent;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.9s var(--ease-out-exit);
        }
        .arcade-screen.revealed .arcade-game2-box {
            opacity: 1;
            transition: opacity 1.65s var(--ease-out-text);
        }
        .arcade-game2-canvas {
            width: 100%;
            height: 100%;
            display: block;
            background-color: transparent;
        }
        /* 오각형 버튼 위치·크기 기준점 (색 반전 판정 및 간격 계산용 투명 앵커) */
        .arcade-pentagon-anchor {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            width: calc(var(--tri-size) * 1.18);
            height: calc(var(--tri-size) * 1.18);
            pointer-events: none;
        }

        /* 4화면(2번째 게임에서 더 아래로 스크롤 시 노출): 3번째 게임 원 버튼 및 당구 4구 영역 */
        .arcade-game3-section {
            min-height: 100vh;
            width: 100%;
            margin-top: 90vh;
            padding: 40px 0;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }
        .arcade-game3-box {
            /* 원 버튼 크기를 세모·오각형 시작 버튼과 동일 비율(--tri-size)로 맞추고, 당구대와 모든 공도 같은 비율로 축소 */
            width: min(calc(var(--tri-size) * 30.228), calc(100vw - 440px), calc((100vh - 100px) * 2));
            min-width: 260px;
            aspect-ratio: 920 / 460;
            background-color: transparent;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.9s var(--ease-out-exit);
        }
        .arcade-screen.revealed .arcade-game3-box {
            opacity: 1;
            transition: opacity 1.65s var(--ease-out-text);
        }
        .arcade-game3-canvas {
            width: 100%;
            height: 100%;
            display: block;
            background-color: transparent;
        }

        /* === 게임 오버 시 상위 10등 이름 입력 선형 직사각형 칸 === */
        .arcade-name-entry {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%) scale(0.95);
            width: min(260px, 74%);
            height: 48px;
            border: 1.8px solid currentColor;
            background: transparent;
            color: inherit;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            pointer-events: none;
            z-index: 30;
            transition:
                opacity 0.85s var(--ease-out-heavy),
                transform 0.85s var(--ease-out-heavy),
                border-color 1.25s var(--ease-invert),
                color 1.25s var(--ease-invert);
        }
        .arcade-name-entry.visible {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
            pointer-events: auto;
        }
        .arcade-name-entry.closing {
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.97);
            pointer-events: none;
            transition:
                opacity 0.62s var(--ease-out-heavy),
                transform 0.62s var(--ease-out-heavy),
                border-color 1.25s var(--ease-invert),
                color 1.25s var(--ease-invert);
        }
        .arcade-name-entry.is-invalid {
            animation: arcadeNameShake 0.36s ease;
        }
        .arcade-name-input {
            width: 100%;
            height: 100%;
            border: none;
            outline: none !important;
            box-shadow: none !important;
            background: transparent;
            color: inherit;
            caret-color: currentColor;
            font-family: inherit;
            font-size: 16px;
            font-weight: 400;
            letter-spacing: 0.8px;
            text-align: center;
            padding: 0 14px;
            appearance: none;
            -webkit-appearance: none;
        }
        /* 입력 칸이 비어 있고 포커스가 잠시 빠져 있을 때도 깜빡이는 세로 직선 커서 유지 */
        .arcade-name-caret {
            position: absolute;
            left: 50%;
            top: 50%;
            width: 1.5px;
            height: 20px;
            background-color: currentColor;
            transform: translate(-50%, -50%);
            pointer-events: none;
            opacity: 0;
        }
        .arcade-name-entry.visible.show-fallback-caret .arcade-name-caret {
            animation: arcadeNameCaretBlink 1.05s steps(1, end) infinite;
        }
        @keyframes arcadeNameCaretBlink {
            0%, 50% { opacity: 1; }
            50.01%, 100% { opacity: 0; }
        }
        @keyframes arcadeNameShake {
            0%, 100% { transform: translate(-50%, -50%) translateX(0); }
            22% { transform: translate(-50%, -50%) translateX(-6px); }
            48% { transform: translate(-50%, -50%) translateX(5px); }
            74% { transform: translate(-50%, -50%) translateX(-3px); }
        }
    `;
    document.head.appendChild(styleEl);

    // 2. 사이드바 반원/물결 캔버스 및 오버레이 DOM 삽입
    const waveCanvas = document.createElement('canvas');
    waveCanvas.className = 'arcade-wave-canvas';
    waveCanvas.id = 'arcade-wave-canvas';
    waveCanvas.setAttribute('aria-hidden', 'true');

    const arcadeOverlay = document.createElement('div');
    arcadeOverlay.className = 'arcade-overlay';
    arcadeOverlay.id = 'arcade-overlay';
    arcadeOverlay.setAttribute('aria-hidden', 'true');
    arcadeOverlay.innerHTML = '<span class="arcade-label">ar\'t\'cade</span>';

    sidebar.appendChild(waveCanvas);
    sidebar.appendChild(arcadeOverlay);

    // 3. ar't'cade 전체 화면 게임 페이지 DOM 삽입
    const arcadeScreen = document.createElement('div');
    arcadeScreen.id = 'arcade-screen';
    arcadeScreen.className = 'arcade-screen';
    arcadeScreen.setAttribute('aria-hidden', 'true');
    arcadeScreen.innerHTML = `
        <button type="button" id="arcade-header-btn" class="arcade-header-btn" tabindex="-1" aria-label="홈으로 이동">
            <img class="arcade-header-logo" src="${HEADER_LOGO_URL}" alt="leesangheon ar't'chive" draggable="false">
        </button>
        <button type="button" id="arcade-star-btn" class="arcade-star-btn" tabindex="-1" aria-label="점수 보드">
            <span id="arcade-star-inner" class="arcade-star-inner">
                <svg class="arcade-star-svg" viewBox="0 0 100 100">
                    <polygon points="50.00,6.00 61.05,36.79 93.75,37.79 67.88,57.81 77.04,89.21 50.00,70.80 22.96,89.21 32.12,57.81 6.25,37.79 38.95,36.79" fill="currentColor"/>
                </svg>
            </span>
        </button>
        <div id="arcade-scoreboard" class="arcade-scoreboard" aria-hidden="true">
            <div class="arcade-sb-inner">
                <div id="arcade-sb-tabs" class="arcade-sb-tabs" role="tablist" aria-label="게임별 점수 보드"></div>
                <div id="arcade-sb-table" class="arcade-sb-table"></div>
            </div>
        </div>
        <div id="arcade-scroll" class="arcade-scroll">
            <section class="arcade-hero">
                <div id="arcade-center-title" class="arcade-center-title">ar't'cade</div>
            </section>
            <section class="arcade-keys-section" aria-label="게임 조작 키">
                <div id="arcade-keys-row" class="arcade-keys-row">
                    <div class="arcade-key-item" data-key="Space" aria-label="스페이스바">
                        <svg class="arcade-key-svg" viewBox="0 0 42 28" fill="none">
                            <path d="M4 11V19H38V11" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="miter"/>
                        </svg>
                    </div>
                    <div class="arcade-key-item" data-key="ArrowLeft" aria-label="왼쪽 화살표">
                        <svg class="arcade-key-svg" viewBox="0 0 28 28" fill="none">
                            <path d="M23 14H5.5M12.5 7L5.5 14L12.5 21" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="miter"/>
                        </svg>
                    </div>
                    <div class="arcade-key-item" data-key="ArrowRight" aria-label="오른쪽 화살표">
                        <svg class="arcade-key-svg" viewBox="0 0 28 28" fill="none">
                            <path d="M5 14H22.5M15.5 7L22.5 14L15.5 21" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="miter"/>
                        </svg>
                    </div>
                    <div class="arcade-key-item" data-key="ArrowUp" aria-label="위쪽 화살표">
                        <svg class="arcade-key-svg" viewBox="0 0 28 28" fill="none">
                            <path d="M14 23V5.5M7 12.5L14 5.5L21 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="miter"/>
                        </svg>
                    </div>
                    <div class="arcade-key-item" data-key="ArrowDown" aria-label="아래쪽 화살표">
                        <svg class="arcade-key-svg" viewBox="0 0 28 28" fill="none">
                            <path d="M14 5V22.5M7 15.5L14 22.5L21 15.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="miter"/>
                        </svg>
                    </div>
                </div>
            </section>
            <section id="arcade-game-section" class="arcade-game-section">
                <div id="arcade-game-box" class="arcade-game-box">
                    <canvas id="arcade-game-canvas" class="arcade-game-canvas"></canvas>
                </div>
            </section>
            <section id="arcade-game2-section" class="arcade-game2-section">
                <div id="arcade-game2-box" class="arcade-game2-box">
                    <canvas id="arcade-game2-canvas" class="arcade-game2-canvas"></canvas>
                    <div id="arcade-pentagon-anchor" class="arcade-pentagon-anchor" aria-hidden="true"></div>
                </div>
            </section>
            <section id="arcade-game3-section" class="arcade-game3-section">
                <div id="arcade-game3-box" class="arcade-game3-box">
                    <canvas id="arcade-game3-canvas" class="arcade-game3-canvas"></canvas>
                </div>
            </section>
        </div>
    `;
    document.body.appendChild(arcadeScreen);

    const waveCtx = waveCanvas.getContext('2d');
    const arcadeScroll = document.getElementById('arcade-scroll');
    const arcadeHeaderBtn = document.getElementById('arcade-header-btn');
    const arcadeStarBtn = document.getElementById('arcade-star-btn');
    const arcadeStarInner = document.getElementById('arcade-star-inner');
    const arcadeScoreboard = document.getElementById('arcade-scoreboard');
    const arcadeSbTabs = document.getElementById('arcade-sb-tabs');
    const arcadeSbTable = document.getElementById('arcade-sb-table');
    const arcadeKeysRow = document.getElementById('arcade-keys-row');
    const keyItemMap = {
        Space: arcadeKeysRow.querySelector('[data-key="Space"]'),
        ArrowLeft: arcadeKeysRow.querySelector('[data-key="ArrowLeft"]'),
        ArrowRight: arcadeKeysRow.querySelector('[data-key="ArrowRight"]'),
        ArrowUp: arcadeKeysRow.querySelector('[data-key="ArrowUp"]'),
        ArrowDown: arcadeKeysRow.querySelector('[data-key="ArrowDown"]')
    };
    const keyBlinkTimers = {};
    const gameSection = document.getElementById('arcade-game-section');
    const game2Section = document.getElementById('arcade-game2-section');
    const gameBox = document.getElementById('arcade-game-box');
    const gameCanvas = document.getElementById('arcade-game-canvas');
    const gameCtx = gameCanvas.getContext('2d');
    const game2Box = document.getElementById('arcade-game2-box');
    const game2Canvas = document.getElementById('arcade-game2-canvas');
    const game2Ctx = game2Canvas.getContext('2d');
    const pentagonAnchor = document.getElementById('arcade-pentagon-anchor');
    const game3Section = document.getElementById('arcade-game3-section');
    const game3Box = document.getElementById('arcade-game3-box');
    const game3Canvas = document.getElementById('arcade-game3-canvas');
    const game3Ctx = game3Canvas.getContext('2d');

    // HEADER·★ 버튼 클릭/키 입력 시 포커스 테두리 완전 차단
    [arcadeHeaderBtn, arcadeStarBtn].forEach((btn) => {
        btn.addEventListener('mousedown', (e) => e.preventDefault());
        btn.addEventListener('focus', () => btn.blur());
    });

    // ============================================================
    // === 공용 게임 실행 상태 관리 & 실시간 배경/전경색 동기화 ===
    // ============================================================
    const activeGames = new Set();
    let themeBg = 'rgb(0, 0, 0)';
    let themeFg = 'rgb(255, 255, 255)';

    function syncThemeColors() {
        const cs = getComputedStyle(arcadeScreen);
        if (cs.backgroundColor) themeBg = cs.backgroundColor;
        if (cs.color) themeFg = cs.color;
    }

    function setGameRunning(gameId, running) {
        if (!gameId) return;
        if (running) {
            activeGames.add(gameId);
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
        } else {
            activeGames.delete(gameId);
        }
    }

    function clearAllRunningGames() {
        activeGames.clear();
    }

    function isAnyGameRunning() {
        return activeGames.size > 0;
    }

    // === 공용 버튼 눌림 스프링 인터랙션 헬퍼 (모든 게임 버튼 통일) ===
    function createButtonPressState() {
        return {
            held: false,
            scale: 1,
            pulseTimer: 0
        };
    }

    function triggerButtonPressPulse(btnState) {
        btnState.pulseTimer = 0.22;
    }

    function updateButtonPressState(btnState, dt) {
        if (btnState.pulseTimer > 0) {
            btnState.pulseTimer = Math.max(0, btnState.pulseTimer - dt);
        }
        // 눌려있거나 클릭 직후 펄스 구간에서는 0.84로 쫀득하게 눌림 -> 미세 탄성 복귀
        let targetScale = 1;
        if (btnState.held) {
            targetScale = 0.84;
        } else if (btnState.pulseTimer > 0.11) {
            targetScale = 0.84;
        } else if (btnState.pulseTimer > 0) {
            targetScale = 1.03;
        }
        const speed = targetScale < btnState.scale ? 24 : 14;
        btnState.scale += (targetScale - btnState.scale) * Math.min(1, dt * speed);
        if (Math.abs(btnState.scale - 1) < 0.001 && targetScale === 1) {
            btnState.scale = 1;
        }
    }

    // === Cubic-Bezier 이징 생성기 ===
    function makeCubicBezier(x1, y1, x2, y2) {
        function sampleX(u) {
            const inv = 1 - u;
            return 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
        }
        function sampleY(u) {
            const inv = 1 - u;
            return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
        }
        return function (t) {
            if (t <= 0) return 0;
            if (t >= 1) return 1;
            let lo = 0, hi = 1, u = t;
            for (let i = 0; i < 16; i++) {
                u = (lo + hi) * 0.5;
                if (sampleX(u) < t) lo = u;
                else hi = u;
            }
            return sampleY(u);
        };
    }

    const fillEase = makeCubicBezier(0.12, 0.92, 0.06, 1.0);
    const drainEase = makeCubicBezier(0.12, 0.92, 0.06, 1.0);
    const gentleMoveEase = makeCubicBezier(0.32, 0.0, 0.20, 1.0);
    // 두번째 게임 전용: 느리게 출발해 후반에 빠르게 착 붙는 쫀득한 가속 커브
    const g2SnapInEase = makeCubicBezier(0.64, 0.0, 0.86, 0.18);
    const g2ScaleEase = makeCubicBezier(0.58, 0.0, 0.84, 0.22);

    // ============================================================
    // === 조작 키 기호 깜빡임, 오각형 색 반전 & 점수 보드 관리 ===
    // ============================================================
    let isPentagonInverted = false;
    let isScoreboardOpen = false;
    let isScreenInverted = false;
    let currentScoreboardGameId = SCOREBOARD_GAMES[0].id;
    const scoreboardCache = {};
    const starBtnPress = createButtonPressState();
    let sbSwitchTimer = null;

    function isKeyRowInViewport() {
        if (
            app.getCurrentRoute() !== 'arcade' ||
            !arcadeScreen.classList.contains('revealed') ||
            isScoreboardOpen
        ) {
            return false;
        }
        const rect = arcadeKeysRow.getBoundingClientRect();
        return rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    }

    function normalizeKeyName(e) {
        if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') return 'Space';
        if (e.code === 'ArrowLeft' || e.key === 'ArrowLeft' || e.key === 'Left') return 'ArrowLeft';
        if (e.code === 'ArrowRight' || e.key === 'ArrowRight' || e.key === 'Right') return 'ArrowRight';
        if (e.code === 'ArrowUp' || e.key === 'ArrowUp' || e.key === 'Up') return 'ArrowUp';
        if (e.code === 'ArrowDown' || e.key === 'ArrowDown' || e.key === 'Down') return 'ArrowDown';
        return null;
    }

    function triggerKeyBlink(keyName) {
        const el = keyItemMap[keyName];
        if (!el) return;

        el.classList.add('is-held');
        el.classList.remove('is-blinking');
        void el.offsetWidth;
        el.classList.add('is-blinking');

        clearTimeout(keyBlinkTimers[keyName]);
        keyBlinkTimers[keyName] = setTimeout(() => {
            el.classList.remove('is-blinking');
        }, 760);
    }

    function releaseKeyVisual(keyName) {
        const el = keyItemMap[keyName];
        if (el) el.classList.remove('is-held');
    }

    function clearAllKeyVisuals() {
        Object.keys(keyItemMap).forEach((k) => {
            clearTimeout(keyBlinkTimers[k]);
            if (keyItemMap[k]) {
                keyItemMap[k].classList.remove('is-held', 'is-blinking');
            }
        });
    }

    function applyScreenInversion() {
        // 점수 보드 진입 시 현재 화면 색상을 기준으로 전체 반전, 복귀 시 원래 색상으로 복원
        const nextInverted = isScoreboardOpen ? !isPentagonInverted : isPentagonInverted;
        if (isScreenInverted === nextInverted) return;
        isScreenInverted = nextInverted;
        arcadeScreen.classList.toggle('inverted', nextInverted);
    }

    function setScreenInverted(nextState) {
        isPentagonInverted = !!nextState;
        applyScreenInversion();
    }

    function checkPentagonInversion() {
        if (
            app.getCurrentRoute() !== 'arcade' ||
            !arcadeScreen.classList.contains('revealed') ||
            isScoreboardOpen
        ) {
            return;
        }
        const rect = pentagonAnchor.getBoundingClientRect();
        const vh = window.innerHeight;
        if (rect.height <= 0 || vh <= 0) return;

        // 오각형 버튼이 화면 안에 완전히 등장하면 색 반전
        if (!isPentagonInverted && rect.top >= 0 && rect.bottom <= vh) {
            setScreenInverted(true);
        }
        // 반대로 위·아래 스크롤로 오각형 버튼이 화면에서 완전히 사라지면 원래 색으로 복귀
        else if (isPentagonInverted && (rect.bottom <= 0 || rect.top >= vh)) {
            setScreenInverted(false);
        }
    }

    // === 점수 보드 UI 생성 및 구글 스프레드시트 연동 준비 ===
    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getScoreboardShapeSvg(shape) {
        if (shape === 'triangle') {
            return '<svg class="arcade-sb-tab-svg" viewBox="0 0 24 24"><polygon points="12.00,4.30 19.97,18.10 4.03,18.10" fill="currentColor"/></svg>';
        }
        if (shape === 'pentagon') {
            return '<svg class="arcade-sb-tab-svg" viewBox="0 0 24 24"><polygon points="12.00,3.40 20.75,9.76 17.41,20.04 6.59,20.04 3.25,9.76" fill="currentColor"/></svg>';
        }
        if (shape === 'circle') {
            return '<svg class="arcade-sb-tab-svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2" fill="currentColor"/></svg>';
        }
        return '<svg class="arcade-sb-tab-svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2" fill="currentColor"/></svg>';
    }

    function formatScoreValue(score) {
        if (score === null || score === undefined || score === '') return '—';
        const num = Number(score);
        return Number.isFinite(num) ? num.toLocaleString('en-US') : escapeHtml(score);
    }

    function renderScoreboardTabs() {
        arcadeSbTabs.innerHTML = SCOREBOARD_GAMES.map((g) => `
            <button
                type="button"
                class="arcade-sb-tab${g.id === currentScoreboardGameId ? ' active' : ''}"
                data-game-id="${escapeHtml(g.id)}"
                tabindex="-1"
                role="tab"
                aria-selected="${g.id === currentScoreboardGameId ? 'true' : 'false'}"
                aria-label="${escapeHtml(g.label)} 점수 보드"
            >${getScoreboardShapeSvg(g.shape)}</button>
        `).join('');

        arcadeSbTabs.querySelectorAll('.arcade-sb-tab').forEach((tabBtn) => {
            tabBtn.addEventListener('mousedown', (e) => e.preventDefault());
            tabBtn.addEventListener('focus', () => tabBtn.blur());
            tabBtn.addEventListener('click', () => {
                const nextId = tabBtn.dataset.gameId;
                if (!nextId || nextId === currentScoreboardGameId) return;
                selectScoreboardGame(nextId);
            });
        });
    }

    function renderScoreboardRows(rows = []) {
        const normalized = Array.isArray(rows)
            ? rows
                .filter((item) => item && (item.name || item.score !== undefined))
                .slice()
                .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))
                .slice(0, SCOREBOARD_MAX_ROWS)
            : [];

        const bodyHtml = Array.from({ length: SCOREBOARD_MAX_ROWS }, (_, idx) => {
            const rankLabel = String(idx + 1).padStart(2, '0');
            const entry = normalized[idx];
            if (!entry) {
                return `
                    <div class="arcade-sb-row is-empty" style="--row-idx:${idx}">
                        <span class="arcade-sb-col-rank">${rankLabel}</span>
                        <span class="arcade-sb-empty-line" aria-hidden="true"></span>
                        <span class="arcade-sb-col-score">·</span>
                    </div>
                `;
            }
            return `
                <div class="arcade-sb-row${idx === 0 ? ' is-top1' : ''}" style="--row-idx:${idx}">
                    <span class="arcade-sb-col-rank">${rankLabel}</span>
                    <div class="arcade-sb-main">
                        <span class="arcade-sb-col-name">${escapeHtml(entry.name || '')}</span>
                        <span class="arcade-sb-col-date">${escapeHtml(entry.date || '')}</span>
                    </div>
                    <span class="arcade-sb-col-score">${formatScoreValue(entry.score)}</span>
                </div>
            `;
        }).join('');

        arcadeSbTable.innerHTML = bodyHtml;
    }

    function getTodayDateString() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}.${m}.${d}`;
    }

    function normalizeTopRows(rows) {
        if (!Array.isArray(rows)) return [];
        return rows
            .filter((item) => item && (item.name || item.score !== undefined))
            .map((item) => ({
                name: String(item.name || '').trim(),
                date: String(item.date || '').trim(),
                score: Number(item.score) || 0
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, SCOREBOARD_MAX_ROWS);
    }

    function readLocalScoreboard(gameId) {
        try {
            const raw = localStorage.getItem(SCOREBOARD_LOCAL_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return normalizeTopRows(parsed && parsed[gameId]);
        } catch (e) {
            return [];
        }
    }

    function writeLocalScoreboard(gameId, rows) {
        try {
            const raw = localStorage.getItem(SCOREBOARD_LOCAL_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            parsed[gameId] = normalizeTopRows(rows);
            localStorage.setItem(SCOREBOARD_LOCAL_KEY, JSON.stringify(parsed));
        } catch (e) {}
    }

    function getCachedScoreboard(gameId) {
        if (scoreboardCache[gameId]) return scoreboardCache[gameId];
        if (!SCOREBOARD_API_URL) {
            const localRows = readLocalScoreboard(gameId);
            scoreboardCache[gameId] = localRows;
            return localRows;
        }
        return [];
    }

    // 점수가 상위 10등 안에 드는지 판정 (0점은 제외)
    function qualifiesForTop10(gameId, score) {
        const numScore = Number(score) || 0;
        if (numScore <= 0) return false;
        const rows = normalizeTopRows(getCachedScoreboard(gameId));
        if (rows.length < SCOREBOARD_MAX_ROWS) return true;
        const tenthScore = Number(rows[SCOREBOARD_MAX_ROWS - 1].score) || 0;
        return numScore > tenthScore;
    }

    async function loadScoreboardGame(gameId, { forceRefresh = false } = {}) {
        const cached = getCachedScoreboard(gameId);
        if (currentScoreboardGameId === gameId) {
            renderScoreboardRows(cached);
        }

        // 구글 스프레드시트 Apps Script URL이 연결된 경우 실시간 상위 10등 데이터를 불러옴
        if (!SCOREBOARD_API_URL) return cached;
        if (!forceRefresh && scoreboardCache[gameId]) return scoreboardCache[gameId];

        try {
            const sep = SCOREBOARD_API_URL.includes('?') ? '&' : '?';
            const res = await fetch(`${SCOREBOARD_API_URL}${sep}game=${encodeURIComponent(gameId)}`, {
                method: 'GET',
                cache: 'no-store'
            });
            if (!res.ok) return cached;
            const data = await res.json();
            const rawRows = Array.isArray(data)
                ? data
                : (Array.isArray(data && data.scores) ? data.scores : []);
            const rows = normalizeTopRows(rawRows);
            scoreboardCache[gameId] = rows;
            if (currentScoreboardGameId === gameId) {
                renderScoreboardRows(rows);
            }
            return rows;
        } catch (err) {
            // 일시적 네트워크 오류 시 기존 캐시 유지
            return cached;
        }
    }

    async function submitScoreToBoard(gameId, name, score) {
        const cleanName = String(name || '').trim().slice(0, 16);
        const numScore = Number(score) || 0;
        if (!cleanName || numScore <= 0) return;

        const entry = {
            name: cleanName,
            date: getTodayDateString(),
            score: numScore
        };

        // 즉시 로컬 캐시에 반영해 점수 보드에서 바로 확인 가능하게 처리
        const merged = normalizeTopRows([...getCachedScoreboard(gameId), entry]);
        scoreboardCache[gameId] = merged;
        if (currentScoreboardGameId === gameId) {
            renderScoreboardRows(merged);
        }

        if (!SCOREBOARD_API_URL) {
            writeLocalScoreboard(gameId, merged);
            return;
        }

        // Google Apps Script 웹 앱으로 CORS 프리플라이트 없이 안전하게 POST 전송
        try {
            const res = await fetch(SCOREBOARD_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    game: gameId,
                    name: cleanName,
                    score: numScore,
                    date: entry.date
                })
            });
            if (res.ok) {
                const data = await res.json().catch(() => null);
                if (data && Array.isArray(data.scores)) {
                    const serverRows = normalizeTopRows(data.scores);
                    scoreboardCache[gameId] = serverRows;
                    if (currentScoreboardGameId === gameId) {
                        renderScoreboardRows(serverRows);
                    }
                }
            }
        } catch (err) {
            // 전송 실패 시에도 게임 복귀 흐름을 막지 않음
        }
    }

    // === 공용 이름 입력 직사각형 칸 컨트롤러 (모든 게임 공통) ===
    const nameEntryEl = document.createElement('div');
    nameEntryEl.id = 'arcade-name-entry';
    nameEntryEl.className = 'arcade-name-entry';
    nameEntryEl.innerHTML = `
        <input
            type="text"
            id="arcade-name-input"
            class="arcade-name-input"
            maxlength="16"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            aria-label="이름 입력"
        >
        <span class="arcade-name-caret" aria-hidden="true"></span>
    `;
    const nameEntryInput = nameEntryEl.querySelector('#arcade-name-input');

    let isNameEntryOpen = false;
    let nameEntrySubmitting = false;
    let nameEntryGameId = null;
    let nameEntryScore = 0;
    let nameEntryOnDone = null;
    let nameEntryCloseTimer = null;
    let nameEntryShakeTimer = null;
    let nameEntrySubmitAfterCompose = false;

    function syncNameEntryFallbackCaret() {
        const isEmpty = nameEntryInput.value.length === 0;
        const isFocused = document.activeElement === nameEntryInput;
        nameEntryEl.classList.toggle('show-fallback-caret', isEmpty && !isFocused);
    }

    function openNameEntry({ container, gameId, score, onComplete }) {
        clearTimeout(nameEntryCloseTimer);
        clearTimeout(nameEntryShakeTimer);

        nameEntryGameId = gameId;
        nameEntryScore = score;
        nameEntryOnDone = onComplete;
        nameEntrySubmitting = false;
        nameEntrySubmitAfterCompose = false;
        isNameEntryOpen = true;

        nameEntryInput.value = '';
        nameEntryInput.disabled = false;
        nameEntryEl.classList.remove('visible', 'closing', 'is-invalid', 'show-fallback-caret');

        if (nameEntryEl.parentNode !== container) {
            container.appendChild(nameEntryEl);
        }

        // 리플로우 후 자연스럽게 등장 + 즉시 포커스하여 세로 직선 커서 깜빡임
        void nameEntryEl.offsetWidth;
        nameEntryEl.classList.add('visible');

        requestAnimationFrame(() => {
            if (!isNameEntryOpen) return;
            nameEntryInput.focus({ preventScroll: true });
            syncNameEntryFallbackCaret();
            app.refreshCursor();
        });
    }

    function closeNameEntry({ immediate = false, runCallback = false } = {}) {
        clearTimeout(nameEntryCloseTimer);
        clearTimeout(nameEntryShakeTimer);

        const doneCb = nameEntryOnDone;
        nameEntrySubmitAfterCompose = false;

        if (immediate) {
            isNameEntryOpen = false;
            nameEntrySubmitting = false;
            nameEntryGameId = null;
            nameEntryScore = 0;
            nameEntryOnDone = null;
            nameEntryInput.blur();
            nameEntryEl.classList.remove('visible', 'closing', 'is-invalid', 'show-fallback-caret');
            if (nameEntryEl.parentNode) {
                nameEntryEl.parentNode.removeChild(nameEntryEl);
            }
            if (runCallback && typeof doneCb === 'function') doneCb();
            return;
        }

        nameEntryEl.classList.remove('visible', 'show-fallback-caret');
        nameEntryEl.classList.add('closing');
        nameEntryInput.blur();

        nameEntryCloseTimer = setTimeout(() => {
            isNameEntryOpen = false;
            nameEntrySubmitting = false;
            nameEntryGameId = null;
            nameEntryScore = 0;
            nameEntryOnDone = null;
            nameEntryEl.classList.remove('closing', 'is-invalid');
            if (nameEntryEl.parentNode) {
                nameEntryEl.parentNode.removeChild(nameEntryEl);
            }
            if (runCallback && typeof doneCb === 'function') doneCb();
        }, 640);
    }

    function commitNameEntry() {
        if (!isNameEntryOpen || nameEntrySubmitting) return;
        const enteredName = nameEntryInput.value.trim();
        if (!enteredName) {
            nameEntryEl.classList.remove('is-invalid');
            void nameEntryEl.offsetWidth;
            nameEntryEl.classList.add('is-invalid');
            clearTimeout(nameEntryShakeTimer);
            nameEntryShakeTimer = setTimeout(() => {
                nameEntryEl.classList.remove('is-invalid');
            }, 380);
            nameEntryInput.focus({ preventScroll: true });
            syncNameEntryFallbackCaret();
            return;
        }

        nameEntrySubmitting = true;
        nameEntryInput.disabled = true;
        const targetGameId = nameEntryGameId;
        const targetScore = nameEntryScore;

        submitScoreToBoard(targetGameId, enteredName, targetScore);
        closeNameEntry({ immediate: false, runCallback: true });
    }

    nameEntryEl.addEventListener('mousedown', (e) => {
        if (e.target !== nameEntryInput && isNameEntryOpen && !nameEntrySubmitting) {
            e.preventDefault();
            nameEntryInput.focus({ preventScroll: true });
        }
    });

    nameEntryInput.addEventListener('focus', syncNameEntryFallbackCaret);
    nameEntryInput.addEventListener('blur', syncNameEntryFallbackCaret);
    nameEntryInput.addEventListener('input', syncNameEntryFallbackCaret);

    nameEntryInput.addEventListener('compositionend', () => {
        syncNameEntryFallbackCaret();
        if (nameEntrySubmitAfterCompose) {
            nameEntrySubmitAfterCompose = false;
            requestAnimationFrame(() => commitNameEntry());
        }
    });

    nameEntryInput.addEventListener('keydown', (e) => {
        if (!isNameEntryOpen) return;
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            if (!nameEntrySubmitting) {
                nameEntrySubmitting = true;
                closeNameEntry({ immediate: false, runCallback: true });
            }
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            if (e.isComposing || e.keyCode === 229) {
                nameEntrySubmitAfterCompose = true;
                return;
            }
            commitNameEntry();
        }
    });

    function selectScoreboardGame(gameId) {
        currentScoreboardGameId = gameId;
        renderScoreboardTabs();
        clearTimeout(sbSwitchTimer);
        arcadeSbTable.classList.add('is-switching');
        sbSwitchTimer = setTimeout(() => {
            loadScoreboardGame(gameId);
            arcadeSbTable.classList.remove('is-switching');
            app.refreshCursor();
        }, 140);
    }

    function openScoreboard() {
        if (isScoreboardOpen || app.getCurrentRoute() !== 'arcade') return;

        // 이름 입력 중이거나 게임이 진행 중이었다면 깔끔하게 초기화
        closeNameEntry({ immediate: true, runCallback: false });
        if (gameState !== 'idle') resetGameToIdle({ fadeInTriangle: false });
        if (g2State !== 'idle') resetGame2ToIdle({ fadeInButton: false });
        if (g3State !== 'idle') resetGame3ToIdle({ fadeInButton: false });
        clearAllRunningGames();
        clearAllKeyVisuals();

        // 현재 보고 있던 게임 구역(화면 중앙에 가장 가까운 게임 섹션)에 맞춰 점수 보드 초기 탭 선택
        const vhCenter = window.innerHeight * 0.5;
        const secCandidates = [
            { id: 'game1', el: gameSection },
            { id: 'game2', el: game2Section },
            { id: 'game3', el: game3Section }
        ];
        let nearestId = 'game1';
        let nearestDist = Infinity;
        for (const item of secCandidates) {
            const r = item.el.getBoundingClientRect();
            const d = Math.abs((r.top + r.height * 0.5) - vhCenter);
            if (d < nearestDist) {
                nearestDist = d;
                nearestId = item.id;
            }
        }
        currentScoreboardGameId = nearestId;
        renderScoreboardTabs();
        loadScoreboardGame(currentScoreboardGameId, { forceRefresh: true });

        arcadeScoreboard.scrollTop = 0;
        isScoreboardOpen = true;
        arcadeScreen.classList.add('scoreboard-open');
        arcadeScoreboard.setAttribute('aria-hidden', 'false');
        arcadeStarBtn.setAttribute('aria-label', '게임 페이지로 돌아가기');
        applyScreenInversion();
        app.refreshCursor();
    }

    function closeScoreboard() {
        if (!isScoreboardOpen) return;
        closeNameEntry({ immediate: true, runCallback: false });
        isScoreboardOpen = false;
        arcadeScreen.classList.remove('scoreboard-open');
        arcadeScoreboard.setAttribute('aria-hidden', 'true');
        arcadeStarBtn.setAttribute('aria-label', '점수 보드');
        applyScreenInversion();
        app.refreshCursor();
    }

    function toggleScoreboard() {
        if (isScoreboardOpen) {
            closeScoreboard();
        } else {
            openScoreboard();
        }
    }

    renderScoreboardTabs();
    renderScoreboardRows([]);

    arcadeScroll.addEventListener('scroll', checkPentagonInversion, { passive: true });

    // ============================================================
    // === 하단 검은 반원 -> 물결치며 차오름 & 이탈 시 복귀 애니메이션 ===
    // ============================================================
    let currentP = 0;
    let animStartP = 0;
    let animTargetP = 0;
    let animElapsed = 0;
    let animDuration = 1.75;
    let wavePhase = 0;
    let waveAnimId = null;
    let lastFrameTime = 0;
    let isArcadeLocked = false;

    const FILL_DURATION = 1.75;
    const DRAIN_DURATION = 1.3;
    const MAX_WAVE_AMP = 22;

    function smoothstep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    function getWaveSurfaceY(x, W, H, p) {
        const R = W / 2;
        const dx = x - R;
        const ySemi = H - Math.sqrt(Math.max(0, R * R - dx * dx));

        if (p <= 0.0004) return ySemi;
        if (p >= 0.9996) return -100;

        const morph = smoothstep(0, 0.22, p);
        const baseStart = H - R * 0.7854;
        const baseEnd = -(MAX_WAVE_AMP + 16);
        const yBase = baseStart * (1 - p) + baseEnd * p;

        const amp = MAX_WAVE_AMP * smoothstep(0, 0.14, p);

        const wave = amp * (
            0.56 * Math.sin((x / W) * Math.PI * 2.3 + wavePhase * 5.8) +
            0.29 * Math.sin((x / W) * Math.PI * 4.1 - wavePhase * 8.4 + 1.1) +
            0.15 * Math.cos((x / W) * Math.PI * 1.2 + wavePhase * 3.9)
        );

        return ySemi * (1 - morph) + yBase * morph + wave;
    }

    function isPointInBlackWave(clientX, clientY) {
        const rect = sidebar.getBoundingClientRect();
        const localX = clientX - rect.left;
        const localY = clientY - rect.top;
        if (localX < 0 || localX > rect.width || localY < 0 || localY > rect.height) {
            return false;
        }
        if (currentP >= 0.9996) return true;
        const surfaceY = getWaveSurfaceY(localX, rect.width, rect.height, currentP);
        return localY >= surfaceY;
    }

    function resizeWaveCanvas() {
        const dpr = window.devicePixelRatio || 1;
        const w = sidebar.clientWidth;
        const h = sidebar.clientHeight;
        waveCanvas.width = Math.max(1, Math.round(w * dpr));
        waveCanvas.height = Math.max(1, Math.round(h * dpr));
        drawArcadeWave();
    }

    function drawArcadeWave() {
        const W = sidebar.clientWidth;
        const H = sidebar.clientHeight;
        const cw = waveCanvas.width;
        const ch = waveCanvas.height;
        if (W <= 0 || H <= 0 || cw <= 0 || ch <= 0) return;

        const R = W / 2;

        // 비정수 DPR·배율에서 우측 끝 1px 잔상이 남지 않도록 원본 픽셀 좌표계로 캔버스 전체를 완전히 초기화
        waveCtx.setTransform(1, 0, 0, 1, 0, 0);
        waveCtx.clearRect(0, 0, cw, ch);
        waveCtx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
        waveCtx.fillStyle = '#000000';

        const p = currentP;

        if (p <= 0.0004) {
            waveCtx.beginPath();
            waveCtx.arc(R, H, R, Math.PI, 0, false);
            waveCtx.closePath();
            waveCtx.fill();
            sidebar.classList.remove('arcade-filled');
            return;
        }

        if (p >= 0.9996) {
            waveCtx.setTransform(1, 0, 0, 1, 0, 0);
            waveCtx.fillRect(0, 0, cw, ch);
            sidebar.classList.add('arcade-filled');
            return;
        }

        waveCtx.beginPath();
        waveCtx.moveTo(0, H);

        let maxY = -Infinity;
        const step = 2;
        for (let x = 0; x <= W; x += step) {
            const y = getWaveSurfaceY(x, W, H, p);
            if (y > maxY) maxY = y;
            waveCtx.lineTo(x, y);
        }
        if (W % step !== 0) {
            const yEnd = getWaveSurfaceY(W, W, H, p);
            if (yEnd > maxY) maxY = yEnd;
            waveCtx.lineTo(W, yEnd);
        }

        waveCtx.lineTo(W, H);
        waveCtx.closePath();
        waveCtx.fill();

        if (animTargetP === 1 && maxY <= 0) {
            sidebar.classList.add('arcade-filled');
        } else {
            sidebar.classList.remove('arcade-filled');
        }
    }

    function animateArcadeWave(timestamp) {
        if (!lastFrameTime) lastFrameTime = timestamp;
        const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
        lastFrameTime = timestamp;

        wavePhase += dt;

        animElapsed += dt;
        const u = Math.min(1, animElapsed / animDuration);
        const eased = animTargetP === 1 ? fillEase(u) : drainEase(u);
        currentP = animStartP + (animTargetP - animStartP) * eased;

        drawArcadeWave();
        app.refreshCursor();

        if (u < 1) {
            waveAnimId = requestAnimationFrame(animateArcadeWave);
        } else {
            currentP = animTargetP;
            drawArcadeWave();
            waveAnimId = null;
            lastFrameTime = 0;
            app.refreshCursor();
        }
    }

    function setArcadeWaveTarget(nextTarget) {
        if (animTargetP === nextTarget && (waveAnimId || Math.abs(currentP - nextTarget) < 0.0004)) {
            return;
        }
        animStartP = currentP;
        animTargetP = nextTarget;
        animElapsed = 0;

        const dist = Math.abs(nextTarget - currentP);
        if (nextTarget === 1) {
            animDuration = Math.max(0.55, FILL_DURATION * dist);
        } else {
            animDuration = Math.max(0.4, DRAIN_DURATION * dist);
        }

        if (!waveAnimId) {
            lastFrameTime = 0;
            waveAnimId = requestAnimationFrame(animateArcadeWave);
        }
    }

    function resetSidebarWaveInstant() {
        if (waveAnimId) {
            cancelAnimationFrame(waveAnimId);
            waveAnimId = null;
        }
        isArcadeLocked = false;
        currentP = 0;
        animStartP = 0;
        animTargetP = 0;
        animElapsed = 0;
        lastFrameTime = 0;
        sidebar.classList.remove('arcade-open', 'arcade-filled', 'arcade-entering');
        drawArcadeWave();
    }

    sidebar.addEventListener('mousemove', (e) => {
        if (isArcadeLocked || app.getCurrentRoute() === 'arcade') return;
        if (!sidebar.classList.contains('arcade-open') && isPointInBlackWave(e.clientX, e.clientY)) {
            sidebar.classList.add('arcade-open');
            setArcadeWaveTarget(1);
        }
    });

    sidebar.addEventListener('mouseleave', () => {
        if (isArcadeLocked || app.getCurrentRoute() === 'arcade') return;
        sidebar.classList.remove('arcade-open');
        sidebar.classList.remove('arcade-filled');
        setArcadeWaveTarget(0);
    });

    sidebar.addEventListener('click', (e) => {
        if (isArcadeLocked || app.getCurrentRoute() === 'arcade') return;
        if (isPointInBlackWave(e.clientX, e.clientY)) {
            e.stopPropagation();
            e.preventDefault();
            enterArcade({ instant: false, updateHash: true });
        }
    }, true);

    // ============================================================
    // === 1번째 게임 엔진 (세모-네모 슈팅 게임) ===
    // ============================================================
    const GAME_W = 900;
    const GAME_H = 660;
    const ENTITY_SIZE = 28;                         // 세모 높이 = 적 네모 한 변 길이 (동일 크기)
    const TRI_R = (ENTITY_SIZE * 2) / 3;            // 정삼각형 외접원 반지름 (높이 = 1.5 * R = 28)
    const TRI_HALF_W = TRI_R * Math.sqrt(3) * 0.5;  // 정삼각형 밑변 절반
    const BULLET_RADIUS = 4;                        // 세모·네모 총알 동일 크기

    const PLAYER_START_X = GAME_W / 2;
    const PLAYER_START_Y = GAME_H - 52;
    const PLAYER_SPEED = 420;
    const PLAYER_FIRE_INTERVAL = 0.11;
    const PLAYER_BULLET_SPEED = 840;

    const ENEMY_ZONE_TOP = 26;
    const ENEMY_ZONE_BOTTOM = GAME_H / 3 - ENTITY_SIZE / 2;

    const STAGE_DURATION = 15;                      // 스테이지 상승 주기 (15초, 1·2번째 게임 공통)
    const BOX_REVEAL_DURATION = 1.35;
    const START_WAIT_DURATION = 3.0;
    const G1_EXIT_DURATION = 0.95;                  // 수동 종료 시 자연스러운 그래픽 전환 시간

    const OVER_HOLD_DURATION = 3.0;
    const OVER_MOVE_DURATION = 4.5;
    const OVER_SPAWN_END = 10.5;
    const OVER_FADE_START = 11.2;
    const OVER_FADE_DURATION = 4.0;
    const OVER_BLACK_HOLD = 1.0;
    const RESET_TRIANGLE_FADE = 1.6;

    const ENEMY_SPEED_TIERS = [
        [0.56, 0.72], // 느림
        [0.92, 1.08], // 보통
        [1.28, 1.48], // 빠름
        [1.68, 1.92]  // 아주 빠름
    ];
    let speedTierBag = [];

    function nextEnemyBulletSpeedFactor() {
        if (speedTierBag.length === 0) {
            speedTierBag = [0, 1, 2, 3];
            for (let i = speedTierBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = speedTierBag[i];
                speedTierBag[i] = speedTierBag[j];
                speedTierBag[j] = tmp;
            }
        }
        const [minMul, maxMul] = ENEMY_SPEED_TIERS[speedTierBag.pop()];
        return minMul + Math.random() * (maxMul - minMul);
    }

    const gameKeys = { left: false, right: false };
    const g1BtnPress = createButtonPressState();

    // 'idle' | 'revealing' | 'waiting' | 'playing' | 'gameover' | 'gameoverCheck' | 'nameEntry' | 'exiting' | 'resetting'
    let gameState = 'idle';
    let stateTime = 0;
    let playTime = 0;
    let g1Score = 0;
    let g1RankFetchPromise = null;
    let gameLoopId = null;
    let lastGameTime = 0;

    let borderAlpha = 0;
    let sceneAlpha = 1;
    let idleTriangleAlpha = 1;
    let g1ExitStartX = PLAYER_START_X;
    let g1ExitStartBorder = 1;
    let g1ExitEntitiesAlpha = 1;

    const player = {
        x: PLAYER_START_X,
        y: PLAYER_START_Y,
        hits: 0,
        invuln: 0,
        fireTimer: 0,
        overStartX: PLAYER_START_X,
        overStartY: PLAYER_START_Y,
        overDriftVx: 0,
        overDriftVy: 0,
        overTargetX: GAME_W / 2,
        overTargetY: GAME_H / 2
    };

    let playerBullets = [];
    let enemyBullets = [];
    let enemies = [];
    let enemySpawnTimer = 0;
    let overSpawnAccum = 0;
    let overBulletAlpha = 1;

    function syncSymbolSizeWithTriangle(rectHeight) {
        const triPx = rectHeight > 0 ? Math.max(18, rectHeight * (ENTITY_SIZE / GAME_H)) : ENTITY_SIZE;
        arcadeScreen.style.setProperty('--tri-size', `${triPx.toFixed(2)}px`);
    }

    // 모든 게임 버튼 간격(화살표~세모 = 세모~오각형 = 오각형~원)을 픽셀 단위로 정확히 동일하게 유지
    function syncPentagonSpacing() {
        const keysRect = arcadeKeysRow.getBoundingClientRect();
        const canvasRect = gameCanvas.getBoundingClientRect();
        const gameSecRect = gameSection.getBoundingClientRect();
        const game2SecRect = game2Section.getBoundingClientRect();
        const game3SecRect = game3Section.getBoundingClientRect();
        if (keysRect.height <= 0 || canvasRect.height <= 0 || game2SecRect.height <= 0) return;

        const keysCenterY = keysRect.top + keysRect.height * 0.5;
        const triCenterY = canvasRect.top + canvasRect.height * (PLAYER_START_Y / GAME_H);
        const keysToTriDist = triCenterY - keysCenterY;
        const triToGameSecBottom = gameSecRect.bottom - triCenterY;
        const game2HalfH = game2SecRect.height * 0.5;

        const neededMarginTop2 = Math.max(0, keysToTriDist - triToGameSecBottom - game2HalfH);
        game2Section.style.marginTop = `${Math.round(neededMarginTop2)}px`;

        if (game3SecRect.height > 0) {
            const game3HalfH = game3SecRect.height * 0.5;
            const neededMarginTop3 = Math.max(0, keysToTriDist - game2HalfH - game3HalfH);
            game3Section.style.marginTop = `${Math.round(neededMarginTop3)}px`;
        }
    }

    function resizeGameCanvas() {
        const dpr = window.devicePixelRatio || 1;
        const rect = gameBox.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            gameCanvas.width = Math.round(rect.width * dpr);
            gameCanvas.height = Math.round(rect.height * dpr);
            syncSymbolSizeWithTriangle(rect.height);
        } else {
            gameCanvas.width = Math.round(GAME_W * dpr);
            gameCanvas.height = Math.round(GAME_H * dpr);
            syncSymbolSizeWithTriangle(GAME_H);
        }
        resizeGame2Canvas();
        resizeGame3Canvas();
        syncPentagonSpacing();
        renderGame();
        renderGame2();
        renderGame3();
    }

    function resetGameToIdle({ fadeInTriangle = false } = {}) {
        gameState = fadeInTriangle ? 'resetting' : 'idle';
        setGameRunning('game1', false);
        stateTime = 0;
        playTime = 0;
        g1Score = 0;
        g1RankFetchPromise = null;
        borderAlpha = 0;
        sceneAlpha = 1;
        g1ExitEntitiesAlpha = 1;
        idleTriangleAlpha = fadeInTriangle ? 0 : 1;

        player.x = PLAYER_START_X;
        player.y = PLAYER_START_Y;
        player.hits = 0;
        player.invuln = 0;
        player.fireTimer = 0;
        player.overDriftVx = 0;
        player.overDriftVy = 0;

        playerBullets = [];
        enemyBullets = [];
        enemies = [];
        speedTierBag = [];
        enemySpawnTimer = 0;
        overSpawnAccum = 0;
        overBulletAlpha = 1;
        gameKeys.left = false;
        gameKeys.right = false;

        renderGame();
        app.refreshCursor();
    }

    function triggerGame1ManualExit() {
        gameState = 'exiting';
        setGameRunning('game1', false);
        stateTime = 0;
        g1ExitStartX = player.x;
        g1ExitStartBorder = borderAlpha;
        g1ExitEntitiesAlpha = 1;
        player.invuln = 0;
        gameKeys.left = false;
        gameKeys.right = false;
        triggerButtonPressPulse(g1BtnPress);
        app.refreshCursor();
    }

    function stopGameLoop() {
        if (gameLoopId) {
            cancelAnimationFrame(gameLoopId);
            gameLoopId = null;
        }
        lastGameTime = 0;
    }

    function startGameLoop() {
        if (!gameLoopId) {
            lastGameTime = 0;
            gameLoopId = requestAnimationFrame(gameTick);
        }
    }

    function getDifficulty() {
        const stage = Math.floor(playTime / STAGE_DURATION) + 1;
        const s = stage - 1;
        return {
            stage,
            maxEnemies: Math.floor(2 + s * 1.15),
            spawnInterval: Math.max(0.28, 3.2 * Math.pow(0.84, s)),
            bulletSpeed: 95 + s * 36,
            fireInterval: 0.32 + 4.68 * Math.pow(0.83, s),
            enemySpeed: 65 + s * 10
        };
    }

    function updatePlayerMovement(dt) {
        let moveDir = 0;
        if (gameKeys.left) moveDir -= 1;
        if (gameKeys.right) moveDir += 1;
        player.x += moveDir * PLAYER_SPEED * dt;
        const minPlayerX = TRI_HALF_W + 10;
        const maxPlayerX = GAME_W - TRI_HALF_W - 10;
        player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x));
    }

    function pickRandomEnemyTarget(enemy, fullBox = false) {
        const marginX = ENTITY_SIZE * 0.5 + 18;
        const minY = fullBox ? (ENTITY_SIZE * 0.5 + 18) : ENEMY_ZONE_TOP;
        const maxY = fullBox ? (GAME_H - ENTITY_SIZE * 0.5 - 18) : ENEMY_ZONE_BOTTOM;
        enemy.targetX = marginX + Math.random() * (GAME_W - marginX * 2);
        enemy.targetY = minY + Math.random() * Math.max(10, maxY - minY);
        enemy.retargetTimer = fullBox ? (2.2 + Math.random() * 3.0) : (0.9 + Math.random() * 1.8);
    }

    function spawnEnemy(diff) {
        const marginX = ENTITY_SIZE * 0.5 + 22;
        const x = marginX + Math.random() * (GAME_W - marginX * 2);
        const enemy = {
            x,
            y: -ENTITY_SIZE * 0.5 - 4,
            vx: (Math.random() - 0.5) * 40,
            vy: diff.enemySpeed * 0.9,
            targetX: x,
            targetY: ENEMY_ZONE_TOP + Math.random() * Math.max(10, ENEMY_ZONE_BOTTOM - ENEMY_ZONE_TOP),
            retargetTimer: 1.0 + Math.random() * 1.4,
            hp: 2,
            hitFlash: 0,
            fireTimer: diff.fireInterval * (0.45 + Math.random() * 0.55),
            bulletSpeedFactor: nextEnemyBulletSpeedFactor(),
            alpha: 1,
            entered: false,
            driftSpeed: 16 + Math.random() * 14
        };
        enemies.push(enemy);
    }

    function spawnGameOverSwarmEnemy() {
        const margin = ENTITY_SIZE * 0.5 + 14;
        const x = margin + Math.random() * (GAME_W - margin * 2);
        const y = margin + Math.random() * (GAME_H - margin * 2);
        const angle = Math.random() * Math.PI * 2;
        const driftSpeed = 16 + Math.random() * 14;
        const enemy = {
            x,
            y,
            vx: Math.cos(angle) * driftSpeed * 0.5,
            vy: Math.sin(angle) * driftSpeed * 0.5,
            targetX: x,
            targetY: y,
            retargetTimer: 2.0 + Math.random() * 2.8,
            hp: 99,
            hitFlash: 0,
            fireTimer: 999,
            bulletSpeedFactor: 1,
            alpha: 0,
            entered: true,
            driftSpeed
        };
        pickRandomEnemyTarget(enemy, true);
        enemies.push(enemy);
    }

    function triggerGameOver() {
        gameState = 'gameover';
        stateTime = 0;
        overSpawnAccum = 0;
        overBulletAlpha = 1;
        // 게임 오버 연출이 진행되는 동안 최신 상위 10등 기록을 미리 동기화
        g1RankFetchPromise = loadScoreboardGame('game1', { forceRefresh: true });
        player.overStartX = player.x;
        player.overStartY = player.y;
        player.overDriftVx = 0;
        player.overDriftVy = 0;
        player.overTargetX = GAME_W / 2;
        player.overTargetY = GAME_H / 2;
        player.invuln = 0;
        gameKeys.left = false;
        gameKeys.right = false;

        for (const e of enemies) {
            e.entered = true;
            e.hitFlash = 0;
            e.vx *= 0.2;
            e.vy *= 0.2;
            e.driftSpeed = 16 + Math.random() * 14;
            pickRandomEnemyTarget(e, true);
        }
    }

    // idle 상태의 시작 세모 버튼 또는 플레이 중인 플레이어 세모 위인지 판정
    function isPointInGame1Triangle(clientX, clientY) {
        if (
            app.getCurrentRoute() !== 'arcade' ||
            !arcadeScreen.classList.contains('revealed') ||
            isScoreboardOpen
        ) {
            return false;
        }
        const clickable =
            gameState === 'idle' ||
            gameState === 'revealing' ||
            gameState === 'waiting' ||
            gameState === 'playing';
        if (!clickable) return false;

        const rect = gameCanvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
            return false;
        }
        const gx = ((clientX - rect.left) / rect.width) * GAME_W;
        const gy = ((clientY - rect.top) / rect.height) * GAME_H;
        const tx = gameState === 'idle' ? PLAYER_START_X : player.x;
        const ty = gameState === 'idle' ? PLAYER_START_Y : player.y;
        const dx = gx - tx;
        const dy = gy - ty;
        return (dx * dx + dy * dy) <= Math.pow(TRI_R + 12, 2);
    }

    function isBulletHittingPlayerTriangle(bx, by) {
        const scale = 0.86;
        const r = TRI_R * scale + BULLET_RADIUS * 0.65;
        const hw = r * Math.sqrt(3) * 0.5;
        const ax = player.x, ay = player.y - r;
        const cx1 = player.x - hw, cy1 = player.y + r * 0.5;
        const cx2 = player.x + hw, cy2 = player.y + r * 0.5;

        const d1 = (bx - cx1) * (ay - cy1) - (ax - cx1) * (by - cy1);
        const d2 = (bx - cx2) * (cy1 - cy2) - (cx1 - cx2) * (by - cy2);
        const d3 = (bx - ax) * (cy2 - ay) - (cx2 - ax) * (by - ay);
        const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
        const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
        return !(hasNeg && hasPos);
    }

    function updateGame(dt) {
        stateTime += dt;
        updateButtonPressState(g1BtnPress, dt);

        if (gameState === 'idle' || gameState === 'gameoverCheck' || gameState === 'nameEntry') {
            return;
        }

        if (gameState === 'exiting') {
            // 게임 중 세모 클릭으로 종료: 박스·적·총알은 부드럽게 사라지고 플레이어 세모는 중앙 시작점으로 자연 복귀
            const u = Math.min(1, stateTime / G1_EXIT_DURATION);
            const eased = fillEase(u);
            g1ExitEntitiesAlpha = Math.max(0, 1 - fillEase(Math.min(1, stateTime / (G1_EXIT_DURATION * 0.65))));
            borderAlpha = g1ExitStartBorder * (1 - eased);
            player.x = g1ExitStartX + (PLAYER_START_X - g1ExitStartX) * eased;
            player.y = PLAYER_START_Y;
            if (u >= 1) {
                resetGameToIdle({ fadeInTriangle: false });
            }
            return;
        }

        if (gameState === 'resetting') {
            const u = Math.min(1, stateTime / RESET_TRIANGLE_FADE);
            idleTriangleAlpha = fillEase(u);
            if (u >= 1) {
                idleTriangleAlpha = 1;
                gameState = 'idle';
                stateTime = 0;
                app.refreshCursor();
            }
            return;
        }

        if (gameState === 'revealing') {
            updatePlayerMovement(dt);
            const u = Math.min(1, stateTime / BOX_REVEAL_DURATION);
            borderAlpha = fillEase(u);
            if (u >= 1) {
                borderAlpha = 1;
                gameState = 'waiting';
                stateTime = 0;
            }
            return;
        }

        if (gameState === 'waiting') {
            updatePlayerMovement(dt);
            if (stateTime >= START_WAIT_DURATION) {
                gameState = 'playing';
                stateTime = 0;
                playTime = 0;
                player.fireTimer = 0;
                enemySpawnTimer = 0.25;
            }
            return;
        }

        if (gameState === 'playing') {
            playTime += dt;
            const diff = getDifficulty();

            updatePlayerMovement(dt);

            if (player.invuln > 0) {
                player.invuln = Math.max(0, player.invuln - dt);
            }

            player.fireTimer -= dt;
            while (player.fireTimer <= 0) {
                playerBullets.push({
                    x: player.x,
                    y: player.y - TRI_R - 2
                });
                player.fireTimer += PLAYER_FIRE_INTERVAL;
            }

            enemySpawnTimer -= dt;
            if (enemySpawnTimer <= 0 && enemies.length < diff.maxEnemies) {
                spawnEnemy(diff);
                enemySpawnTimer = diff.spawnInterval * (0.85 + Math.random() * 0.3);
            } else if (enemies.length === 0 && enemySpawnTimer > 0.45) {
                enemySpawnTimer = 0.45;
            }

            const marginX = ENTITY_SIZE * 0.5 + 14;
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

                if (!e.entered) {
                    e.y += Math.max(85, diff.enemySpeed * 1.15) * dt;
                    if (e.y >= ENEMY_ZONE_TOP + 8) {
                        e.entered = true;
                        pickRandomEnemyTarget(e, false);
                    }
                } else {
                    e.retargetTimer -= dt;
                    const dx = e.targetX - e.x;
                    const dy = e.targetY - e.y;
                    const dist = Math.hypot(dx, dy);

                    if (e.retargetTimer <= 0 || dist < 18) {
                        pickRandomEnemyTarget(e, false);
                    }

                    const desiredVx = dist > 1 ? (dx / dist) * diff.enemySpeed : 0;
                    const desiredVy = dist > 1 ? (dy / dist) * diff.enemySpeed : 0;
                    const steer = Math.min(1, dt * 3.2);
                    e.vx += (desiredVx - e.vx) * steer;
                    e.vy += (desiredVy - e.vy) * steer;

                    for (let j = i + 1; j < enemies.length; j++) {
                        const o = enemies[j];
                        if (!o.entered) continue;
                        const sx = e.x - o.x;
                        const sy = e.y - o.y;
                        const sDist = Math.hypot(sx, sy);
                        const minSep = ENTITY_SIZE * 1.35;
                        if (sDist > 0.01 && sDist < minSep) {
                            const push = ((minSep - sDist) / minSep) * 140 * dt;
                            const nx = sx / sDist;
                            const ny = sy / sDist;
                            e.vx += nx * push;
                            e.vy += ny * push;
                            o.vx -= nx * push;
                            o.vy -= ny * push;
                        }
                    }

                    e.x += e.vx * dt;
                    e.y += e.vy * dt;

                    if (e.x < marginX) { e.x = marginX; e.vx = Math.abs(e.vx); }
                    if (e.x > GAME_W - marginX) { e.x = GAME_W - marginX; e.vx = -Math.abs(e.vx); }
                    if (e.y < ENEMY_ZONE_TOP) { e.y = ENEMY_ZONE_TOP; e.vy = Math.abs(e.vy); }
                    if (e.y > ENEMY_ZONE_BOTTOM) { e.y = ENEMY_ZONE_BOTTOM; e.vy = -Math.abs(e.vy); }
                }

                if (e.y > 4) {
                    e.fireTimer -= dt;
                    if (e.fireTimer <= 0) {
                        enemyBullets.push({
                            x: e.x,
                            y: e.y + ENTITY_SIZE * 0.5 + BULLET_RADIUS,
                            speed: diff.bulletSpeed * e.bulletSpeedFactor
                        });
                        e.fireTimer = diff.fireInterval * (0.85 + Math.random() * 0.3);
                    }
                }
            }

            const halfEnemy = ENTITY_SIZE * 0.5;
            for (let i = playerBullets.length - 1; i >= 0; i--) {
                const b = playerBullets[i];
                b.y -= PLAYER_BULLET_SPEED * dt;
                if (b.y < -BULLET_RADIUS * 2) {
                    playerBullets.splice(i, 1);
                    continue;
                }

                let hit = false;
                for (let j = enemies.length - 1; j >= 0; j--) {
                    const e = enemies[j];
                    if (e.y < -halfEnemy * 0.5) continue;
                    if (
                        b.x >= e.x - halfEnemy - BULLET_RADIUS &&
                        b.x <= e.x + halfEnemy + BULLET_RADIUS &&
                        b.y >= e.y - halfEnemy - BULLET_RADIUS &&
                        b.y <= e.y + halfEnemy + BULLET_RADIUS
                    ) {
                        e.hp -= 1;
                        e.hitFlash = 0.08;
                        if (e.hp <= 0) {
                            enemies.splice(j, 1);
                            g1Score += 100; // 적 네모 1마리 처치당 100점
                        }
                        hit = true;
                        break;
                    }
                }
                if (hit) {
                    playerBullets.splice(i, 1);
                }
            }

            for (let i = enemyBullets.length - 1; i >= 0; i--) {
                const b = enemyBullets[i];
                b.y += b.speed * dt;
                if (b.y > GAME_H + BULLET_RADIUS * 2) {
                    enemyBullets.splice(i, 1);
                    continue;
                }

                if (player.invuln <= 0 && isBulletHittingPlayerTriangle(b.x, b.y)) {
                    enemyBullets.splice(i, 1);
                    player.hits += 1;
                    if (player.hits >= 4) {
                        triggerGameOver();
                        return;
                    } else {
                        player.invuln = 0.75;
                    }
                }
            }
            return;
        }

        if (gameState === 'gameover') {
            overBulletAlpha = Math.max(0, 1 - stateTime / 0.65);
            if (overBulletAlpha <= 0) {
                playerBullets = [];
                enemyBullets = [];
            }

            if (stateTime < OVER_HOLD_DURATION) {
                player.x = player.overStartX;
                player.y = player.overStartY;
            } else if (stateTime <= OVER_HOLD_DURATION + OVER_MOVE_DURATION) {
                const u = (stateTime - OVER_HOLD_DURATION) / OVER_MOVE_DURATION;
                const eased = gentleMoveEase(u);
                player.x = player.overStartX + (GAME_W / 2 - player.overStartX) * eased;
                player.y = player.overStartY + (GAME_H / 2 - player.overStartY) * eased;
            } else {
                const dx = player.overTargetX - player.x;
                const dy = player.overTargetY - player.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 18) {
                    const margin = ENTITY_SIZE * 0.5 + 16;
                    player.overTargetX = margin + Math.random() * (GAME_W - margin * 2);
                    player.overTargetY = margin + Math.random() * (GAME_H - margin * 2);
                }
                const spd = 22;
                const steer = Math.min(1, dt * 1.1);
                player.overDriftVx += ((dist > 1 ? (dx / dist) * spd : 0) - player.overDriftVx) * steer;
                player.overDriftVy += ((dist > 1 ? (dy / dist) * spd : 0) - player.overDriftVy) * steer;
                player.x += player.overDriftVx * dt;
                player.y += player.overDriftVy * dt;
            }

            if (stateTime >= 0.4 && stateTime < OVER_SPAWN_END && enemies.length < 105) {
                const spawnRate = 10.5;
                overSpawnAccum += dt * spawnRate;
                while (overSpawnAccum >= 1 && enemies.length < 105) {
                    spawnGameOverSwarmEnemy();
                    overSpawnAccum -= 1;
                }
            }

            const margin = ENTITY_SIZE * 0.5 + 14;
            for (const e of enemies) {
                e.alpha = Math.min(1, e.alpha + dt * 0.85);
                e.retargetTimer -= dt;
                const dx = e.targetX - e.x;
                const dy = e.targetY - e.y;
                const dist = Math.hypot(dx, dy);
                if (e.retargetTimer <= 0 || dist < 18) {
                    pickRandomEnemyTarget(e, true);
                }
                const spd = e.driftSpeed || 22;
                const steer = Math.min(1, dt * 1.2);
                e.vx += ((dist > 1 ? (dx / dist) * spd : 0) - e.vx) * steer;
                e.vy += ((dist > 1 ? (dy / dist) * spd : 0) - e.vy) * steer;
                e.x += e.vx * dt;
                e.y += e.vy * dt;

                if (e.x < margin) { e.x = margin; e.vx = Math.abs(e.vx); }
                if (e.x > GAME_W - margin) { e.x = GAME_W - margin; e.vx = -Math.abs(e.vx); }
                if (e.y < margin) { e.y = margin; e.vy = Math.abs(e.vy); }
                if (e.y > GAME_H - margin) { e.y = GAME_H - margin; e.vy = -Math.abs(e.vy); }
            }

            if (stateTime >= OVER_FADE_START) {
                const u = Math.min(1, (stateTime - OVER_FADE_START) / OVER_FADE_DURATION);
                sceneAlpha = 1 - gentleMoveEase(u);
            }

            if (stateTime >= OVER_FADE_START + OVER_FADE_DURATION + OVER_BLACK_HOLD) {
                finishGame1GameOver();
            }
        }
    }

    function finishGame1GameOver() {
        gameState = 'gameoverCheck';
        const finalScore = g1Score;
        const fetchPromise = g1RankFetchPromise || Promise.resolve();
        const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1200));

        Promise.race([fetchPromise, timeoutPromise]).then(() => {
            if (gameState !== 'gameoverCheck' || app.getCurrentRoute() !== 'arcade' || isScoreboardOpen) {
                return;
            }
            if (qualifiesForTop10('game1', finalScore)) {
                gameState = 'nameEntry';
                openNameEntry({
                    container: gameBox,
                    gameId: 'game1',
                    score: finalScore,
                    onComplete: () => {
                        if (app.getCurrentRoute() === 'arcade' && !isScoreboardOpen) {
                            resetGameToIdle({ fadeInTriangle: true });
                        } else {
                            resetGameToIdle({ fadeInTriangle: false });
                        }
                    }
                });
            } else {
                resetGameToIdle({ fadeInTriangle: true });
            }
        });
    }

    function drawEquilateralTriangle(ctx, cx, cy, r, fillColor) {
        const hw = r * Math.sqrt(3) * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx - hw, cy + r * 0.5);
        ctx.lineTo(cx + hw, cy + r * 0.5);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
    }

    function drawEnemySquare(ctx, cx, cy, alpha = 1, flash = false) {
        const half = ENTITY_SIZE * 0.5;
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.fillStyle = flash ? themeFg : themeBg;
        ctx.strokeStyle = themeFg;
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - half, cy - half, ENTITY_SIZE, ENTITY_SIZE);
        ctx.strokeRect(cx - half, cy - half, ENTITY_SIZE, ENTITY_SIZE);
        ctx.restore();
    }

    function drawPlayer(ctx) {
        if (player.hits >= 4) {
            drawEnemySquare(ctx, player.x, player.y, 1, false);
            return;
        }

        const r = TRI_R * g1BtnPress.scale;

        ctx.save();
        if (player.invuln > 0 && Math.floor(player.invuln * 18) % 2 === 0) {
            ctx.globalAlpha *= 0.55;
        }

        drawEquilateralTriangle(ctx, player.x, player.y, r, themeFg);

        // 수동 종료(exiting) 시에는 손상 구멍도 자연스럽게 사라지며 원래 온전한 세모로 복귀
        const holeScale = gameState === 'exiting' ? g1ExitEntitiesAlpha : 1;
        if (holeScale > 0.01) {
            if (player.hits === 1) {
                drawEquilateralTriangle(ctx, player.x, player.y, r * 0.30 * holeScale, themeBg);
            } else if (player.hits === 2) {
                drawEquilateralTriangle(ctx, player.x, player.y, r * 0.56 * holeScale, themeBg);
            } else if (player.hits === 3) {
                drawEquilateralTriangle(ctx, player.x, player.y, r * 0.81 * holeScale, themeBg);
            }
        }
        ctx.restore();
    }

    function renderGame() {
        const cw = gameCanvas.width;
        const ch = gameCanvas.height;
        if (cw <= 0 || ch <= 0) return;

        const scaleX = cw / GAME_W;
        const scaleY = ch / GAME_H;

        gameCtx.setTransform(1, 0, 0, 1, 0, 0);
        // 캔버스 배경을 투명으로 비워두어 .arcade-screen 배경색과 전환 속도를 100% 일치시킴
        gameCtx.clearRect(0, 0, cw, ch);

        gameCtx.save();
        gameCtx.scale(scaleX, scaleY);
        gameCtx.globalAlpha = sceneAlpha;

        if (gameState === 'gameoverCheck' || gameState === 'nameEntry') {
            gameCtx.restore();
            return;
        }

        if (gameState === 'idle' || gameState === 'resetting') {
            gameCtx.save();
            gameCtx.globalAlpha = idleTriangleAlpha;
            drawEquilateralTriangle(gameCtx, PLAYER_START_X, PLAYER_START_Y, TRI_R * g1BtnPress.scale, themeFg);
            gameCtx.restore();
            gameCtx.restore();
            return;
        }

        const entitiesAlpha = gameState === 'exiting' ? g1ExitEntitiesAlpha : 1;

        gameCtx.save();
        gameCtx.beginPath();
        gameCtx.rect(1, 1, GAME_W - 2, GAME_H - 2);
        gameCtx.clip();

        if (playerBullets.length > 0 && overBulletAlpha > 0 && entitiesAlpha > 0.005) {
            gameCtx.save();
            gameCtx.globalAlpha *= (gameState === 'gameover' ? overBulletAlpha : 1) * entitiesAlpha;
            gameCtx.fillStyle = themeFg;
            for (const b of playerBullets) {
                gameCtx.beginPath();
                gameCtx.arc(b.x, b.y, BULLET_RADIUS, 0, Math.PI * 2);
                gameCtx.fill();
            }
            gameCtx.restore();
        }

        if (enemyBullets.length > 0 && overBulletAlpha > 0 && entitiesAlpha > 0.005) {
            gameCtx.save();
            gameCtx.globalAlpha *= (gameState === 'gameover' ? overBulletAlpha : 1) * entitiesAlpha;
            gameCtx.fillStyle = themeBg;
            gameCtx.strokeStyle = themeFg;
            gameCtx.lineWidth = 1.6;
            for (const b of enemyBullets) {
                gameCtx.beginPath();
                gameCtx.arc(b.x, b.y, BULLET_RADIUS, 0, Math.PI * 2);
                gameCtx.fill();
                gameCtx.stroke();
            }
            gameCtx.restore();
        }

        if (entitiesAlpha > 0.005) {
            for (const e of enemies) {
                drawEnemySquare(gameCtx, e.x, e.y, e.alpha * entitiesAlpha, e.hitFlash > 0);
            }
        }

        drawPlayer(gameCtx);

        gameCtx.restore();

        if (borderAlpha > 0.001) {
            gameCtx.save();
            gameCtx.globalAlpha *= borderAlpha;
            gameCtx.strokeStyle = themeFg;
            gameCtx.lineWidth = 1.8;
            gameCtx.strokeRect(1, 1, GAME_W - 2, GAME_H - 2);
            gameCtx.restore();
        }

        gameCtx.restore();
    }

    // ============================================================
    // === 2번째 게임 엔진 (오각형~다각형 회전 타이밍 게임) ===
    // ============================================================
    const G2_SIZE = 700;
    const G2_CX = G2_SIZE / 2;
    const G2_CY = G2_SIZE / 2;
    const G2_SHAPES = [3, 4, 5, 6, 7]; // 삼각형 ~ 칠각형 (총 5종)

    // 도형별 시각적 균형을 맞춘 외곽 큰 도형 반지름 (첫번째 게임 네모박스보다 살짝 작게) & 중앙 버튼 반지름
    const G2_OUTER_RADIUS = { 3: 294, 4: 282, 5: 274, 6: 266, 7: 262 };
    const G2_BTN_RADIUS = { 3: 19.5, 4: 18.0, 5: 16.5, 6: 15.8, 7: 15.5 };
    const G2_DOUBLE_HALF_GAP = 3.7; // 엇갈린 도형의 가는 두 줄 사이 반폭 (전체 간격 ~7.4px)

    const G2_REVEAL_DURATION = 1.15;
    const G2_START_SETTLE = 0.52;
    const G2_MORPH_DURATION = 0.64;
    const G2_EXIT_DURATION = 0.90;
    const G2_OVER_HOLD = 0.55;
    const G2_OVER_FADE = 1.15;
    const G2_RESET_FADE = 0.85;

    const g2BtnPress = createButtonPressState();

    // 'idle' | 'revealing' | 'playing' | 'morphing' | 'gameover' | 'gameoverCheck' | 'nameEntry' | 'exiting' | 'resetting'
    let g2State = 'idle';
    let g2StateTime = 0;
    let g2PlayTime = 0;
    let g2Score = 0;
    let g2RankFetchPromise = null;
    let g2Sides = 5;
    let g2PendingSides = 5;
    let g2ShapeBag = [];
    let g2ShapePasses = 0;
    let g2Misses = 0;

    let g2OuterAlpha = 0;
    let g2IdleBtnAlpha = 1;
    let g2ExitStartAlpha = 1;
    let g2ExitSwappedToPentagon = false;
    let g2MorphProgress = 0;
    let g2MorphSwapped = false;

    // 회전 상태 머신
    let g2Phase = 'dwell'; // 'dwell' | 'rotating'
    let g2PhaseTime = 0;
    let g2PhaseDur = 0.5;
    let g2HalfStep = 1;           // 짝수 = 겹쳐짐(Aligned), 홀수 = 엇갈림(Staggered)
    let g2TargetHalfStep = 1;
    let g2FromAngle = Math.PI / 5;
    let g2ToAngle = Math.PI / 5;
    let g2Angle = Math.PI / 5;
    let g2RotScale = 1;
    let g2BeatHit = false;
    let g2LateGraceTimer = 0;
    let g2InputCooldown = 0;
    let g2PhasePostDwellMul = 1.0;
    let g2StepQueue = [];

    // 통과(Pass) & 실패(Miss) 전용 모던 인터랙션 이펙트 상태
    let g2PassRings = [];         // 통과 시 바깥으로 퍼지는 얇은 동심 다각형 공명 링
    let g2PassFlash = 0;          // 통과 시 한 선 도형 & 중앙 버튼의 부드러운 강조 펄스
    let g2MissShake = 0;          // 실패 시 좌우 감쇠 진동
    let g2MissFracture = 0;       // 실패 시 점선 파열 플래시 & 미세 수축
    let g2MissBtnPulse = 0;       // 실패 시 중앙 버튼 손상 구멍 확장 펄스

    function resizeGame2Canvas() {
        const dpr = window.devicePixelRatio || 1;
        const rect = game2Box.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            game2Canvas.width = Math.round(rect.width * dpr);
            game2Canvas.height = Math.round(rect.height * dpr);
        } else {
            game2Canvas.width = Math.round(G2_SIZE * dpr);
            game2Canvas.height = Math.round(G2_SIZE * dpr);
        }
        renderGame2();
    }

    function nextG2Shape(excludeSides) {
        if (g2ShapeBag.length === 0) {
            g2ShapeBag = G2_SHAPES.slice();
            for (let i = g2ShapeBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = g2ShapeBag[i];
                g2ShapeBag[i] = g2ShapeBag[j];
                g2ShapeBag[j] = tmp;
            }
        }
        const idx = g2ShapeBag.findIndex((n) => n !== excludeSides);
        if (idx === -1) {
            const others = G2_SHAPES.filter((n) => n !== excludeSides);
            return others[Math.floor(Math.random() * others.length)];
        }
        return g2ShapeBag.splice(idx, 1)[0];
    }

    function resetGame2ToIdle({ fadeInButton = false } = {}) {
        g2State = fadeInButton ? 'resetting' : 'idle';
        setGameRunning('game2', false);
        g2StateTime = 0;
        g2PlayTime = 0;
        g2Score = 0;
        g2RankFetchPromise = null;
        g2Sides = 5;
        g2PendingSides = 5;
        g2ShapeBag = [];
        g2ShapePasses = 0;
        g2Misses = 0;

        g2OuterAlpha = 0;
        g2IdleBtnAlpha = fadeInButton ? 0 : 1;
        g2ExitSwappedToPentagon = false;
        g2MorphProgress = 0;
        g2MorphSwapped = false;

        g2Phase = 'dwell';
        g2PhaseTime = 0;
        g2PhaseDur = 0.5;
        g2HalfStep = 1;
        g2TargetHalfStep = 1;
        g2FromAngle = Math.PI / 5;
        g2ToAngle = Math.PI / 5;
        g2Angle = Math.PI / 5;
        g2RotScale = 1;
        g2BeatHit = false;
        g2LateGraceTimer = 0;
        g2InputCooldown = 0;
        g2PhasePostDwellMul = 1.0;
        g2StepQueue = [];

        g2PassRings = [];
        g2PassFlash = 0;
        g2MissShake = 0;
        g2MissFracture = 0;
        g2MissBtnPulse = 0;

        renderGame2();
        app.refreshCursor();
    }

    function startGame2() {
        // 다른 게임이 실행 중이면 충돌 방지를 위해 정리
        if (gameState !== 'idle') {
            resetGameToIdle({ fadeInTriangle: false });
        }
        if (g3State !== 'idle') {
            resetGame3ToIdle({ fadeInButton: false });
        }
        g2State = 'revealing';
        g2StateTime = 0;
        g2PlayTime = 0;
        g2Score = 0;
        g2RankFetchPromise = null;
        g2Sides = 5;
        g2PendingSides = 5;
        g2ShapeBag = [];
        g2ShapePasses = 0;
        g2Misses = 0;
        g2OuterAlpha = 0;
        g2IdleBtnAlpha = 1;
        g2HalfStep = 1; // 모서리가 엇갈린 오각형으로 시작
        g2TargetHalfStep = 1;
        g2Angle = Math.PI / 5;
        g2FromAngle = g2Angle;
        g2ToAngle = g2Angle;
        g2RotScale = 1;
        g2Phase = 'dwell';
        g2PhaseTime = 0;
        g2PhaseDur = G2_START_SETTLE;
        g2BeatHit = false;
        g2LateGraceTimer = 0;
        g2InputCooldown = 0;
        g2PhasePostDwellMul = 1.0;
        g2StepQueue = [];
        g2PassRings = [];
        g2PassFlash = 0;
        g2MissShake = 0;
        g2MissFracture = 0;
        g2MissBtnPulse = 0;

        setGameRunning('game2', true);
        loadScoreboardGame('game2');
        triggerButtonPressPulse(g2BtnPress);
        app.refreshCursor();
    }

    function triggerGame2ManualExit() {
        g2State = 'exiting';
        setGameRunning('game2', false);
        g2StateTime = 0;
        g2ExitStartAlpha = g2OuterAlpha;
        g2ExitSwappedToPentagon = (g2Sides === 5);
        g2StepQueue = [];
        g2LateGraceTimer = 0;
        triggerButtonPressPulse(g2BtnPress);
        app.refreshCursor();
    }

    function getGame2Difficulty() {
        const stage = Math.floor(g2PlayTime / STAGE_DURATION) + 1;
        const s = stage - 1;
        return {
            stage,
            // 레벨이 오를수록 회전 속도가 점점 빨라짐 (1레벨: 0.84초 -> 10레벨: ~0.34초)
            baseRotDur: Math.max(0.24, 0.84 * Math.pow(0.905, s)),
            // 겹쳐졌을 때 타이밍 유지 시간
            alignedDwell: Math.max(0.23, 0.56 * Math.pow(0.92, s)),
            // 엇갈려 있을 때 기본 대기 시간
            staggerDwell: Math.max(0.14, 0.42 * Math.pow(0.91, s)),
            // 다양한 특수 패턴 등장 확률 (레벨 1은 0, 레벨이 오를수록 자주 등장)
            patternChance: stage === 1 ? 0 : Math.min(0.84, 0.24 + (stage - 2) * 0.11)
        };
    }

    // 레벨별 다양한 회전 패턴 생성기
    function enqueueNextGame2Pattern(diff) {
        const isAlignedNow = (g2HalfStep % 2 === 0);

        // 레벨 1: 항상 시계방향(+1), 엇갈림 <-> 겹침 규칙적 반복, 일정한 쉬운 속도
        if (diff.stage === 1) {
            g2StepQueue.push({
                deltaSteps: 1,
                speedMul: 1.0,
                postDwellMul: 1.0
            });
            return;
        }

        const randDir = () => (Math.random() < 0.5 ? 1 : -1);
        const roll = Math.random();

        // 특수 패턴 등장 (레벨이 오를수록 빈도 및 변주 확대)
        if (roll < diff.patternChance) {
            const patterns = ['slowThenBurst', 'reverseFeint', 'doubleAlign', 'staggerFake'];
            if (diff.stage >= 3) patterns.push('rapidCombo', 'bigSweep');
            if (diff.stage >= 4) patterns.push('slowToUltraSnap');

            const chosen = patterns[Math.floor(Math.random() * patterns.length)];

            if (chosen === 'slowThenBurst') {
                // 느리게 회전해 긴장을 늦춘 뒤, 갑자기 아주 빠르게 연속 회전
                const dir = randDir();
                if (!isAlignedNow) {
                    g2StepQueue.push({ deltaSteps: dir * 2, speedMul: 1.65, postDwellMul: 0.28 });
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.54, postDwellMul: 1.0 });
                    g2StepQueue.push({ deltaSteps: -dir * 1, speedMul: 0.52, postDwellMul: 0.30 });
                    g2StepQueue.push({ deltaSteps: -dir * 1, speedMul: 0.50, postDwellMul: 1.0 });
                } else {
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 1.60, postDwellMul: 0.28 });
                    g2StepQueue.push({ deltaSteps: dir * 2, speedMul: 0.56, postDwellMul: 0.25 });
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.52, postDwellMul: 1.0 });
                }
                return;
            }

            if (chosen === 'reverseFeint') {
                // 시계 <-> 반시계 방향을 급격히 뒤집는 진자 패턴
                const dir = randDir();
                g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.82, postDwellMul: isAlignedNow ? 0.45 : 1.0 });
                g2StepQueue.push({ deltaSteps: -dir * 1, speedMul: 0.66, postDwellMul: isAlignedNow ? 1.0 : 0.40 });
                g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.62, postDwellMul: isAlignedNow ? 0.45 : 1.0 });
                return;
            }

            if (chosen === 'doubleAlign') {
                // 겹쳐진 상태에서 꼭짓점 1칸(2 half-step) 돌아 다시 겹치는 연속 타이밍
                const dir = randDir();
                if (!isAlignedNow) {
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.90, postDwellMul: 0.98 });
                }
                g2StepQueue.push({ deltaSteps: dir * 2, speedMul: 0.78, postDwellMul: 1.0 });
                if (diff.stage >= 4 && Math.random() < 0.5) {
                    g2StepQueue.push({ deltaSteps: -dir * 2, speedMul: 0.72, postDwellMul: 1.0 });
                }
                return;
            }

            if (chosen === 'staggerFake') {
                // 엇갈린 상태에서 2칸 돌아 다시 엇갈림(페이크) -> 직후 빠른 스냅으로 겹침
                const dir = randDir();
                if (isAlignedNow) {
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 0.85, postDwellMul: 0.45 });
                }
                g2StepQueue.push({ deltaSteps: dir * 2, speedMul: 0.76, postDwellMul: 0.35 });
                g2StepQueue.push({ deltaSteps: -dir * 1, speedMul: 0.58, postDwellMul: 1.0 });
                return;
            }

            if (chosen === 'rapidCombo') {
                // 엇갈림을 짧게 치고 빠르게 연속 회전하는 리듬 콤보
                const dir = randDir();
                const count = diff.stage >= 5 ? 4 : 3;
                let simAligned = isAlignedNow;
                for (let i = 0; i < count; i++) {
                    const stepDir = (i % 2 === 0 || Math.random() < 0.65) ? dir : -dir;
                    simAligned = !simAligned;
                    g2StepQueue.push({
                        deltaSteps: stepDir * 1,
                        speedMul: 0.56 + Math.random() * 0.14,
                        postDwellMul: simAligned ? 0.96 : 0.28
                    });
                }
                return;
            }

            if (chosen === 'bigSweep') {
                // 3칸(1.5 꼭짓점) 크게 휘감으며 회전
                const dir = randDir();
                g2StepQueue.push({
                    deltaSteps: dir * 3,
                    speedMul: 1.05 + Math.random() * 0.2,
                    postDwellMul: 1.0
                });
                return;
            }

            if (chosen === 'slowToUltraSnap') {
                // 극단적으로 느리게 끌다가 순간적으로 초고속 스냅
                const dir = randDir();
                if (isAlignedNow) {
                    g2StepQueue.push({ deltaSteps: dir * 1, speedMul: 1.75, postDwellMul: 0.22 });
                } else {
                    g2StepQueue.push({ deltaSteps: dir * 2, speedMul: 1.80, postDwellMul: 0.18 });
                }
                g2StepQueue.push({ deltaSteps: -dir * 1, speedMul: 0.48, postDwellMul: 1.0 });
                return;
            }
        }

        // 일반 무작위 스텝 (레벨 2 이상에서는 방향·속도·회전 정도가 무작위로 변주됨)
        const dir = randDir();
        const speedOptions = diff.stage === 2
            ? [0.80, 1.0, 1.25]
            : [0.62, 0.82, 1.0, 1.28, 1.52];
        const speedMul = speedOptions[Math.floor(Math.random() * speedOptions.length)];

        let mag = 1;
        if (diff.stage >= 2) {
            const rMag = Math.random();
            if (diff.stage >= 4 && rMag > 0.78) mag = 3;
            else if (rMag > 0.66) mag = 2;
        }

        const nextAligned = ((g2HalfStep + dir * mag) % 2 === 0);
        g2StepQueue.push({
            deltaSteps: dir * mag,
            speedMul,
            postDwellMul: nextAligned ? 1.0 : (0.65 + Math.random() * 0.45)
        });
    }

    function beginNextGame2Rotation() {
        const diff = getGame2Difficulty();
        if (g2StepQueue.length === 0) {
            enqueueNextGame2Pattern(diff);
        }
        const nextStep = g2StepQueue.shift();

        // 직전 상태가 겹쳐짐이었는데 아직 통과하지 못했다면 짧은 지각 허용(75ms) 부여
        if (g2HalfStep % 2 === 0 && !g2BeatHit) {
            g2LateGraceTimer = 0.075;
        }

        g2Phase = 'rotating';
        g2PhaseTime = 0;
        const mag = Math.abs(nextStep.deltaSteps);
        const magScale = mag === 1 ? 1.0 : (mag === 2 ? 1.24 : 1.44);
        g2PhaseDur = Math.max(0.20, diff.baseRotDur * nextStep.speedMul * magScale);

        g2FromAngle = g2Angle;
        g2TargetHalfStep = g2HalfStep + nextStep.deltaSteps;
        g2ToAngle = g2FromAngle + nextStep.deltaSteps * (Math.PI / g2Sides);
        g2RotScale = 1;
        g2BeatHit = false;
        g2PhasePostDwellMul = nextStep.postDwellMul || 1.0;
    }

    function triggerGame2Pass({ isLateRescue = false } = {}) {
        if (!isLateRescue) {
            g2BeatHit = true;
        }
        g2LateGraceTimer = 0;
        g2InputCooldown = 0.20;
        g2ShapePasses += 1;
        g2Score += 100; // 겹쳐질 때 스페이스바 통과마다 100점

        // 통과 시 모던하고 감각적인 공명 링 + 미세 선 강조
        g2PassFlash = 1.0;
        g2PassRings.push({
            sides: g2Sides,
            progress: 0,
            isClear: g2ShapePasses >= g2Sides
        });

        // 자신의 모서리 개수(N)만큼 통과하면 다음 도형으로 전환
        if (g2ShapePasses >= g2Sides) {
            // 선입력으로 통과한 경우 정위치로 깔끔히 정렬 후 모핑 시작
            if (!isLateRescue && g2Phase === 'rotating' && (g2TargetHalfStep % 2 === 0)) {
                g2Angle = g2ToAngle;
                g2HalfStep = g2TargetHalfStep;
                g2RotScale = 1;
            }
            g2PendingSides = nextG2Shape(g2Sides);
            g2State = 'morphing';
            g2StateTime = 0;
            g2MorphProgress = 0;
            g2MorphSwapped = false;
            g2StepQueue = [];
            g2LateGraceTimer = 0;
        }
    }

    function triggerGame2Miss() {
        g2Misses += 1;
        g2InputCooldown = 0.28;
        g2LateGraceTimer = 0;

        // 실패 시 통과와는 완전히 다른 인터랙션: 미세 진동 + 파열 점선 플래시 + 중앙 손상 구멍 확장
        g2MissShake = 1.0;
        g2MissFracture = 1.0;
        g2MissBtnPulse = 1.0;

        if (g2Misses >= 4) {
            g2State = 'gameover';
            g2StateTime = 0;
            g2StepQueue = [];
            // 게임 오버 연출이 진행되는 동안 최신 상위 10등 기록을 미리 동기화
            g2RankFetchPromise = loadScoreboardGame('game2', { forceRefresh: true });
            app.refreshCursor();
        }
    }

    function handleGame2SpacePress() {
        if (g2State !== 'playing') return;
        if (g2InputCooldown > 0) return;

        // 1) 직전 겹침 비트의 아주 짧은 지각 허용 구간(75ms) 내 입력 -> 통과 (다음 incoming 비트와 독립 처리)
        if (g2Phase === 'rotating' && g2LateGraceTimer > 0) {
            triggerGame2Pass({ isLateRescue: true });
            return;
        }

        // 2) 현재 겹쳐짐 상태(dwell)에 머물러 있고 아직 통과 전 -> 통과
        if (g2Phase === 'dwell' && (g2HalfStep % 2 === 0)) {
            if (!g2BeatHit) {
                triggerGame2Pass();
                return;
            } else {
                // 이미 통과한 비트에서 중복 입력 -> 실패
                triggerGame2Miss();
                return;
            }
        }

        // 3) 겹쳐짐 상태로 착지하기 직전(선입력 허용 ~115ms) -> 통과
        if (g2Phase === 'rotating' && (g2TargetHalfStep % 2 === 0) && !g2BeatHit) {
            const remaining = g2PhaseDur - g2PhaseTime;
            const angleDiff = Math.abs(g2ToAngle - g2Angle);
            if (remaining <= 0.115 || angleDiff <= 0.16) {
                triggerGame2Pass();
                return;
            }
        }

        // 4) 그 외 엇갈려 있을 때 눌렀으면 목숨 감소
        triggerGame2Miss();
    }

    function isPointInGame2CenterButton(clientX, clientY) {
        if (
            app.getCurrentRoute() !== 'arcade' ||
            !arcadeScreen.classList.contains('revealed') ||
            isScoreboardOpen
        ) {
            return false;
        }
        const clickable =
            g2State === 'idle' ||
            g2State === 'revealing' ||
            g2State === 'playing' ||
            g2State === 'morphing';
        if (!clickable) return false;

        const rect = game2Canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
            return false;
        }
        const gx = ((clientX - rect.left) / rect.width) * G2_SIZE;
        const gy = ((clientY - rect.top) / rect.height) * G2_SIZE;
        const btnR = G2_BTN_RADIUS[g2Sides] || 17;
        const dx = gx - G2_CX;
        const dy = gy - G2_CY;
        return (dx * dx + dy * dy) <= Math.pow(btnR + 14, 2);
    }

    function updateGame2(dt) {
        g2StateTime += dt;
        updateButtonPressState(g2BtnPress, dt);

        if (g2PassFlash > 0) g2PassFlash = Math.max(0, g2PassFlash - dt * 2.4);
        if (g2MissShake > 0) g2MissShake = Math.max(0, g2MissShake - dt * 2.8);
        if (g2MissFracture > 0) g2MissFracture = Math.max(0, g2MissFracture - dt * 2.6);
        if (g2MissBtnPulse > 0) g2MissBtnPulse = Math.max(0, g2MissBtnPulse - dt * 2.8);
        if (g2InputCooldown > 0) g2InputCooldown = Math.max(0, g2InputCooldown - dt);

        for (let i = g2PassRings.length - 1; i >= 0; i--) {
            const ring = g2PassRings[i];
            ring.progress += dt / (ring.isClear ? 0.72 : 0.56);
            if (ring.progress >= 1) {
                g2PassRings.splice(i, 1);
            }
        }

        if (g2State === 'idle' || g2State === 'gameoverCheck' || g2State === 'nameEntry') {
            return;
        }

        if (g2State === 'resetting') {
            const u = Math.min(1, g2StateTime / G2_RESET_FADE);
            g2IdleBtnAlpha = fillEase(u);
            if (u >= 1) {
                g2IdleBtnAlpha = 1;
                g2State = 'idle';
                g2StateTime = 0;
                app.refreshCursor();
            }
            return;
        }

        if (g2State === 'exiting') {
            const u = Math.min(1, g2StateTime / G2_EXIT_DURATION);
            const eased = fillEase(u);
            g2OuterAlpha = g2ExitStartAlpha * (1 - eased);
            // 다른 도형(삼각형 등)에서 수동 종료했다면 중간 시점에 자연스럽게 오각형으로 복원
            if (!g2ExitSwappedToPentagon && u >= 0.45) {
                g2ExitSwappedToPentagon = true;
                g2Sides = 5;
            }
            if (u >= 1) {
                resetGame2ToIdle({ fadeInButton: false });
            }
            return;
        }

        if (g2State === 'revealing') {
            const u = Math.min(1, g2StateTime / G2_REVEAL_DURATION);
            g2OuterAlpha = fillEase(u);
            if (u >= 1) {
                g2OuterAlpha = 1;
                g2State = 'playing';
                g2StateTime = 0;
                g2PlayTime = 0;
                g2Phase = 'dwell';
                g2PhaseTime = 0;
                g2PhaseDur = G2_START_SETTLE;
            }
            return;
        }

        if (g2State === 'morphing') {
            // 모서리 개수만큼 통과 완료 -> 다음 도형(삼각형~칠각형 중 다른 도형)으로 감각적 전환
            g2MorphProgress = Math.min(1, g2StateTime / G2_MORPH_DURATION);
            if (!g2MorphSwapped && g2MorphProgress >= 0.44) {
                g2MorphSwapped = true;
                g2Sides = g2PendingSides;
                g2ShapePasses = 0;
                g2HalfStep = 1; // 새 도형도 엇갈린 상태로 시작
                g2TargetHalfStep = 1;
                g2Angle = Math.PI / g2Sides;
                g2FromAngle = g2Angle;
                g2ToAngle = g2Angle;
                g2RotScale = 1;
                g2BeatHit = false;
            }
            if (g2MorphProgress >= 1) {
                g2State = 'playing';
                g2StateTime = 0;
                g2Phase = 'dwell';
                g2PhaseTime = 0;
                g2PhaseDur = 0.52;
            }
            return;
        }

        if (g2State === 'gameover') {
            if (g2StateTime >= G2_OVER_HOLD) {
                const u = Math.min(1, (g2StateTime - G2_OVER_HOLD) / G2_OVER_FADE);
                g2OuterAlpha = 1 - gentleMoveEase(u);
                if (u >= 1) {
                    finishGame2GameOver();
                }
            }
            return;
        }

        if (g2State === 'playing') {
            g2PlayTime += dt;
            g2PhaseTime += dt;

            // 직전 겹침 비트의 지각 허용 시간 만료 시 목숨 감소 처리
            if (g2LateGraceTimer > 0) {
                g2LateGraceTimer -= dt;
                if (g2LateGraceTimer <= 0) {
                    g2LateGraceTimer = 0;
                    triggerGame2Miss();
                    if (g2State !== 'playing') return;
                }
            }

            if (g2Phase === 'dwell') {
                g2RotScale = 1;
                if (g2PhaseTime >= g2PhaseDur) {
                    beginNextGame2Rotation();
                }
                return;
            }

            if (g2Phase === 'rotating') {
                const u = Math.min(1, g2PhaseTime / g2PhaseDur);
                // 느리게 출발해서 빠르게 착 붙는 쫀득한 회전 곡선
                const rotEased = g2SnapInEase(u);
                g2Angle = g2FromAngle + (g2ToAngle - g2FromAngle) * rotEased;

                // 회전 시작 시 아주 살짝 작아졌다가 회전이 끝날 때 느리게->빠르게 원래 크기로 스냅 복귀
                if (u <= 0.45) {
                    const t1 = u / 0.45;
                    g2RotScale = 1.0 - 0.062 * g2ScaleEase(t1);
                } else {
                    const t2 = (u - 0.45) / 0.55;
                    g2RotScale = 0.938 + 0.062 * g2ScaleEase(t2);
                }

                if (u >= 1) {
                    g2Angle = g2ToAngle;
                    g2HalfStep = g2TargetHalfStep;
                    g2RotScale = 1;
                    g2Phase = 'dwell';
                    g2PhaseTime = 0;

                    const diff = getGame2Difficulty();
                    const isAligned = (g2HalfStep % 2 === 0);
                    g2PhaseDur = isAligned
                        ? Math.max(0.22, diff.alignedDwell * g2PhasePostDwellMul)
                        : Math.max(0.08, diff.staggerDwell * g2PhasePostDwellMul);
                }
            }
        }
    }

    function finishGame2GameOver() {
        g2State = 'gameoverCheck';
        const finalScore = g2Score;
        const fetchPromise = g2RankFetchPromise || Promise.resolve();
        const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1200));

        Promise.race([fetchPromise, timeoutPromise]).then(() => {
            if (g2State !== 'gameoverCheck' || app.getCurrentRoute() !== 'arcade' || isScoreboardOpen) {
                return;
            }
            if (qualifiesForTop10('game2', finalScore)) {
                g2State = 'nameEntry';
                openNameEntry({
                    container: game2Box,
                    gameId: 'game2',
                    score: finalScore,
                    onComplete: () => {
                        if (app.getCurrentRoute() === 'arcade' && !isScoreboardOpen) {
                            resetGame2ToIdle({ fadeInButton: true });
                        } else {
                            resetGame2ToIdle({ fadeInButton: false });
                        }
                    }
                });
            } else {
                resetGame2ToIdle({ fadeInButton: true });
            }
        });
    }

    function traceRegularPolygonPath(ctx, cx, cy, sides, radius, rotOffset) {
        const baseAngle = -Math.PI / 2 + rotOffset;
        const step = (Math.PI * 2) / sides;
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const a = baseAngle + i * step;
            const x = cx + Math.cos(a) * radius;
            const y = cy + Math.sin(a) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    // 선 자체의 테두리만 있는 것 같은 가는 두 줄의 평행 다각형 그리기
    function drawDoubleLinePolygon(ctx, cx, cy, sides, radius, rotOffset, halfGap, strokeColor, lineWidth) {
        const cosHalf = Math.cos(Math.PI / sides);
        const dr = halfGap / cosHalf; // 모든 변에서 정확히 일정한 평행 선 간격 유지
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = 'miter';

        traceRegularPolygonPath(ctx, cx, cy, sides, radius + dr, rotOffset);
        ctx.stroke();

        traceRegularPolygonPath(ctx, cx, cy, sides, Math.max(8, radius - dr), rotOffset);
        ctx.stroke();
    }

    function drawGame2CenterButton(ctx, cx, cy, sides, baseRadius, alpha) {
        let morphScale = 1;
        if (g2State === 'morphing') {
            if (g2MorphProgress < 0.44) {
                morphScale = 1 - 0.30 * fillEase(g2MorphProgress / 0.44);
            } else {
                morphScale = 0.70 + 0.30 * fillEase((g2MorphProgress - 0.44) / 0.56);
            }
        } else if (g2State === 'exiting' && !g2ExitSwappedToPentagon) {
            const u = Math.min(1, g2StateTime / (G2_EXIT_DURATION * 0.45));
            morphScale = 1 - 0.28 * fillEase(u);
        } else if (g2State === 'exiting' && g2ExitSwappedToPentagon && g2StateTime > G2_EXIT_DURATION * 0.45) {
            const u = Math.min(1, (g2StateTime - G2_EXIT_DURATION * 0.45) / (G2_EXIT_DURATION * 0.55));
            morphScale = 0.72 + 0.28 * fillEase(u);
        }

        const passScale = 1 + 0.12 * Math.sin(g2PassFlash * Math.PI);
        const missScale = 1 - 0.08 * Math.sin(g2MissBtnPulse * Math.PI);
        const r = baseRadius * g2BtnPress.scale * morphScale * passScale * missScale;

        ctx.save();
        ctx.globalAlpha *= alpha;

        const displayMisses = (g2State === 'idle' || g2State === 'resetting') ? 0 : g2Misses;
        const holeAlpha = g2State === 'exiting' ? Math.max(0, g2OuterAlpha) : 1;

        // 바깥 채워진 다각형
        traceRegularPolygonPath(ctx, cx, cy, sides, r, 0);
        ctx.fillStyle = themeFg;
        ctx.fill();

        // 목숨 손실 단계별 중앙 내부 도형 (첫번째 게임과 동일한 4목숨 시각 메커니즘)
        if (displayMisses >= 1 && holeAlpha > 0.01) {
            let innerRatio = 0.30;
            if (displayMisses === 2) innerRatio = 0.56;
            else if (displayMisses >= 3) innerRatio = 0.81; // 3번째: 선으로만 이뤄진 도형

            const rInner = r * innerRatio * holeAlpha;
            if (rInner > 0.5) {
                traceRegularPolygonPath(ctx, cx, cy, sides, rInner, 0);
                ctx.fillStyle = themeBg;
                ctx.fill();
            }
        }

        ctx.restore();
    }

    function renderGame2() {
        const cw = game2Canvas.width;
        const ch = game2Canvas.height;
        if (cw <= 0 || ch <= 0) return;

        const scaleX = cw / G2_SIZE;
        const scaleY = ch / G2_SIZE;

        game2Ctx.setTransform(1, 0, 0, 1, 0, 0);
        game2Ctx.clearRect(0, 0, cw, ch);

        game2Ctx.save();
        game2Ctx.scale(scaleX, scaleY);

        // 실패 시 감쇠 가로 진동 오프셋
        const shakeX = g2MissShake > 0
            ? Math.sin(g2MissShake * Math.PI * 5.5) * 7.5 * g2MissShake
            : 0;
        const cx = G2_CX + shakeX;
        const cy = G2_CY;

        if (g2State === 'gameoverCheck' || g2State === 'nameEntry') {
            game2Ctx.restore();
            return;
        }

        // idle / resetting 상태에서는 중앙의 오각형 버튼만 표시
        if (g2State === 'idle' || g2State === 'resetting') {
            drawGame2CenterButton(game2Ctx, G2_CX, G2_CY, 5, G2_BTN_RADIUS[5], g2IdleBtnAlpha);
            game2Ctx.restore();
            return;
        }

        // 모핑 중 외곽 도형의 부드러운 축소/확대 및 투명도 전환
        let morphOuterAlpha = 1;
        let morphOuterScale = 1;
        if (g2State === 'morphing') {
            if (g2MorphProgress < 0.44) {
                const u = g2MorphProgress / 0.44;
                morphOuterAlpha = 1 - fillEase(u);
                morphOuterScale = 1 - 0.08 * fillEase(u);
            } else {
                const u = (g2MorphProgress - 0.44) / 0.56;
                morphOuterAlpha = fillEase(u);
                morphOuterScale = 0.92 + 0.08 * fillEase(u);
            }
        }

        const revealScale = g2State === 'revealing'
            ? (0.94 + 0.06 * g2OuterAlpha)
            : 1;
        const missContract = 1 - 0.025 * Math.sin(g2MissFracture * Math.PI);
        const baseR = (G2_OUTER_RADIUS[g2Sides] || 274) * revealScale * morphOuterScale * missContract;
        const outerAlpha = g2OuterAlpha * morphOuterAlpha;

        // 1) 통과(Pass) 인터랙션: 바깥으로 우아하게 퍼지는 얇은 동심 다각형 공명 링
        for (const ring of g2PassRings) {
            const eased = fillEase(ring.progress);
            const ringR = (G2_OUTER_RADIUS[ring.sides] || 274) * (1 + (ring.isClear ? 0.21 : 0.14) * eased);
            const ringAlpha = (1 - eased) * (ring.isClear ? 0.82 : 0.62) * g2OuterAlpha;
            if (ringAlpha > 0.01) {
                game2Ctx.save();
                game2Ctx.globalAlpha = ringAlpha;
                game2Ctx.strokeStyle = themeFg;
                game2Ctx.lineWidth = ring.isClear ? 1.8 : 1.3;
                traceRegularPolygonPath(game2Ctx, cx, cy, ring.sides, ringR, 0);
                game2Ctx.stroke();
                game2Ctx.restore();
            }
        }

        if (outerAlpha > 0.005) {
            // 2) 가만히 있는 한 선의 커다란 정다각형
            game2Ctx.save();
            game2Ctx.globalAlpha = outerAlpha;
            game2Ctx.strokeStyle = themeFg;
            game2Ctx.lineWidth = 2.0 + g2PassFlash * 1.6;
            game2Ctx.lineJoin = 'miter';
            if (g2MissFracture > 0.15) {
                game2Ctx.setLineDash([12, 8]);
            }
            traceRegularPolygonPath(game2Ctx, cx, cy, g2Sides, baseR, 0);
            game2Ctx.stroke();
            game2Ctx.restore();

            // 3) 회전하는 엇갈린 두 줄 정다각형 (선 자체의 테두리만 있는 가는 두 줄 디자인)
            game2Ctx.save();
            game2Ctx.globalAlpha = outerAlpha * (g2MissFracture > 0.2 ? 0.55 : 0.92);
            const rotR = baseR * g2RotScale;
            drawDoubleLinePolygon(
                game2Ctx,
                cx,
                cy,
                g2Sides,
                rotR,
                g2Angle,
                G2_DOUBLE_HALF_GAP,
                themeFg,
                1.2
            );
            game2Ctx.restore();

            // 4) 실패(Miss) 인터랙션: 꼭짓점 바깥쪽 짧은 절단선(틱) 플래시
            if (g2MissFracture > 0.02) {
                game2Ctx.save();
                game2Ctx.globalAlpha = g2MissFracture * 0.72 * outerAlpha;
                game2Ctx.strokeStyle = themeFg;
                game2Ctx.lineWidth = 1.4;
                const step = (Math.PI * 2) / g2Sides;
                const baseA = -Math.PI / 2;
                const tickIn = baseR - 14;
                const tickOut = baseR + 14;
                game2Ctx.beginPath();
                for (let i = 0; i < g2Sides; i++) {
                    const a = baseA + i * step;
                    game2Ctx.moveTo(cx + Math.cos(a) * tickIn, cy + Math.sin(a) * tickIn);
                    game2Ctx.lineTo(cx + Math.cos(a) * tickOut, cy + Math.sin(a) * tickOut);
                }
                game2Ctx.stroke();
                game2Ctx.restore();
            }
        }

        // 5) 중앙 게임 버튼 (도형 변경 + 4목숨 손상 표시 + 클릭 시 즉시 종료)
        const btnAlpha = g2State === 'gameover' ? Math.max(0, g2OuterAlpha) : 1;
        drawGame2CenterButton(game2Ctx, cx, cy, g2Sides, G2_BTN_RADIUS[g2Sides] || 16.5, btnAlpha);

        game2Ctx.restore();
    }

    // ============================================================
    // === 3번째 게임 엔진 (원 버튼 한국 당구 4구 게임) ===
    // ============================================================
    const G3_W = 920;
    const G3_H = 460;
    const G3_CX = G3_W / 2;
    const G3_CY = G3_H / 2;
    const G3_BALL_R = 14;              // 4구 공 반지름 (지름 28, 세모·오각형 버튼과 일관된 크기)
    const G3_WALL_PAD = 2;             // 당구대 내벽 테두리 여백
    const G3_MAX_LIVES = 5;            // 목숨 총 5개
    const G3_SCORE_PER_CAROM = 1000;   // 흰색 테두리 공 2개 모두 맞추면 1000점

    // 현실 당구 물리 파라미터
    const G3_SUBSTEPS = 8;
    const G3_BALL_RESTITUTION = 0.95;  // 구-구 탄성 반발 계수 (당구공 특유의 탄성 충돌)
    const G3_WALL_RESTITUTION = 0.87;  // 쿠션(벽) 반발 계수
    const G3_WALL_TANGENT_KEEP = 0.985;
    const G3_CLOTH_DRAG = 0.86;        // 고속 구간 천 저항
    const G3_ROLL_DECEL = 185;         // 일정한 구름 마찰 감속 (px/s^2)
    const G3_STOP_SPEED = 4.5;

    // 조작 및 파워 차징 파라미터
    const G3_MAX_CHARGE = 5.0;         // 최대 5초 누르면 최대 세기 발사
    const G3_MIN_SHOT_SPEED = 155;     // 스페이스바 짧게 탭했을 때 약한 발사 속도
    const G3_MAX_SHOT_SPEED = 1580;    // 5초 최대 차징 시 강력한 발사 속도

    // 연출 타이밍 (초)
    const G3_REVEAL_DURATION = 1.25;
    const G3_EXIT_DURATION = 0.95;
    const G3_OPP_WAIT_DURATION = 0.88;
    const G3_OVER_TRANSFORM_HOLD = 0.90;
    const G3_OVER_REPLACE_END = 2.30;
    const G3_OVER_NEWBALL_START = 2.50;
    const G3_OVER_NEWBALL_FADE = 1.00;
    const G3_OVER_RETURN_START = 3.65;
    const G3_OVER_RETURN_DUR = 2.25;
    const G3_OVER_TABLE_FADE_START = 3.85;
    const G3_OVER_TABLE_FADE_DUR = 1.85;
    const G3_OVER_END_TIME = 6.15;
    const G3_RESET_FADE = 0.85;

    const g3BtnPress = createButtonPressState();
    const g3Keys = { left: false, right: false };

    // 'idle' | 'revealing' | 'playing' | 'gameover' | 'gameoverCheck' | 'nameEntry' | 'exiting' | 'resetting'
    let g3State = 'idle';
    let g3StateTime = 0;
    let g3Score = 0;
    let g3Misses = 0;                  // 0 ~ 5 (5가 되면 목숨 전부 소진 -> 게임 오버)
    let g3TurnCount = 0;               // 턴 진행 수 (턴이 지날수록 상대 AI 난이도 상승)
    let g3RankFetchPromise = null;

    let g3BorderAlpha = 0;
    let g3OtherBallsAlpha = 0;
    let g3IdleBtnAlpha = 1;
    let g3ExitStartBorder = 1;
    let g3ExitStartX = G3_CX;
    let g3ExitStartY = G3_CY;

    // 4개의 공 배열: [0: player, 1: red1, 2: red2, 3: opponent]
    let g3Balls = [];

    // 턴 상태 머신: 'playerAim' | 'playerMove' | 'oppWait' | 'oppMove'
    let g3Phase = 'playerAim';
    let g3PhaseTime = 0;

    // 조준 정삼각형 & 스페이스바 차징 상태
    let g3AimVisible = false;
    let g3AimAngle = -Math.PI / 2;     // 12시 방향(-90도)에서 시작
    let g3AimHoldTime = 0;
    let g3Charging = false;
    let g3ChargeTime = 0;

    // 턴 중 충돌 기록
    let g3ShotHits = { red1: false, red2: false, opponent: false, player: false };

    // 상대 AI 발사 계획
    let g3OppPlan = null;

    // 시각 피드백 이펙트 (파동 링, 모던 득점 연출, 실점 진동/파열)
    let g3Ripples = [];
    let g3ScoreFlash = 0;
    let g3ScorePulse = 0;
    let g3ScoreFx = null;
    let g3MissShake = 0;
    let g3MissFracture = 0;
    let g3MissBallPulse = 0;

    // 게임 오버 시네마틱 상태 (대체될 기존 공 + 새로 생성되는 흰색 공)
    let g3OverVanishIdx = 1;
    let g3OverNewBall = { x: G3_CX, y: G3_CY, startX: G3_CX, startY: G3_CY, alpha: 0, scale: 1 };

    function createG3Ball(type, x, y) {
        return {
            type,
            x,
            y,
            vx: 0,
            vy: 0,
            alpha: 1,
            hitFlash: 0
        };
    }

    function resizeGame3Canvas() {
        const dpr = window.devicePixelRatio || 1;
        const rect = game3Box.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            game3Canvas.width = Math.round(rect.width * dpr);
            game3Canvas.height = Math.round(rect.height * dpr);
        } else {
            game3Canvas.width = Math.round(G3_W * dpr);
            game3Canvas.height = Math.round(G3_H * dpr);
        }
        renderGame3();
    }

    function pickNonOverlappingG3Pos(existingList, minDist, margin, avoidCenterDist = 0) {
        for (let attempt = 0; attempt < 240; attempt++) {
            const x = margin + Math.random() * (G3_W - margin * 2);
            const y = margin + Math.random() * (G3_H - margin * 2);
            if (avoidCenterDist > 0 && Math.hypot(x - G3_CX, y - G3_CY) < avoidCenterDist) {
                continue;
            }
            let ok = true;
            for (const other of existingList) {
                if (Math.hypot(x - other.x, y - other.y) < minDist) {
                    ok = false;
                    break;
                }
            }
            if (ok) return { x, y };
        }
        // 폴백: 안전한 격자 탐색
        for (let gy = margin; gy <= G3_H - margin; gy += 36) {
            for (let gx = margin; gx <= G3_W - margin; gx += 36) {
                let ok = true;
                for (const other of existingList) {
                    if (Math.hypot(gx - other.x, gy - other.y) < G3_BALL_R * 2.4) {
                        ok = false;
                        break;
                    }
                }
                if (ok) return { x: gx, y: gy };
            }
        }
        return { x: margin, y: margin };
    }

    function setupG3InitialBalls() {
        const playerBall = createG3Ball('player', G3_CX, G3_CY);
        const placed = [playerBall];
        const margin = G3_BALL_R + 42;
        const minDist = G3_BALL_R * 4.6;

        const pRed1 = pickNonOverlappingG3Pos(placed, minDist, margin);
        const red1 = createG3Ball('red1', pRed1.x, pRed1.y);
        placed.push(red1);

        const pRed2 = pickNonOverlappingG3Pos(placed, minDist, margin);
        const red2 = createG3Ball('red2', pRed2.x, pRed2.y);
        placed.push(red2);

        const pOpp = pickNonOverlappingG3Pos(placed, minDist, margin);
        const opp = createG3Ball('opponent', pOpp.x, pOpp.y);
        placed.push(opp);

        g3Balls = placed;
    }

    function resetGame3ToIdle({ fadeInButton = false } = {}) {
        g3State = fadeInButton ? 'resetting' : 'idle';
        setGameRunning('game3', false);
        g3StateTime = 0;
        g3Score = 0;
        g3Misses = 0;
        g3TurnCount = 0;
        g3RankFetchPromise = null;

        g3BorderAlpha = 0;
        g3OtherBallsAlpha = 0;
        g3IdleBtnAlpha = fadeInButton ? 0 : 1;
        g3Balls = [createG3Ball('player', G3_CX, G3_CY)];

        g3Phase = 'playerAim';
        g3PhaseTime = 0;
        g3AimVisible = false;
        g3AimAngle = -Math.PI / 2;
        g3AimHoldTime = 0;
        g3Charging = false;
        g3ChargeTime = 0;
        g3Keys.left = false;
        g3Keys.right = false;
        g3OppPlan = null;
        g3ShotHits = { red1: false, red2: false, opponent: false, player: false };

        g3Ripples = [];
        g3ScoreFlash = 0;
        g3ScorePulse = 0;
        g3ScoreFx = null;
        g3MissShake = 0;
        g3MissFracture = 0;
        g3MissBallPulse = 0;

        renderGame3();
        app.refreshCursor();
    }

    function startGame3() {
        // 다른 게임이 실행 중이면 충돌 방지를 위해 정리
        if (gameState !== 'idle') resetGameToIdle({ fadeInTriangle: false });
        if (g2State !== 'idle') resetGame2ToIdle({ fadeInButton: false });

        g3State = 'revealing';
        g3StateTime = 0;
        g3Score = 0;
        g3Misses = 0;
        g3TurnCount = 0;
        g3RankFetchPromise = null;

        g3BorderAlpha = 0;
        g3OtherBallsAlpha = 0;
        g3IdleBtnAlpha = 1;
        setupG3InitialBalls();

        g3Phase = 'playerAim';
        g3PhaseTime = 0;
        g3AimVisible = false;
        g3AimAngle = -Math.PI / 2;
        g3AimHoldTime = 0;
        g3Charging = false;
        g3ChargeTime = 0;
        g3Keys.left = false;
        g3Keys.right = false;
        g3OppPlan = null;
        g3ShotHits = { red1: false, red2: false, opponent: false, player: false };

        g3Ripples = [];
        g3ScoreFlash = 0;
        g3ScorePulse = 0;
        g3ScoreFx = null;
        g3MissShake = 0;
        g3MissFracture = 0;
        g3MissBallPulse = 0;

        setGameRunning('game3', true);
        loadScoreboardGame('game3');
        triggerButtonPressPulse(g3BtnPress);
        app.refreshCursor();
    }

    function triggerGame3ManualExit() {
        const pb = g3Balls[0] || { x: G3_CX, y: G3_CY };
        g3State = 'exiting';
        setGameRunning('game3', false);
        g3StateTime = 0;
        g3ExitStartBorder = g3BorderAlpha;
        g3ExitStartX = pb.x;
        g3ExitStartY = pb.y;
        for (const b of g3Balls) {
            b.vx = 0;
            b.vy = 0;
        }
        g3AimVisible = false;
        g3Charging = false;
        g3ChargeTime = 0;
        g3Keys.left = false;
        g3Keys.right = false;
        g3OppPlan = null;
        triggerButtonPressPulse(g3BtnPress);
        app.refreshCursor();
    }

    function pushG3Ripple(x, y, maxR = 28, dur = 0.36, lineWidth = 1.2, delay = 0) {
        if (g3Ripples.length > 42) g3Ripples.shift();
        g3Ripples.push({ x, y, progress: 0, maxR, dur, lineWidth, delay });
    }

    // === 현실 탄성 충돌 & 구름 마찰 물리 시뮬레이션 (라이브 게임 & AI 공용) ===
    function stepBilliardPhysics(balls, dt, substeps, onBallHit, onWallHit) {
        const minX = G3_WALL_PAD + G3_BALL_R;
        const maxX = G3_W - G3_WALL_PAD - G3_BALL_R;
        const minY = G3_WALL_PAD + G3_BALL_R;
        const maxY = G3_H - G3_WALL_PAD - G3_BALL_R;
        const minDist = G3_BALL_R * 2;
        const minDistSq = minDist * minDist;
        const sdt = dt / substeps;
        const dragStep = Math.pow(G3_CLOTH_DRAG, sdt);
        const decelStep = G3_ROLL_DECEL * sdt;

        for (let step = 0; step < substeps; step++) {
            // 1) 위치 적분 및 벽(쿠션) 반사
            for (let i = 0; i < balls.length; i++) {
                const b = balls[i];
                if (b.vx === 0 && b.vy === 0) continue;

                b.x += b.vx * sdt;
                b.y += b.vy * sdt;

                if (b.x < minX) {
                    const impact = Math.abs(b.vx);
                    b.x = minX;
                    b.vx = impact * G3_WALL_RESTITUTION;
                    b.vy *= G3_WALL_TANGENT_KEEP;
                    if (onWallHit && impact > 25) onWallHit(b, G3_WALL_PAD, b.y, impact);
                } else if (b.x > maxX) {
                    const impact = Math.abs(b.vx);
                    b.x = maxX;
                    b.vx = -impact * G3_WALL_RESTITUTION;
                    b.vy *= G3_WALL_TANGENT_KEEP;
                    if (onWallHit && impact > 25) onWallHit(b, G3_W - G3_WALL_PAD, b.y, impact);
                }

                if (b.y < minY) {
                    const impact = Math.abs(b.vy);
                    b.y = minY;
                    b.vy = impact * G3_WALL_RESTITUTION;
                    b.vx *= G3_WALL_TANGENT_KEEP;
                    if (onWallHit && impact > 25) onWallHit(b, b.x, G3_WALL_PAD, impact);
                } else if (b.y > maxY) {
                    const impact = Math.abs(b.vy);
                    b.y = maxY;
                    b.vy = -impact * G3_WALL_RESTITUTION;
                    b.vx *= G3_WALL_TANGENT_KEEP;
                    if (onWallHit && impact > 25) onWallHit(b, b.x, G3_H - G3_WALL_PAD, impact);
                }
            }

            // 2) 공-공 2D 완전 탄성 충돌 (동일 질량 강체 구 물리)
            for (let i = 0; i < balls.length; i++) {
                const b1 = balls[i];
                for (let j = i + 1; j < balls.length; j++) {
                    const b2 = balls[j];
                    const dx = b2.x - b1.x;
                    const dy = b2.y - b1.y;
                    const distSq = dx * dx + dy * dy;
                    if (distSq >= minDistSq) continue;

                    const dist = Math.sqrt(distSq);
                    let nx, ny;
                    if (dist > 0.0001) {
                        nx = dx / dist;
                        ny = dy / dist;
                    } else {
                        nx = 1;
                        ny = 0;
                    }

                    // 겹침 보정 (공이 서로 파고들거나 달라붙는 현상 방지)
                    const overlap = (minDist - dist) * 0.5 + 0.01;
                    b1.x -= nx * overlap;
                    b1.y -= ny * overlap;
                    b2.x += nx * overlap;
                    b2.y += ny * overlap;

                    // 법선 방향 상대 속도 계산 및 충격량 교환
                    const rvx = b2.vx - b1.vx;
                    const rvy = b2.vy - b1.vy;
                    const velAlongNormal = rvx * nx + rvy * ny;

                    if (velAlongNormal < 0) {
                        const impulse = -(1 + G3_BALL_RESTITUTION) * velAlongNormal * 0.5;
                        b1.vx -= impulse * nx;
                        b1.vy -= impulse * ny;
                        b2.vx += impulse * nx;
                        b2.vy += impulse * ny;

                        if (onBallHit) {
                            onBallHit(b1, b2, -velAlongNormal);
                        }
                    }
                }
            }

            // 3) 천 저항 + 구름 마찰 감속 및 자연스러운 정지
            for (let i = 0; i < balls.length; i++) {
                const b = balls[i];
                const spd = Math.hypot(b.vx, b.vy);
                if (spd <= 0) continue;

                const nextSpd = Math.max(0, spd * dragStep - decelStep);
                if (nextSpd <= G3_STOP_SPEED) {
                    b.vx = 0;
                    b.vy = 0;
                } else {
                    const ratio = nextSpd / spd;
                    b.vx *= ratio;
                    b.vy *= ratio;
                }
            }
        }
    }

    function areAllG3BallsStopped(balls) {
        for (let i = 0; i < balls.length; i++) {
            if (balls[i].vx !== 0 || balls[i].vy !== 0) return false;
        }
        return true;
    }

    // === 상대 공 AI (처음엔 무작위, 턴이 지날수록 실제 물리 예측으로 점점 정교하게 득점 시도) ===
    function simulateOpponentCandidate(angle, speed) {
        const sim = g3Balls.map((b) => ({
            type: b.type,
            x: b.x,
            y: b.y,
            vx: 0,
            vy: 0
        }));
        const opp = sim[3];
        opp.vx = Math.cos(angle) * speed;
        opp.vy = Math.sin(angle) * speed;

        let hitRed1 = false;
        let hitRed2 = false;
        let hitPlayer = false;

        const simDt = 1 / 30;
        for (let frame = 0; frame < 95; frame++) {
            stepBilliardPhysics(sim, simDt, 3, (b1, b2) => {
                if (b1.type === 'opponent' || b2.type === 'opponent') {
                    const other = b1.type === 'opponent' ? b2.type : b1.type;
                    if (other === 'red1') hitRed1 = true;
                    else if (other === 'red2') hitRed2 = true;
                    else if (other === 'player') hitPlayer = true;
                }
            }, null);
            if (hitPlayer) break;
            if (hitRed1 && hitRed2) break;
            if (areAllG3BallsStopped(sim)) break;
        }

        return { hitRed1, hitRed2, hitPlayer };
    }

    function computeOpponentShot() {
        // 1턴: skill = 0 (완전 무작위) -> 턴이 쌓일수록 점진적으로 상승
        const skill = Math.min(0.92, Math.max(0, (g3TurnCount - 1) * 0.085));

        const randomShot = () => ({
            angle: Math.random() * Math.PI * 2,
            speed: 380 + Math.random() * 760
        });

        if (skill <= 0.01) {
            return randomShot();
        }

        const opp = g3Balls[3];
        const red1 = g3Balls[1];
        const red2 = g3Balls[2];

        const baseAngles = [];
        const a1 = Math.atan2(red1.y - opp.y, red1.x - opp.x);
        const a2 = Math.atan2(red2.y - opp.y, red2.x - opp.x);
        const offsets = [-0.34, -0.22, -0.12, -0.05, 0, 0.05, 0.12, 0.22, 0.34];
        for (const off of offsets) {
            baseAngles.push(a1 + off);
            baseAngles.push(a2 + off);
        }

        // 쿠션 반사(뱅크샷) 후보 각도 소수 추가
        const midX = (red1.x + red2.x) * 0.5;
        const midY = (red1.y + red2.y) * 0.5;
        const mirrorTargets = [
            { x: midX, y: -midY },
            { x: midX, y: G3_H * 2 - midY },
            { x: -midX, y: midY },
            { x: G3_W * 2 - midX, y: midY }
        ];
        for (const mt of mirrorTargets) {
            baseAngles.push(Math.atan2(mt.y - opp.y, mt.x - opp.x));
        }

        const speeds = [640, 1080];
        const winningShots = [];
        const safeShots = [];

        for (const ang of baseAngles) {
            for (const spd of speeds) {
                const res = simulateOpponentCandidate(ang, spd);
                if (!res.hitPlayer && res.hitRed1 && res.hitRed2) {
                    winningShots.push({ angle: ang, speed: spd });
                } else if (!res.hitPlayer && (res.hitRed1 || res.hitRed2)) {
                    safeShots.push({ angle: ang, speed: spd });
                }
            }
        }

        if (winningShots.length > 0 && Math.random() < skill) {
            const pick = winningShots[Math.floor(Math.random() * winningShots.length)];
            // 턴이 낮을수록 조준 오차가 크고, 턴이 높아질수록 칼같이 정확해짐
            const angleJitter = (Math.random() - 0.5) * 2 * (1 - skill) * 0.24;
            const speedJitter = 1 + (Math.random() - 0.5) * 2 * (1 - skill) * 0.18;
            return {
                angle: pick.angle + angleJitter,
                speed: Math.max(260, Math.min(G3_MAX_SHOT_SPEED * 0.9, pick.speed * speedJitter))
            };
        }

        if (safeShots.length > 0 && Math.random() < Math.min(0.85, skill * 1.35)) {
            const pick = safeShots[Math.floor(Math.random() * safeShots.length)];
            const angleJitter = (Math.random() - 0.5) * 2 * (1 - skill) * 0.36;
            const speedJitter = 1 + (Math.random() - 0.5) * 2 * (1 - skill) * 0.22;
            return {
                angle: pick.angle + angleJitter,
                speed: Math.max(260, Math.min(G3_MAX_SHOT_SPEED * 0.85, pick.speed * speedJitter))
            };
        }

        return randomShot();
    }

    function beginG3PlayerTurn() {
        g3Phase = 'playerAim';
        g3PhaseTime = 0;
        g3AimVisible = false;
        g3AimAngle = -Math.PI / 2; // 12시 방향 초기화
        g3AimHoldTime = 0;
        g3Charging = false;
        g3ChargeTime = 0;
        g3ShotHits = { red1: false, red2: false, opponent: false, player: false };
    }

    function beginG3OpponentTurn() {
        g3Phase = 'oppWait';
        g3PhaseTime = 0;
        g3AimVisible = false;
        g3Charging = false;
        g3ChargeTime = 0;
        g3ShotHits = { red1: false, red2: false, opponent: false, player: false };
        g3OppPlan = computeOpponentShot();
    }

    function launchG3PlayerShot() {
        if (g3State !== 'playing' || g3Phase !== 'playerAim' || !g3Charging) return;
        const chargeRatio = Math.min(1, g3ChargeTime / G3_MAX_CHARGE);
        const speed = G3_MIN_SHOT_SPEED + (G3_MAX_SHOT_SPEED - G3_MIN_SHOT_SPEED) * Math.pow(chargeRatio, 0.85);
        const pb = g3Balls[0];

        pb.vx = Math.cos(g3AimAngle) * speed;
        pb.vy = Math.sin(g3AimAngle) * speed;

        pushG3Ripple(pb.x, pb.y, 26 + chargeRatio * 34, 0.42, 1.4);

        g3Charging = false;
        g3ChargeTime = 0;
        g3AimVisible = false;
        g3TurnCount += 1;
        g3ShotHits = { red1: false, red2: false, opponent: false, player: false };
        g3Phase = 'playerMove';
        g3PhaseTime = 0;
    }

    function applyG3LifeLoss() {
        g3Misses += 1;
        g3MissShake = 1.0;
        g3MissFracture = 1.0;
        g3MissBallPulse = 1.0;

        if (g3Misses >= G3_MAX_LIVES) {
            triggerGame3GameOver();
            return true;
        }
        return false;
    }

    function triggerGame3GameOver() {
        g3State = 'gameover';
        g3StateTime = 0;
        g3AimVisible = false;
        g3Charging = false;
        g3ChargeTime = 0;
        g3Keys.left = false;
        g3Keys.right = false;
        g3OppPlan = null;
        for (const b of g3Balls) {
            b.vx = 0;
            b.vy = 0;
        }

        // 게임 오버 연출이 진행되는 동안 최신 상위 10등 기록을 미리 동기화
        g3RankFetchPromise = loadScoreboardGame('game3', { forceRefresh: true });

        // 기존 흰색 테두리 공(red1 또는 red2) 중 1개를 선택해 사라지게 함
        g3OverVanishIdx = Math.random() < 0.5 ? 1 : 2;

        // 새로 생겨날 흰색 공의 무작위 위치 결정 (다른 공 및 중앙과 너무 가깝지 않게 배치)
        const margin = G3_BALL_R + 40;
        const pos = pickNonOverlappingG3Pos(g3Balls, G3_BALL_R * 3.8, margin, 95);
        g3OverNewBall = {
            x: pos.x,
            y: pos.y,
            startX: pos.x,
            startY: pos.y,
            alpha: 0,
            scale: 0.72
        };

        app.refreshCursor();
    }

    function finishGame3GameOver() {
        g3State = 'gameoverCheck';
        setGameRunning('game3', false);
        const finalScore = g3Score;
        const fetchPromise = g3RankFetchPromise || Promise.resolve();
        const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1200));

        Promise.race([fetchPromise, timeoutPromise]).then(() => {
            if (g3State !== 'gameoverCheck' || app.getCurrentRoute() !== 'arcade' || isScoreboardOpen) {
                return;
            }
            if (qualifiesForTop10('game3', finalScore)) {
                g3State = 'nameEntry';
                openNameEntry({
                    container: game3Box,
                    gameId: 'game3',
                    score: finalScore,
                    onComplete: () => {
                        if (app.getCurrentRoute() === 'arcade' && !isScoreboardOpen) {
                            resetGame3ToIdle({ fadeInButton: true });
                        } else {
                            resetGame3ToIdle({ fadeInButton: false });
                        }
                    }
                });
            } else {
                // 새로 생겨난 흰색 공이 이미 시작 버튼 위치(중앙)에 도달해 있으므로 곧바로 idle로 매끄럽게 복귀
                resetGame3ToIdle({ fadeInButton: false });
            }
        });
    }

    // 모던하고 절제된 플레이어 득점 연출 (직접 득점 & 상대 파울/미스 득점 공용)
    function triggerG3PlayerScore(source) {
        g3Score += G3_SCORE_PER_CAROM;
        g3ScoreFlash = 1.0;
        g3ScorePulse = 1.0;

        const pb = g3Balls[0];
        const red1 = g3Balls[1];
        const red2 = g3Balls[2];
        const opp = g3Balls[3];

        g3ScoreFx = {
            source,
            progress: 0,
            dur: 0.96,
            p0: { x: pb.x, y: pb.y },
            p1: { x: red1.x, y: red1.y },
            p2: { x: red2.x, y: red2.y },
            opp: { x: opp.x, y: opp.y }
        };

        // 플레이어 공 주위로 2중 미세 공명 링 (시차를 두고 잔잔하게 확산)
        pushG3Ripple(pb.x, pb.y, 44, 0.62, 1.25, 0);
        pushG3Ripple(pb.x, pb.y, 62, 0.78, 0.9, 0.09);

        if (source === 'carom') {
            pushG3Ripple(red1.x, red1.y, 30, 0.54, 1.0, 0.04);
            pushG3Ripple(red2.x, red2.y, 30, 0.54, 1.0, 0.04);
        }
    }

    function resolveG3PlayerTurn() {
        const hitOpp = g3ShotHits.opponent;
        const hitR1 = g3ShotHits.red1;
        const hitR2 = g3ShotHits.red2;

        // 1) 상대 공을 맞춤 -> 파울, 목숨 1개 감소 후 상대 턴
        if (hitOpp) {
            if (!applyG3LifeLoss()) {
                beginG3OpponentTurn();
            }
            return;
        }

        // 2) 흰색 테두리 공 2개를 전부 맞춤 -> 1000점 득점, 바로 다시 플레이어 턴!
        if (hitR1 && hitR2) {
            triggerG3PlayerScore('carom');
            beginG3PlayerTurn();
            return;
        }

        // 3) 흰색 테두리 공 1개만 맞춤 -> 득점·실점 없이 상대 차례
        if (hitR1 || hitR2) {
            beginG3OpponentTurn();
            return;
        }

        // 4) 흰색 테두리 공을 전부 못 맞춤 -> 목숨 1개 감소 후 상대 차례
        if (!applyG3LifeLoss()) {
            beginG3OpponentTurn();
        }
    }

    function resolveG3OpponentTurn() {
        const hitPlayer = g3ShotHits.player;
        const hitR1 = g3ShotHits.red1;
        const hitR2 = g3ShotHits.red2;

        // 1) 상대 공이 목숨을 잃는 행동(플레이어 공을 맞추거나, 흰색 테두리 공 2개를 전부 못 맞춤) -> 플레이어 득점 및 턴 전환
        if (hitPlayer || (!hitR1 && !hitR2)) {
            triggerG3PlayerScore('oppFoul');
            beginG3PlayerTurn();
            return;
        }

        // 2) 상대 공이 흰색 테두리 공 2개를 모두 맞춤(상대 득점) -> 플레이어 목숨 1개 감소 후 상대 연속 턴
        if (hitR1 && hitR2) {
            if (!applyG3LifeLoss()) {
                beginG3OpponentTurn();
            }
            return;
        }

        // 3) 상대 공이 흰색 테두리 공 1개만 맞춤 -> 득점·실점 없이 플레이어 차례
        beginG3PlayerTurn();
    }

    function isPointInGame3PlayerBall(clientX, clientY) {
        if (
            app.getCurrentRoute() !== 'arcade' ||
            !arcadeScreen.classList.contains('revealed') ||
            isScoreboardOpen
        ) {
            return false;
        }
        const clickable =
            g3State === 'idle' ||
            g3State === 'revealing' ||
            g3State === 'playing';
        if (!clickable) return false;

        const rect = game3Canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
            return false;
        }
        const gx = ((clientX - rect.left) / rect.width) * G3_W;
        const gy = ((clientY - rect.top) / rect.height) * G3_H;
        const pb = (g3State === 'idle' || !g3Balls[0]) ? { x: G3_CX, y: G3_CY } : g3Balls[0];
        const dx = gx - pb.x;
        const dy = gy - pb.y;
        return (dx * dx + dy * dy) <= Math.pow(G3_BALL_R + 12, 2);
    }

    function updateGame3(dt) {
        g3StateTime += dt;
        updateButtonPressState(g3BtnPress, dt);

        if (g3ScoreFlash > 0) g3ScoreFlash = Math.max(0, g3ScoreFlash - dt * 1.65);
        if (g3ScorePulse > 0) g3ScorePulse = Math.max(0, g3ScorePulse - dt * 2.1);
        if (g3ScoreFx) {
            g3ScoreFx.progress += dt / g3ScoreFx.dur;
            if (g3ScoreFx.progress >= 1) g3ScoreFx = null;
        }
        if (g3MissShake > 0) g3MissShake = Math.max(0, g3MissShake - dt * 2.6);
        if (g3MissFracture > 0) g3MissFracture = Math.max(0, g3MissFracture - dt * 2.4);
        if (g3MissBallPulse > 0) g3MissBallPulse = Math.max(0, g3MissBallPulse - dt * 2.5);

        for (const b of g3Balls) {
            if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5.0);
        }

        for (let i = g3Ripples.length - 1; i >= 0; i--) {
            const rp = g3Ripples[i];
            if (rp.delay && rp.delay > 0) {
                rp.delay = Math.max(0, rp.delay - dt);
                continue;
            }
            rp.progress += dt / rp.dur;
            if (rp.progress >= 1) g3Ripples.splice(i, 1);
        }

        if (g3State === 'idle' || g3State === 'gameoverCheck' || g3State === 'nameEntry') {
            return;
        }

        if (g3State === 'resetting') {
            const u = Math.min(1, g3StateTime / G3_RESET_FADE);
            g3IdleBtnAlpha = fillEase(u);
            if (u >= 1) {
                g3IdleBtnAlpha = 1;
                g3State = 'idle';
                g3StateTime = 0;
                app.refreshCursor();
            }
            return;
        }

        if (g3State === 'exiting') {
            const u = Math.min(1, g3StateTime / G3_EXIT_DURATION);
            const eased = fillEase(u);
            const fadeOut = Math.max(0, 1 - fillEase(Math.min(1, g3StateTime / (G3_EXIT_DURATION * 0.65))));
            g3BorderAlpha = g3ExitStartBorder * (1 - eased);
            g3OtherBallsAlpha = fadeOut;
            if (g3Balls[0]) {
                g3Balls[0].x = g3ExitStartX + (G3_CX - g3ExitStartX) * eased;
                g3Balls[0].y = g3ExitStartY + (G3_CY - g3ExitStartY) * eased;
            }
            if (u >= 1) {
                resetGame3ToIdle({ fadeInButton: false });
            }
            return;
        }

        if (g3State === 'revealing') {
            const u = Math.min(1, g3StateTime / G3_REVEAL_DURATION);
            const eased = fillEase(u);
            g3BorderAlpha = eased;
            g3OtherBallsAlpha = smoothstep(0.18, 1.0, u);
            if (u >= 1) {
                g3BorderAlpha = 1;
                g3OtherBallsAlpha = 1;
                g3State = 'playing';
                g3StateTime = 0;
                beginG3PlayerTurn();
            }
            return;
        }

        if (g3State === 'playing') {
            g3PhaseTime += dt;

            if (g3Phase === 'playerAim') {
                const rotDir = (g3Keys.right ? 1 : 0) - (g3Keys.left ? 1 : 0);
                if (rotDir !== 0) {
                    if (!g3AimVisible) {
                        g3AimVisible = true;
                        g3AimAngle = -Math.PI / 2;
                    }
                    g3AimHoldTime = Math.min(0.45, g3AimHoldTime + dt);
                    const ramp = smoothstep(0, 0.32, g3AimHoldTime);
                    const angSpeed = 1.12 + 1.48 * ramp;
                    g3AimAngle += rotDir * angSpeed * dt;
                } else {
                    g3AimHoldTime = 0;
                }

                if (g3Charging) {
                    g3ChargeTime = Math.min(G3_MAX_CHARGE, g3ChargeTime + dt);
                }
                return;
            }

            if (g3Phase === 'playerMove') {
                stepBilliardPhysics(
                    g3Balls,
                    dt,
                    G3_SUBSTEPS,
                    (b1, b2, impact) => {
                        const mx = (b1.x + b2.x) * 0.5;
                        const my = (b1.y + b2.y) * 0.5;
                        if (impact > 20) {
                            pushG3Ripple(mx, my, 16 + Math.min(20, impact * 0.02), 0.30, 1.1);
                        }
                        if (b1.type === 'player' || b2.type === 'player') {
                            const other = b1.type === 'player' ? b2 : b1;
                            other.hitFlash = 1.0;
                            if (other.type === 'red1') g3ShotHits.red1 = true;
                            else if (other.type === 'red2') g3ShotHits.red2 = true;
                            else if (other.type === 'opponent') g3ShotHits.opponent = true;
                        }
                    },
                    (b, wx, wy, impact) => {
                        if (impact > 45) {
                            pushG3Ripple(wx, wy, 12 + Math.min(14, impact * 0.012), 0.25, 0.9);
                        }
                    }
                );

                if (areAllG3BallsStopped(g3Balls)) {
                    resolveG3PlayerTurn();
                }
                return;
            }

            if (g3Phase === 'oppWait') {
                if (g3PhaseTime >= G3_OPP_WAIT_DURATION) {
                    const opp = g3Balls[3];
                    const plan = g3OppPlan || computeOpponentShot();
                    opp.vx = Math.cos(plan.angle) * plan.speed;
                    opp.vy = Math.sin(plan.angle) * plan.speed;
                    pushG3Ripple(opp.x, opp.y, 32, 0.40, 1.2);
                    g3Phase = 'oppMove';
                    g3PhaseTime = 0;
                }
                return;
            }

            if (g3Phase === 'oppMove') {
                stepBilliardPhysics(
                    g3Balls,
                    dt,
                    G3_SUBSTEPS,
                    (b1, b2, impact) => {
                        const mx = (b1.x + b2.x) * 0.5;
                        const my = (b1.y + b2.y) * 0.5;
                        if (impact > 20) {
                            pushG3Ripple(mx, my, 16 + Math.min(20, impact * 0.02), 0.30, 1.1);
                        }
                        if (b1.type === 'opponent' || b2.type === 'opponent') {
                            const other = b1.type === 'opponent' ? b2 : b1;
                            other.hitFlash = 1.0;
                            if (other.type === 'red1') g3ShotHits.red1 = true;
                            else if (other.type === 'red2') g3ShotHits.red2 = true;
                            else if (other.type === 'player') g3ShotHits.player = true;
                        }
                    },
                    (b, wx, wy, impact) => {
                        if (impact > 45) {
                            pushG3Ripple(wx, wy, 12 + Math.min(14, impact * 0.012), 0.25, 0.9);
                        }
                    }
                );

                if (areAllG3BallsStopped(g3Balls)) {
                    resolveG3OpponentTurn();
                }
                return;
            }
        }

        if (g3State === 'gameover') {
            const t = g3StateTime;

            // 1) 기존 흰색 테두리 공 중 하나가 서서히 사라짐 (플레이어 공이 그 공을 대체)
            if (g3Balls[g3OverVanishIdx]) {
                if (t < G3_OVER_TRANSFORM_HOLD) {
                    g3Balls[g3OverVanishIdx].alpha = 1;
                } else {
                    const u = Math.min(1, (t - G3_OVER_TRANSFORM_HOLD) / (G3_OVER_REPLACE_END - G3_OVER_TRANSFORM_HOLD));
                    g3Balls[g3OverVanishIdx].alpha = 1 - gentleMoveEase(u);
                }
            }

            // 2) 새로운 흰색 공이 무작위 위치에 서서히 등장
            if (t >= G3_OVER_NEWBALL_START) {
                const u = Math.min(1, (t - G3_OVER_NEWBALL_START) / G3_OVER_NEWBALL_FADE);
                const eased = fillEase(u);
                g3OverNewBall.alpha = eased;
                g3OverNewBall.scale = 0.72 + 0.28 * eased;
            }

            // 3) 새 흰색 공이 게임 시작 버튼 위치(중앙)로 천천히 되돌아옴
            if (t >= G3_OVER_RETURN_START) {
                const u = Math.min(1, (t - G3_OVER_RETURN_START) / G3_OVER_RETURN_DUR);
                const eased = gentleMoveEase(u);
                g3OverNewBall.x = g3OverNewBall.startX + (G3_CX - g3OverNewBall.startX) * eased;
                g3OverNewBall.y = g3OverNewBall.startY + (G3_CY - g3OverNewBall.startY) * eased;
            }

            // 4) 동시에 직사각형 박스 및 기존 공들(대체된 플레이어 공 포함)이 서서히 사라짐
            if (t >= G3_OVER_TABLE_FADE_START) {
                const u = Math.min(1, (t - G3_OVER_TABLE_FADE_START) / G3_OVER_TABLE_FADE_DUR);
                const fade = 1 - gentleMoveEase(u);
                g3BorderAlpha = fade;
                g3OtherBallsAlpha = fade;
            }

            if (t >= G3_OVER_END_TIME) {
                finishGame3GameOver();
            }
        }
    }

    function drawG3ObjectBall(ctx, cx, cy, r, alpha, hitFlash = 0) {
        if (alpha <= 0.005) return;
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = themeBg;
        ctx.fill();
        ctx.strokeStyle = themeFg;
        ctx.lineWidth = 1.9 + hitFlash * 1.1;
        ctx.stroke();
        ctx.restore();
    }

    function drawG3OpponentBall(ctx, cx, cy, r, alpha, hitFlash = 0, pulse = 0) {
        if (alpha <= 0.005) return;
        ctx.save();
        ctx.globalAlpha *= alpha;

        // 바깥쪽 흰색 테두리의 검은 원
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = themeBg;
        ctx.fill();
        ctx.strokeStyle = themeFg;
        ctx.lineWidth = 1.9 + hitFlash * 1.0;
        ctx.stroke();

        // 안쪽의 조그만 흰색 선으로 된 원
        const innerR = r * (0.43 + pulse * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
        ctx.strokeStyle = themeFg;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        ctx.restore();
    }

    function drawG3PlayerBall(ctx, cx, cy, baseR, alpha, misses, holeFade = 1) {
        if (alpha <= 0.005) return;

        // 목숨 5개를 전부 잃었을 때: 기존 흰색 테두리 공과 완전히 동일한 모양
        if (misses >= G3_MAX_LIVES) {
            drawG3ObjectBall(ctx, cx, cy, baseR, alpha, 0);
            return;
        }

        const missScale = 1 - 0.06 * Math.sin(g3MissBallPulse * Math.PI);
        const scoreScale = 1 + 0.085 * Math.sin(g3ScorePulse * Math.PI);
        const r = baseR * g3BtnPress.scale * missScale * scoreScale;

        ctx.save();
        ctx.globalAlpha *= alpha;

        // 바깥 채워진 원
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = themeFg;
        ctx.fill();

        // 목숨을 잃을 때마다 중앙 검은색 원이 단계별로 커짐 (목숨 5 -> 4 -> 3 -> 2 -> 1)
        if (misses >= 1 && holeFade > 0.01) {
            const ratios = [0, 0.25, 0.45, 0.64, 0.80];
            const innerR = r * (ratios[Math.min(4, misses)] || 0.80) * holeFade;
            if (innerR > 0.5) {
                ctx.beginPath();
                ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
                ctx.fillStyle = themeBg;
                ctx.fill();
            }
        }

        ctx.restore();
    }

    function drawG3AimTriangle(ctx, cx, cy, angle, size, filled, alpha) {
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        // 앞쪽 꼭짓점이 발사 방향(+x)을 향하는 정삼각형
        const r = size;
        const backX = -r * 0.5;
        const halfBase = r * Math.sqrt(3) * 0.5;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(backX, -halfBase);
        ctx.lineTo(backX, halfBase);
        ctx.closePath();
        if (filled) {
            ctx.fillStyle = themeFg;
            ctx.fill();
        } else {
            ctx.strokeStyle = themeFg;
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawG3AimAndChargeUI(ctx, pb) {
        const chargeRatio = g3Charging ? Math.min(1, g3ChargeTime / G3_MAX_CHARGE) : 0;
        const cosA = Math.cos(g3AimAngle);
        const sinA = Math.sin(g3AimAngle);

        // 1) 스페이스바 누르는 중: 모던 원형 파워 게이지 + 미세 조준선 + 최대치 숨쉬는 링
        if (g3Charging) {
            const gaugeR = G3_BALL_R + 7.5;

            // 은은한 기준 트랙 원
            ctx.save();
            ctx.globalAlpha = 0.16;
            ctx.strokeStyle = themeFg;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.arc(pb.x, pb.y, gaugeR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // 조준 각도에서 시작해 부드럽게 차오르는 진행 호 (0 -> 5초)
            if (chargeRatio > 0.002) {
                ctx.save();
                ctx.globalAlpha = 0.92;
                ctx.strokeStyle = themeFg;
                ctx.lineWidth = 1.9;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.arc(pb.x, pb.y, gaugeR, g3AimAngle, g3AimAngle + Math.PI * 2 * chargeRatio, false);
                ctx.stroke();
                ctx.restore();
            }

            // 최대 세기(5초) 도달 시 미세하게 숨쉬는 바깥 공명 링
            if (chargeRatio >= 0.999) {
                const breathe = 0.5 + 0.5 * Math.sin(g3PhaseTime * 7.5);
                ctx.save();
                ctx.globalAlpha = 0.22 + 0.28 * breathe;
                ctx.strokeStyle = themeFg;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.arc(pb.x, pb.y, gaugeR + 4 + breathe * 4, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // 발사 방향을 따라 파워에 비례해 길어지는 미니멀 점선 가이드 (끝으로 갈수록 투명해짐)
            const rayStart = G3_BALL_R + 24;
            const rayLen = 22 + 168 * chargeRatio;
            const x1 = pb.x + cosA * rayStart;
            const y1 = pb.y + sinA * rayStart;
            const x2 = pb.x + cosA * (rayStart + rayLen);
            const y2 = pb.y + sinA * (rayStart + rayLen);

            const segments = 10;
            ctx.save();
            ctx.strokeStyle = themeFg;
            ctx.lineWidth = 1.15;
            for (let s = 0; s < segments; s++) {
                const t0 = s / segments;
                const t1 = (s + 0.55) / segments;
                ctx.globalAlpha = (1 - t0) * (0.34 + 0.42 * chargeRatio);
                ctx.beginPath();
                ctx.moveTo(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0);
                ctx.lineTo(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 2) 플레이어 공 주위를 회전하는 조그만 정삼각형 (차징 시 활시위처럼 살짝 당겨지는 탄성 연출)
        if (g3AimVisible || g3Charging) {
            const pullback = g3Charging ? (4.2 * smoothstep(0, 1, chargeRatio)) : 0;
            const triDist = G3_BALL_R + 14.5 - pullback;
            const triSize = 5.4 + (g3Charging ? 0.9 * chargeRatio : 0);
            const tx = pb.x + cosA * triDist;
            const ty = pb.y + sinA * triDist;
            drawG3AimTriangle(ctx, tx, ty, g3AimAngle, triSize, true, 0.95);
        }
    }

    function drawG3ScoreEffect(ctx, fx, borderAlpha) {
        const u = Math.min(1, fx.progress);
        // 초반 빠르게 선명해졌다가 후반에 아주 부드럽게 소멸하는 에디토리얼 페이드
        const fadeIn = smoothstep(0, 0.14, u);
        const fadeOut = 1 - fillEase(smoothstep(0.18, 1.0, u));
        const masterAlpha = fadeIn * fadeOut * borderAlpha;
        if (masterAlpha <= 0.004) return;

        const expand = fillEase(u);

        // 1) 당구대 네 모서리 안쪽에서 바깥 모서리로 숨 쉬듯 열리는 미니멀 L-브래킷
        const inset = 15 - 8.5 * expand;
        const arm = 15 + 6 * expand;
        ctx.save();
        ctx.globalAlpha = masterAlpha * 0.78;
        ctx.strokeStyle = themeFg;
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'square';

        const corners = [
            [G3_WALL_PAD + inset, G3_WALL_PAD + inset, 1, 1],
            [G3_W - G3_WALL_PAD - inset, G3_WALL_PAD + inset, -1, 1],
            [G3_WALL_PAD + inset, G3_H - G3_WALL_PAD - inset, 1, -1],
            [G3_W - G3_WALL_PAD - inset, G3_H - G3_WALL_PAD - inset, -1, -1]
        ];
        ctx.beginPath();
        for (const [cx, cy, dx, dy] of corners) {
            ctx.moveTo(cx, cy + dy * arm);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx + dx * arm, cy);
        }
        ctx.stroke();
        ctx.restore();

        // 2) 득점 유형별 절제된 기하학 다이어그램 선
        const drawT = fillEase(Math.min(1, u / 0.32));
        if (fx.source === 'carom') {
            // 3개 공(플레이어-목적구1-목적구2)을 잇는 얇은 삼각 별자리 선
            const segs = [
                [fx.p0, fx.p1],
                [fx.p0, fx.p2],
                [fx.p1, fx.p2]
            ];
            ctx.save();
            ctx.strokeStyle = themeFg;
            ctx.lineWidth = 1.0;
            for (let i = 0; i < segs.length; i++) {
                const [a, b] = segs[i];
                ctx.globalAlpha = masterAlpha * (i === 2 ? 0.24 : 0.44);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(a.x + (b.x - a.x) * drawT, a.y + (b.y - a.y) * drawT);
                ctx.stroke();
            }
            // 두 목적구 중앙에 반짝이는 미세 정점 도트
            ctx.fillStyle = themeFg;
            ctx.globalAlpha = masterAlpha * 0.75;
            for (const pt of [fx.p1, fx.p2]) {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        } else if (fx.source === 'oppFoul') {
            // 상대 실책으로 얻은 득점: 상대 공 -> 플레이어 공으로 이어지는 얇은 점선 + 상대 공 위 미세 절단 사선
            ctx.save();
            ctx.strokeStyle = themeFg;
            ctx.lineWidth = 1.0;
            ctx.globalAlpha = masterAlpha * 0.42;
            ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.moveTo(fx.opp.x, fx.opp.y);
            ctx.lineTo(
                fx.opp.x + (fx.p0.x - fx.opp.x) * drawT,
                fx.opp.y + (fx.p0.y - fx.opp.y) * drawT
            );
            ctx.stroke();

            // 상대 공 위 아주 절제된 대각선 틱 (파울/미스 시각화)
            ctx.setLineDash([]);
            ctx.globalAlpha = masterAlpha * 0.65;
            ctx.lineWidth = 1.25;
            const d = 5.5;
            ctx.beginPath();
            ctx.moveTo(fx.opp.x - d, fx.opp.y - d);
            ctx.lineTo(fx.opp.x + d, fx.opp.y + d);
            ctx.moveTo(fx.opp.x + d, fx.opp.y - d);
            ctx.lineTo(fx.opp.x - d, fx.opp.y + d);
            ctx.stroke();
            ctx.restore();
        }
    }

    function renderGame3() {
        const cw = game3Canvas.width;
        const ch = game3Canvas.height;
        if (cw <= 0 || ch <= 0) return;

        const scaleX = cw / G3_W;
        const scaleY = ch / G3_H;

        game3Ctx.setTransform(1, 0, 0, 1, 0, 0);
        game3Ctx.clearRect(0, 0, cw, ch);

        game3Ctx.save();
        game3Ctx.scale(scaleX, scaleY);

        if (g3State === 'gameoverCheck' || g3State === 'nameEntry') {
            game3Ctx.restore();
            return;
        }

        // idle / resetting 상태에서는 중앙의 흰색 원 버튼만 표시
        if (g3State === 'idle' || g3State === 'resetting') {
            drawG3PlayerBall(game3Ctx, G3_CX, G3_CY, G3_BALL_R, g3IdleBtnAlpha, 0, 1);
            game3Ctx.restore();
            return;
        }

        // 실점 시 미세 가로 진동
        const shakeX = g3MissShake > 0
            ? Math.sin(g3MissShake * Math.PI * 5.5) * 6.5 * g3MissShake
            : 0;
        game3Ctx.translate(shakeX, 0);

        // 1) 충돌·발사·득점 파동 링
        for (const rp of g3Ripples) {
            if (rp.delay && rp.delay > 0) continue;
            const eased = fillEase(rp.progress);
            const r = 6 + (rp.maxR - 6) * eased;
            const alpha = (1 - eased) * 0.58 * Math.max(g3BorderAlpha, 0.2);
            if (alpha > 0.01) {
                game3Ctx.save();
                game3Ctx.globalAlpha = alpha;
                game3Ctx.strokeStyle = themeFg;
                game3Ctx.lineWidth = rp.lineWidth;
                game3Ctx.beginPath();
                game3Ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
                game3Ctx.stroke();
                game3Ctx.restore();
            }
        }

        // 1-b) 모던 득점 인터랙션 (기하학 연결선 + 네 모서리 헤어라인 브래킷)
        if (g3ScoreFx && g3BorderAlpha > 0.01) {
            drawG3ScoreEffect(game3Ctx, g3ScoreFx, g3BorderAlpha);
        }

        // 2) 당구대 직사각형 테두리
        if (g3BorderAlpha > 0.002) {
            game3Ctx.save();
            game3Ctx.globalAlpha = g3BorderAlpha;
            game3Ctx.strokeStyle = themeFg;
            game3Ctx.lineWidth = 1.8 + g3ScoreFlash * 1.4;
            if (g3MissFracture > 0.18) {
                game3Ctx.setLineDash([12, 8]);
            }
            game3Ctx.strokeRect(G3_WALL_PAD, G3_WALL_PAD, G3_W - G3_WALL_PAD * 2, G3_H - G3_WALL_PAD * 2);
            game3Ctx.restore();
        }

        // 3) 공들 렌더링 (오브젝트 공 2개, 상대 공 1개, 플레이어 공 1개)
        if (g3Balls.length >= 4) {
            const red1 = g3Balls[1];
            const red2 = g3Balls[2];
            const opp = g3Balls[3];
            const pb = g3Balls[0];

            drawG3ObjectBall(game3Ctx, red1.x, red1.y, G3_BALL_R, g3OtherBallsAlpha * red1.alpha, red1.hitFlash);
            drawG3ObjectBall(game3Ctx, red2.x, red2.y, G3_BALL_R, g3OtherBallsAlpha * red2.alpha, red2.hitFlash);

            // 상대 차례 대기 중에는 상대 공 안쪽 원이 부드럽게 맥동하고 조준 방향을 얇게 표시
            const oppPulse = (g3State === 'playing' && g3Phase === 'oppWait')
                ? (0.5 + 0.5 * Math.sin(g3PhaseTime * 9.0))
                : 0;
            drawG3OpponentBall(game3Ctx, opp.x, opp.y, G3_BALL_R, g3OtherBallsAlpha * opp.alpha, opp.hitFlash, oppPulse);

            if (g3State === 'playing' && g3Phase === 'oppWait' && g3OppPlan) {
                const oppAimAlpha = smoothstep(0, 0.25, g3PhaseTime) * 0.65;
                const ox = opp.x + Math.cos(g3OppPlan.angle) * (G3_BALL_R + 13);
                const oy = opp.y + Math.sin(g3OppPlan.angle) * (G3_BALL_R + 13);
                drawG3AimTriangle(game3Ctx, ox, oy, g3OppPlan.angle, 5.0, false, oppAimAlpha);
            }

            // 플레이어 공: 게임 오버 중에는 다른 공들과 함께 서서히 페이드 아웃
            const pbAlpha = g3State === 'gameover' ? g3OtherBallsAlpha : 1;
            const pbHoleFade = g3State === 'exiting' ? g3OtherBallsAlpha : 1;
            drawG3PlayerBall(game3Ctx, pb.x, pb.y, G3_BALL_R, pbAlpha, g3Misses, pbHoleFade);

            // 플레이어 턴 조준 정삼각형 & 스페이스바 파워 차징 UI
            if (g3State === 'playing' && g3Phase === 'playerAim') {
                drawG3AimAndChargeUI(game3Ctx, pb);
            }
        }

        // 4) 게임 오버 시 무작위 위치에서 생겨나 시작 버튼 위치로 되돌아오는 새로운 흰색 공
        if (g3State === 'gameover' && g3OverNewBall.alpha > 0.005) {
            drawG3PlayerBall(
                game3Ctx,
                g3OverNewBall.x,
                g3OverNewBall.y,
                G3_BALL_R * g3OverNewBall.scale,
                g3OverNewBall.alpha,
                0,
                1
            );
        }

        game3Ctx.restore();
    }

    // ============================================================
    // === 통합 프레임 루프 (1·2·3번째 게임 + 색 반전 실시간 동기화) ===
    // ============================================================
    function gameTick(timestamp) {
        if (!lastGameTime) lastGameTime = timestamp;
        const dt = Math.min(0.05, (timestamp - lastGameTime) / 1000);
        lastGameTime = timestamp;

        // .arcade-screen의 실시간 배경·전경색을 매 프레임 읽어 캔버스 색 전환 속도를 배경과 100% 일치시킴
        syncThemeColors();

        // ★ 버튼 눌림 스프링 모션을 게임 시작 버튼들과 완전히 동일하게 업데이트
        updateButtonPressState(starBtnPress, dt);
        arcadeStarInner.style.transform = `scale(${starBtnPress.scale.toFixed(4)})`;

        updateGame(dt);
        updateGame2(dt);
        updateGame3(dt);
        renderGame();
        renderGame2();
        renderGame3();

        if (app.getCurrentRoute() === 'arcade') {
            gameLoopId = requestAnimationFrame(gameTick);
        } else {
            gameLoopId = null;
            lastGameTime = 0;
        }
    }

    // === 1번째 게임 세모 버튼 눌림 & 시작/종료 마우스 이벤트 ===
    gameCanvas.addEventListener('mousedown', (e) => {
        if (isPointInGame1Triangle(e.clientX, e.clientY)) {
            g1BtnPress.held = true;
            e.preventDefault();
        }
    });

    gameCanvas.addEventListener('mousemove', (e) => {
        if (g1BtnPress.held && !isPointInGame1Triangle(e.clientX, e.clientY)) {
            g1BtnPress.held = false;
        }
    });

    gameCanvas.addEventListener('click', (e) => {
        if (!isPointInGame1Triangle(e.clientX, e.clientY)) return;
        g1BtnPress.held = false;

        if (gameState === 'idle') {
            if (g2State !== 'idle') resetGame2ToIdle({ fadeInButton: false });
            if (g3State !== 'idle') resetGame3ToIdle({ fadeInButton: false });
            gameState = 'revealing';
            stateTime = 0;
            g1Score = 0;
            g1RankFetchPromise = null;
            borderAlpha = 0;
            sceneAlpha = 1;
            setGameRunning('game1', true);
            loadScoreboardGame('game1');
            triggerButtonPressPulse(g1BtnPress);
            app.refreshCursor();
        } else if (gameState === 'revealing' || gameState === 'waiting' || gameState === 'playing') {
            triggerGame1ManualExit();
        }
    });

    // === 2번째 게임 오각형(다각형) 버튼 눌림 & 시작/종료 마우스 이벤트 ===
    game2Canvas.addEventListener('mousedown', (e) => {
        if (isPointInGame2CenterButton(e.clientX, e.clientY)) {
            g2BtnPress.held = true;
            e.preventDefault();
        }
    });

    game2Canvas.addEventListener('mousemove', (e) => {
        if (g2BtnPress.held && !isPointInGame2CenterButton(e.clientX, e.clientY)) {
            g2BtnPress.held = false;
        }
    });

    game2Canvas.addEventListener('click', (e) => {
        if (!isPointInGame2CenterButton(e.clientX, e.clientY)) return;
        g2BtnPress.held = false;

        if (g2State === 'idle') {
            startGame2();
        } else if (g2State === 'revealing' || g2State === 'playing' || g2State === 'morphing') {
            triggerGame2ManualExit();
        }
    });

    // === 3번째 게임 원 버튼(플레이어 공) 눌림 & 시작/종료 마우스 이벤트 ===
    game3Canvas.addEventListener('mousedown', (e) => {
        if (isPointInGame3PlayerBall(e.clientX, e.clientY)) {
            g3BtnPress.held = true;
            e.preventDefault();
        }
    });

    game3Canvas.addEventListener('mousemove', (e) => {
        if (g3BtnPress.held && !isPointInGame3PlayerBall(e.clientX, e.clientY)) {
            g3BtnPress.held = false;
        }
    });

    game3Canvas.addEventListener('click', (e) => {
        if (!isPointInGame3PlayerBall(e.clientX, e.clientY)) return;
        g3BtnPress.held = false;

        if (g3State === 'idle') {
            startGame3();
        } else if (g3State === 'revealing' || g3State === 'playing') {
            triggerGame3ManualExit();
        }
    });

    // === 우측 고정 ★ 버튼 눌림 & 점수 보드 토글 마우스 이벤트 ===
    arcadeStarBtn.addEventListener('mousedown', (e) => {
        if (app.getCurrentRoute() !== 'arcade' || !arcadeScreen.classList.contains('revealed')) return;
        starBtnPress.held = true;
        e.preventDefault();
    });

    arcadeStarBtn.addEventListener('mouseleave', () => {
        starBtnPress.held = false;
    });

    arcadeStarBtn.addEventListener('click', () => {
        if (app.getCurrentRoute() !== 'arcade' || !arcadeScreen.classList.contains('revealed')) return;
        starBtnPress.held = false;
        triggerButtonPressPulse(starBtnPress);
        toggleScoreboard();
    });

    window.addEventListener('mouseup', () => {
        g1BtnPress.held = false;
        g2BtnPress.held = false;
        g3BtnPress.held = false;
        starBtnPress.held = false;
    });

    // === 키보드 제어 (캡처 단계에서 모든 게임 실행 중 화살표·스페이스 스크롤 완전 차단) ===
    window.addEventListener('keydown', (e) => {
        if (app.getCurrentRoute() !== 'arcade') return;
        if (isScoreboardOpen) return;
        if (isNameEntryOpen) {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
            }
            return;
        }

        const keyName = normalizeKeyName(e);
        if (!keyName) return;

        const keysVisible = isKeyRowInViewport();
        const gameRunning = isAnyGameRunning();
        const isArrowKey =
            keyName === 'ArrowLeft' ||
            keyName === 'ArrowRight' ||
            keyName === 'ArrowUp' ||
            keyName === 'ArrowDown';

        // 어떤 게임이든 시작된 상태라면 화살표 키/스페이스바로 위아래 스크롤 완전 차단
        if (gameRunning && (isArrowKey || keyName === 'Space')) {
            e.preventDefault();
        }

        // 화면 안에 키 기호들이 보일 때 해당 키를 누르면 감각적으로 깜빡임
        if (keysVisible) {
            if (!e.repeat) {
                triggerKeyBlink(keyName);
            }
            if (keyName === 'Space') {
                e.preventDefault();
            }
        }

        // 1번째 게임 좌우 이동 입력
        if (keyName === 'ArrowLeft') {
            gameKeys.left = true;
        } else if (keyName === 'ArrowRight') {
            gameKeys.right = true;
        }

        // 2번째 게임 스페이스바 타이밍 입력 (키 반복 입력 무시)
        if (keyName === 'Space' && !e.repeat && g2State === 'playing') {
            handleGame2SpacePress();
        }

        // 3번째 게임 조준 방향키 & 스페이스바 파워 차징 시작 (차징 중에도 방향키 자유 조절 가능)
        if (g3State === 'playing' && g3Phase === 'playerAim') {
            if (keyName === 'ArrowLeft') {
                g3Keys.left = true;
                if (!g3AimVisible) {
                    g3AimVisible = true;
                    g3AimAngle = -Math.PI / 2;
                }
            } else if (keyName === 'ArrowRight') {
                g3Keys.right = true;
                if (!g3AimVisible) {
                    g3AimVisible = true;
                    g3AimAngle = -Math.PI / 2;
                }
            } else if (keyName === 'Space' && !e.repeat && !g3Charging) {
                if (!g3AimVisible) {
                    g3AimVisible = true;
                    g3AimAngle = -Math.PI / 2;
                }
                g3Charging = true;
                g3ChargeTime = 0;
            }
        }
    }, { capture: true, passive: false });

    window.addEventListener('keyup', (e) => {
        const keyName = normalizeKeyName(e);
        if (keyName) releaseKeyVisual(keyName);
        if (keyName === 'ArrowLeft') {
            gameKeys.left = false;
            g3Keys.left = false;
        }
        if (keyName === 'ArrowRight') {
            gameKeys.right = false;
            g3Keys.right = false;
        }
        // 3번째 게임: 스페이스바를 떼면 현재 정삼각형 방향으로 차징한 세기만큼 발사
        if (keyName === 'Space' && g3State === 'playing' && g3Phase === 'playerAim' && g3Charging) {
            launchG3PlayerShot();
        }
    }, { capture: true });

    window.addEventListener('blur', () => {
        gameKeys.left = false;
        gameKeys.right = false;
        g3Keys.left = false;
        g3Keys.right = false;
        g3Charging = false;
        g3ChargeTime = 0;
        g1BtnPress.held = false;
        g2BtnPress.held = false;
        g3BtnPress.held = false;
        starBtnPress.held = false;
        clearAllKeyVisuals();
    });

    window.addEventListener('resize', () => {
        resizeWaveCanvas();
        resizeGameCanvas();
        checkPentagonInversion();
    });

    // ============================================================
    // === ar't'cade 전체 화면 전환 & 복귀 제어 ===
    // ============================================================
    let arcadeRevealTimer = null;
    let arcadeExitTimer = null;

    function enterArcade({ instant = false, updateHash = true } = {}) {
        clearTimeout(arcadeRevealTimer);
        clearTimeout(arcadeExitTimer);

        // 브라우저 뒤로가기 시 직전 아카이브 페이지와 스크롤 위치가 복원되도록 먼저 기록
        if (updateHash) {
            if (!instant) {
                if (typeof app.saveCurrentScroll === 'function') app.saveCurrentScroll();
                if (typeof app.pushHistory === 'function') {
                    app.pushHistory('arcade');
                } else if (window.location.hash !== '#arcade') {
                    history.pushState({ route: 'arcade', scroll: 0 }, '', '#arcade');
                }
            } else if (typeof app.replaceHistory === 'function') {
                app.replaceHistory('arcade', 0);
            } else if (window.location.hash !== '#arcade') {
                history.replaceState({ route: 'arcade', scroll: 0 }, '', '#arcade');
            }
        }

        isArcadeLocked = true;
        app.setRouteState('arcade', 'page-arcade');
        document.title = ARTCADE_TITLE;
        if (typeof app.setFaviconTheme === 'function') app.setFaviconTheme(true);
        arcadeScroll.scrollTop = 0;
        arcadeScoreboard.scrollTop = 0;
        closeNameEntry({ immediate: true, runCallback: false });
        isScoreboardOpen = false;
        arcadeScreen.classList.remove('scoreboard-open');
        arcadeScoreboard.setAttribute('aria-hidden', 'true');
        arcadeStarBtn.setAttribute('aria-label', '점수 보드');
        starBtnPress.held = false;
        starBtnPress.scale = 1;
        starBtnPress.pulseTimer = 0;
        arcadeStarInner.style.transform = 'scale(1)';
        setScreenInverted(false);
        clearAllKeyVisuals();
        clearAllRunningGames();
        resetGameToIdle({ fadeInTriangle: false });
        resetGame2ToIdle({ fadeInButton: false });
        resetGame3ToIdle({ fadeInButton: false });

        if (instant) {
            arcadeScreen.classList.add('instant', 'active', 'revealed');
            arcadeScreen.setAttribute('aria-hidden', 'false');
            document.body.classList.add('in-arcade');
            resetSidebarWaveInstant();
            requestAnimationFrame(() => {
                arcadeScreen.classList.remove('instant');
                syncThemeColors();
                resizeGameCanvas();
                startGameLoop();
                checkPentagonInversion();
                app.refreshCursor();
            });
            return;
        }

        sidebar.classList.add('arcade-open', 'arcade-entering');
        setArcadeWaveTarget(1);
        arcadeScreen.classList.remove('revealed');
        arcadeScreen.classList.add('active');
        arcadeScreen.setAttribute('aria-hidden', 'false');

        arcadeRevealTimer = setTimeout(() => {
            document.body.classList.add('in-arcade');
            arcadeScreen.classList.add('revealed');
            syncThemeColors();
            resizeGameCanvas();
            startGameLoop();
            checkPentagonInversion();
            app.refreshCursor();
        }, 1580);
    }

    function exitArcadeTo(route = 'home', { updateHash = true, restoreScroll = null } = {}) {
        clearTimeout(arcadeRevealTimer);
        clearTimeout(arcadeExitTimer);

        stopGameLoop();
        closeNameEntry({ immediate: true, runCallback: false });
        clearAllKeyVisuals();
        clearAllRunningGames();
        resetSidebarWaveInstant();
        document.body.classList.remove('in-arcade');
        document.title = ARCHIVE_TITLE;
        if (typeof app.setFaviconTheme === 'function') app.setFaviconTheme(false);
        app.navigateTo(route, {
            push: updateHash,
            updateHash,
            restoreScroll: updateHash ? 0 : restoreScroll
        });

        arcadeScreen.classList.remove('revealed');
        arcadeScreen.classList.remove('active');
        arcadeScreen.setAttribute('aria-hidden', 'true');

        arcadeExitTimer = setTimeout(() => {
            arcadeScroll.scrollTop = 0;
            arcadeScoreboard.scrollTop = 0;
            isScoreboardOpen = false;
            arcadeScreen.classList.remove('scoreboard-open');
            arcadeScoreboard.setAttribute('aria-hidden', 'true');
            arcadeStarBtn.setAttribute('aria-label', '점수 보드');
            setScreenInverted(false);
            resetGameToIdle({ fadeInTriangle: false });
            resetGame2ToIdle({ fadeInButton: false });
            resetGame3ToIdle({ fadeInButton: false });
            app.refreshCursor();
        }, 2550);
    }

    arcadeHeaderBtn.addEventListener('click', () => {
        exitArcadeTo('home', { updateHash: true });
    });

    // 커스텀 마우스 포인터 연동 훅 등록
    app.registerCursorHook((target, mx, my) => {
        if (
            app.getCurrentRoute() !== 'arcade' &&
            !isArcadeLocked &&
            mx >= 0 &&
            isPointInBlackWave(mx, my)
        ) {
            return 'pointer';
        }
        if (mx >= 0 && isPointInGame1Triangle(mx, my)) {
            return 'pointer';
        }
        if (mx >= 0 && isPointInGame2CenterButton(mx, my)) {
            return 'pointer';
        }
        if (mx >= 0 && isPointInGame3PlayerBall(mx, my)) {
            return 'pointer';
        }
        if (target.closest('#arcade-header-btn, #arcade-star-btn, .arcade-sb-tab')) {
            return 'pointer';
        }
        if (target.closest('#arcade-name-entry, #arcade-name-input')) {
            return 'text';
        }
        if (target.closest('#arcade-center-title, .arcade-sb-row span')) {
            return 'text';
        }
        return null;
    });

    // 초기 캔버스 크기 설정
    g3Balls = [createG3Ball('player', G3_CX, G3_CY)];
    syncThemeColors();
    resizeWaveCanvas();
    resizeGameCanvas();

    window.Artcade = {
        enter: enterArcade,
        exitTo: exitArcadeTo,
        openScoreboard,
        closeScoreboard,
        toggleScoreboard,
        refreshScoreboard: (gameId) => loadScoreboardGame(gameId || currentScoreboardGameId, { forceRefresh: true }),
        setGameRunning,
        isAnyGameRunning
    };
})();
