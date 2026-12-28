## 技術規定
- 純 HTML、CSS、JavaScript，不使用前端框架；部署於 GitHub Pages。
- Firebase JavaScript SDK 從官方 CDN 載入，不使用 npm 管理或打包 SDK。
- 使用 Google 登入；僅允許已驗證 email 的帳號存取工作區。
- Firestore 是工作區資料的唯一正式來源，路徑為 `workspaces/{workspaceId}` 及其子集合。
- 不把新帳本資料寫入 localStorage；既有 `trip` 前綴資料只可作一次性遷移來源。離線資料由 Firestore 持久快取處理。
- 工作區 `memberEmails` 使用 trim 後的小寫 email；只有已驗證且列於名單中的登入者可存取工作區資料。
- 只有工作區擁有者可修改工作區根文件與成員名單；帳本子集合由所有成員共同讀寫。變更存取規則時同步更新並測試 `firestore.rules`。
- 不用 `innerHTML` 插入使用者輸入；介面使用繁體中文並支援手機。

## 工作方式
- 動手前先提供實作計畫與資料結構，取得使用者同意後才修改檔案。
- 完成後列出修改檔案與驗證結果。

## 禁止事項
- 不把服務帳戶私鑰、密碼或其他伺服器秘密放入前端。
- 不自行 commit、push。
- 不刪除或修改專案資料夾以外的檔案。
