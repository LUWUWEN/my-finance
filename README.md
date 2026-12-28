# WealthNote｜個人資產與財務管理系統

提供台灣個人使用的網頁理財工具，協助記錄收支、整理資產，並檢視資產配置與投資績效。

## 網址

GitHub Pages 網址：[https://luwuwen.github.io/my-finance/](https://luwuwen.github.io/my-finance/)

目前網址仍回應 404。合併／推送含 Pages workflow 的變更後，GitHub Actions 會部署靜態網站；首次部署仍需確認儲存庫的 Pages 與 Actions 權限設定。

## 功能

1. **F1 記帳**：新增收入、支出、轉帳與餘額調整；管理分類，查看月報及支出分類排行，並依月份、類型、分類、帳戶或關鍵字篩選交易。
2. **F2 資產總覽**：查看總資產、負債、淨資產與各類資產小計，並以每日快照呈現淨值走勢。
3. **F3 帳戶管理**：手動管理不同類型與幣別的帳戶，查看餘額及分類小計，並可調整餘額或封存帳戶。
4. **F4 資產配置**：依資產類別、幣別、市場或用途檢視配置，設定目標比例，查看偏離與再平衡金額試算。
5. **F5 投資績效**：記錄投資交易並手動更新報價，查看持股市值、損益、股利、總報酬率及 XIRR；績效數字可展開查看公式與計算資料。
6. **F6 投資組合分析與規劃**：PRD 規劃持股集中度、產業與地區分布，以及假設投入金額後的配置預覽；目前尚未實作。
7. **F7 風險指標**：PRD 規劃年化波動度、最大回撤、持股集中度警示與緊急預備金月數；目前尚未實作。

## 使用技術

- HTML
- CSS
- JavaScript
- Firebase Authentication（Google 登入）與 Cloud Firestore
- `localStorage`（未登入資料、本機快取及首次登入匯入來源）

已登入時，程式會以 Firebase 使用者 UID 作為 Firestore 資料隔離邊界；本機既有資料只會在雲端帳戶為空時，經使用者確認後匯入。雲端已有資料時不會自動合併本機資料。

## 在自己的電腦上執行

1. 複製專案並切換至資料夾：

   ```bash
   git clone https://github.com/LUWUWEN/my-finance.git
   cd my-finance
   ```

2. 安裝 Python 3 後，在專案資料夾執行：

   ```bash
   python -m http.server 8000
   ```

   Windows 也可以使用 `py -m http.server 8000`。

3. 在瀏覽器開啟 [http://localhost:8000](http://localhost:8000)。Google 登入需在 Firebase Authentication 啟用 Google 提供者，並將 `localhost` 加入授權網域。

## Firebase 與部署設定

`firebase-config.js` 使用 Firebase Web 設定值（這些值會出現在前端，不是服務帳戶密鑰）。請勿將服務帳戶私鑰或其他伺服器憑證放入前端。

1. 在 Firebase Console 確認專案 `my-finance-97a5d` 已建立預設 Cloud Firestore 資料庫，並在 Authentication 啟用 Google 登入。
2. 在 Authentication 的授權網域加入 `localhost` 與 `luwuwen.github.io`。
3. 安裝並登入 Firebase CLI 後，在專案根目錄部署本儲存庫的安全規則與索引：

   ```bash
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes --project my-finance-97a5d
   ```

4. 推送到 `main` 後，`.github/workflows/pages.yml` 會建置並部署靜態網站。部署結果可在 GitHub Actions 的 **Deploy GitHub Pages** 工作流程確認。
5. 確認 GitHub 儲存庫的 Pages 來源設為 **GitHub Actions**，並在 Actions 設定允許部署 Pages。

Firestore 規則只允許已登入使用者存取 `users/{uid}` 底下且 UID 與本人相符的資料。正式使用前請在 Firebase Console 確認已部署的規則與 Authentication 授權網域；只把專案設定檔放進程式碼不會自動建立或保護資料庫。

未登入時資料只保存在目前瀏覽器。登入後資料會同步至該使用者的 Firestore 路徑；清除瀏覽器資料不會刪除雲端資料。刪除雲端資料請使用應用程式的資料清除功能，並先匯出備份。
