# bkuw 使用指南

## 建立或開啟專案

啟動 bkuw 後可建立空白專案、從 UTF-8 CSV 建立專案，或開啟既有 `.bkuw` 目錄。新專案必須設定主要書寫系統；其他書寫系統、分析語言、詞性與語意類別可稍後在設定中調整。

CSV 匯入會先偵測分隔符號並顯示欄位對應與預覽。確認問題列、相鄰列分組及寫入位置後才會建立專案；失敗不留下半成品。

## 編輯詞條

左側列表用於搜尋和選擇詞條，右側編輯完整詞條。詞條由各書寫系統的表記、依序排列的義項、例句、root/base 關係與詞條註記組成。詞性屬於義項；例句可有多個書寫系統表記。

有效變更會自動儲存；`Ctrl+S`（Windows）或 `Cmd+S`（macOS）會立即儲存。刪除詞條後可立即復原。文字以 NFC 保存，搜尋比對可以折疊大小寫與附加符號，但畫面文字不會因此被改寫。

## 相片與音檔

相片屬於義項。可匯入 PNG、JPEG 或 WebP；過大的圖片會先在本機縮小，再以專案內 PNG 保存。

音檔屬於義項或例句。可匯入 WAV、MP3、M4A/AAC、FLAC、OGG/Opus、AIFF 或 WebM，也可直接錄音。bkuw 在本機轉成單聲道 WebM／Opus；來源檔不會被修改。每個來源上限 256 MiB、30 分鐘，錄音暫存上限 64 MiB。播放、匯入與錄音同時只啟用一項。

詳細格式與擁有權規則由[產品規格](product-spec.md#義項與例句音檔)維護。

## 排序

自動排序可依書寫系統或第一個非空語意類別分組。書寫系統排序可設定自訂字母表；沒有自訂字母表時使用 Unicode collation。手動排序可混合小標與詞條，新增或恢復而尚未排入的詞條會標示待處理。

工作區、LaTeX／PDF 匯出與公開網站都使用專案目前的排序及小標。「自訂」排序會保留手動結果，不會由發佈或匯出重新排列。

## 匯出

「匯出」提供 corpus CSV、LaTeX 原始碼、Overleaf ZIP 與本機 PDF。精靈會先建立資料快照並檢查必要欄位、字型及本機 XeLaTeX；返回設定後必須重新檢查。CSV 欄位見[rngagi-corpus v0.3 契約](corpus-csv-contract.md)。

1. 選擇輸出：預設「本機 PDF」，也可選 Overleaf ZIP、LaTeX 原始碼或 corpus CSV。
2. 設定內容：選擇書寫系統、圖片、字型、相關詞條等；CSV 設定 POS 對應。
3. 檢查準備狀態：修正資料錯誤、下載必要字型。本機 PDF 另檢查 XeLaTeX、套件並進行測試編譯。
4. 確認並匯出：檢視筆數、警告與輸出內容，選擇目的地。取消位置選擇會留在此步驟。
5. 結果：查看檔案路徑；Overleaf 依畫面教學自行上傳 ZIP。返回設定保留輸入，但必須重新檢查。

### 本機 LaTeX 安裝

缺少編譯器時按「安裝 LaTeX」，bkuw 下載並驗證完整 TeX Live（Windows x64）或 MacTeX（macOS Apple Silicon），再開啟官方精靈。請預留數 GB 下載與磁碟空間，保留完整安裝選項。系統授權僅在官方精靈／系統視窗操作。開啟精靈不代表安裝完成；完成後返回 App 按「重新檢查」。下載可取消與重試。若已關閉安裝精靈，可解除等待狀態後再下載。

已有環境但缺套件時，用該發行版的管理工具修復，不直接覆蓋。詳細步驟與手動腳本用法見 [雙語安裝指南](../src-tauri/templates/latex/INSTALL.md)。可在匯出準備步驟按「另存安裝腳本與說明」。安裝完成、必要字型已下載後可離線編譯；ZIP 本身不需要本機 TeX。

### Overleaf

1. [匯入 ZIP](https://docs.overleaf.com/managing-projects-and-files/uploading-a-project)：選 New Project → Upload Project，上傳 `*-overleaf.zip`。
2. [選擇 XeLaTeX](https://docs.overleaf.com/getting-started/recompiling-your-project/selecting-a-tex-live-version-and-latex-compiler)。
3. [設定主文件](https://docs.overleaf.com/getting-started/recompiling-your-project/the-main-document)：選根目錄的 `main.tex`。
4. [編譯](https://docs.overleaf.com/getting-started/recompiling-your-project)：按 Recompile 並處理顯示的錯誤。
5. [下載 PDF](https://docs.overleaf.com/managing-projects-and-files/downloading-a-project)。

Overleaf 需要網路與帳號；bkuw 不會自動上傳資料。ZIP 自帶字型、授權與選用圖片。若本機編譯失敗或逾時，來源與 `diagnostic.log` 仍保留；PDF 未產生時不會標示完成。

### 字型與輸出

字型下載時由 bkuw 以固定來源與 SHA-256 驗證後存入專用 cache，不需安裝至作業系統；之後的狀態檢查只比對 manifest 與檔案大小。TeX Gyre Termes 為必要字型，IPA 固定 Charis SIL，Hant Auto 與 zh-TW 分析文字使用昭源宋體。來源與 ZIP 包含實際使用的字型與授權。相片輸出為適合排版的衍生檔，專案原始 PNG 不變。

字型 catalog、固定來源與解析規則由 [`src-tauri/src/font_manager.rs`](../src-tauri/src/font_manager.rs) 擁有；PDF 圖片尺寸與編碼限制由 [`src-tauri/src/export.rs`](../src-tauri/src/export.rs) 的 `LATEX_IMAGE_MAX_WIDTH`、`LATEX_IMAGE_MAX_HEIGHT` 與 `LATEX_JPEG_QUALITY` 擁有。

## 發佈網站

「設定並發佈」精靈會引導完成 Cloudflare 帳號、R2、Account ID 與最低權限 API Token 設定。網站使用 `https://<worker-name>.<account-subdomain>.workers.dev/`；R2 bucket 固定為 `<worker-name>-media`。首次成功後 Worker 與 bucket 名稱鎖定，之後使用「更新網站」。

發佈前可設定標題、固定介面語言、關於內容、公開的書寫系統、notes 與 relations。檢查頁會顯示資料數量、媒體差異、阻擋問題、完整網址及各階段進度。bkuw 只在按下「發佈」時上傳；Token 存入系統 credential store，失敗時只在本次程序記憶體中保留。

公開網站使用專案排序，支援搜尋、deep-link、亮暗主題、圖片與音檔。部署通過線上檢查後才清除不再使用的 R2 媒體；清理失敗不會撤回已可用的網站。

## 備份與搬移

關閉專案後完整複製 `.bkuw` 目錄。不要只複製 `project.sqlite`，因為相片與音檔位於 `media/`。搬到另一台電腦後，Cloudflare 發佈設定與公開網址仍在專案中，但 API Token 必須重新連接。
