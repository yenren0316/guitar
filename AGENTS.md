# 維護規範

這個 repo 是「指彈筆記」：使用者的吉他練習筆記本，透過 GitHub Pages 公開在 `https://yenren0316.github.io/guitar/`，會陸續加入新的練習頁。修改任何內容前請先讀完這份文件。

## 結構

```
index.html                  封面：列出所有練習頁和進度。加新練習時在 .blocks 裡加一張 a.blk
manifest.webmanifest        整本筆記本是一個主畫面 app
icon-512.png / apple-touch-icon.png   主畫面圖示（用 kit/make-icons.py 產生）
sw.js                       離線快取
kit/trip-kit.js             勾選、私人欄位（筆記）、「這支手機」面板
lib/engine.js               共用引擎：樂理計算、指板圖、撥弦和伴奏、節拍器、示範、計時（用法寫在檔案開頭）
lib/notebook.css            共用樣式
improv-28/index.html        練習頁：C 大調即興 28 天。內容在 script 最上面的 DAYS
songs/index.html            只剩轉址：打譜工具已經搬到獨立的 repo（yenren0316/tab，網址 /tab/），這一頁把舊網址和舊的分享連結帶過去
```

`sw.js` 和 `kit/trip-kit.js` 是從使用者的旅行行程 repo 複製過來的，之後兩邊各自維護。

## 規則

1. **頁面上不可以有任何個人資訊**：真實姓名、電話、email、住址、個人照片等。repo 是公開的。
2. **`data-todo` 和 `data-private` 的 id 一旦用了就不要改。** 手機上的勾選和筆記是用 id 對應的，改了 id 等於清掉使用者的資料。項目文字可以改。
3. **手機資料的 key 不要改**：kit 的 `trip-kit:guitar`（所有頁面的 kit script 都加 `data-slug="guitar"`，整本筆記本共用一份資料和一份備份）、引擎的 `guitar:ui`。`guitar:songs` 是打譜工具搬走前存譜的地方，新工具第一次打開時會從這裡帶過去，不要清掉它。
4. **演奏曲的譜不進 repo。** 打譜工具已經搬到 `yenren0316/tab`，譜由使用者自己在裝置上輸入。使用者手上的譜多半是出版品，不要把任何曲子的譜寫進頁面、範例資料或 commit，也不要代為把譜的照片或文字轉成資料。`songs/index.html` 的轉址不要刪：使用者手上可能還有舊的分享連結（`…/guitar/songs/#song=…`）；主畫面 App 裡如果還有譜，那一頁會先讓他存成檔案。
5. **改完直接推到 `main`，不用開分支或 PR。** 這是使用者一個人的專案，使用者同意直推。推上去 GitHub Pages 就會更新，所以推之前一定要照「樣式」最後一條實際開起來檢查；推完告訴使用者改了什麼。

## 加新的練習

- **每個練習是獨立的一頁**，放在 `自己的資料夾/index.html`，載入 `../lib/notebook.css`、`../lib/engine.js`，最後載入 `../kit/trip-kit.js`（加 `data-slug="guitar"`）。`<head>` 照 `improv-28/index.html` 的寫法。
- 練習頁只放內容和自己的切換邏輯；指板、聲音、計時不要複製過去，引擎不夠用就擴充引擎。
- 各頁之間怎麼串接還沒定，使用者說等頁面多了再決定，不要先做。
- id 要加上這一頁自己的前綴（即興 28 天是 `imp28-`：`imp28-pass-dNN`、`imp28-note-dNN`、`imp28-rec-before`）。
- 在封面 `index.html` 的 `.blocks` 加一張卡片。
- 使用者回報某一天卡住或太簡單時，改那一頁的 `DAYS`。

## 換調

不要複製頁面。引擎的音階、和弦、指型格數都是從主音算出來的（`Guitar.workbench(el, { root: 7 })` 就是 G 大調），和弦用級數寫。目前只做 C 大調，頁面上的說明文字也還是寫死 C；換調後進度要不要分開記，使用者還沒決定，要做之前先問。

## 樣式

- 深色主題，配色都在 `lib/notebook.css` 的 `:root`。新的練習頁不要自己另外定顏色。
- 手機和電腦是同一份 HTML，用 `@media (min-width:900px)` 切換版面。
- 練習頁的指板平常只顯示指型、指板和「示範」。其他顯示選項（亮起來的音、顯示第幾音、整條指板、三和弦按法、六線譜）收在「更多顯示選項」裡，預設收起來：使用者說過一次看到太多按鈕會眼花。加新的顯示選項時放進那裡面，不要放回外面。
- 有 `demo` 的練習，可以在「更多顯示選項」打開六線譜，引擎會把同一段畫出來（照目前的指型算格數）。預設是關的。例外是 `phrases`（模仿樂句）：譜本身就是內容，一定會顯示。一天要用兩種示範就把 `demo` 寫成陣列（例如 `['roots', 'phrases']`），指板下方會出現切換。
- 交出去之前實際開起來檢查：手機寬度（390px）沒有橫向捲動，電腦寬度（1280px）版面正常，console 沒有錯誤。聲音沒辦法自動測試，要請使用者在手機上聽。

## 共用小工具的寫法

```html
<ul class="kit-list"><li data-todo="imp28-pass-d01">過關標準…</li></ul>
<div data-private="imp28-note-d01" data-label="第 1 天筆記" data-multiline data-placeholder="…"></div>
<div data-kit-panel></div>   <!-- 離線狀態、加到主畫面說明、備份還原，放在封面 -->
```

配色用頁面 `:root` 的 `--kit-*` 變數（已經在 `notebook.css` 設好）。

## 離線快取

`sw.js` 採「網路優先」：有網路就拿最新版並存一份，網路 3.5 秒沒回應或斷線就用手機裡的版本。每個檔案每次都會跟伺服器確認有沒有新版，改完推上去，使用者重新整理就看得到，不用在網址後面加版本號。

快取名稱用 `guitar-` 開頭，不要改成別的：同一個網域底下還有使用者的其他網站，各自的快取不能互相清掉。改了 `sw.js` 的快取邏輯，要把檔案開頭的 `VERSION` 加一。

## 圖示

```
python3 kit/make-icons.py . 弦 --bg "#2A201A,#4A2A1E" --fg "#F4EEE2" --accent "#C8452C"
```
