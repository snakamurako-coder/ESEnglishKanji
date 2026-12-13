# 英語学習向け：キーボード ⇄ 手書き入力モジュール 引き継ぎ書

最終確認日: 2026-11-24  
目的: **他の英語学習アプリ（既存ソフトキーボードあり）にも組み込める**粒度で、本プロジェクトの実装仕様を移植可能な形で残す。

本プロジェクト実装の一次ソース: `js/app.js`（英語クイズ `#section-quiz`）/ スタイル `css/app.css`

> **対象外**  
> 漢字の書き順・字形採点キャンバス（`#kanji-quiz-write-canvas` / `kp-practice.html`）は別系統。本ドキュメントの「手書き」は **英語の文字起こし入力**（スタイラス → テキスト → 採点）のみ。

---

## 0. このドキュメントの使い方

| 読者 | 読む節 |
|------|--------|
| 本リポジトリ保守 | 全体。特に §2〜§8 |
| **他アプリへ移植** | §1（機能要件）→ §3（パームリジェクション）→ §4（認識API）→ §5（状態機械）→ §6（組込み契約）→ §9（チェックリスト） |
| UIだけ合わせたい | §7 |

**現状の正直な評価（改訂前）**  
旧版は「このプロジェクトのどこに何があるか」中心で、パームリジェクションは一行程度だった。他アプリへそのまま渡すには足りない。**本書は移植仕様に寄せて書き直したもの。**

---

## 1. 機能要件（プロダクトとして何をするか）

### 1.1 ユーザー体験

1. タイピングで答える問題では、画面上で **キーボード / 手書き** を切り替えられる。
2. キーボードモード: 既存のソフトキーボード（または同等）で英字を入力し送信。
3. 手書きモード:
   - キャンバスにスタイラスで書く
   - 「文字起こし」で英語テキスト候補を得る
   - 仮入力 → 確認（はい／候補選択／やり直し）→ 送信
4. 掌・指・マウスによる誤描画を抑える（パームリジェクション）。
5. 選択モード・ペン設定は端末に記憶する。

### 1.2 非機能

- 端末ネイティブキーボードは出さない（`readonly` + `inputmode="none"` 推奨）。
- 手書き中はテキスト選択・長押しコールアウトで描画が切れないよう抑制。
- 認識は外部 HTTP API（Google Input Tools）。オフライン不可を前提にするか、失敗時UIを用意。

### 1.3 本プロジェクトでの対象問題形式（参考）

`typing` / `initial_typing` / `sheet_fill_typing` / `flash_typing` / `fill_typing`  
（4択・音声・並び替え・単語迷宮の仮想KBは対象外）

他アプリでは「自由記述の英語入力がある画面」に相当する箇所へ載せる。

---

## 2. アーキテクチャ（移植時の境界）

推奨モジュール分割（本リポは未分離で `app.js` に同居）:

```
┌─────────────────────────────────────────────┐
│  Host App（既存クイズ・ソフトキーボード）      │
│  - 問題表示・採点・スコア                     │
│  - ソフトKB描画・キーイベント                  │
└──────────────┬──────────────────────────────┘
               │ 契約 (§6)
┌──────────────▼──────────────────────────────┐
│  InputMethodController                        │
│  mode: 'keyboard' | 'pen'                     │
│  switchMode() / getText() / clear()           │
└──────┬───────────────────────┬──────────────┘
       │                       │
┌──────▼──────────┐   ┌────────▼──────────────┐
│ KeyboardAdapter │   │ PenInputPanel           │
│ (既存KBを呼ぶ)   │   │ canvas + tools + OCR    │
└─────────────────┘   └────────┬──────────────┘
                               │
                      ┌────────▼──────────────┐
                      │ HandwritingRecognizer   │
                      │ (Google Ink → text[])   │
                      └───────────────────────┘
```

**移植のコツ**: Host 側は「最終文字列を受け取って採点する」だけ知ればよい。キャンバス座標・Ink配列は Panel 内に閉じる。

---

## 3. パームリジェクション（詳細）※他アプリ必読

本実装は OS のシステム・パームリジェクションに任せきりにせず、**Pointer Events の種別と接触サイズでアプリ側フィルタ**している。

### 3.1 既定モード（厳格＝パームリジェクション有効）

`shouldAcceptPenPointer(e)` 相当:

```
accept =
  e.pointerType === 'pen'
```

- **スタイラス（`pen`）のみ描画開始・継続を許可**
- `touch`（指・掌）・`mouse` は拒否
- 拒否時はステータス表示例:  
  「手書きペンで入力してください（手・マウスは無効）」

これが「パームリジェクション有効」の本体。掌がキャンバスに触れても `pointerType: touch` として落ちる想定。

### 3.2 iPad書きやすさ優先モード（緩和）

設定キー: `ipad_stylus_opt_enabled` = `'1'`  
UI: 「iPad用のスタイラスペン設定にする」

一部環境（古い iPadOS / Pencil の報告揺れ）で `pen` と出ず `touch` になることがあるため、**細い接触だけ touch も許可**:

```
if pointerType === 'pen' → accept
if 緩和OFF → reject（touch/mouse）
if pointerType !== 'touch' → reject
if isPrimary === false → reject
area = width * height
pressure = pressure || 0

accept touch when:
  area === 0          // サイズ不明 → 許容
  OR area <= 260      // 細い接触
  OR pressure >= 0.15 // 圧力あり
それ以外（大きい接触＝掌想定）→ reject
```

拒否時メッセージ例:  
「iPad書きやすさ優先モード: 大きい接触の誤タッチは無効です」

### 3.3 併用している周辺対策（リジェクション以外だが必須）

| 対策 | 内容 |
|------|------|
| `touch-action: none` | キャンバス上のスクロール・ズームを止める |
| `setPointerCapture` | 線がキャンバス外に出ても追跡 |
| `pointerleave` で `buttons !== 0` なら継続 | iPad で高速筆記時に leave が先に飛ぶ対策 |
| `user-select: none` / `-webkit-touch-callout: none` | 掌で周囲テキストが選択され描画が切れるのを防ぐ |
| コンテキストメニュー禁止 | `oncontextmenu="return false"` |
| 座標矩形の固定 | 緩和ON時は `pointerdown` 時の `getBoundingClientRect()` をストローク終了まで使い、レイアウト揺れを減らす |

### 3.4 移植時の推奨ポリシー

1. **既定は厳格（penのみ）**  
2. 実機で Pencil が書けない端末だけ緩和トグルを出す  
3. 閾値 `area <= 260` / `pressure >= 0.15` は端末差があるので定数化し、必要なら設定可能に  
4. マウスでのデバッグが必要なら **開発ビルド限定**で mouse 許可フラグを別途用意（本番既定は無効）

---

## 4. 文字起こし API（Google Input Tools）

本実装は **ブラウザから直接** 呼ぶ（自前サーバー中継なし）。

### 4.1 エンドポイント

```
POST https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8
Content-Type: application/json
```

### 4.2 リクエストボディ（概形）

```json
{
  "options": "enable_pre_space",
  "requests": [{
    "writing_guide": {
      "writing_area_width": 1000,
      "writing_area_height": 400
    },
    "ink": [
      [ [x0,x1,...], [y0,y1,...], [t0,t1,...] ]
    ],
    "language": "en"
  }]
}
```

- `ink` の1要素 = 1ストローク  
- 各配列は同じ長さ  
- `t` はストローク先頭からの相対 ms（本実装）  
- 1画あたり最大約 180 点に間引きして送る  
- `writing_guide` はキャンバス論理サイズ（px）を丸めて渡す  

### 4.3 成功レスポンスの扱い

`result[0] === "SUCCESS"` かつ `result[1][0][1]` が候補配列。  
先頭をベスト、残りを代替候補（最大10件程度）。

### 4.4 失敗・タイムアウト

- AbortController で約 **38秒**  
- ネットワーク系エラーは **1回リトライ**（短い待機後）  
- 失敗時はユーザー向け短文をステータスに出す（例外を握りつぶさない）

### 4.5 移植上の注意

- 外部依存・利用規約・CORS・可用性は **Google 側の挙動に依存**。商用アプリでは自前OCRや中継サーバーも検討。  
- 英語固定（`language: "en"`）。他言語は別検証が必要。  
- オフラインでは動かない。

---

## 5. 状態機械（入力フロー）

### 5.1 モード

```
inputMethodMode: 'keyboard' | 'pen'
```

切替時:

1. モードを永続化  
2. 入力パネル DOM を差し替え（KB本体 or ペンパネル）  
3. キーボードモードなら入力欄へフォーカス（任意）  
4. ペンモード中は Host のキー入力ハンドラを無効化  

### 5.2 ペン：仮入力フロー

```
[描画] → [文字起こし] → pendingTempText（仮＝赤表示）
                      ↘ pendingCandidates
        → はい: 本確定・キャンバスクリア
        → いいえ: 仮削除 → 候補ボタン
        → 候補選択 / やり直し
        → 送信: 仮が残っていれば先に本確定してから採点へ
```

語間は `composeWithAutoSpace`（末尾と先頭がスペースでなければ空白を挿入）。

### 5.3 Host が必要とするイベント（推奨インターフェース）

```ts
interface PenInputHostHooks {
  /** ユーザーが送信を押した。text は確定済み英語文字列 */
  onSubmit(text: string): void;
  /** 穴埋めなど1文字ずつの投入が必要な場合 */
  onInsertChars?(chars: string[]): void;
  /** モード切替通知（KB再描画など） */
  onModeChange?(mode: 'keyboard' | 'pen'): void;
}
```

本リポは直接 `checkAnswer` / `handleFillInput` を呼ぶが、移植時は上記に indirection を挟むと組み込みやすい。

---

## 6. 他アプリへの組込み契約

### 6.1 Host が用意するもの

1. **回答文字列の受け皿**（`<input>` / `<textarea>` または仮想バッファ）  
2. **既存ソフトキーボード**（キー押下で受け皿へ追記できること）  
3. **採点関数** `submit(text: string)`  
4. 切替UIを置く Dom スロット（例: `#answer-input-slot`）

### 6.2 モジュールが提供するもの

| API | 説明 |
|-----|------|
| `mount(slotEl, options)` | 切替UI＋ボディを描画 |
| `setMode('keyboard'\|'pen')` | 外部からも切替可 |
| `getMode()` | 現在モード |
| `getText()` / `setText()` / `clear()` | 受け皿同期 |
| `destroy()` | リスナー解除 |

### 6.3 options 例

```js
{
  language: 'en',
  targetInput: HTMLInputElement | null, // null なら内部バッファのみ
  onSubmit(text) { ... },
  renderKeyboard(container) { ... },    // Host の既存KBを描画
  storage: { getItem, setItem },          // localStorage 抽象
  palmRejection: {
    mode: 'strict' | 'ipadRelaxed',
    maxTouchArea: 260,
    minPressure: 0.15
  },
  recognizeTimeoutMs: 38000
}
```

### 6.4 キーボードとの排他（必須）

ペンモード中:

- Host の物理キー `keydown` で英字を追記しない  
- ソフトKBを非表示、またはキーハンドラを no-op  
- ネイティブKBが出ない属性を維持  

キーボードモード中:

- キャンバスを破棄または非表示  
- ストローク状態をリセットしてよい  

### 6.5 本リポ固有で捨ててよいもの

移植時にコピーしなくてよい／差し替えるもの:

- `isQuizFreeTypingAnswerType` などの問題形式分岐  
- `checkAnswer` / クイズセッション / ポイント  
- 単語迷宮・漢字手書き  
- GAS 経由の前提コメント（認識は現状 Google 直叩き）

---

## 7. UI 部品一覧（本リポ実装）

### 7.1 切替

- `#answer-input-mode-switch`  
- `.answer-mode-btn[data-mode=keyboard|pen]`  
- アクティブ表示: `.active`

### 7.2 ペンパネル

- `#pen-canvas` / `#pen-canvas-wrap`  
- 手書き / 線消しゴムトグル  
- 詳細設定（太さ・幅・目印・iPad設定）  
- 1つ戻す / 手書き全部消す / テキスト全部消す  
- 文字起こし / 間をあける / 答えを送信  
- `#type-answer` プレビュー（仮入力は `.type-answer-temp`）  
- `#pen-confirm-box`  
- `#pen-status`

### 7.3 CSS 要点

- `.pen-canvas { touch-action: none; }`  
- 親に `.pen-mode-active` で `user-select: none` 等  

---

## 8. 永続化キー（本リポ）

| キー | 値 | 既定 |
|------|-----|------|
| `input_method_mode` | `keyboard` / `pen` | `keyboard` |
| `pen_mode` | `pen` / `eraser` | `pen` |
| `pen_width` | 1〜10 | `4` |
| `pen_guide_line_spread` | 0〜100 | `50` |
| `pen_guide_lines_show` | `1`/`0` | ON |
| `pen_canvas_max_width_px` | 400〜1200 | `1000` |
| `ipad_stylus_opt_enabled` | `1`/`0` | OFF（厳格） |
| `pen_advanced_visible` | `1`/`0` | 詳細非表示 |

他アプリでは `storage` 抽象のプレフィックスを変えること。

---

## 9. 他アプリ移植チェックリスト

- [ ] 切替 UI をタイピング回答画面に配置した  
- [ ] keyboard モードで既存ソフトKBが動く  
- [ ] pen モードでソフトKB／物理キー入力が無効  
- [ ] **既定で `pointerType==='pen'` のみ描画**（パームリジェクション）  
- [ ] iPad 緩和トグル（任意）の閾値が定数化されている  
- [ ] `touch-action: none` + pointer capture  
- [ ] 文字起こし成功 → 仮入力 → 確認 → 送信  
- [ ] 送信前に仮入力が残っていれば自動確定  
- [ ] 認識失敗・タイムアウトのユーザー向け文言  
- [ ] ネイティブKBが出ない  
- [ ] 手書き中のテキスト選択抑制  
- [ ] 設定の永続化  
- [ ] 採点は Host の `onSubmit(text)` のみに依存  

---

## 10. 本リポジトリ実装マップ（保守用）

| 関心 | `js/app.js` の手がかり |
|------|------------------------|
| モード切替 | `switchInputMethod` / `mountTypingMethodBody` / `buildTypingInputAreaMarkup` |
| パーム判定 | `shouldAcceptPenPointer` / `isIpadStylusOptimizationEnabled` |
| キャンバス | `initializePenCanvas` / `clearPenCanvas` / `undoPenStroke` |
| 認識 | `recognizePenStrokes` / `collectInkForApi` |
| 仮入力 | `setTypeAnswerTemporary` / `confirmTemporaryTypingInput` / `renderPenConfirmBox` |
| 送信 | `submitTypingAnswer` |
| iPad設定同期 | `syncIpadStylusSettingsFromCheckbox` |
| スタイル | `css/app.css` の `.pen-*` / `.answer-input-mode-switch` / `#section-quiz.pen-mode-active` |

---

## 11. 既知の制約・負債

1. 認識が Google 直叩き（可用性・規約・将来変更リスク）。  
2. モジュール未分離（`app.js` 巨大）。移植時は §2 の境界で切り出すのが安全。  
3. マウス本番入力は意図的に無効（デバッグしづらい）。  
4. 漢字手書きとはコードもUXも別物。共用しない。  

---

## 12. 改訂履歴

| 日付 | 内容 |
|------|------|
| 2026-11-24 | 初版（本リポ向け索引） |
| 2026-11-24 | **移植仕様に全面改訂**：パームリジェクション詳細・API契約・他アプリ組込みチェックリストを追加 |

実装を変えたら最終確認日と該当節を更新すること。
