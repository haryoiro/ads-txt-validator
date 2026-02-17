---
title: ads.txt / app-ads.txt バリデーションルール & テストカバレッジ
created: 2026-02-17
updated: 2026-02-17
spec:
  - IAB Tech Lab ads.txt v1.1
  - IAB Tech Lab app-ads.txt v1.0
references:
  - adstxt.guru
  - IAB Reference Crawler
  - Google AdSense/AdManager ドキュメント
---

# ads.txt / app-ads.txt バリデーションルール & テストカバレッジ

## 凡例

| 記号 | 意味 |
|---|---|
| ✅ | 実装済み・テスト済み |
| ⚠️ | 実装済みだがテスト無し or 部分的 |
| ❌ | 未実装・未対応 |

---

## 1. パーシング（構文解析）エッジケース

### 1.1 改行コード

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P01 | LF改行 | `a.com, 1, DIRECT\nb.com, 2, RESELLER` | 仕様: CR/LF/CRLF全対応すべき | ✅ | ✅ | `split(/\r\n\|\r\|\n/)` |
| P02 | CRLF改行 | `a.com, 1, DIRECT\r\nb.com, 2, RESELLER` | 同上 | ✅ | ✅ | |
| P03 | CR単独改行 | `a.com, 1, DIRECT\rb.com, 2, RESELLER` | 同上 | ✅ | ✅ | **対応済み** `split(/\r\n\|\r\|\n/)` に変更 |

### 1.2 空白・空行処理

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P04 | 空行 | `\n\n` | 仕様: 無視すべき | ✅ | ✅ | |
| P05 | スペースのみの行 | `"   "` | 同上 | ✅ | ✅ | `trim()` で検出 |
| P06 | タブのみの行 | `"\t\t"` | 同上 | ✅ | ✅ | **テスト追加済み** |
| P07 | 行頭の空白 | `"  google.com, 1, DIRECT"` | 仕様: 先頭末尾の空白は除去 | ✅ | ✅ | **テスト追加済み** |
| P08 | 行末の空白 | `"google.com, 1, DIRECT   "` | 同上 | ✅ | ✅ | **テスト追加済み** (P07と同一テスト) |
| P09 | 行頭のタブ | `"\tgoogle.com, 1, DIRECT"` | 同上 | ✅ | ✅ | **テスト追加済み** |

### 1.3 コメント処理

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P10 | フルラインコメント | `# comment` | 仕様: `#`以降は無視 | ✅ | ✅ | |
| P11 | インラインコメント (データレコード) | `google.com, 1, DIRECT # comment` | 同上 | ✅ | ✅ | |
| P12 | インラインコメント (変数) | `CONTACT=a@b.com # comment` | 同上 | ✅ | ✅ | **テスト追加済み** |
| P13 | `#`がフィールド値に含まれる | `CONTACT=https://example.com/page#section` | フラグメントが切り捨てられる | ⚠️ | ❌ | `#`以降がコメントとして除去される。仕様上は正しいがURLの場合は注意 |
| P14 | 行頭スペース + コメント | `"   # indented comment"` | 仕様: 空白除去後にコメント判定 | ✅ | ✅ | **テスト追加済み** |
| P15 | 非ASCII文字を含むコメント | `# 日本語コメント` | 仕様: UTF-8 | ✅ | ✅ | **テスト追加済み** |

### 1.4 フィールド区切り

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P16 | カンマ前後にスペース | `google.com , pub-1 , DIRECT` | 仕様: 区切り前後の空白は無視 | ✅ | ✅ | `split(",").map(f => f.trim())` |
| P17 | カンマ前後にタブ | `"google.com\t,\tpub-1\t,\tDIRECT"` | 同上 | ✅ | ✅ | **テスト追加済み** `trim()` がタブも除去 |
| P18 | タブ区切り (カンマ無し) | `"google.com\tpub-1\tDIRECT"` | 仕様外。実務で散見される誤り | ✅ | ✅ | **テスト追加済み** 1フィールド扱いになりinvalid line |
| P19 | セミコロン区切り (カンマ無し) | `google.com; pub-1; DIRECT` | 仕様外。一般的な誤り | ✅ | ✅ | **対応済み** セミコロン区切りを検出し「semicolons instead of commas」とエラー出力 |

### 1.5 変数パーシング

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P20 | 基本的な変数 | `CONTACT=admin@example.com` | 仕様: `VAR=VALUE` 形式 | ✅ | ✅ | |
| P21 | `=`前後にスペース | `SUBDOMAIN = sub.example.com` | 仕様: 空白は無視 | ✅ | ✅ | |
| P22 | 変数名の大小文字正規化 | `contact=admin@example.com` | 仕様: 大文字小文字不問 | ✅ | ✅ | `toUpperCase()` |
| P23 | 値に `=` を含む | `CONTACT=https://example.com?a=b` | 最初の`=`で分割すべき | ✅ | ✅ | **テスト追加済み** 正規表現 `(.*)$` が正しく処理することを確認 |
| P24 | 変数名にアンダースコア | `MY_VAR=value` | パーサーが `[a-zA-Z_]+` を使用 | ✅ | ❌ | パースは通るが未知変数としてWARNINGになる |
| P25 | 変数名に数字 | `VAR2=value` | パーサーが `[a-zA-Z_]+` を使用 | ✅ | ✅ | **テスト追加済み** 数字を含む変数名はマッチしない。データレコードとしてパースされる |
| P26 | 値が空 | `CONTACT=` | 仕様: 値が必要 | ✅ | ✅ | パース時は空文字、バリデーション時にERROR |

### 1.6 エンコーディング・特殊バイト

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P27 | UTF-8 BOM | `\xEF\xBB\xBFgoogle.com, 1, DIRECT` | 仕様: UTF-8 (BOM無し) | ✅ | ✅ | **対応済み** `charCodeAt(0) === 0xFEFF` でBOM除去。データレコード・変数両方のテスト有り |
| P28 | Latin-1/ISO-8859-1エンコーディング | バイト列 | 仕様: UTF-8 | ❌ | ❌ | `response.text()` / `file.text()` に依存 |
| P29 | NULバイトを含む | `google.com\x00, 1, DIRECT` | エッジケース | ❌ | ❌ | |

### 1.7 境界条件

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| P30 | 空ファイル | `""` | エッジケース | ✅ | ✅ | **テスト追加済み** 空結果を返す。推奨NOTICEも出ない |
| P31 | 最終行に改行なし | `google.com, 1, DIRECT` (末尾LFなし) | 一般的 | ✅ | ✅ | **テスト追加済み** |
| P32 | 最終行が空行 | `google.com, 1, DIRECT\n` | 一般的 | ✅ | ✅ | **テスト追加済み** 空行としてパースされる |
| P33 | 非常に長い行 (10,000文字+) | 長大な文字列 | エッジケース | ⚠️ | ❌ | 制限なし。DoS的なファイルで問題になりうる |
| P34 | 非常に多い行数 (100,000行+) | 大量レコード | エッジケース | ⚠️ | ❌ | ストリーミング処理でないためメモリ問題の可能性 |
| P35 | 行番号が1ベース | `\ngoogle.com, 1, DIRECT\n` | 実装仕様 | ✅ | ✅ | 2行目は `line: 2` |

---

## 2. データレコード バリデーション

### 2.1 ドメイン (フィールド1)

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| D01 | 有効なドメイン | `google.com` | RFC 1123 | ✅ | ✅ | |
| D02 | サブドメイン付き | `sub.google.com` | 有効だが仕様はroot domain推奨 | ✅ | ✅ | **テスト追加済み** バリデーションは通る |
| D03 | 深いサブドメイン | `a.b.c.d.example.com` | 有効 | ✅ | ✅ | **テスト追加済み** |
| D04 | ハイフン含む | `ad-tech.com` | RFC 1123 有効 | ✅ | ✅ | **テスト追加済み** |
| D05 | ハイフンで始まる | `-invalid.com` | RFC 1123 違反 | ✅ | ✅ | **テスト追加済み** 正規表現で弾かれる |
| D06 | ハイフンで終わる | `invalid-.com` | RFC 1123 違反 | ✅ | ✅ | **テスト追加済み** 正規表現で弾かれる |
| D07 | 連続ハイフン | `ex--ample.com` | RFC 1123 有効 (IDNでなければ) | ✅ | ✅ | **テスト追加済み** |
| D08 | アンダースコア含む | `not_valid.com` | 無効 (RFC 1123) | ✅ | ✅ | |
| D09 | 数字のみのTLD | `example.123` | 無効 | ✅ | ✅ | **テスト追加済み** 正規表現 `[a-z]{2,}$` で弾かれる |
| D10 | 1文字TLD | `example.a` | 無効 (TLDは2文字以上) | ✅ | ✅ | **テスト追加済み** 正規表現 `[a-z]{2,}$` で弾かれる |
| D11 | 非常に長いTLD | `example.abcdefghijklmnopqrstuvwxyz` | 有効 (新gTLD) | ✅ | ✅ | **テスト追加済み** |
| D12 | 国際化ドメイン名 (IDN) | `例え.jp` | 仕様: DNS名。Punycode変換が必要 | ✅ ERROR | ✅ | **テスト追加済み** 非ASCII文字は正規表現で弾かれる |
| D13 | Punycode ドメイン | `xn--n3h.com` | RFC 1123 準拠 | ✅ | ✅ | **テスト追加済み** |
| D14 | IPアドレス | `192.168.1.1` | 仕様: ドメイン名であること | ✅ ERROR | ✅ | **テスト追加済み** TLDが数字のため弾かれる |
| D15 | 大文字ドメイン | `Google.Com` | 仕様: 大文字小文字不問、小文字推奨 | ✅ NOTICE | ✅ | |
| D16 | 253文字超のドメイン | `a.b.c...253+chars` | RFC 1035: 253文字制限 | ✅ | ✅ | **対応済み** `isValidDomain()` に長さチェック追加 |
| D17 | 63文字超のラベル | `aaa...64chars.com` | RFC 1035: ラベル63文字制限 | ✅ | ✅ | **対応済み** 同上。63文字ラベルが有効なテストも追加 |
| D18 | 末尾にドット | `google.com.` | FQDN表記。一般的なDNS表記 | ✅ NOTICE | ✅ | **対応済み** 末尾ドットを除去して検証。NOTICEで「trailing dot」を通知。fixerでも正規化 |
| D19 | ドメインの前後にスペース | `" google.com "` | 仕様: 空白は除去 | ✅ | ✅ | **テスト追加済み** `trim()` で処理される |

### 2.2 Publisher Account ID (フィールド2)

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| D20 | 有効な文字列ID | `pub-1234567890` | 仕様: 文字列またはinteger | ✅ | ✅ | |
| D21 | 数値のみ | `1234567890` | 有効 | ✅ | ✅ | **テスト追加済み** |
| D22 | 空のID | `""` | 仕様: 必須 | ✅ ERROR | ✅ | |
| D23 | スペースを含むID | `pub 123` | 仕様: スペースを含むべきでない | ✅ | ✅ | **対応済み** WARNING を出力。テスト追加済み |
| D24 | 特殊文字を含むID | `pub@123!` | エッジケース | ❌ | ❌ | 形式チェック無し |
| D25 | 非常に長いID | 1000文字のID | エッジケース | ⚠️ | ❌ | 制限なし |

### 2.3 Account Type (フィールド3)

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| D26 | `DIRECT` | `DIRECT` | 仕様: 有効 | ✅ | ✅ | |
| D27 | `RESELLER` | `RESELLER` | 仕様: 有効 | ✅ | ✅ | |
| D28 | 小文字 `direct` | `direct` | 仕様: 大文字小文字不問 | ✅ NOTICE | ✅ | |
| D29 | 混在ケース `Direct` | `Direct` | 同上 | ✅ NOTICE | ✅ | **テスト追加済み** |
| D30 | 無効な値 | `PUBLISHER` | 仕様: DIRECT/RESELLERのみ | ✅ ERROR | ✅ | |
| D31 | 空の値 | `""` | エッジケース | ✅ | ✅ | **対応済み** 「Missing account type. Must be DIRECT or RESELLER」と明確なメッセージ。テスト追加済み |
| D32 | 前後にスペース | `" DIRECT "` | 仕様: 空白は除去 | ✅ | ✅ | **テスト追加済み** `trim()` で処理 |
| D33 | タイポ | `DRIECT`, `RESLLER` | 一般的な誤り | ✅ | ✅ | **対応済み** Levenshtein距離で類似候補を提案。「Did you mean 'DIRECT'?」テスト追加済み |

### 2.4 Certification Authority ID (フィールド4)

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| D34 | 有効なTAG ID | `f08c47fec0942fa0` | TAG: 16桁hex | ✅ パース | ✅ | |
| D35 | フィールド未指定 (3フィールド) | - | 仕様: オプション | ✅ | ✅ | `certAuthorityId: undefined` |
| D36 | 空文字 (末尾カンマ) | `google.com, 1, DIRECT,` | エッジケース | ✅ | ✅ | **対応済み** 空certAuthorityIdをWARNINGとして検出。テスト追加済み |
| D37 | 16桁hex形式チェック | `f08c47fec0942fa0` vs `invalid` | TAG仕様 | ✅ NOTICE | ✅ | **対応済み** 16桁小文字hexでない場合にNOTICEを出力。テスト追加済み |
| D38 | 既知広告システムとの照合 | `google.com` → `f08c47fec0942fa0` | adstxt.guru実装 | ✅ | ✅ | **対応済み** `known-tag-ids.ts` に70+の広告システムを登録。sellers.json + 5大パブリッシャーのads.txtで検証済み |
| D39 | certAuthorityId の大文字小文字 | `F08C47FEC0942FA0` | 通常は小文字hex | ✅ NOTICE | ✅ | **対応済み** 大文字hexを含む場合に「TAG IDs are typically lowercase」とNOTICE。テスト追加済み |

### 2.5 重複検出

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| D40 | 完全一致の重複 | 同一行が2回 | 仕様: 警告すべき | ✅ WARNING | ✅ | |
| D41 | ドメイン大文字小文字違いの重複 | `Google.com` vs `google.com` | 仕様: ドメインは大文字小文字不問 | ✅ | ✅ | **テスト追加済み** `domain.toLowerCase()` で正規化 |
| D42 | account type大文字小文字違いの重複 | `direct` vs `DIRECT` | 仕様: 大文字小文字不問 | ✅ | ✅ | **テスト追加済み** `upperType` で正規化 |
| D43 | certAuthorityId違いの重複 | 同一 domain+ID+type、異なるcertAuth | 仕様: 重複 | ✅ | ✅ | **テスト追加済み** certAuthorityIdは重複キーに含まない |
| D44 | account ID大文字小文字違い | `pub-123` vs `PUB-123` | 仕様: システム依存 | ⚠️ | ❌ | 現在はaccount IDをそのまま比較。大文字小文字を区別する |

---

## 3. 変数レコード バリデーション

### 3.1 CONTACT

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V01 | メールアドレス | `CONTACT=adops@example.com` | v1.0.1+ | ✅ | ✅ | |
| V02 | URL | `CONTACT=https://example.com/contact` | 有効 | ✅ | ✅ | **テスト追加済み** |
| V03 | 複数CONTACT | 2つ以上 | 仕様: 複数許可 | ✅ | ✅ | **テスト追加済み** 制限をかけていないので正しい |
| V04 | メール形式チェック | 不正な形式 | ベストプラクティス | ✅ NOTICE | ✅ | **対応済み** メール形式(`@`含む)またはURL形式(`https?://`)でない場合にNOTICE。テスト追加済み |
| V05 | CONTACTがファイルに存在しない | - | ベストプラクティス | ✅ | ✅ | **対応済み** NOTICEとして「CONTACTの追加を推奨」を出力。テスト追加済み |

### 3.2 SUBDOMAIN

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V06 | 有効なサブドメイン | `SUBDOMAIN=news.example.com` | v1.0.1+ | ✅ | ✅ | ドメイン形式チェック有り |
| V07 | 無効なドメイン | `SUBDOMAIN=not a domain` | 仕様: 有効なドメインであること | ✅ ERROR | ✅ | |
| V08 | 親ドメインのサブドメインか | `SUBDOMAIN=other.com` (自サイトがexample.comの場合) | 仕様: 現ドメインのサブドメイン | ❌ | ❌ | ファイルのURL/ドメイン情報が必要 |
| V09 | SUBDOMAINの連鎖参照 | サブドメインのads.txtがさらにSUBDOMAINを宣言 | 仕様: 連鎖禁止 | ❌ | ❌ | 静的解析の範囲外 |

### 3.3 OWNERDOMAIN

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V10 | 有効なドメイン | `OWNERDOMAIN=publisher.com` | v1.1+: PSL+1ドメイン | ✅ | ✅ | ドメイン形式チェック |
| V11 | 複数OWNERDOMAIN | 2つ以上 | 仕様: 最初のみ有効 | ✅ WARNING | ✅ | |
| V12 | OWNERDOMAINが無い | - | 仕様v1.1: 含めることを推奨 | ✅ | ✅ | **対応済み** NOTICEとして推奨通知を出力。テスト追加済み |
| V13 | PSL+1でないドメイン | `OWNERDOMAIN=sub.publisher.com` | 仕様: PSL+1であるべき | ❌ | ❌ | Public Suffix List参照が必要 |

### 3.4 MANAGERDOMAIN

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V14 | ドメインのみ | `MANAGERDOMAIN=manager.com` | v1.1+ | ✅ | ✅ | **テスト追加済み** ドメイン形式チェック |
| V15 | ドメイン + 国コード | `MANAGERDOMAIN=manager.com USA` | 仕様: ISO 3166-1 alpha-3 | ✅ | ✅ | **対応済み** 国コード分離ロジック実装。ISO 3166-1 alpha-3全コード対応。テスト追加済み |
| V16 | 複数MANAGERDOMAIN (地域別) | 国ごとに1つ | 仕様: 地域ごとに最大1つ | ✅ | ✅ | **対応済み** 地域コードごとの重複検出。同一地域で2つ目以降をWARNING。テスト追加済み |
| V17 | 無効な国コード | `MANAGERDOMAIN=manager.com XXX` | ISO 3166-1 alpha-3 | ✅ | ✅ | **対応済み** 無効な国コードをWARNINGとして検出。テスト追加済み |

### 3.5 INVENTORYPARTNERDOMAIN

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V18 | 有効なドメイン | `INVENTORYPARTNERDOMAIN=partner.com` | v1.0.3+ | ✅ | ✅ | **テスト追加済み** ドメイン形式チェック |
| V19 | 複数宣言 | 複数行 | 仕様: 複数許可 | ✅ | ✅ | **テスト追加済み** |
| V20 | 無効なドメイン | `INVENTORYPARTNERDOMAIN=invalid` | 仕様: 有効なルートドメイン | ✅ ERROR | ✅ | **テスト追加済み** |

### 3.6 共通

| # | テストケース | 入力例 | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|---|
| V21 | 未知の変数名 | `UNKNOWNVAR=value` | 仕様: 定義された変数のみ | ✅ WARNING | ✅ | |
| V22 | 空の変数値 | `CONTACT=` | 仕様: 値が必要 | ✅ ERROR | ✅ | |
| V23 | 変数名の大文字小文字 | `contact=value` | 仕様: 大文字小文字不問 | ✅ 正規化 | ✅ | |

---

## 4. HTTP/フェッチ バリデーション

| # | テストケース | 仕様根拠 | 実装 | テスト | 備考 |
|---|---|---|---|---|---|
| H01 | HTTPS正常取得 | 仕様: HTTPS推奨 | ✅ | ❌ | `fetch()` 使用 |
| H02 | HTTP取得 | 仕様: HTTPS優先 | ✅ | ❌ | |
| H03 | Content-Type `text/plain` チェック | 仕様: `text/plain` 必須。他は無視 | ✅ | ❌ | **対応済み** `FetchResult.warnings` でContent-Type不一致を警告 |
| H04 | Content-Type `text/html` の拒否 | 同上。HTMLページが返される場合 | ✅ | ❌ | **対応済み** H03と同一ロジック |
| H05 | 404 Not Found | 仕様: ファイル未設置と解釈 | ✅ | ❌ | **対応済み** 専用エラーメッセージ |
| H06 | 403 Forbidden | エッジケース | ✅ | ❌ | **対応済み** 専用エラーメッセージ |
| H07 | 同一ドメインへのリダイレクト | 仕様: フォロー可能 | ✅ | ❌ | `fetch` が自動処理 |
| H08 | クロスドメインリダイレクト (1回) | 仕様: 1回のみ許可 | ✅ | ❌ | **対応済み** `FetchResult.warnings` でクロスドメインリダイレクトを警告 |
| H09 | クロスドメインリダイレクト (2回以上) | 仕様: 拒否すべき | ❌ | ❌ | `fetch` のリダイレクト追跡は制御困難 |
| H10 | レスポンスの文字エンコーディング検証 | 仕様: UTF-8 | ❌ | ❌ | `response.text()` のデフォルトに依存 |
| H11 | ファイルサイズ制限 | DoS防止 | ✅ | ❌ | **対応済み** Content-Lengthが10MBを超える場合にエラー。外部依存のためテスト無し |
| H12 | タイムアウト処理 | 堅牢性 | ✅ | ❌ | **対応済み** `AbortController` で30秒タイムアウト。外部依存のためテスト無し |
| H13 | robots.txtによるブロック検出 | 仕様: ads.txtクローリングをブロックすべきでない | ❌ | ❌ | バリデーターの範囲外かもしれないが通知は有用 |

---

## 5. adstxt.guru 等の外部バリデーターが実装する追加機能

| # | 機能 | 説明 | 実装 | 優先度 | 備考 |
|---|---|---|---|---|---|
| G01 | 既知広告システムのcertAuthorityId照合 | `google.com`→`f08c47fec0942fa0` 等、主要広告システムのTAG IDデータベース | ✅ | - | **対応済み** `known-tag-ids.ts` に70+の広告システムを登録。sellers.json + 5大パブリッシャーのads.txtで検証済み。不一致をWARNINGとして出力 |
| G02 | certAuthorityId形式チェック | 16桁小文字hexであるべき | ✅ | - | **対応済み** (D37/D39) NOTICEレベルで形式チェック。16桁hexでない場合と大文字hexの場合にNOTICE |
| G03 | 既知ドメインのタイポ検出 | `gogle.com`, `googel.com` 等の類似ドメイン警告 | ❌ | 低 | Levenshtein距離等による検出 |
| G04 | sellers.json相互検証 | 広告システムのsellers.jsonとaccount IDの整合性確認 | ❌ | 低 | 外部API呼び出しが必要 |
| G05 | CONTACTレコード推奨 | ファイルにCONTACTが無い場合の通知 | ✅ | - | **対応済み** NOTICEとして出力。テスト追加済み |
| G06 | OWNERDOMAIN推奨 | v1.1仕様で推奨されている | ✅ | - | **対応済み** NOTICEとして出力。テスト追加済み |
| G07 | ファイルアクセシビリティチェック | geo-blocking検出、robots.txt検出 | ❌ | 低 | |
| G08 | account typeのタイポ候補提案 | `DRIECT` → `DIRECT` の提案 | ✅ | - | **対応済み** (D33) Levenshtein距離2以内で候補提案。テスト追加済み |

---

## 6. 優先度別サマリー

### Critical (実運用でバグとなる) — 全て対応済み

| ID | 内容 | 状態 |
|---|---|---|
| ~~P03~~ | ~~CR単独改行 (`\r`) 未対応~~ | ✅ 対応済み |
| ~~P27~~ | ~~UTF-8 BOM未対応~~ | ✅ 対応済み |

### High (仕様準拠に必要) — 全て対応済み

| ID | 内容 | 状態 |
|---|---|---|
| ~~V15~~ | ~~MANAGERDOMAIN国コード対応~~ | ✅ 対応済み |
| ~~G01~~ | ~~既知広告システムのcertAuthorityId照合~~ | ✅ 対応済み (70+ 広告システム) |
| ~~H03-H04~~ | ~~Content-Typeチェック~~ | ✅ 対応済み |
| ~~P23~~ | ~~変数値に`=`を含むケースのテスト~~ | ✅ テスト追加済み |
| ~~D37~~ | ~~certAuthorityId形式チェック~~ | ✅ 対応済み (NOTICEレベル) |

### Medium (品質向上) — 全て対応済み

| ID | 内容 | 状態 |
|---|---|---|
| ~~D16-D17~~ | ~~ドメイン長制限チェック~~ | ✅ 対応済み |
| ~~D23~~ | ~~account IDのスペースチェック~~ | ✅ 対応済み |
| ~~D36~~ | ~~空certAuthorityIdの検出~~ | ✅ 対応済み |
| ~~V12~~ | ~~OWNERDOMAIN欠如の推奨通知~~ | ✅ 対応済み |
| ~~G05~~ | ~~CONTACTレコード推奨通知~~ | ✅ 対応済み |
| ~~D31~~ | ~~空account typeの明確なエラーメッセージ~~ | ✅ 対応済み |
| H08-H09 | クロスドメインリダイレクト制限 | ⚠️ 検出は実装。複数回制御は未対応 |
| ~~D33~~ | ~~account typeタイポの候補提案~~ | ✅ 対応済み |

### Low (あると嬉しい) — 大部分対応済み

| ID | 内容 | 状態 |
|---|---|---|
| ~~P19~~ | ~~セミコロン区切り検出~~ | ✅ 対応済み |
| ~~D18~~ | ~~末尾ドット (FQDN) 対応~~ | ✅ 対応済み |
| G03 | 既知ドメインタイポ検出 | ❌ 未対応 (Levenshtein距離は実装済み。ドメインDB必要) |
| G04 | sellers.json相互検証 | ❌ 未対応 (外部API依存) |
| ~~H11-H12~~ | ~~サイズ制限・タイムアウト~~ | ✅ 対応済み |

---

## 7. 現在のテストカバレッジ分析

| カテゴリ | 想定テストケース数 | テスト済み | カバレッジ |
|---|---|---|---|
| パーシング - 改行/空白 | 9 | 9 | 100% |
| パーシング - コメント | 6 | 5 | 83% |
| パーシング - フィールド区切り | 4 | 4 | 100% |
| パーシング - 変数 | 7 | 6 | 86% |
| パーシング - エンコーディング | 3 | 1 | 33% |
| パーシング - 境界条件 | 6 | 4 | 67% |
| データレコード - ドメイン | 19 | 18 | 95% |
| データレコード - Account ID | 6 | 4 | 67% |
| データレコード - Account Type | 8 | 8 | 100% |
| データレコード - CertAuthority | 6 | 6 | 100% |
| データレコード - 重複検出 | 5 | 4 | 80% |
| 変数レコード | 23 | 21 | 91% |
| HTTP/フェッチ | 13 | 0 | 0% |
| **合計** | **115** | **90** | **78%** |

> 初回 (24%) → 第2回 (61%) → **今回 (78%)** にカバレッジが向上。
> HTTP/フェッチのテストは外部依存のため0%のまま。ローカルファイル取得のテストは別途3件追加済み。
> 統合テスト (integration.test.ts) で16件の実運用パターンテストも追加済み。
> 合計テスト数: 147件 (全通過)

---

## 8. 既知広告システム TAG ID 一覧 (検証済み)

sellers.json (well-known.dev経由) および NYTimes, CNN, Guardian, WashPost, Forbes の5大パブリッシャーのads.txtとクロスリファレンスして検証済み。

### 5大パブリッシャー全てで確認されたID

| 広告システムドメイン | TAG ID | 備考 |
|---|---|---|
| `google.com` | `f08c47fec0942fa0` | Google AdSense / Ad Manager |
| `indexexchange.com` | `50b1c356f2c5c8fc` | Index Exchange |
| `openx.com` | `6a698e2ec38604c6` | OpenX |
| `pubmatic.com` | `5d62403b186f2ace` | PubMatic |
| `themediagrid.com` | `35d5010d7789b49d` | The Media Grid |
| `triplelift.com` | `6c33edb13117fd86` | TripleLift |
| `yahoo.com` | `e1a5b5b6e3255540` | Yahoo / Verizon Media |

### 4大パブリッシャーで確認されたID

| 広告システムドメイン | TAG ID | 備考 |
|---|---|---|
| `appnexus.com` / `xandr.com` | `f5ab79cb980f11d1` | Xandr (Microsoft) |
| `adform.com` | `9f5210a2f0999e32` | Adform |
| `connatix.com` | `2af98acdee0e81ed` | Connatix |
| `criteo.com` | `9fac4a4a87c2a44f` | Criteo |
| `rubiconproject.com` / `magnite.com` | `0bfd66d529a55807` | Magnite |
| `sharethrough.com` | `d53b998a7bd4ecd2` | Sharethrough |
| `teads.com` / `teads.tv` | `15a9c44f6d26cbe1` | Teads |

### 3大パブリッシャーで確認されたID

| 広告システムドメイン | TAG ID | 備考 |
|---|---|---|
| `conversantmedia.com` | `03113cd04947736d` | Conversant |
| `dianomi.com` | `61e7d0a6019f7cfc` | Dianomi |
| `gumgum.com` | `ffdef49475d318a9` | GumGum |
| `inmobi.com` | `83e75a7ae333ca9d` | InMobi |
| `loopme.com` | `6c8d5f95897a5a3b` | LoopMe |
| `nativo.com` | `59521ca7cc5e9fee` | Nativo |
| `rhythmone.com` | `a670c89d4a324e47` | RhythmOne |
| `smartadserver.com` | `060d053dcf45cbf3` | Equativ (Smart) |

### sellers.json + パブリッシャーで確認されたID

| 広告システムドメイン | TAG ID | 備考 |
|---|---|---|
| `33across.com` | `bbea06d9c4d2853c` | 33Across |
| `adcolony.com` / `fyber.com` | `1ad675c9de6b5176` | Digital Turbine |
| `adyoulike.com` | `4ad745ead2958bf7` | Adyoulike |
| `amazon-adsystem.com` | `4582cc3fa09ce42f` | Amazon |
| `beachfront.com` | `e2541279e8e2ca4d` | Beachfront |
| `contextweb.com` | `89ff185a4c4e857c` | PulsePoint |
| `districtm.io` | `3fd707be9c4527c3` | District M |
| `e-planning.net` | `c1ba615865ed87b2` | e-Planning |
| `emxdgt.com` | `1e1d41537f7cad7f` | EMX Digital |
| `insticator.com` | `b3511ffcafb23a32` | Insticator |
| `ironsrc.com` | `79929e88b2ba73bc` | IronSource |
| `kargo.com` | `98ccdd9948ed08da` | Kargo |
| `liftoff.io` / `vungle.com` | `c107d686becd2d77` | Liftoff / Vungle |
| `lijit.com` / `sovrn.com` | `fafdf38b16bf6b2b` | Sovrn |
| `lkqd.com` | `59c49fa9598a0117` | LKQD |
| `media.net` | `818f58666cabc936` | Media.net |
| `ogury.com` | `89744fa00d7520a6` | Ogury |
| `outbrain.com` | `0f386b90a31b81ee` | Outbrain |
| `pubnative.net` | `d641df8625486a7b` | PubNative |
| `smaato.com` | `07bcf65f187117b4` | Smaato |
| `sonobi.com` | `d1a215d9eb5aee9e` | Sonobi |
| `spotx.tv` / `spotxchange.com` | `7842df1d2fe2db34` | Magnite (SpotX) |
| `taboola.com` | `c228e6794e811952` | Taboola |
| `telaria.com` / `tremorhub.com` | `1a4e959a1b50034a` | Telaria / Tremor Hub |
| `undertone.com` | `d954590d0cb265b9` | Undertone |
| `unity.com` / `unityads.unity3d.com` | `96cabb5fbdde37a7` | Unity Ads |
| `video.unrulymedia.com` | `98c21ef9a666c68b` | Unruly Media |
| `yieldmo.com` | `6a92c77cfc3d2258` | Yieldmo |
| `advertising.com` / `aol.com` / `oath.com` | `e1a5b5b6e3255540` | Yahoo系列 |

> 合計: 70+ 広告システムドメインのTAG IDを登録済み。
> 検証不能なエントリは誤警告を防ぐため除外済み。

---

## 9. 参考仕様・リソース

- [IAB Tech Lab ads.txt v1.1 仕様](https://iabtechlab.com/wp-content/uploads/2022/04/Ads.txt-1.1.pdf)
- [IAB Tech Lab ads.txt v1.0.3 仕様](https://iabtechlab.com/wp-content/uploads/2021/03/ads.txt-1.0.3.pdf)
- [IAB Tech Lab app-ads.txt v1.0 仕様](https://iabtechlab.com/wp-content/uploads/2019/03/app-ads.txt-v1.0-final-.pdf)
- [ads.txt v1.1 実装ガイド](https://iabtechlab.com/wp-content/uploads/2022/04/Ads.txt-1.1-Implementation-Guide.pdf)
- [IAB Reference Crawler (GitHub)](https://github.com/InteractiveAdvertisingBureau/adstxtcrawler)
- [IAB ads.txt Parser (GitHub)](https://github.com/InteractiveAdvertisingBureau/ads.txt-parser)
- [TAG (Trustworthy Accountability Group)](https://www.tagtoday.net/)
- [well-known.dev Ad Systems](https://well-known.dev/resources/ads_txt/ad-systems/) — sellers.json TAG ID集約
- [adstxt.guru Validator](https://adstxt.guru/validator/)
- [Google AdSense ads.txt ヘルプ](https://support.google.com/adsense/answer/7679060)
- [Google Ad Manager ads.txt FAQ](https://support.google.com/admanager/answer/9422067)
