# WealthNote 架構與資料存取

## 概觀

前端為純 HTML、CSS、JavaScript，部署於 GitHub Pages。Firebase JavaScript SDK 從官方 CDN 載入，不透過 npm 或建置工具打包。Google Authentication 負責登入，Cloud Firestore 是工作區正式資料來源；Firestore IndexedDB 持久快取提供離線讀寫。

未登入使用者不能讀取或修改帳本。應用程式不再將新帳本資料寫入 `localStorage`；舊 `trip_wealthnote_v1`、`wealthnote_v1` 及舊的使用者快取只會在建立工作區時讀取作為遷移來源。

## 認證與工作區選擇

1. 使用者以 Google 登入；Firebase Auth 的 `emailVerified` 必須為 true。
2. 前端將 email trim 並轉為小寫，使用 `array-contains` 查詢 `memberEmails` 包含此 email 的工作區。
3. 工作區文件與子集合的存取由 Firestore rules 再次驗證，不依賴前端隱藏畫面或 UID 查詢條件。
4. 所有工作區成員可讀寫帳本子集合；只有建立該工作區的 `ownerUid` 可修改工作區根文件與成員名單。
5. 擁有者新增成員時，輸入已驗證 Google 帳號使用的 email。被加入者登入後即可在工作區選單看見該工作區；系統不會寄送邀請信。

email 比對不區分大小寫。存入 `memberEmails` 前會去除頭尾空白並轉小寫；不限制為 `@gmail.com` 網域，但登入帳號必須是已驗證的 Google email。

## Firestore 資料結構

```text
workspaces/{workspaceId}
  name                 string
  ownerUid             string
  memberEmails         string[]
  schemaVersion        number
  migrationStatus      "pending" | "complete"
  migrationSource      string
  createdAt            timestamp
  updatedAt            timestamp

workspaces/{workspaceId}/accounts/{accountId}
workspaces/{workspaceId}/categories/{categoryId}
workspaces/{workspaceId}/transactions/{transactionId}
workspaces/{workspaceId}/trades/{tradeId}
workspaces/{workspaceId}/snapshots/{snapshotId}
workspaces/{workspaceId}/marketPrices/{symbol}
workspaces/{workspaceId}/settings/app
```

工作區文件保存授權所需的 `memberEmails` 與擁有者識別；帳戶、分類、交易、投資交易、快照、報價及偏好都位於工作區子集合。工作區列表查詢只使用 `memberEmails array-contains normalizedEmail`，Firestore rules 也會要求查詢條件能保證結果均符合成員規則。

## 規則與威脅邊界

`firestore.rules` 強制：

- 工作區及其子集合要求 Firebase Authentication 已登入，且 `email_verified == true`。
- 工作區讀取和所有子集合讀寫要求登入 email 出現在該工作區 `memberEmails`。
- 建立工作區時，建立者 UID 必須與 `ownerUid` 相符，且建立者 email 必須在成員名單中。
- 只有工作區擁有者可更新工作區根文件或成員名單；擁有者不能把自己從 `memberEmails` 移除。財務偏好文件 `settings/app` 屬於共享帳本資料，成員可依工作區讀寫權限修改。
- 舊 `users/{uid}` 路徑暫保留 UID 擁有者讀寫權限，僅供既有資料遷移。

Firestore rules 是授權邊界；前端檢查只提供使用體驗，不構成安全控制。移除成員會阻止後續雲端請求，但無法撤回已下載到瀏覽器 IndexedDB、已匯出或另行複製的資料。所有成員均可修改工作區帳本內容，故只應加入可信任對象。

## 舊資料遷移

建立新工作區時，應用程式讀取目前登入者的舊 `users/{uid}` Firestore 資料，以及 `trip_wealthnote_v1`／`wealthnote_v1` 本機資料：

- 只有一個來源有資料時，該來源可用於遷移。
- 兩個來源內容相同時，沿用該資料。
- 兩個來源內容不同時，使用者明確選擇其中一份；不自動合併或覆寫另一份。
- 舊 Firestore 與 localStorage 來源不會在遷移成功後自動刪除。
- 工作區先以 `migrationStatus: "pending"` 建立；資料寫入成功後標記為 `complete`。失敗時保留舊來源並顯示錯誤，擁有者可重新載入以續做遷移。

匯入、清除等可能覆蓋共享內容的操作會標示其影響範圍。工作區正式資料不寫入 localStorage。

## 部署與驗證

Firebase Web 設定載入於 `firebase-config.js`；該設定不是服務帳戶密鑰。規則部署使用 Firebase CLI：

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project my-finance-97a5d
```

規則驗證案例至少應涵蓋：未登入拒絕、未驗證 email 拒絕、非成員拒絕、成員可讀寫子集合、非擁有者不能變更成員名單、擁有者可管理成員，以及舊 `users/{uid}` 只能由本人讀寫。GitHub Pages 與 Firebase rules 是分別部署的服務，必須分別確認部署結果。
