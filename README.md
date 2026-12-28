# SlackerMod · ver 95

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-dark.png"><img src="assets/brand/logo.png" width="128" alt="SlackerMod logo"></picture></p>

把 9 個網站換成郵件收件匣外觀的 Chrome 擴充（只換外觀、不爬資料） · A Chrome extension that skins 9 sites as a mail inbox (visual only, no scraping)

[![CI](https://github.com/chase5ws/slackermod/actions/workflows/test.yml/badge.svg)](https://github.com/chase5ws/slackermod/actions/workflows/test.yml) ![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black) ![Platform](https://img.shields.io/badge/platform-Chrome%20MV3-555555) ![License](https://img.shields.io/badge/license-MIT-blue)

技術簡報（完整技術圖）/ Tech slides (full diagrams): https://chase5ws.com/os/slides/slackermod/ · 技術文件 / Technical reference: [docs/TECHNICAL.md](docs/TECHNICAL.md) · 作者網站 / Author: https://chase5ws.com

## 1. 這是什麼 / What it is

上班想滑一下社群或看影片，但畫面一眼就看得出不是在工作。SlackerMod 把網站排成郵件收件匣：寄件者、主旨、預覽、時間，點一封在讀取窗格看全文。

At work you may want a quick look at social media or a video, but the screen gives it away. SlackerMod lays the site out as a mail inbox: sender, subject, preview, time, and a reading pane for the full item.

> 只是一個畫面「濾鏡」：只讀頁面上已經顯示的內容，不是爬蟲，不送出任何資料，關掉就恢復原網頁。 / It is only a visual filter: it reads what the page already shows, is not a scraper, sends nothing, and turning it off restores the page.

<p align="center">
  <img src="docs/screenshot-youtube.jpg" width="49%" alt="YouTube disguised as an Outlook inbox">
  <img src="docs/screenshot-bahamut.jpg" width="49%" alt="Bahamut forum disguised as an Outlook inbox">
</p>
<p align="center"><sub>左：YouTube　右：巴哈姆特論壇 · Left: YouTube · Right: Bahamut forum</sub></p>

## 2. 功能 / Features

| 功能 / Feature | 怎麼用 / How |
|---|---|
| 網站變收件匣 / Sites become an inbox | 打開支援的網站就會套用；點一封看全文與圖片 / Open a supported site; click a row to read it |
| 老闆鍵 / Boss key | `Esc` 換成假的工作郵件，再按一次回來 / `Esc` swaps in fake work emails, again to return |
| 偽裝畫面 / Cover screens | 點「資料夾」開全螢幕假系統更新畫面 / Folder entries open a full-screen fake update screen |
| 留言 / Comments | Reddit、X、Threads、Facebook 的留言顯示在貼文下方 / Shown under the post in the reading pane |
| 收藏 / Saved | 讀信時按星號，彈出視窗也看得到 / Star an item; it is also listed in the popup |
| 子母畫面 / Picture-in-Picture | `Alt+P` 或播放器／「檢視」工具列按鈕把影片彈成浮動小視窗，換封信繼續播 / `Alt+P` or the player / View button pops a video into a floating window while switching mail |
| 開關 / Toggle | `Alt+Shift+M`、工具列圖示，或「⋯」→「顯示原網頁」 / Shortcut, toolbar icon, or "⋯" → "Show original page" |
| 語言 / Language | 在彈出視窗切換 EN／中文 / Switch EN / 中文 in the popup |

支援網站 / Supported sites: Facebook、Instagram、Threads、YouTube、X、Reddit、巴哈姆特 / Bahamut、104 人力銀行 / 104、104 履歷診療室 / 104 Resume Clinic。無法轉成收件匣的頁面（登入、驗證頁等）會直接顯示原網頁。 / Pages that cannot become an inbox (login, verification) show the original page.

## 3. 快速啟動 / Quick Start

沒有上架商店，用「載入未封裝項目」安裝；Chrome、Edge、Brave、Arc 都可以。 / Not on the Web Store; load it unpacked in Chrome, Edge, Brave or Arc.

```bash
git clone https://github.com/chase5ws/slackermod.git
```

1. 開 `chrome://extensions`，打開右上角「開發人員模式」。 / Open `chrome://extensions` and turn on Developer mode.
2. 按「載入未封裝項目」，選含有 `manifest.json` 的資料夾。 / Click "Load unpacked" and pick the folder that contains `manifest.json`.
3. 打開 YouTube 等支援網站並重新整理；`Alt+Shift+M` 開關外觀。 / Open a supported site and refresh; toggle with `Alt+Shift+M`.

不用 git 也可以：[下載 ZIP / Download ZIP](https://github.com/chase5ws/slackermod/archive/refs/heads/main.zip)。資料夾請保留，Chrome 從這裡載入擴充。 / Keep the folder: Chrome loads the extension from it.

| 狀況 / Problem | 處理 / Fix |
|---|---|
| 資訊清單檔案遺失 / Manifest file is missing | 選錯資料夾，要選直接含 `manifest.json` 的那層 / Pick the folder that directly contains `manifest.json` |
| 網頁沒變化 / Nothing changes | 載入或重新載入擴充後要重新整理網頁 / Refresh the page after loading the extension |
| `Alt+Shift+M` 沒反應 / does nothing | 到 `chrome://extensions/shortcuts` 改快捷鍵 / Change the shortcut there |

開發 / Development:

```bash
npm test          # 41 個測試：manifest、權限、樣式範圍、子母畫面、各站解析器 / 41 tests
npm run setup     # 啟用版本號 hook / enable the version hook
```

## 4. 系統架構 / Architecture

```mermaid
flowchart LR
    DOM["網站頁面<br/>Site page"] -->|"讀已顯示的文字與圖片<br/>read what is shown"| PAR["解析器<br/>Parsers, one per site"]
    PAR -->|"郵件列<br/>mail rows"| UI["收件匣介面<br/>Inbox UI"]
    UI --> U["使用者<br/>User"]
    UI <--> ST[("本機設定<br/>chrome.storage.local")]
    POP["彈出視窗<br/>Popup"] <--> ST
    BG["快捷鍵開關<br/>Background"] <--> ST
```

| 元件 / Component | 職責 / Responsibility |
|---|---|
| 解析器 / Parsers（`src/parsers/`） | 每個網站一份，把頁面內容轉成統一的郵件列 / One per site; turns the page into mail rows |
| 收件匣介面 / Inbox UI（`src/inbox-ui.js`、`src/shell.js`） | 郵件清單、讀取窗格、外框與開關 / Mail list, reading pane, frame and toggle |
| 本機設定 / Storage | 開關、語言、收藏；唯一權限是 `storage` / On/off, language, saved items; `storage` is the only permission |
| 背景與彈出視窗 / Background and popup | `Alt+Shift+M`、`off` 徽章、設定畫面 / Shortcut, `off` badge, settings |

沒有伺服器，也沒有資料庫。完整元件圖、流程循序圖與發布流程在[技術簡報](https://chase5ws.com/os/slides/slackermod/)；資料格式、目錄與測試細節在[技術文件](docs/TECHNICAL.md)。 / No server and no database. The full component, sequence and release diagrams are in the [tech slides](https://chase5ws.com/os/slides/slackermod/); data formats, layout and test details are in the [technical reference](docs/TECHNICAL.md).

## 5. 安全與限制 / Security & Limitations

- 不是爬蟲、不上傳、不追蹤；唯一的網路請求是向 Reddit 本身唯讀取得你打開那則貼文的留言。 / Not a scraper, no uploads, no tracking; the only request is a read-only GET to Reddit for the post you opened.
- 不替你按讚、留言、追蹤、應徵或購買。 / It never likes, comments, follows, applies or buys for you.
- 網站改版時版面可能跑掉；未上架商店，Chrome 啟動時會提醒開發人員模式擴充。 / Site redesigns can break the layout; Chrome warns about developer-mode extensions on startup.

**免責聲明 / Disclaimer**: 本專案與 Microsoft、Apple、104 人力銀行、Meta、Google、X Corp.、Reddit、巴哈姆特無關，也未經其授權或背書；各名稱與商標屬於其所有者，這裡只用來描述風格與相容對象。完整說明見[技術文件第 11 節](docs/TECHNICAL.md)。 / This project is not affiliated with, authorized or endorsed by Microsoft, Apple, 104 Corporation, Meta, Google, X Corp., Reddit or Bahamut; names and trademarks belong to their owners and are used only to describe a style and compatibility. Full text in [section 11 of the technical reference](docs/TECHNICAL.md).

## 6. 決策樹 / Decision Tree

只收錄有留下原因的決策；每做一個決策就在這棵樹加一個節點：實線是採用的做法，虛線是放棄的做法。 / Only decisions with a recorded reason are listed. Every decision adds a node here: solid lines are what was chosen, dashed lines what was dropped.

```mermaid
flowchart TD
    G(["目標：上班低調瀏覽<br/>Goal: browse discreetly at work"]) --> D3{"2026-12-16 頁面凍結怎麼辦？<br/>Pages freeze?"}
    D3 -->|"採用 chosen"| A3["節流觀察器、防抖、清單分頁載入<br/>Throttle observers, debounce, paged list"]
```

| 日期 / Date | 決策 / Decision | 原因 / Why |
|---|---|---|
| 2026-12-16 | 節流觀察器、分頁載入（`7c4a465`、`7bda374`、`7873237`） / Throttle observers, paged list | 修正蝦皮與 X 頁面凍結 / Fixes Shopee and X freezes |

## 7. 作者與授權 / Author & License

<p align="center"><a href="https://chase5ws.com"><img src="https://chase5ws.com/assets/brand/author-card.png" width="640" alt="Chase Tseng, Product-minded Software Engineer. Website chase5ws.com, email support@chase5ws.com, LinkedIn linkedin.com/in/chase5ws, GitHub github.com/chase5ws"></a></p>

<p align="center"><sub>授權 / License: MIT（<a href="LICENSE">LICENSE</a>） · 標題的 ver N = 人為 commit 數 / ver N in the title counts human commits</sub></p>
