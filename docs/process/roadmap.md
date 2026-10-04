# bkuw roadmap

完成項目的版本歷史已移到[變更紀錄](../../CHANGELOG.md)。本頁只追蹤仍需外部環境或後續設計的工作。

## 尚待人工驗收

- [ ] Windows x64：回歸驗收改為整字排版後的 bkuw 連筆與揭露動畫；兩平台確認 reduced-motion 下直接顯示。macOS 一般模式已由使用者確認正常。

- [ ] Windows x64 與 macOS Apple Silicon：完整 LaTeX 官方安裝精靈、安裝後離線編譯及 Overleaf 匯入含繁中、IPA、圖片的 ZIP。
- [ ] Windows x64：安裝包內音訊工具、各來源格式匯入、播放、拖曳與麥克風錄音。
- [ ] macOS：真實麥克風錄製、試聽與儲存，並用實際詞彙確認音質。
- [ ] Cloudflare：完成一次差異更新，確認只上傳變更內容、公開資料更新及舊媒體清理。
- [ ] Cloudflare：以真實帳號驗收網站下線、重新上線與完整刪除，確認正式網址與遠端資源狀態。

## 候選工作

以下項目尚未承諾版本；開始前須先定義範圍與驗收條件。

- [ ] 將 CSV 匯入既有專案，以及 versioned bkuw → rngagi-corpus upload workflow。
- [ ] bkuw／rngagi-corpus cross-repository contract fixture 與 CI。
- [ ] Regex search。
- [ ] IPA helper、tags、bibliography／source reference。
- [ ] 完整 Trash manager、批次編輯、匯出 profile 管理。
- [ ] 已發佈網站的版本回復、自訂網域與 OAuth。
