# えほんのお便り
## 絵本のサブスクサービス

 - 画面イメージ


### 1. プロジェクトについて
絵本を定額で毎月お届けするサブスクサービスです。<br/>
利用者のリアクションを受け取って、好みに合わせた絵本をレコメンドします。<br/>

### 2. コア機能
 - レコメンド機能
    - 利用者の好みと絵本のあらすじをベクトルに変換し、コサイン類似度を計算します。
 - マップ機能
    - 利用者の好みを分析してマップで表示します。

### 3. 使用技術
 - フロントエンド
    - React / Typescript
    - FetchAPI
 - バックエンド
    - Python / Flask
    - SQLAlchemy
    - Google Gemini API (Text Embeddings)
    - Scikit-learn (類似度計算)

### 4. 起動方法
 - フロントエンド
    - cd frontend
    - npm install
    - npm run dev
 - バックエンド
    - .envファイルにAPIキーを設定
    - cd backend
    - pip install -r requirements.txt
    - python app.py

### 5. 参考資料
 - https://ai.google.dev/gemini-api/docs/embeddings?hl=ja