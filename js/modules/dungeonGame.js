/**
 * js/modules/dungeonGame.js
 * 単語迷宮 百階 (Dungeon RPG Gamification)
 * 完全刷新版: 「参考/単語迷宮 百階.html」のUI/UX（GBモード・Switchモード、HUD、戦闘画面、フィールド探索、
 * ソフトウェアキーボード、ゲームパッド、サウンド）を採用し、
 * 教材マニフェスト連携、塔管理、難易度1〜10問題出題、パラメータ調整、画面遷移を統合。
 */

(function(global) {
  'use strict';

function isDungeonActive() {
  const sec = document.getElementById("section-dungeon");
  return sec && sec.classList.contains("active") && document.body.classList.contains("in-dungeon-game");
}



const $=s=>document.querySelector(s);
const $$=s=>document.querySelectorAll(s);
const rnd=(a,b)=>a+Math.random()*(b-a), ri=n=>Math.floor(Math.random()*n);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

/** 単語迷宮の英語入力欄用: スマホのネイティブキーボード／予測変換／コピペを抑止（仮想KBのみ） */
const DUNGEON_TEXT_INPUT_ATTRS_ =
  'readonly inputmode="none" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-form-type="other"';
function hardenDungeonTextInput_(el) {
  if (!el || el.nodeType !== 1) return el;
  if (el.__dungeonKbHardened) return el;
  el.__dungeonKbHardened = true;
  el.setAttribute("readonly", "readonly");
  el.readOnly = true;
  el.setAttribute("inputmode", "none");
  el.setAttribute("autocomplete", "off");
  el.setAttribute("autocapitalize", "off");
  el.setAttribute("autocorrect", "off");
  el.setAttribute("spellcheck", "false");
  el.setAttribute("data-form-type", "other");
  const blockClip = function (e) { e.preventDefault(); };
  ["paste", "cut", "copy", "drop"].forEach(function (ev) {
    el.addEventListener(ev, blockClip);
  });
  // フォーカス時もネイティブKBが立ち上がらないよう再適用（iOS対策）
  el.addEventListener("focus", function () {
    el.readOnly = true;
    el.setAttribute("readonly", "readonly");
    el.setAttribute("inputmode", "none");
  });
  el.addEventListener("touchend", function () {
    el.readOnly = true;
    el.setAttribute("inputmode", "none");
  }, { passive: true });
  return el;
}

/* 触覚フィードバック */
let hapticsEnabled = true;
function haptic(ms=15){
  if(hapticsEnabled && window.navigator && window.navigator.vibrate){
    try{ window.navigator.vibrate(ms); }catch(e){}
  }
}

/* ==========================================================================
     📚 教材マニフェスト ＆ 塔（Towers）データ管理 (ESEnglishKanji 連携)
     ========================================================================== */
  let ALL_VOCAB_UNITS = ["基本単語"];
  let ALL_EXPR_UNITS = ["基本表現"];
  let VOCAB_BY_UNIT = {};
  let EXPR_BY_UNIT = {};
  let isManifestLoaded = false;

  const DEFAULT_VOCAB = [
    {英単語:"borrow",日本語:"借りる",イニシャル:"b",イニシャルと文字数:"b _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"decide",日本語:"決める",イニシャル:"d",イニシャルと文字数:"d _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"weather",日本語:"天気",イニシャル:"w",イニシャルと文字数:"w _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"enough",日本語:"十分な",イニシャル:"e",イニシャルと文字数:"e _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"foreign",日本語:"外国の",イニシャル:"f",イニシャルと文字数:"f _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"without",日本語:"〜なしで",イニシャル:"w",イニシャルと文字数:"w _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"believe",日本語:"信じる",イニシャル:"b",イニシャルと文字数:"b _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"arrive",日本語:"到着する",イニシャル:"a",イニシャルと文字数:"a _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"culture",日本語:"文化",イニシャル:"c",イニシャルと文字数:"c _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"explain",日本語:"説明する",イニシャル:"e",イニシャルと文字数:"e _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"important",日本語:"重要な",イニシャル:"i",イニシャルと文字数:"i _ _ _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"language",日本語:"言語",イニシャル:"l",イニシャルと文字数:"l _ _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"protect",日本語:"守る",イニシャル:"p",イニシャルと文字数:"p _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"future",日本語:"未来",イニシャル:"f",イニシャルと文字数:"f _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"increase",日本語:"増加する",イニシャル:"i",イニシャルと文字数:"i _ _ _ _ _ _ _",ヒント:"", unit:"基本単語"},
    {英単語:"opinion",日本語:"意見",イニシャル:"o",イニシャルと文字数:"o _ _ _ _ _ _",ヒント:"", unit:"基本単語"}
  ];

  const DEFAULT_EXPR = [
    {
      日本語: "わたしの名前はあかりです。", 英文: "My name is Akari.",
      別解1: "I am Akari.", 別解2: "I'm Akari.", 別解3: "", 別解4: "", 別解5: "",
      並び替え用英文: "My ( ) is Akari.", 並び替え語句ダミー: "are",
      tokens: ["name", "is", "Akari"], unit: "基本表現"
    },
    {
      日本語: "わたしは10歳です。", 英文: "I am ten years old.",
      別解1: "I'm ten years old.", 別解2: "", 別解3: "", 別解4: "", 別解5: "",
      並び替え用英文: "I ( ) ten years old.", 並び替え語句ダミー: "nine",
      tokens: ["am", "ten", "years", "old"], unit: "基本表現"
    },
    {
      日本語: "お会いできてうれしいです。", 英文: "Nice to meet you.",
      別解1: "Glad to meet you.", 別解2: "", 別解3: "", 別解4: "", 別解5: "",
      並び替え用英文: "Nice ( ) meet you.", 並び替え語句ダミー: "see",
      tokens: ["Nice", "to", "meet", "you"], unit: "基本表現"
    },
    {
      日本語: "わたしは本を読むのが好きです。", 英文: "I like reading books.",
      別解1: "I like to read books.", 別解2: "", 別解3: "", 別解4: "", 別解5: "",
      並び替え用英文: "I like ( ) books.", 並び替え語句ダミー: "play",
      tokens: ["reading", "books", "like"], unit: "基本表現"
    },
    {
      日本語: "これらはわたしの本です。", 英文: "These are my books.",
      別解1: "", 別解2: "", 別解3: "", 別解4: "", 別解5: "",
      並び替え用英文: "( ) are my books.", 並び替え語句ダミー: "is",
      tokens: ["These", "are", "my", "books"], unit: "基本表現"
    }
  ];

  VOCAB_BY_UNIT["基本単語"] = DEFAULT_VOCAB.slice();
  EXPR_BY_UNIT["基本表現"] = DEFAULT_EXPR.slice();

  /** ビルトインローマ字単元（マニフェスト後も維持。百階塔の「全単元」からは除外） */
  const ROMAJI_VOCAB_UNIT_PREFIX = "ローマ字Lv";
  const ROMAJI_VOCAB_UNIT_NAMES = [];
  function makeRomajiVocabRow_(kana, romaji, unit) {
    const r = String(romaji || "").trim().toLowerCase();
    return {
      英単語: r,
      日本語: String(kana || "").trim(),
      イニシャル: r.charAt(0) || "",
      イニシャルと文字数: "",
      ヒント: "",
      unit: unit
    };
  }
  function buildBuiltinRomajiVocabByUnit_() {
    const out = {};
    function add(unit, pairs) {
      out[unit] = pairs.map(function (p) { return makeRomajiVocabRow_(p[0], p[1], unit); });
      if (ROMAJI_VOCAB_UNIT_NAMES.indexOf(unit) < 0) ROMAJI_VOCAB_UNIT_NAMES.push(unit);
    }
    add("ローマ字Lv1", [
      ["あ", "a"], ["い", "i"], ["う", "u"], ["え", "e"], ["お", "o"],
      ["か", "ka"], ["き", "ki"], ["く", "ku"], ["け", "ke"], ["こ", "ko"],
      ["な", "na"], ["に", "ni"], ["ぬ", "nu"], ["ね", "ne"], ["の", "no"],
      ["は", "ha"], ["ひ", "hi"], ["ふ", "fu"], ["へ", "he"], ["ほ", "ho"],
      ["ま", "ma"], ["み", "mi"], ["む", "mu"], ["め", "me"], ["も", "mo"],
      ["ら", "ra"], ["り", "ri"], ["る", "ru"], ["れ", "re"], ["ろ", "ro"]
    ]);
    add("ローマ字Lv2", [
      ["さ", "sa"], ["し", "shi"], ["す", "su"], ["せ", "se"], ["そ", "so"],
      ["た", "ta"], ["ち", "chi"], ["つ", "tsu"], ["て", "te"], ["と", "to"],
      ["や", "ya"], ["ゆ", "yu"], ["よ", "yo"],
      ["わ", "wa"], ["を", "wo"], ["ん", "n"]
    ]);
    add("ローマ字Lv3", [
      ["ば", "ba"], ["び", "bi"], ["ぶ", "bu"], ["べ", "be"], ["ぼ", "bo"],
      ["が", "ga"], ["ぎ", "gi"], ["ぐ", "gu"], ["げ", "ge"], ["ご", "go"],
      ["ぱ", "pa"], ["ぴ", "pi"], ["ぷ", "pu"], ["ぺ", "pe"], ["ぽ", "po"]
    ]);
    add("ローマ字Lv4", [
      ["だ", "da"], ["ぢ", "ji"], ["づ", "dzu"], ["で", "de"], ["ど", "do"],
      ["ざ", "za"], ["じ", "ji"], ["ず", "zu"], ["ぜ", "ze"], ["ぞ", "zo"]
    ]);
    add("ローマ字Lv5", [
      ["ぎゃ", "gya"], ["ぎゅ", "gyu"], ["ぎょ", "gyo"],
      ["じゃ", "ja"], ["じゅ", "ju"], ["じょ", "jo"],
      ["にゃ", "nya"], ["にゅ", "nyu"], ["にょ", "nyo"],
      ["びゃ", "bya"], ["びゅ", "byu"], ["びょ", "byo"],
      ["ぴゃ", "pya"], ["ぴゅ", "pyu"], ["ぴょ", "pyo"],
      ["きゃ", "kya"], ["きゅ", "kyu"], ["きょ", "kyo"],
      ["しゃ", "sha"], ["しゅ", "shu"], ["しょ", "sho"],
      ["ちゃ", "cha"], ["ちゅ", "chu"], ["ちょ", "cho"],
      ["ひゃ", "hya"], ["ひゅ", "hyu"], ["ひょ", "hyo"],
      ["みゃ", "mya"], ["みゅ", "myu"], ["みょ", "myo"],
      ["りゃ", "rya"], ["りゅ", "ryu"], ["りょ", "ryo"]
    ]);
    add("ローマ字Lv6", [
      ["っぱ", "ppa"], ["っぴ", "ppi"], ["っぷ", "ppu"], ["っぺ", "ppe"], ["っぽ", "ppo"],
      ["っか", "kka"], ["った", "tta"], ["っさ", "ssa"],
      ["でゅ", "dyu"], ["ぢゅ", "ju"], ["どぅ", "dwu"], ["ちゅ", "chu"], ["とぅ", "twu"], ["てゅ", "tyu"],
      ["ファ", "fa"], ["フィ", "fi"], ["フェ", "fe"], ["フォ", "fo"],
      ["ティ", "ti"], ["ディ", "di"],
      ["シェ", "she"], ["ジェ", "je"], ["チェ", "che"],
      ["ヴァ", "va"], ["ヴィ", "vi"], ["ヴ", "vu"], ["ヴェ", "ve"], ["ヴォ", "vo"]
    ]);
    add("ローマ字Lv7", [
      ["はな", "hana"], ["かさ", "kasa"], ["やま", "yama"], ["かわ", "kawa"], ["いぬ", "inu"],
      ["ねこ", "neko"], ["てら", "tera"], ["かぎ", "kagi"], ["あめ", "ame"], ["くも", "kumo"],
      ["さけ", "sake"], ["たけ", "take"], ["はこ", "hako"], ["まど", "mado"], ["かど", "kado"]
    ]);
    add("ローマ字Lv8", [
      ["たべる", "taberu"], ["のむ", "nomu"], ["よむ", "yomu"], ["かく", "kaku"], ["はく", "haku"],
      ["あさ", "asa"], ["よる", "yoru"], ["あか", "aka"], ["しろ", "shiro"], ["くろ", "kuro"],
      ["がっこう", "gakkou"], ["せんせい", "sensei"], ["でんわ", "denwa"], ["ともだち", "tomodachi"]
    ]);
    add("ローマ字Lv9", [
      ["ありがとう", "arigatou"], ["おはよう", "ohayou"], ["こんにちは", "konnichiwa"],
      ["さようなら", "sayounara"], ["がっこう", "gakkou"], ["せんせい", "sensei"],
      ["てんき", "tenki"], ["でんしゃ", "densha"], ["りょこう", "ryokou"], ["しゅくだい", "shukudai"]
    ]);
    add("ローマ字Lv10", [
      ["はっぴょう", "happyou"], ["てんぷら", "tempura"], ["しんぶん", "shimbun"], ["さんぽ", "sanpo"],
      ["にっぽん", "nippon"], ["がっこう", "gakkou"], ["きっぷ", "kippu"], ["がっき", "gakki"],
      ["しっぱい", "shippai"], ["きゃく", "kyaku"], ["りょこう", "ryokou"], ["しゅっぱつ", "shuppatsu"]
    ]);
    return out;
  }
  const BUILTIN_ROMAJI_VOCAB_BY_UNIT = buildBuiltinRomajiVocabByUnit_();
  function isRomajiBuiltinUnitName_(name) {
    return String(name || "").indexOf(ROMAJI_VOCAB_UNIT_PREFIX) === 0;
  }
  function mergeBuiltinRomajiVocabIntoDungeon_() {
    Object.keys(BUILTIN_ROMAJI_VOCAB_BY_UNIT).forEach(function (unit) {
      VOCAB_BY_UNIT[unit] = BUILTIN_ROMAJI_VOCAB_BY_UNIT[unit].slice();
      if (ALL_VOCAB_UNITS.indexOf(unit) < 0) ALL_VOCAB_UNITS.push(unit);
    });
  }
  mergeBuiltinRomajiVocabIntoDungeon_();

  function tokenizeSentence(text) {
    if (!text) return [];
    return text.trim()
      .replace(/[.,?!;:()'"]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 0);
  }

  function normalizeText(s) {
    if (!s) return "";
    return String(s)
      .toLowerCase()
      .replace(/[.,?!;:()'"]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // 教材マニフェスト読み込み
  async function loadManifestMaterialsForDungeon() {
    try {
      let indexRes = null;
      if (window.manifestCache && typeof window.manifestCache.getManifest === 'function') {
        try { indexRes = await window.manifestCache.getManifest(); } catch (e) {}
      }
      if (!indexRes) {
        try {
          const r = await fetch('data/manifest-index.json', { cache: 'no-store' });
          if (r.ok) indexRes = await r.json();
        } catch (e) {}
      }
      if (!indexRes && window.g_manifest) {
        indexRes = window.g_manifest;
      }
      if (!indexRes) {
        const local = localStorage.getItem('manifest_data');
        if (local) {
          try { indexRes = JSON.parse(local); } catch(e) {}
        }
      }
      if (!indexRes) return;

      const vocabMap = {};
      const exprMap = {};
      const vocabUnitNames = [];
      const exprUnitNames = [];

      const books = indexRes.books || (indexRes.modes ? indexRes.modes : {});
      for (const key of Object.keys(books)) {
        const bookMeta = books[key];
        if (!bookMeta) continue;
        const modeName = String(bookMeta.modeName || bookMeta.title || bookMeta.name || key);
        const modeId = String(bookMeta.id || key);
        const isVocab = modeName.includes('単語') || modeId === '1Dhd9bV4SDc-SWNHqyykZqPsmRsSFtGnDHpic2uQwW14';
        const isExpr = modeName.includes('表現') || modeId === '1FEwmkmGQYKttN-Uovji8YbNXaT7rzWE0aH6Cyi7osaA';

        if (!isVocab && !isExpr) continue;

        // ブックの実データを取得
        let bookPayload = null;
        if (window.manifestCache && typeof window.manifestCache.getBookPayload === 'function') {
          try { bookPayload = await window.manifestCache.getBookPayload(modeId); } catch (e) {}
        }
        if (!bookPayload || !bookPayload.units || Array.isArray(bookPayload.units)) {
          const expectedHash = bookMeta.hash || '';
          const rawPath = bookMeta.path || (expectedHash ? ('data/books/' + modeId + '.' + expectedHash + '.json') : null);
          if (rawPath) {
            try {
              const r = await fetch(rawPath, { cache: 'no-store' });
              if (r.ok) bookPayload = await r.json();
            } catch (e) {}
          }
        }

        if (!bookPayload || !bookPayload.units || Array.isArray(bookPayload.units)) continue;

        if (isVocab) {
          Object.keys(bookPayload.units).forEach(uName => {
            const rows = bookPayload.units[uName];
            if (!Array.isArray(rows)) return;
            vocabUnitNames.push(uName);
            vocabMap[uName] = [];
            rows.forEach(row => {
              const en = String(row["英単語"] || row["英文"] || "").trim();
              const ja = String(row["日本語"] != null ? row["日本語"] : "").trim();
              if (en && ja) {
                vocabMap[uName].push({
                  英単語: en,
                  日本語: ja,
                  イニシャル: String(row["イニシャル"] || en[0] || "").trim(),
                  イニシャルと文字数: String(row["イニシャルと文字数"] || "").trim(),
                  ヒント: String(row["ヒント"] || "").trim(),
                  unit: uName
                });
              }
            });
          });
        } else if (isExpr) {
          Object.keys(bookPayload.units).forEach(uName => {
            const rows = bookPayload.units[uName];
            if (!Array.isArray(rows)) return;
            exprUnitNames.push(uName);
            exprMap[uName] = [];
            rows.forEach(row => {
              const en = String(row["英文"] || row["英単語"] || "").trim();
              const ja = String(row["日本語"] != null ? row["日本語"] : "").trim();
              if (en && ja) {
                // 並び替え語句の抽出（並び替え語句1〜20、なければtokenizeSentence）
                let tokens = [];
                for (let k = 1; k <= 20; k++) {
                  const val = row["並び替え語句" + k];
                  if (val && String(val).trim()) {
                    tokens.push(String(val).trim());
                  }
                }
                if (tokens.length === 0) {
                  tokens = tokenizeSentence(row["並び替え箇所"] || en);
                }
                const refEn = String(row["並び替え用英文"] || row["穴埋め１"] || "( ).").trim();
                const dummy = String(row["並び替え語句ダミー"] || "").trim();

                exprMap[uName].push({
                  日本語: ja,
                  英文: en,
                  疑問文: String(row["疑問文"] || "").trim(),
                  イニシャル: String(row["イニシャル"] || "").trim(),
                  穴埋め１: String(row["穴埋め１"] || row["穴埋め1"] || "").trim(),
                  穴埋め２: String(row["穴埋め２"] || row["穴埋め2"] || "").trim(),
                  別解1: String(row["別解１"] || row["別解1"] || "").trim(),
                  別解2: String(row["別解２"] || row["別解2"] || "").trim(),
                  別解3: String(row["別解３"] || row["別解3"] || "").trim(),
                  別解4: String(row["別解４"] || row["別解4"] || "").trim(),
                  別解5: String(row["別解５"] || row["別解5"] || "").trim(),
                  ヒント: String(row["ヒント"] || "").trim(),
                  並び替え用英文: refEn,
                  並び替え語句ダミー: dummy,
                  tokens: tokens.length >= 2 ? tokens : tokenizeSentence(en),
                  unit: uName
                });
              }
            });
          });
        }
      }

      if (vocabUnitNames.length > 0) {
        ALL_VOCAB_UNITS = [...new Set(vocabUnitNames)];
        VOCAB_BY_UNIT = vocabMap;
      }
      if (exprUnitNames.length > 0) {
        ALL_EXPR_UNITS = [...new Set(exprUnitNames)];
        EXPR_BY_UNIT = exprMap;
      }
      mergeBuiltinRomajiVocabIntoDungeon_();
      isManifestLoaded = true;
      renderTowerCards();
      renderAdminTowerList();
    } catch (err) {
      console.warn('[Dungeon] Manifest load failed, using fallback.', err);
      mergeBuiltinRomajiVocabIntoDungeon_();
    }
  }

  if (typeof window !== 'undefined') {
    setTimeout(loadManifestMaterialsForDungeon, 300);
  }

  /* ---------- 塔（Towers）データ管理 ---------- */
  const TOWERS_KEY = "tango-meikyu-towers";
  const DEFAULT_TOWERS = [
    {
      id: "tower_starter",
      name: "はじまりの塔",
      desc: "数字・色・自己紹介で基礎をかためる入門の塔",
      maxFloor: 30,
      timeMultiplier: 1.0,
      quizPreset: "english_all",
      vocabUnits: ["数字1_50", "色_50"],
      exprUnits: ["あかり自己紹介"]
    },
    {
      id: "tower_self_intro",
      name: "自己紹介の塔",
      desc: "自己紹介の単語セット2つだけで、四択→穴埋め→タイピングの段階で鍛える塔（表現なし）",
      maxFloor: 50,
      timeMultiplier: 1.0,
      quizPreset: "jiko_vocab",
      vocabOnly: true,
      vocabUnits: ["自己紹介用１", "自己紹介用２"],
      exprUnits: []
    },
    {
      id: "tower_romaji",
      name: "ローマ字の塔",
      desc: "厳格ヘボン式ローマ字を、難易度1〜10のかな→ローマ字タイピングで段階的に練習する塔（表現なし）",
      maxFloor: 50,
      timeMultiplier: 1.0,
      quizPreset: "romaji_hepburn",
      vocabOnly: true,
      vocabUnits: ROMAJI_VOCAB_UNIT_NAMES.slice(),
      exprUnits: []
    },
    {
      id: "tower_sansu",
      name: "算数の塔",
      desc: "九九・割り算・余り・2〜3桁の加減算を、難易度1〜10で段階的に練習する塔（テンキー回答・表現なし）",
      maxFloor: 50,
      timeMultiplier: 1.0,
      quizPreset: "sansu_arith",
      vocabOnly: true,
      vocabUnits: [],
      exprUnits: []
    },
    {
      id: "tower_hundred",
      name: "覇王迷宮 百階",
      desc: "すべての単語と表現・全出題形式からランダムに出題される究極の百階ダンジョン",
      maxFloor: 100,
      timeMultiplier: 1.0,
      quizPreset: "english_all",
      vocabOnly: false,
      vocabUnits: [], // 空 = 全単元（vocabOnly でない場合）
      exprUnits: []   // 空 = 全単元（vocabOnly でない場合）
    }
  ];

  let TOWERS = [];
  function loadTowers() {
    try {
      const v = JSON.parse(localStorage.getItem(TOWERS_KEY));
      if (Array.isArray(v) && v.length > 0) {
        TOWERS = v.map(function (t) {
          const def = DEFAULT_TOWERS.find(function (d) { return d.id === t.id; });
          const out = Object.assign({}, t, {
            timeMultiplier: (typeof t.timeMultiplier === "number" && t.timeMultiplier > 0) ? t.timeMultiplier : 1.0,
            // 既定塔はプリセット定義を常に同期（自己紹介の穴埋め段階など）
            quizPreset: (def && def.quizPreset) || t.quizPreset || "english_all",
            desc: (def && def.desc) ? def.desc : t.desc
          });
          // 自己紹介の塔：単語2セットのみ＋表現なし を既定定義へ強制同期
          if (def && def.id === "tower_self_intro") {
            out.vocabOnly = true;
            out.vocabUnits = Array.isArray(def.vocabUnits) ? def.vocabUnits.slice() : ["自己紹介用１", "自己紹介用２"];
            out.exprUnits = [];
            out.quizPreset = "jiko_vocab";
          } else if (def && def.id === "tower_romaji") {
            out.vocabOnly = true;
            out.vocabUnits = Array.isArray(def.vocabUnits) ? def.vocabUnits.slice() : ROMAJI_VOCAB_UNIT_NAMES.slice();
            out.exprUnits = [];
            out.quizPreset = "romaji_hepburn";
          } else if (def && def.id === "tower_sansu") {
            out.vocabOnly = true;
            out.vocabUnits = [];
            out.exprUnits = [];
            out.quizPreset = "sansu_arith";
            out.name = def.name;
            out.maxFloor = def.maxFloor || 50;
          } else if (typeof out.vocabOnly !== "boolean") {
            out.vocabOnly = out.quizPreset === "jiko_vocab" || out.quizPreset === "romaji_hepburn" || out.quizPreset === "sansu_arith";
          }
          return out;
        });
        DEFAULT_TOWERS.forEach(function (def) {
          if (!TOWERS.some(function (t) { return t.id === def.id; })) {
            TOWERS.push(JSON.parse(JSON.stringify(def)));
          }
        });
        saveTowers();
        return;
      }
    } catch(e) {}
    TOWERS = JSON.parse(JSON.stringify(DEFAULT_TOWERS));
    saveTowers();
  }
  function saveTowers() {
    try { localStorage.setItem(TOWERS_KEY, JSON.stringify(TOWERS)); } catch(e) {}
  }
  function resetTowersToDefault() {
    TOWERS = JSON.parse(JSON.stringify(DEFAULT_TOWERS));
    saveTowers();
    renderTowerCards();
    renderAdminTowerList();
    alert("塔の設定を初期状態にもどしました。");
  }
  loadTowers();

  let currentTower = TOWERS[0] || DEFAULT_TOWERS[0];

  /* 塔ごとの記録・セーブキー */
  function getTowerRecKey(towerId) {
    return "tango-meikyu-rec-" + (towerId || (currentTower && currentTower.id) || "default");
  }
  function normalizeTowerRec_(rec) {
    const r = Object.assign({ best: 0, bestCleared: 0, save: null }, rec && typeof rec === "object" ? rec : {});
    r.best = Math.max(0, Math.round(Number(r.best) || 0));
    let bc = Math.max(0, Math.round(Number(r.bestCleared) || 0));
    if (r.save && typeof r.save.cleared === "number") {
      bc = Math.max(bc, Math.round(Number(r.save.cleared) || 0));
    }
    // 旧セーブ互換: bestCleared 未設定なら best を最深踏破の近似にする
    if (!(Number(rec && rec.bestCleared) > 0) && bc <= 0 && r.best > 0) {
      bc = r.best;
    }
    r.bestCleared = bc;
    if (r.bestCleared > r.best) r.best = r.bestCleared;
    return r;
  }
  function loadTowerRec(towerId) {
    try {
      return normalizeTowerRec_(JSON.parse(localStorage.getItem(getTowerRecKey(towerId))) || {});
    } catch(e) {
      return normalizeTowerRec_({});
    }
  }
  function saveTowerRec(rec, towerId) {
    const tid = towerId || (currentTower && currentTower.id) || "default";
    try {
      localStorage.setItem(getTowerRecKey(tid), JSON.stringify(normalizeTowerRec_(rec)));
      return true;
    } catch (e) {
      try { console.warn("[Dungeon] saveTowerRec failed", tid, e); } catch (_e) {}
      return false;
    }
  }

  /** 進行中ランの塔ID（currentTower の一時切替で記録が別塔へ書かれないようにする） */
  function getActiveRunTowerId_() {
    if (S && S.towerId) return String(S.towerId);
    return (currentTower && currentTower.id) || "default";
  }

  /** 塔の単元指定を解決。空配列は「全単元」(互換)。vocabOnly 時の表現は常になし。 */
  function resolveTowerUnitNames_(selected, allUnits, emptyMeansNone) {
    const all = Array.isArray(allUnits) ? allUnits : [];
    if (!Array.isArray(selected) || selected.length === 0) {
      if (emptyMeansNone) return [];
      let list = all.slice();
      const towerUsesRomaji = currentTower && (
        currentTower.quizPreset === "romaji_hepburn" ||
        (Array.isArray(currentTower.vocabUnits) && currentTower.vocabUnits.some(isRomajiBuiltinUnitName_))
      );
      if (!towerUsesRomaji) {
        list = list.filter(function (u) { return !isRomajiBuiltinUnitName_(u); });
      }
      return list;
    }
    return selected.slice();
  }

  function getVocabPoolForUnit_(unitName) {
    if (unitName && Array.isArray(VOCAB_BY_UNIT[unitName]) && VOCAB_BY_UNIT[unitName].length) {
      return VOCAB_BY_UNIT[unitName].slice();
    }
    return [];
  }

  function getRomajiUnitNameForLevel_(lv) {
    const L = Math.max(1, Math.min(10, Math.round(Number(lv) || 1)));
    return ROMAJI_VOCAB_UNIT_PREFIX + L;
  }

  function getRomajiVocabRowsForLevel_(lv) {
    return getVocabPoolForUnit_(getRomajiUnitNameForLevel_(lv));
  }

  function buildRomajiLearnerQuestions_(unitName) {
    return getVocabPoolForUnit_(unitName).map(function (row) {
      return {
        日本語: String(row.日本語 || "").trim(),
        英単語: String(row.英単語 || "").trim().toLowerCase(),
        イニシャル: String(row.イニシャル || "").trim(),
        ヒント: String(row.ヒント || "").trim()
      };
    });
  }

  function isRomajiTypingQuestion_(spec) {
    if (!spec) return false;
    if (spec.qFormat === "かな→ローマ字") return true;
    return !!(currentTower && currentTower.quizPreset === "romaji_hepburn");
  }

  /** ローマ字塔：解答表示は必ず「かな」＋ローマ字の対／算数はそのまま */
  function dungeonQuizAnswerPairLabel_(q) {
    if (!q) return "";
    const rom = String(q.answer || (q.validAnswers && q.validAnswers[0]) || "").trim();
    if (q.type === "sansu" || q.qFormat === "算数") {
      return rom ? "「" + rom + "」" : "";
    }
    const isRomaji = q.qFormat === "かな→ローマ字" || q.kanaAnswer;
    if (isRomaji) {
      const kana = String(q.kanaAnswer || "").trim();
      if (kana && rom) return "「" + kana + "」 " + rom;
    }
    return rom ? "「" + rom + "」" : "";
  }

  // 選択された塔の出題プールを取得
  function getActiveVocabPool(specVocabUnit) {
    if (specVocabUnit) {
      const uPool = getVocabPoolForUnit_(specVocabUnit);
      if (uPool.length) return uPool;
    }
    const list = [];
    const selected = resolveTowerUnitNames_(
      currentTower && currentTower.vocabUnits,
      ALL_VOCAB_UNITS,
      false
    );
    selected.forEach(u => {
      if (Array.isArray(VOCAB_BY_UNIT[u])) list.push(...VOCAB_BY_UNIT[u]);
    });
    return list.length > 0 ? list : DEFAULT_VOCAB;
  }

  function getActiveExprPool() {
    // 単語のみ塔／固定プリセット塔では表現を出さない
    if (currentTower && (
      currentTower.vocabOnly === true ||
      currentTower.quizPreset === "jiko_vocab" ||
      currentTower.quizPreset === "romaji_hepburn" ||
      currentTower.quizPreset === "sansu_arith"
    )) {
      return [];
    }
    const list = [];
    const selected = resolveTowerUnitNames_(
      currentTower && currentTower.exprUnits,
      ALL_EXPR_UNITS,
      false
    );
    selected.forEach(u => {
      if (Array.isArray(EXPR_BY_UNIT[u])) list.push(...EXPR_BY_UNIT[u]);
    });
    return list.length > 0 ? list : DEFAULT_EXPR;
  }

  /* ---------- 難易度1〜10 の定義 ---------- */
  const FMT = { c: "4択 英→日", r: "4択 日→英", t: "記述" };
  const LV = [
    null,
    ["c", "A"],
    ["c", "B"],
    ["r", "A"],
    ["c", "C"],
    ["r", "BC"],
    ["c", "DE"],
    ["r", "DE"],
    ["t", "AB"],
    ["t", "CD"],
    ["t", "E"]
  ];
  /**
   * 難易度帯ラベル（Lv1〜10）。各帯で英語学習の複数形式が出題される。
   */
  const LV_INFO = [
    null,
    { name: "難易度1（かんたん）", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度2", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度3", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度4", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度5", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度6", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度7", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度8", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度9", mode: "混合", dir: "", fmt: "英語学習形式ミックス" },
    { name: "難易度10（むずかしい）", mode: "混合", dir: "", fmt: "英語学習形式ミックス" }
  ];

  /**
   * 英語学習モードの全出題形式カタログ（単語＋表現）。
   * diff = 初めて出現する難易度帯（Lv >= diff で出題されうる）。
   */
  const DUNGEON_EN_CATALOG = [
    // --- 単語 ---
    { modeKind: "vocab", format: "ja_to_en", ansType: "4choice", diff: 1, label: "単語 日→英 4択", qFormat: "日本語→英単語", aFormat: "4択" },
    { modeKind: "vocab", format: "en_to_ja", ansType: "4choice", diff: 2, label: "単語 英→日 4択", qFormat: "英単語→日本語", aFormat: "4択" },
    { modeKind: "vocab", format: "ja_to_en", ansType: "fill_4choice", diff: 3, label: "単語 日→英 穴埋め4択", qFormat: "日本語→英単語", aFormat: "穴埋め4択" },
    { modeKind: "vocab", format: "ja_to_en", ansType: "fill_typing", diff: 3, label: "単語 日→英 穴埋めタイピング", qFormat: "日本語→英単語", aFormat: "穴埋めタイピング" },
    { modeKind: "vocab", format: "en_audio_to_ja", ansType: "4choice", diff: 3, label: "単語 読み上げ→日 4択", qFormat: "音声→日本語", aFormat: "4択" },
    { modeKind: "vocab", format: "ja_to_en", ansType: "voice", diff: 4, label: "単語 日→英 音声", qFormat: "日本語→英単語", aFormat: "音声" },
    { modeKind: "vocab", format: "en_audio_to_en", ansType: "4choice", diff: 4, label: "単語 読み上げ→英 4択", qFormat: "英語読み上げ→英語", aFormat: "4択" },
    { modeKind: "vocab", format: "ja_to_en", ansType: "typing", diff: 5, label: "単語 日→英 タイピング", qFormat: "日本語→英単語", aFormat: "タイピング" },
    { modeKind: "vocab", format: "en_audio_to_en", ansType: "typing", diff: 5, label: "単語 読み上げ→英 タイピング", qFormat: "英語読み上げ→英語", aFormat: "タイピング" },
    { modeKind: "vocab", format: "en_audio_to_en", ansType: "voice", diff: 5, label: "単語 読み上げ→英 音声", qFormat: "英語読み上げ→英語", aFormat: "音声" },
    { modeKind: "vocab", format: "en_audio_to_en", ansType: "fill_4choice", diff: 5, label: "単語 読み上げ→英 穴埋め4択", qFormat: "英語読み上げ→英語", aFormat: "穴埋め4択" },
    { modeKind: "vocab", format: "en_audio_to_en", ansType: "fill_typing", diff: 5, label: "単語 読み上げ→英 穴埋めタイピング", qFormat: "英語読み上げ→英語", aFormat: "穴埋めタイピング" },
    { modeKind: "vocab", format: "en_to_en", ansType: "typing", diff: 5, label: "単語 英→英 タイピング", qFormat: "英語→英語", aFormat: "タイピング" },
    { modeKind: "vocab", format: "en_to_en", ansType: "voice", diff: 5, label: "単語 英→英 音声", qFormat: "英語→英語", aFormat: "音声" },
    { modeKind: "vocab", format: "en_to_en", ansType: "flash_typing", diff: 6, label: "単語 英→英 フラッシュタイピング", qFormat: "英語→英語", aFormat: "タイピング（フラッシュ）" },
    { modeKind: "vocab", format: "en_to_en", ansType: "flash_voice", diff: 6, label: "単語 英→英 フラッシュ音声", qFormat: "英語→英語", aFormat: "音声入力（フラッシュ）" },
    // --- 表現 ---
    { modeKind: "expr", format: "ja_to_en", ansType: "4choice", diff: 4, label: "表現 日→英 4択", qFormat: "日本語→英単語", aFormat: "4択" },
    { modeKind: "expr", format: "en_to_ja", ansType: "4choice", diff: 4, label: "表現 英→日 4択", qFormat: "英単語→日本語", aFormat: "4択" },
    { modeKind: "expr", format: "ja_to_en_sort", ansType: "sort_all", diff: 6, label: "表現 並び替え（過不足なし）", qFormat: "日本語→英語（並び替え）", aFormat: "すべて用いる" },
    { modeKind: "expr", format: "qtext_to_en", ansType: "4choice", diff: 6, label: "表現 疑問文→英 4択", qFormat: "疑問文→英語", aFormat: "4択" },
    { modeKind: "expr", format: "ja_to_en_sort", ansType: "sort_dummy", diff: 7, label: "表現 並び替え（不要語）", qFormat: "日本語→英語（並び替え）", aFormat: "不要語混入" },
    { modeKind: "expr", format: "en_audio_to_en", ansType: "4choice", diff: 7, label: "表現 読み上げ→英 4択", qFormat: "英語読み上げ→英語", aFormat: "4択" },
    { modeKind: "expr", format: "en_audio_to_en", ansType: "typing", diff: 7, label: "表現 読み上げ→英 タイピング", qFormat: "英語読み上げ→英語", aFormat: "タイピング" },
    { modeKind: "expr", format: "en_audio_to_en", ansType: "voice", diff: 7, label: "表現 読み上げ→英 音声", qFormat: "英語読み上げ→英語", aFormat: "音声" },
    { modeKind: "expr", format: "ja_to_en_sort", ansType: "sort_missing", diff: 8, label: "表現 並び替え（不足語）", qFormat: "日本語→英語（並び替え）", aFormat: "不足語補足" },
    { modeKind: "expr", format: "qtext_to_en", ansType: "typing", diff: 8, label: "表現 疑問文→英 タイピング", qFormat: "疑問文→英語", aFormat: "タイピング" },
    { modeKind: "expr", format: "qtext_to_en", ansType: "voice", diff: 8, label: "表現 疑問文→英 音声", qFormat: "疑問文→英語", aFormat: "音声" },
    { modeKind: "expr", format: "qaudio_to_en", ansType: "typing", diff: 8, label: "表現 疑問文読み上げ→英 タイピング", qFormat: "音声→英単語", aFormat: "タイピング" },
    { modeKind: "expr", format: "qaudio_to_en", ansType: "voice", diff: 8, label: "表現 疑問文読み上げ→英 音声", qFormat: "音声→英単語", aFormat: "音声" },
    { modeKind: "expr", format: "en_to_en", ansType: "typing", diff: 8, label: "表現 英→英 タイピング", qFormat: "英語→英語", aFormat: "タイピング" },
    { modeKind: "expr", format: "en_to_en", ansType: "voice", diff: 8, label: "表現 英→英 音声", qFormat: "英語→英語", aFormat: "音声" },
    { modeKind: "expr", format: "ja_to_en", ansType: "voice", diff: 9, label: "表現 日→英 音声", qFormat: "日本語→英単語", aFormat: "音声" },
    { modeKind: "expr", format: "en_to_en", ansType: "flash_typing", diff: 9, label: "表現 英→英 フラッシュタイピング", qFormat: "英語→英語", aFormat: "タイピング（フラッシュ）" },
    { modeKind: "expr", format: "en_to_en", ansType: "flash_voice", diff: 9, label: "表現 英→英 フラッシュ音声", qFormat: "英語→英語", aFormat: "音声入力（フラッシュ）" },
    { modeKind: "expr", format: "en_to_en", ansType: "initial_typing", diff: 9, label: "表現 英→英 イニシャルタイピング", qFormat: "英語→英語", aFormat: "タイピング（イニシャル）" },
    { modeKind: "expr", format: "en_to_en", ansType: "initial_voice", diff: 9, label: "表現 英→英 イニシャル音声", qFormat: "英語→英語", aFormat: "音声入力（イニシャル）" },
    { modeKind: "expr", format: "ja_to_en", ansType: "typing", diff: 10, label: "表現 日→英 タイピング", qFormat: "日本語→英単語", aFormat: "タイピング" },
    { modeKind: "expr", format: "en_to_en", ansType: "sheet_fill_typing", diff: 10, label: "表現 英→英 穴埋めタイピング", qFormat: "英語→英語", aFormat: "タイピング（穴埋め）" },
    { modeKind: "expr", format: "en_to_en", ansType: "sheet_fill_voice", diff: 10, label: "表現 英→英 穴埋め音声", qFormat: "英語→英語", aFormat: "音声入力（穴埋め）" }
  ];

  /**
   * 難易度×形式プリセット（塔ごとに切替）。
   * - english_all: 英語学習の全形式を Lv 帯で解禁（既存）
   * - jiko_vocab: 自己紹介単語向け固定表（四択→穴埋め字数→タイピング）
   * - romaji_hepburn: 厳格ヘボン式 かな→ローマ字タイピング（Lv1〜10）
   * - sansu_arith: 九九・割り算・加減算（アプリ内自動生成・Lv1〜10）
   * （scripts/build-dungeon-game.js 再生成時は本定義を再適用すること）
   */
  const ROMAJI_HEPBURN_LEVEL_LABELS = {
    1: "あ・か・な・は・ま・ら行",
    2: "さ・た・や・わをん（shi/chi/tsu）",
    3: "ば・が・ぱ行",
    4: "だ・ざ行（ji/dzu）",
    5: "拗音（きゃ・ぎゃ・しゃ等）",
    6: "促音・外来音（っぱ・ティ等）",
    7: "初級3文字程度の語",
    8: "中級4文字程度の語",
    9: "基本5文字程度の語",
    10: "最難（はっぴょう・てんぷら等）"
  };
  function buildRomajiHepburnPresetLevels_() {
    const levels = {};
    const timeByLv = { 1: 20, 2: 20, 3: 20, 4: 20, 5: 20, 6: 20, 7: 30, 8: 40, 9: 50, 10: 60 };
    for (let n = 1; n <= 10; n++) {
      levels[n] = {
        modeKind: "vocab",
        format: "ja_to_en",
        ansType: "typing",
        blankCount: 0,
        noneChoice: false,
        timeSec: timeByLv[n],
        vocabUnit: ROMAJI_VOCAB_UNIT_PREFIX + n,
        label: "ローマ字 Lv" + n + " " + (ROMAJI_HEPBURN_LEVEL_LABELS[n] || ""),
        qFormat: "かな→ローマ字",
        aFormat: "タイピング"
      };
    }
    return levels;
  }
  /** 表示用モード名（内部の modeKind とは別。算数は単語学習ではない） */
  const SANSU_MODE_BY_LV = {
    1: "九九", 2: "九九",
    3: "割り算", 4: "割り算", 5: "割り算", 6: "割り算",
    7: "筆算", 8: "筆算", 9: "筆算",
    10: "複合"
  };
  const SANSU_LEVEL_LABELS = {
    1: "九九｜2〜5の段",
    2: "九九｜6〜9の段",
    3: "割り算｜割り切れる（2〜5の段）",
    4: "割り算｜割り切れる（6〜9の段）",
    5: "割り算｜余りあり（2〜5の段）",
    6: "割り算｜余りあり（6〜9の段）",
    7: "筆算｜2桁±（繰上り・繰下りなし）",
    8: "筆算｜2桁±（必ず繰上り・繰下り）",
    9: "筆算｜3桁±（繰上り有無はランダム）",
    10: "複合｜Lv9・6・4・2からランダム"
  };
  function buildSansuArithPresetLevels_() {
    const timeByLv = { 1: 20, 2: 20, 3: 20, 4: 20, 5: 30, 6: 30, 7: 40, 8: 40, 9: 50, 10: 50 };
    const levels = {};
    for (let n = 1; n <= 10; n++) {
      levels[n] = {
        // modeKind は塔インフラ用。算数の出題モード名は sansuMode / SANSU_MODE_BY_LV
        modeKind: "vocab",
        format: "sansu",
        ansType: "tenkey",
        blankCount: 0,
        noneChoice: false,
        timeSec: timeByLv[n],
        label: "算数 Lv" + n + " " + (SANSU_LEVEL_LABELS[n] || ""),
        qFormat: "算数",
        aFormat: "テンキー",
        sansuKind: n,
        sansuMode: SANSU_MODE_BY_LV[n] || "算数"
      };
    }
    return levels;
  }
  const DUNGEON_QUIZ_PRESETS = {
    english_all: {
      id: "english_all",
      name: "英語全形式ミックス",
      mode: "catalog"
    },
    jiko_vocab: {
      id: "jiko_vocab",
      name: "自己紹介単語（穴埋め段階）",
      mode: "fixed",
      levels: {
        1:  { modeKind: "vocab", format: "ja_to_en", ansType: "4choice",      blankCount: 0, noneChoice: false, timeSec: 20, label: "単語 日→英 四択", qFormat: "日本語→英単語", aFormat: "4択" },
        2:  { modeKind: "vocab", format: "en_to_ja", ansType: "4choice",      blankCount: 0, noneChoice: true,  timeSec: 20, label: "単語 英→日 四択＋なし", qFormat: "英単語→日本語", aFormat: "4択" },
        3:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_4choice", blankCount: 1, noneChoice: false, timeSec: 30, label: "単語 日→英 穴埋め（1字：四択）", qFormat: "日本語→英単語", aFormat: "穴埋め4択" },
        4:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_4choice", blankCount: 2, noneChoice: false, timeSec: 30, label: "単語 日→英 穴埋め（2字：四択）", qFormat: "日本語→英単語", aFormat: "穴埋め4択" },
        5:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_4choice", blankCount: 3, noneChoice: false, timeSec: 40, label: "単語 日→英 穴埋め（3字：四択）", qFormat: "日本語→英単語", aFormat: "穴埋め4択" },
        6:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_4choice", blankCount: 4, noneChoice: false, timeSec: 40, label: "単語 日→英 穴埋め（4字：四択）", qFormat: "日本語→英単語", aFormat: "穴埋め4択" },
        7:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_typing",  blankCount: 1, noneChoice: false, timeSec: 40, label: "単語 日→英 穴埋め（1字：タイピング）", qFormat: "日本語→英単語", aFormat: "穴埋めタイピング" },
        8:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_typing",  blankCount: 2, noneChoice: false, timeSec: 50, label: "単語 日→英 穴埋め（2字：タイピング）", qFormat: "日本語→英単語", aFormat: "穴埋めタイピング" },
        9:  { modeKind: "vocab", format: "ja_to_en", ansType: "fill_typing",  blankCount: 3, noneChoice: false, timeSec: 50, label: "単語 日→英 穴埋め（3字：タイピング）", qFormat: "日本語→英単語", aFormat: "穴埋めタイピング" },
        10: { modeKind: "vocab", format: "ja_to_en", ansType: "typing",       blankCount: 0, noneChoice: false, timeSec: 60, label: "単語 日→英 タイピング", qFormat: "日本語→英単語", aFormat: "タイピング" }
      }
    },
    romaji_hepburn: {
      id: "romaji_hepburn",
      name: "厳格ヘボン式ローマ字",
      mode: "fixed",
      levels: buildRomajiHepburnPresetLevels_()
    },
    sansu_arith: {
      id: "sansu_arith",
      name: "算数（九九・四則）",
      mode: "fixed",
      levels: buildSansuArithPresetLevels_()
    }
  };

  function isSansuTower_() {
    return !!(currentTower && currentTower.quizPreset === "sansu_arith");
  }

  function normalizeSansuAnswer_(s) {
    return String(s || "")
      .replace(/[０-９]/g, function (ch) {
        return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
      })
      .replace(/\s+/g, "")
      .replace(/アマリ/gi, "あまり")
      .toLowerCase()
      .trim();
  }

  function formatSansuRemainderAnswer_(quot, rem) {
    return String(quot) + "あまり" + String(rem);
  }

  function riRange_(a, b) {
    return a + ri(b - a + 1);
  }

  function makeSansuAddSub_(digits, mode) {
    // mode: "none" | "must" | "random"
    const isAdd = Math.random() < 0.5;
    const max = digits === 3 ? 999 : 99;
    const min = digits === 3 ? 100 : 10;
    let a = 0, b = 0, tries = 0;
    while (tries++ < 80) {
      a = riRange_(min, max);
      b = riRange_(min, max);
      if (!isAdd && b > a) { const t = a; a = b; b = t; }
      let hasCarry = false;
      if (isAdd) {
        let aa = a, bb = b, carry = 0;
        while (aa > 0 || bb > 0) {
          const s = (aa % 10) + (bb % 10) + carry;
          if (s >= 10) { hasCarry = true; break; }
          carry = 0;
          aa = Math.floor(aa / 10);
          bb = Math.floor(bb / 10);
        }
      } else {
        let aa = a, bb = b;
        while (aa > 0 || bb > 0) {
          if ((aa % 10) < (bb % 10)) { hasCarry = true; break; }
          aa = Math.floor(aa / 10);
          bb = Math.floor(bb / 10);
        }
      }
      if (mode === "none" && hasCarry) continue;
      if (mode === "must" && !hasCarry) continue;
      break;
    }
    const ans = isAdd ? (a + b) : (a - b);
    return {
      prompt: a + (isAdd ? " ＋ " : " − ") + b + " ＝ ?",
      answer: String(ans),
      needMemo: true,
      allowRemainder: false,
      hissan: { a: a, b: b, op: isAdd ? "+" : "-" }
    };
  }

  /** 出題オブジェクトまたは prompt から筆算用の数を解決 */
  function resolveSansuHissan_(q) {
    if (q && q.sansuHissan && q.sansuHissan.a != null && q.sansuHissan.b != null) {
      return {
        a: q.sansuHissan.a,
        b: q.sansuHissan.b,
        op: q.sansuHissan.op === "-" || q.sansuHissan.op === "−" ? "-" : "+"
      };
    }
    const p = String((q && q.prompt) || "");
    let m = p.match(/(\d+)\s*[＋+]\s*(\d+)/);
    if (m) return { a: Number(m[1]), b: Number(m[2]), op: "+" };
    m = p.match(/(\d+)\s*[−\-－]\s*(\d+)/);
    if (m) return { a: Number(m[1]), b: Number(m[2]), op: "-" };
    return null;
  }

  /** ちびむすドリル風の筆算枠を「印刷レイヤー」に事前描画（答え欄は空） */
  function drawSansuHissanTemplate_(ctx, w, h, hissan) {
    if (!ctx || !hissan) return false;
    const aStr = String(hissan.a == null ? "" : hissan.a);
    const bStr = String(hissan.b == null ? "" : hissan.b);
    if (!aStr || !bStr) return false;
    const op = hissan.op === "-" || hissan.op === "−" ? "−" : "＋";
    const cols = Math.max(aStr.length, bStr.length);
    const cell = Math.max(30, Math.min(46, Math.floor((w - 56) / Math.max(3, cols + 1.2))));
    const blockW = cols * cell;
    // メモ中央やや左に配置（プリントの1問分と同じ見え方）
    const rightX = Math.floor(w / 2 + blockW / 2);
    const topY = Math.max(36, Math.floor(h * 0.24));
    const midY = topY + cell + 4;
    const lineY = midY + Math.floor(cell * 0.58);
    const fontPx = Math.floor(cell * 0.88);

    ctx.save();
    ctx.fillStyle = "#111";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = Math.max(2.5, Math.floor(cell * 0.1));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + fontPx + "px 'Zen Kaku Gothic New', 'Hiragino Sans', 'Noto Sans JP', sans-serif";

    for (let i = 0; i < cols; i++) {
      const x = rightX - i * cell;
      const ai = aStr.length - 1 - i;
      const bi = bStr.length - 1 - i;
      if (ai >= 0) ctx.fillText(aStr.charAt(ai), x, topY);
      if (bi >= 0) ctx.fillText(bStr.charAt(bi), x, midY);
    }

    // 演算子は下段の左外側（ちびむすと同じ位置）
    const opX = rightX - cols * cell + cell * 0.05;
    ctx.textAlign = "right";
    ctx.fillText(op, opX, midY);

    // 答えを書くための横線（その下は空欄）
    const lineLeft = Math.max(12, opX - cell * 0.85);
    const lineRight = rightX + cell * 0.42;
    ctx.beginPath();
    ctx.moveTo(lineLeft, lineY);
    ctx.lineTo(lineRight, lineY);
    ctx.stroke();

    // 桁の薄いガイド（答え欄）
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1;
    for (let i = 0; i < cols; i++) {
      const x = rightX - i * cell;
      ctx.beginPath();
      ctx.moveTo(x + cell * 0.45, lineY + 4);
      ctx.lineTo(x + cell * 0.45, Math.min(h - 8, lineY + cell * 1.25));
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  function sizeSansuMemoCanvas_(canvas, cssW, cssH) {
    if (!canvas || !canvas.getContext) return null;
    const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });
    if (!ctx) return null;
    // 3まで上げて線のギザつきを抑える（Retina / 高DPI）
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const w = Math.max(200, Math.floor(cssW || 320));
    const h = Math.max(180, Math.floor(cssH || 200));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    } catch (_s) {}
    return { ctx: ctx, w: w, h: h, dpr: dpr };
  }

  function makeSansuKuku_(lo, hi) {
    const a = riRange_(lo, hi);
    const b = riRange_(1, 9);
    return {
      prompt: a + " × " + b + " ＝ ?",
      answer: String(a * b),
      needMemo: false,
      allowRemainder: false
    };
  }

  function makeSansuDivExact_(lo, hi) {
    const d = riRange_(lo, hi);
    const q = riRange_(1, 9);
    const dividend = d * q;
    return {
      prompt: dividend + " ÷ " + d + " ＝ ?",
      answer: String(q),
      needMemo: false,
      allowRemainder: false
    };
  }

  function makeSansuDivRemainder_(lo, hi) {
    const d = riRange_(lo, hi);
    const q = riRange_(1, 9);
    const rem = riRange_(1, d - 1);
    const dividend = d * q + rem;
    return {
      prompt: dividend + " ÷ " + d + " ＝ ?（あまりも答えてね）",
      answer: formatSansuRemainderAnswer_(q, rem),
      needMemo: false,
      allowRemainder: true
    };
  }

  function makeSansuByKind_(kind) {
    const k = Math.max(1, Math.min(10, Math.round(Number(kind) || 1)));
    if (k === 1) return makeSansuKuku_(2, 5);
    if (k === 2) return makeSansuKuku_(6, 9);
    if (k === 3) return makeSansuDivExact_(2, 5);
    if (k === 4) return makeSansuDivExact_(6, 9);
    if (k === 5) return makeSansuDivRemainder_(2, 5);
    if (k === 6) return makeSansuDivRemainder_(6, 9);
    if (k === 7) return makeSansuAddSub_(2, "none");
    if (k === 8) return makeSansuAddSub_(2, "must");
    if (k === 9) return makeSansuAddSub_(3, "random");
    // 10: Lv9・6・4・2 から無作為
    const pick = [9, 6, 4, 2][ri(4)];
    const inner = makeSansuByKind_(pick);
    inner.sourceKind = pick;
    return inner;
  }

  function makeSansuQ_(spec, L) {
    const lv = Math.max(1, Math.min(10, Math.round(Number(L) || 1)));
    const kind = (spec && spec.sansuKind) || lv;
    const built = pickSansuBuilt_(kind, lv);
    if (!built) return null;
    const uiKind = built.sourceKind || kind;
    return {
      type: "sansu",
      L: lv,
      fm: (spec && spec.label) || ("算数 Lv" + lv),
      qFormat: "算数",
      aFormat: "テンキー",
      prompt: built.prompt,
      hint: built.allowRemainder ? "例: 4あまり2" : "",
      answer: built.answer,
      validAnswers: [normalizeSansuAnswer_(built.answer)],
      lang: "ja",
      askKey: "s:" + built.prompt,
      sansuAllowRemainder: !!built.allowRemainder,
      sansuNeedMemo: !!(built.needMemo || (uiKind >= 7 && uiKind <= 9)),
      sansuKind: uiKind,
      sansuMode: SANSU_MODE_BY_LV[uiKind] || (spec && spec.sansuMode) || "算数",
      sansuHissan: built.hissan || null
    };
  }

  function getActiveQuizPreset_() {
    const id = (currentTower && currentTower.quizPreset) || "english_all";
    return DUNGEON_QUIZ_PRESETS[id] || DUNGEON_QUIZ_PRESETS.english_all;
  }

  function getPresetLevelSpec_(L) {
    const preset = getActiveQuizPreset_();
    if (!preset || preset.mode !== "fixed" || !preset.levels) return null;
    const lv = Math.max(1, Math.min(10, Math.round(Number(L) || 1)));
    return preset.levels[lv] || null;
  }

  function dungeonLvDisplayName_(L) {
    const spec = getPresetLevelSpec_(L);
    if (spec && spec.label) return spec.label;
    if (LV_INFO[L] && LV_INFO[L].name) return LV_INFO[L].name;
    return "難易度 " + L;
  }

  function dungeonSpeakEnglish_(text) {
    const t = String(text || "").trim();
    if (!t) return;
    try {
      if (window.PiperTtsStore && typeof window.PiperTtsStore.speak === "function") {
        window.PiperTtsStore.speak(t, { lang: "en", rate: 0.95 }).then(function (ok) {
          if (ok) return;
          dungeonSpeakEnglishFallback_(t);
        }).catch(function () { dungeonSpeakEnglishFallback_(t); });
        return;
      }
    } catch (_e) {}
    dungeonSpeakEnglishFallback_(t);
  }
  function dungeonSpeakEnglishFallback_(t) {
    if (!("speechSynthesis" in window)) return;
    try { window.speechSynthesis.cancel(); } catch (_c) {}
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "en-US";
    u.rate = 0.95;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      const en = voices.find(function (v) { return /^en/i.test(v.lang || ""); });
      if (en) u.voice = en;
    } catch (_v) {}
    window.speechSynthesis.speak(u);
  }

  /**
   * 英語学習の setupFillBlankQuiz と同じ方針：
   * - 先頭文字は原則かくさない（i=1 から）
   * - blankCount 字だけランダムに穴にする
   */
  function dungeonMaskWord_(word, blankCountOpt) {
    const raw = String(word || "");
    const chars = raw.split("");
    const len = chars.length;
    if (len <= 0) return { masked: "", missing: "", raw: "", blankIndices: [], chars: [] };
    const letterIndices = [];
    // 英語学習同様、先頭は穴にしない
    for (let i = 1; i < len; i++) {
      if (/[A-Za-z]/.test(chars[i])) letterIndices.push(i);
    }
    if (!letterIndices.length) {
      for (let i = 0; i < len; i++) {
        if (/[A-Za-z]/.test(chars[i])) letterIndices.push(i);
      }
    }
    if (!letterIndices.length) {
      return { masked: raw, missing: "", raw: raw, blankIndices: [], chars: chars };
    }
    let blankCount;
    if (blankCountOpt != null && !isNaN(Number(blankCountOpt)) && Number(blankCountOpt) > 0) {
      blankCount = Math.round(Number(blankCountOpt));
    } else {
      blankCount = letterIndices.length <= 4 ? 1 : letterIndices.length <= 7 ? 2 : 3;
    }
    blankCount = Math.max(1, Math.min(blankCount, letterIndices.length));
    const blankIndices = [];
    const pool = letterIndices.slice();
    shuffle(pool);
    for (let i = 0; i < blankCount; i++) blankIndices.push(pool[i]);
    blankIndices.sort(function (a, b) { return a - b; });
    const masked = chars.map(function (ch, i) {
      return blankIndices.indexOf(i) >= 0 ? "_" : ch;
    }).join(len <= 12 ? " " : "");
    const missingChars = blankIndices.map(function (i) { return chars[i]; }).join("");
    return { masked: masked, missing: missingChars, raw: raw, blankIndices: blankIndices, chars: chars };
  }

  function dungeonExprValidAnswers_(q) {
    return [q.英文, q.別解1, q.別解2, q.別解3, q.別解4, q.別解5]
      .map(function (s) { return normalizeText(s); })
      .filter(function (s) { return s.length > 0; });
  }

  function dungeonCatalogAvailable_(spec) {
    if (!spec) return false;
    if (spec.modeKind === "vocab") {
      return getActiveVocabPool().length > 0;
    }
    const ePool = getActiveExprPool();
    if (!ePool.length) return false;
    if (spec.format === "qtext_to_en" || spec.format === "qaudio_to_en") {
      return ePool.some(function (x) { return String(x.疑問文 || "").trim(); });
    }
    if (spec.format === "ja_to_en_sort") {
      return ePool.some(function (x) { return x.tokens && x.tokens.length >= 2; });
    }
    if (spec.format === "en_to_en") {
      if (spec.ansType === "initial_typing" || spec.ansType === "initial_voice") {
        return ePool.some(function (x) { return String(x.イニシャル || "").trim(); });
      }
      if (spec.ansType === "sheet_fill_typing" || spec.ansType === "sheet_fill_voice") {
        return ePool.some(function (x) {
          return String(x.穴埋め１ || "").trim() || String(x.穴埋め２ || "").trim();
        });
      }
    }
    return true;
  }

  function dungeonPickCatalog_(L) {
    const lv = Math.max(1, Math.min(10, Math.round(Number(L) || 1)));
    const unlocked = DUNGEON_EN_CATALOG.filter(function (e) {
      return e.diff <= lv && dungeonCatalogAvailable_(e);
    });
    if (!unlocked.length) {
      return DUNGEON_EN_CATALOG.find(function (e) { return e.diff === 1; }) || DUNGEON_EN_CATALOG[0];
    }
    // その難易度付近を優先（単調にかんたんばかりにならない）
    const near = unlocked.filter(function (e) { return e.diff >= Math.max(1, lv - 2); });
    const pool0 = near.length ? near : unlocked;
    const pool = pool0.filter(function (e) { return specHasRemaining_(e, lv); });
    if (!pool.length) return null;
    return pool[ri(pool.length)];
  }

  const bonus = L => CFG.base + CFG.perLv * L;
  const spdOf = r => {
    const left = 1 - r;
    return left >= 0.8 ? CFG.sp1 : left >= 0.6 ? CFG.sp2 : left >= 0.4 ? CFG.sp3 : left >= 0.2 ? CFG.sp4 : CFG.sp5;
  };
  const pct = res => res.ok ? bonus(res.L) + res.sp : CFG.base;
  const roll = p => Math.random() * 100 < p;

  function isQuestionEnglish(q) {
    if (!q) return true;
    if (q.lang === 'en') return true;
    if (q.lang === 'ja') return false;
    if (q.answer && /^[a-zA-Z0-9\s'’\-]+$/.test(q.answer)) return true;
    if (q.prompt && (q.prompt.includes("英語で") || q.prompt.includes("英単語") || q.prompt.includes("スペル"))) return true;
    return false;
  }

  /* 制限時間計算 (プリセット秒数優先 → CFG → 既定) × 全体倍率 × 塔の倍率 */
  function tlim(L) {
    const lv = Math.max(1, Math.min(10, Math.round(Number(L) || 1)));
    let baseTime = null;
    const pSpec = getPresetLevelSpec_(lv);
    if (pSpec && typeof pSpec.timeSec === "number" && isFinite(pSpec.timeSec) && pSpec.timeSec > 0) {
      baseTime = pSpec.timeSec;
    } else {
      const key = "t_lv" + lv;
      baseTime = (typeof CFG !== "undefined" && CFG[key]);
      if (typeof baseTime !== "number" || !isFinite(baseTime)) {
        // 自己紹介プリセット相当の既定（カタログ塔でも近い秒数）
        const defaults = { 1: 20, 2: 20, 3: 30, 4: 30, 5: 40, 6: 40, 7: 40, 8: 50, 9: 50, 10: 60 };
        baseTime = defaults[lv] != null ? defaults[lv] : 30;
      }
    }
    const towerMul = (currentTower && typeof currentTower.timeMultiplier === "number" && currentTower.timeMultiplier > 0)
      ? currentTower.timeMultiplier
      : 1;
    const globalMul = (typeof CFG !== "undefined" && CFG.time) ? CFG.time : 1;
    return baseTime * globalMul * towerMul;
  }

  /* ---------- 難易度ごとの出題回数（塔ごと・学習者ごと） ----------
   * 0 は上限なし。初期値は 1,1,2,2,3,3,4,4,0,0（Lv1〜10）。
   * 同じ問題（単語・表現・算数の式）が上限に達すると、その難易度では出さない。
   * その難易度で出る問題がすべて上限に達すると、難易度チップを選べなくする。
   * 練習モードでは数えず、制限もしない。
   */
  const DEFAULT_ASK_LIMITS = [1, 1, 2, 2, 3, 3, 4, 4, 0, 0];
  const SANSU_BUILT_CACHE_ = {};
  let askCountCache_ = null;
  let askCountCacheKey_ = "";

  function normalizeAskLimits_(raw) {
    const out = DEFAULT_ASK_LIMITS.slice();
    const src = Array.isArray(raw) ? raw : null;
    for (let i = 0; i < 10; i++) {
      if (!src || src[i] == null || src[i] === "") continue;
      const n = Math.round(Number(src[i]));
      if (!isFinite(n)) continue;
      out[i] = n <= 0 ? 0 : Math.min(99, n);
    }
    return out;
  }
  function askLimitSummary_(tower) {
    return normalizeAskLimits_(tower && tower.askLimits).map(function (n) {
      return n > 0 ? String(n) : "∞";
    }).join("/");
  }
  function readAskLimitsFromForm_() {
    const out = [];
    for (let i = 1; i <= 10; i++) {
      const el = document.getElementById("tower-edit-asklim-" + i);
      if (!el) return normalizeAskLimits_(null);
      const raw = String(el.value == null ? "" : el.value).trim();
      if (raw === "") { out.push(0); continue; }
      const n = Math.round(Number(raw));
      out.push(!isFinite(n) || n <= 0 ? 0 : Math.min(99, n));
    }
    return out;
  }
  function fillAskLimitForm_(limits) {
    const lim = normalizeAskLimits_(limits);
    for (let i = 1; i <= 10; i++) {
      const el = document.getElementById("tower-edit-asklim-" + i);
      if (el) el.value = String(lim[i - 1]);
    }
  }
  function askLimitTower_() {
    const id = (S && S.towerId) ? String(S.towerId) : ((currentTower && currentTower.id) || "");
    if (id) {
      const t = TOWERS.find(function (x) { return x.id === id; });
      if (t) return t;
    }
    return currentTower;
  }
  function askLimitForLevel_(lv, tower) {
    const lim = normalizeAskLimits_((tower || askLimitTower_()) && (tower || askLimitTower_()).askLimits);
    const L = Math.max(1, Math.min(10, Math.round(Number(lv) || 1)));
    return lim[L - 1];
  }
  function askCountStorageKey_() {
    const tid = (S && S.towerId) ? String(S.towerId) : ((currentTower && currentTower.id) || "default");
    return "tango-meikyu-askcnt-" + getDungeonUserId_() + "-" + tid;
  }
  function loadAskCounts_() {
    const key = askCountStorageKey_();
    if (askCountCache_ && askCountCacheKey_ === key) return askCountCache_;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "{}");
      askCountCache_ = parsed && typeof parsed === "object" ? parsed : {};
    } catch (_e) {
      askCountCache_ = {};
    }
    askCountCacheKey_ = key;
    return askCountCache_;
  }
  function saveAskCounts_(all) {
    askCountCache_ = all || {};
    askCountCacheKey_ = askCountStorageKey_();
    try { localStorage.setItem(askCountCacheKey_, JSON.stringify(askCountCache_)); } catch (_e) {}
  }
  function askCountBag_(lv) {
    const all = loadAskCounts_();
    const bag = all[String(Math.max(1, Math.min(10, Math.round(Number(lv) || 1))))];
    return bag && typeof bag === "object" ? bag : {};
  }
  function askCountOf_(lv, key) {
    if (!key) return 0;
    return Number(askCountBag_(lv)[key]) || 0;
  }
  function vocabAskKey_(row) {
    const en = String(row && row.英単語 || "").trim().toLowerCase();
    const ja = String(row && row.日本語 || "").trim();
    if (!en && !ja) return "";
    return "v:" + en + "|" + ja;
  }
  function exprAskKey_(row) {
    const en = String(row && row.英文 || "").trim().toLowerCase();
    const ja = String(row && row.日本語 || "").trim();
    if (!en && !ja) return "";
    return "e:" + (en || ja);
  }
  function askCapApplies_() {
    return !(S && S.practice);
  }
  function rowsUnderAskCap_(rows, lv, keyFn) {
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) return [];
    const limit = askLimitForLevel_(lv);
    if (!askCapApplies_() || !(limit > 0)) return list.slice();
    return list.filter(function (row) {
      const key = keyFn(row);
      if (!key) return true;
      return askCountOf_(lv, key) < limit;
    });
  }
  function exprCandidatesRaw_(spec) {
    let pool = getActiveExprPool();
    if (!spec) return pool;
    if (spec.format === "qtext_to_en" || spec.format === "qaudio_to_en") {
      pool = pool.filter(function (x) { return String(x.疑問文 || "").trim(); });
    }
    if (spec.ansType === "initial_typing" || spec.ansType === "initial_voice") {
      pool = pool.filter(function (x) { return String(x.イニシャル || "").trim(); });
    }
    if (spec.ansType === "sheet_fill_typing" || spec.ansType === "sheet_fill_voice") {
      pool = pool.filter(function (x) {
        return String(x.穴埋め１ || "").trim() || String(x.穴埋め２ || "").trim();
      });
    }
    return pool;
  }
  function exprCandidatesForSpec_(spec, lv) {
    return rowsUnderAskCap_(exprCandidatesRaw_(spec), lv, exprAskKey_);
  }
  function specHasRemaining_(spec, lv) {
    if (!spec || !dungeonCatalogAvailable_(spec)) return false;
    if (!askCapApplies_() || !(askLimitForLevel_(lv) > 0)) return true;
    if (spec.modeKind === "vocab") {
      return rowsUnderAskCap_(getActiveVocabPool(spec.vocabUnit), lv, vocabAskKey_).length > 0;
    }
    return exprCandidatesForSpec_(spec, lv).length > 0;
  }
  function listSansuBuilt_(kind) {
    const k = Math.max(1, Math.min(10, Math.round(Number(kind) || 1)));
    // 3桁筆算と複合は組み合わせが多いので一覧化しない（同じ式の再出題だけ止める）
    if (k >= 9) return null;
    if (SANSU_BUILT_CACHE_[k]) return SANSU_BUILT_CACHE_[k];
    const out = [];
    function pushKuku(lo, hi) {
      for (let a = lo; a <= hi; a++) {
        for (let b = 1; b <= 9; b++) {
          out.push({ prompt: a + " × " + b + " ＝ ?", answer: String(a * b), needMemo: false, allowRemainder: false });
        }
      }
    }
    function pushDivExact(lo, hi) {
      for (let d = lo; d <= hi; d++) {
        for (let q = 1; q <= 9; q++) {
          out.push({ prompt: (d * q) + " ÷ " + d + " ＝ ?", answer: String(q), needMemo: false, allowRemainder: false });
        }
      }
    }
    function pushDivRem(lo, hi) {
      for (let d = lo; d <= hi; d++) {
        for (let q = 1; q <= 9; q++) {
          for (let rem = 1; rem < d; rem++) {
            out.push({
              prompt: (d * q + rem) + " ÷ " + d + " ＝ ?（あまりも答えてね）",
              answer: formatSansuRemainderAnswer_(q, rem),
              needMemo: false,
              allowRemainder: true
            });
          }
        }
      }
    }
    function digitOverflow_(a, b, isAdd) {
      let aa = a;
      let bb = b;
      while (aa > 0 || bb > 0) {
        if (isAdd) {
          if ((aa % 10) + (bb % 10) >= 10) return true;
        } else if ((aa % 10) < (bb % 10)) {
          return true;
        }
        aa = Math.floor(aa / 10);
        bb = Math.floor(bb / 10);
      }
      return false;
    }
    function pushAddSub(digits, mode) {
      const min = digits === 3 ? 100 : 10;
      const max = digits === 3 ? 999 : 99;
      for (let a = min; a <= max; a++) {
        for (let b = min; b <= max; b++) {
          if (b > a) continue;
          const subOverflow = digitOverflow_(a, b, false);
          const addOverflow = digitOverflow_(a, b, true);
          if (mode === "none") {
            if (!addOverflow) {
              out.push({ prompt: a + " ＋ " + b + " ＝ ?", answer: String(a + b), needMemo: true, allowRemainder: false, hissan: { a: a, b: b, op: "+" } });
            }
            if (!subOverflow) {
              out.push({ prompt: a + " − " + b + " ＝ ?", answer: String(a - b), needMemo: true, allowRemainder: false, hissan: { a: a, b: b, op: "-" } });
            }
          } else if (mode === "must") {
            if (addOverflow) {
              out.push({ prompt: a + " ＋ " + b + " ＝ ?", answer: String(a + b), needMemo: true, allowRemainder: false, hissan: { a: a, b: b, op: "+" } });
            }
            if (subOverflow) {
              out.push({ prompt: a + " − " + b + " ＝ ?", answer: String(a - b), needMemo: true, allowRemainder: false, hissan: { a: a, b: b, op: "-" } });
            }
          }
        }
      }
    }
    if (k === 1) pushKuku(2, 5);
    else if (k === 2) pushKuku(6, 9);
    else if (k === 3) pushDivExact(2, 5);
    else if (k === 4) pushDivExact(6, 9);
    else if (k === 5) pushDivRem(2, 5);
    else if (k === 6) pushDivRem(6, 9);
    else if (k === 7) pushAddSub(2, "none");
    else if (k === 8) pushAddSub(2, "must");
    SANSU_BUILT_CACHE_[k] = out;
    return out;
  }
  function pickSansuBuilt_(kind, lv) {
    const limit = askLimitForLevel_(lv);
    const finite = listSansuBuilt_(kind);
    if (finite && askCapApplies_() && limit > 0) {
      const fresh = finite.filter(function (b) { return askCountOf_(lv, "s:" + b.prompt) < limit; });
      if (!fresh.length) return null;
      return fresh[ri(fresh.length)];
    }
    for (let i = 0; i < 40; i++) {
      const built = makeSansuByKind_(kind);
      if (!built) continue;
      if (!askCapApplies_() || !(limit > 0) || askCountOf_(lv, "s:" + built.prompt) < limit) return built;
    }
    return null;
  }
  function catalogContentKeys_(lv) {
    const keys = Object.create(null);
    DUNGEON_EN_CATALOG.forEach(function (spec) {
      if (spec.diff > lv || !dungeonCatalogAvailable_(spec)) return;
      if (spec.modeKind === "vocab") {
        getActiveVocabPool(spec.vocabUnit).forEach(function (row) {
          const key = vocabAskKey_(row);
          if (key) keys[key] = true;
        });
      } else {
        exprCandidatesRaw_(spec).forEach(function (row) {
          const key = exprAskKey_(row);
          if (key) keys[key] = true;
        });
      }
    });
    return Object.keys(keys);
  }
  function fixedContentKeys_(lv, spec) {
    if (!spec) return [];
    if (spec.format === "sansu" || isSansuTower_()) {
      const built = listSansuBuilt_(spec.sansuKind || lv);
      if (!built) return null;
      return built.map(function (b) { return "s:" + b.prompt; });
    }
    const rows = spec.modeKind === "expr" ? exprCandidatesRaw_(spec) : getActiveVocabPool(spec.vocabUnit);
    const keyFn = spec.modeKind === "expr" ? exprAskKey_ : vocabAskKey_;
    const keys = [];
    rows.forEach(function (row) {
      const key = keyFn(row);
      if (key) keys.push(key);
    });
    return keys;
  }
  function isDiffAskExhausted_(lv) {
    const L = Math.max(1, Math.min(10, Math.round(Number(lv) || 1)));
    if (!askCapApplies_()) return false;
    const limit = askLimitForLevel_(L);
    if (!(limit > 0)) return false;
    const fixed = getPresetLevelSpec_(L);
    const keys = fixed ? fixedContentKeys_(L, fixed) : catalogContentKeys_(L);
    if (!keys || !keys.length) return false;
    return keys.every(function (key) { return askCountOf_(L, key) >= limit; });
  }
  function isDiffSelectable_(n, floor) {
    const range = getAllowedDiffRange_(floor);
    if (n < range.min || n > range.max) return false;
    return !isDiffAskExhausted_(n);
  }
  function recordAskShown_(q) {
    if (!q || !q.askKey || !askCapApplies_()) return;
    const lv = Math.max(1, Math.min(10, Math.round(Number(q.L) || 1)));
    if (!(askLimitForLevel_(lv) > 0)) return;
    const all = loadAskCounts_();
    const slot = String(lv);
    if (!all[slot] || typeof all[slot] !== "object") all[slot] = {};
    all[slot][q.askKey] = (Number(all[slot][q.askKey]) || 0) + 1;
    saveAskCounts_(all);
  }

  /* ---------- 問題生成 (英語学習の全形式に対応・Lv帯で解禁) ---------- */
  function makeQFromSpec_(spec, L) {
    const base = {
      L: L,
      fm: spec.label,
      learnerFormat: spec.format,
      learnerAnsType: spec.ansType,
      modeKind: spec.modeKind,
      qFormat: spec.qFormat,
      aFormat: spec.aFormat
    };

    if (spec.modeKind === "vocab") {
      const vPool = getActiveVocabPool(spec.vocabUnit);
      if (!vPool.length) return null;
      const vFresh = rowsUnderAskCap_(vPool, L, vocabAskKey_);
      if (!vFresh.length) return null;
      const romajiQ = isRomajiTypingQuestion_(spec);
      const w = vFresh[ri(vFresh.length)];
      base.askKey = vocabAskKey_(w);
      const en = String(w.英単語 || "").trim();
      const ja = String(w.日本語 || "").trim();
      const others = shuffle(vPool.filter(function (x) { return x.英単語 !== en; }));

      if (spec.format === "en_to_ja" || spec.format === "en_audio_to_ja") {
        const noneText = "この中に正答はない";
        const forceNoneOption = spec.noneChoice === true || spec.format === "en_to_ja";
        const useNoneAsAnswer = forceNoneOption && (spec.noneChoice === true
          ? Math.random() < 0.25
          : Math.random() < 0.25);
        let choices = [];
        let answer = ja;
        if (useNoneAsAnswer) {
          answer = noneText;
          choices = shuffle([
            others[0] ? others[0].日本語 : "〜する",
            others[1] ? others[1].日本語 : "〜を見る",
            others[2] ? others[2].日本語 : "〜へ行く",
            others[3] ? others[3].日本語 : "大きい"
          ]).concat(noneText);
        } else {
          choices = shuffle([
            ja,
            others[0] ? others[0].日本語 : "〜する",
            others[1] ? others[1].日本語 : "〜を見る",
            others[2] ? others[2].日本語 : "〜へ行く"
          ]);
          if (forceNoneOption) choices = choices.concat(noneText);
        }
        return Object.assign({}, base, {
          type: "choice",
          prompt: spec.format === "en_audio_to_ja"
            ? "聞こえた英語の意味は？"
            : ('"' + en + '" の意味は？'),
          hint: w.ヒント && w.ヒント !== "なし" ? w.ヒント : "",
          answer: answer,
          choices: choices,
          is5Choice: choices.length >= 5,
          audioText: spec.format === "en_audio_to_ja" ? en : ""
        });
      }

      if (spec.ansType === "fill_typing" || spec.ansType === "fill_4choice") {
        const blankN = spec.blankCount > 0 ? spec.blankCount : null;
        const mask = dungeonMaskWord_(en, blankN);
        const blankLabel = blankN ? (blankN + "字") : "穴埋め";
        const fillBlanks = (mask.blankIndices || []).map(function (origIdx, ui) {
          return {
            originalIndex: origIdx,
            correctChar: en.charAt(origIdx),
            userInput: "",
            uiIndex: ui
          };
        });
        if (!fillBlanks.length) {
          // 穴が作れない短い語はタイピングへフォールバック
          return Object.assign({}, base, {
            type: "type",
            prompt: "「" + ja + "」を英語で入力しよう",
            hint: "",
            answer: en.toLowerCase(),
            rawWord: en
          });
        }
        return Object.assign({}, base, {
          type: "fill",
          fillMode: spec.ansType === "fill_4choice" ? "4choice" : "typing",
          fillWord: en,
          fillBlanks: fillBlanks,
          prompt: "「" + ja + "」の穴埋め（" + blankLabel + "）をうめよう",
          hint: "",
          answer: en,
          audioText: spec.format.indexOf("audio") >= 0 ? en : ""
        });
      }

      if (spec.format === "en_to_en") {
        const isFlash = spec.ansType === "flash_typing" || spec.ansType === "flash_voice";
        const isVoice = spec.ansType === "voice" || spec.ansType === "flash_voice";
        return Object.assign({}, base, {
          type: isVoice ? "voice" : "type",
          prompt: isFlash ? "フラッシュで見た英語を答えよう" : "英語を確認して、同じ英語を答えよう",
          hint: ja ? ("日本語: " + ja) : "",
          answer: en.toLowerCase(),
          rawWord: en,
          flashText: isFlash ? en : "",
          audioText: !isFlash ? en : "",
          validAnswers: [normalizeText(en)]
        });
      }

      // ja_to_en / en_audio_to_en — 4choice / typing / voice
      if (spec.ansType === "4choice") {
        const dummies = [
          others[0] ? others[0].英単語 : "word",
          others[1] ? others[1].英単語 : "book",
          others[2] ? others[2].英単語 : "study"
        ];
        return Object.assign({}, base, {
          type: "choice",
          prompt: spec.format === "en_audio_to_en"
            ? "聞こえた英語はどれ？"
            : ("「" + ja + "」にあたる英語は？"),
          hint: w.ヒント && w.ヒント !== "なし" ? w.ヒント : "",
          answer: en,
          choices: shuffle([en].concat(dummies)),
          audioText: spec.format === "en_audio_to_en" ? en : ""
        });
      }
      if (spec.ansType === "voice") {
        return Object.assign({}, base, {
          type: "voice",
          prompt: spec.format === "en_audio_to_en"
            ? "聞こえた英語を発音しよう"
            : ("「" + ja + "」を英語で発音しよう"),
          hint: w.イニシャルと文字数 || (en[0] + " " + "_ ".repeat(Math.max(0, en.length - 1))),
          answer: en.toLowerCase(),
          rawWord: en,
          audioText: spec.format === "en_audio_to_en" ? en : ""
        });
      }
      if (romajiQ) {
        return Object.assign({}, base, {
          type: "type",
          lang: "ja",
          kanaAnswer: ja,
          prompt: "「" + ja + "」をローマ字で入力しよう（厳格ヘボン）",
          hint: en.length ? (en[0] + "…（" + en.length + "文字）") : "",
          answer: en.toLowerCase(),
          rawWord: en,
          validAnswers: [normalizeText(en)],
          audioText: ""
        });
      }
      return Object.assign({}, base, {
        type: "type",
        prompt: spec.format === "en_audio_to_en"
          ? "聞こえた英語を入力しよう"
          : ("「" + ja + "」を英語で入力しよう"),
        hint: w.イニシャルと文字数 || (en[0] + " " + "_ ".repeat(Math.max(0, en.length - 1)) + "（" + en.length + "文字）"),
        answer: en.toLowerCase(),
        rawWord: en,
        audioText: spec.format === "en_audio_to_en" ? en : ""
      });
    }

    // ---- 表現 ----
    const ePool = getActiveExprPool();
    if (!ePool.length) return null;
    const eFresh = exprCandidatesForSpec_(spec, L);
    if (!eFresh.length) return null;
    const q = eFresh[ri(eFresh.length)];
    base.askKey = exprAskKey_(q);

    const validAnswers = dungeonExprValidAnswers_(q);
    const qTokens = (q.tokens && q.tokens.length >= 2) ? q.tokens.slice() : tokenizeSentence(q.英文);
    const qRefEn = String(q.並び替え用英文 || "( ).").trim();
    const en = String(q.英文 || "").trim();
    const ja = String(q.日本語 || "").trim();
    const questionText = String(q.疑問文 || "").trim();

    if (spec.format === "ja_to_en_sort") {
      if (spec.ansType === "sort_dummy") {
        let dummy = q.並び替え語句ダミー;
        if (!dummy) {
          const others = shuffle(ePool.filter(function (x) { return x.英文 !== en; }));
          dummy = (others[0] && others[0].tokens && others[0].tokens[0]) ? others[0].tokens[0] : "very";
        }
        return Object.assign({}, base, {
          type: "sort", variant: "dummy",
          prompt: "「" + ja + "」になるよう並べよう（使わない単語が1つあるよ！）",
          refEn: qRefEn, hint: "不要な単語を1つ除外して回答枠に並べてね",
          answer: en, validAnswers: validAnswers,
          cards: shuffle(qTokens.concat(dummy)), expectedCount: qTokens.length, dummyWord: dummy
        });
      }
      if (spec.ansType === "sort_missing") {
        const missingIdx = ri(qTokens.length);
        const missingWord = qTokens[missingIdx];
        const remaining = qTokens.filter(function (_, i) { return i !== missingIdx; });
        return Object.assign({}, base, {
          type: "sort", variant: "missing",
          prompt: "「" + ja + "」になるよう並べよう（1語足りない単語を補ってね！）",
          refEn: qRefEn, hint: "足りない単語を入力して「＋追加」し、並べてね",
          answer: en, validAnswers: validAnswers,
          cards: shuffle(remaining), missingWord: missingWord, expectedCount: qTokens.length
        });
      }
      return Object.assign({}, base, {
        type: "sort", variant: "all",
        prompt: "「" + ja + "」になるように単語を並べよう",
        refEn: qRefEn, hint: q.ヒント || "",
        answer: en, validAnswers: validAnswers,
        cards: shuffle(qTokens.slice()), expectedCount: qTokens.length
      });
    }

    if (spec.format === "en_to_ja") {
      const others = shuffle(ePool.filter(function (x) { return x.日本語 !== ja; }));
      return Object.assign({}, base, {
        type: "choice",
        prompt: '"' + en + '" の意味は？',
        hint: q.ヒント || "",
        answer: ja,
        choices: shuffle([
          ja,
          others[0] ? others[0].日本語 : "〜する",
          others[1] ? others[1].日本語 : "〜を見る",
          others[2] ? others[2].日本語 : "〜へ行く"
        ])
      });
    }

    if (spec.format === "qtext_to_en" || spec.format === "qaudio_to_en") {
      const isVoice = spec.ansType === "voice";
      if (spec.ansType === "4choice") {
        const others = shuffle(ePool.filter(function (x) { return x.英文 !== en; }));
        return Object.assign({}, base, {
          type: "choice",
          prompt: "この疑問文への答えは？",
          hint: questionText,
          answer: en,
          choices: shuffle([
            en,
            others[0] ? others[0].英文 : "Yes, I do.",
            others[1] ? others[1].英文 : "No, I don't.",
            others[2] ? others[2].英文 : "I am fine."
          ]),
          audioText: spec.format === "qaudio_to_en" ? questionText : ""
        });
      }
      return Object.assign({}, base, {
        type: isVoice ? "voice" : "type",
        prompt: spec.format === "qaudio_to_en" ? "聞こえた疑問文に英語で答えよう" : "疑問文に英語で答えよう",
        hint: spec.format === "qaudio_to_en" ? "" : questionText,
        answer: en,
        validAnswers: validAnswers,
        audioText: spec.format === "qaudio_to_en" ? questionText : ""
      });
    }

    if (spec.format === "en_to_en") {
      const isFlash = spec.ansType === "flash_typing" || spec.ansType === "flash_voice";
      const isVoice = /voice$/.test(spec.ansType);
      let clue = "";
      if (spec.ansType === "initial_typing" || spec.ansType === "initial_voice") {
        clue = String(q.イニシャル || "").trim();
      } else if (spec.ansType === "sheet_fill_typing" || spec.ansType === "sheet_fill_voice") {
        const a = String(q.穴埋め１ || "").trim();
        const b = String(q.穴埋め２ || "").trim();
        clue = a && b ? (Math.random() < 0.5 ? a : b) : (a || b);
      }
      return Object.assign({}, base, {
        type: isVoice ? "voice" : "type",
        prompt: isFlash
          ? "フラッシュで見た英文を答えよう"
          : (clue ? "手がかりを見て英文を答えよう" : "英文を確認して、同じ英文を答えよう"),
        hint: (ja ? ("日本語: " + ja + (clue ? " ／ " : "")) : "") + (clue ? ("手がかり: " + clue) : ""),
        answer: en,
        validAnswers: validAnswers,
        flashText: isFlash ? en : "",
        audioText: !isFlash && !clue ? en : ""
      });
    }

    // ja_to_en / en_audio_to_en
    if (spec.ansType === "4choice") {
      const others = shuffle(ePool.filter(function (x) { return x.英文 !== en; }));
      return Object.assign({}, base, {
        type: "choice",
        prompt: spec.format === "en_audio_to_en" ? "聞こえた英語はどれ？" : ("「" + ja + "」にあたる英語は？"),
        hint: q.ヒント || "",
        answer: en,
        choices: shuffle([
          en,
          others[0] ? others[0].英文 : "I like apples.",
          others[1] ? others[1].英文 : "She is happy.",
          others[2] ? others[2].英文 : "We play soccer."
        ]),
        audioText: spec.format === "en_audio_to_en" ? en : ""
      });
    }
    if (spec.ansType === "voice") {
      return Object.assign({}, base, {
        type: "voice",
        prompt: spec.format === "en_audio_to_en" ? "聞こえた英語を発音しよう" : ("「" + ja + "」を英語で発音しよう"),
        hint: "（" + qTokens.length + "語の文）",
        answer: en,
        validAnswers: validAnswers,
        audioText: spec.format === "en_audio_to_en" ? en : ""
      });
    }
    return Object.assign({}, base, {
      type: "type",
      prompt: spec.format === "en_audio_to_en" ? "聞こえた英語を入力しよう" : ("「" + ja + "」を英語で入力しよう"),
      hint: "（" + qTokens.length + "語の文）",
      answer: en,
      validAnswers: validAnswers,
      audioText: spec.format === "en_audio_to_en" ? en : ""
    });
  }

  function makeQ(L) {
    const lv = Math.max(1, Math.min(10, Math.round(Number(L) || 1)));
    const fixed = getPresetLevelSpec_(lv);
    // 算数塔：単語プールを通さずアプリ内で生成
    if (fixed && (fixed.format === "sansu" || isSansuTower_())) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const qSansu = makeSansuQ_(fixed, lv);
        if (qSansu) return qSansu;
      }
      return null;
    }
    if (fixed) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const qFixed = makeQFromSpec_(fixed, lv);
        if (qFixed) return qFixed;
      }
      if (isDiffAskExhausted_(lv)) return null;
    } else {
      for (let attempt = 0; attempt < 8; attempt++) {
        const spec = dungeonPickCatalog_(lv);
        if (!spec) break;
        const q = makeQFromSpec_(spec, lv);
        if (q) return q;
      }
      if (isDiffAskExhausted_(lv)) return null;
    }
    // 最終フォールバック：単語 日→英 4択（出題上限に達した問題は除外）
    const fallback = DUNGEON_EN_CATALOG.find(function (e) {
      return e.format === "ja_to_en" && e.ansType === "4choice" && e.modeKind === "vocab";
    }) || DUNGEON_EN_CATALOG[0];
    return makeQFromSpec_(fallback, lv);
  }

/* ---------- 数値設計 ---------- */
const SCHEMA=[
 ["主人公",[["hp0","HP（Lv1）",50,1,9999,1],["hpLv","HP：1レベルごとの増加",10,0,999,1],["mp0","MP（Lv1）",10,0,9999,1],["mpLv","MP：1レベルごとの増加",2,0,999,1],["atk0","攻撃力（Lv1）",10,1,9999,1],["atkLv","攻撃力：1レベルごとの増加",3,0,999,1],["exp0","次のLvまでの経験値（Lv1）",20,1,99999,1],["expLv","必要経験値：1レベルごとの増加",8,0,9999,1],["dmgBase","与ダメージ係数（攻撃力×）",0.7,0.05,10,0.05],["critMul","クリティカル倍率",2,1,10,0.1]]],
 ["装備",[["defCoef","防御力1あたり減らせる被ダメージ",0.5,0,10,0.05],["g1d","ブロンズ防具の防御力",2,0,9999,1],["g1s","ブロンズソードの攻撃力",12,0,9999,1],["g2d","アイアン防具の防御力",5,0,9999,1],["g2s","アイアンソードの攻撃力",30,0,9999,1],["g3d","スチール防具の防御力",7,0,9999,1],["g3s","スチールソードの攻撃力",42,0,9999,1],["g4d","シルバー防具の防御力",9,0,9999,1],["g4s","シルバーソードの攻撃力",54,0,9999,1],["g5d","プラチナ防具の防御力",12,0,9999,1],["g5s","プラチナソードの攻撃力",72,0,9999,1],["g6d","ダークスチール防具の防御力",15,0,9999,1],["g6s","ダークスチールソードの攻撃力",90,0,9999,1],["g7d","ミスリル防具の防御力",17,0,9999,1],["g7s","ミスリルソードの攻撃力",102,0,9999,1],["g8d","アダマンタイト防具の防御力",19,0,9999,1],["g8s","アダマンタイトソードの攻撃力",114,0,9999,1],["g9d","ヒヒイロカネ防具の防御力",22,0,9999,1],["g9s","ヒヒイロカネソードの攻撃力",132,0,9999,1],["g10d","オリハルコン防具の防御力",25,0,9999,1],["g10s","オリハルコンソードの攻撃力",150,0,9999,1]]],
 ["敵の強さ",[["K","倒すのに必要な標準攻撃の回数（1階）",3,0.5,30,0.5],["N","無防備で耐えられる被弾数（1階）",10,1,50,1],["depth","深い階ほど厳しくなる度合い",1,0,5,0.1],["expDiv","1レベル上がるのに必要な撃破数",3,0.5,30,0.5],["eCrit","敵の痛恨の確率（%）",5,0,100,1],["eCritMul","敵の痛恨の倍率",1.5,1,10,0.1],["monMin","1階あたりの敵の数（最小）",3,0,15,1],["monMax","1階あたりの敵の数（最大）",5,0,15,1],["chase","勇者を追いかけ始める距離（マス）",2,0,20,1]]],
 ["敵のタイプ",[["a0hp","標準型：HP倍率",1,0.1,10,0.05],["a0atk","標準型：攻撃倍率",1,0.1,10,0.05],["a0eva","標準型：回避率（%）",5,0,100,1],["a1hp","速攻型：HP倍率",0.7,0.1,10,0.05],["a1atk","速攻型：攻撃倍率",1.3,0.1,10,0.05],["a1eva","速攻型：回避率（%）",12,0,100,1],["a2hp","重装型：HP倍率",1.5,0.1,10,0.05],["a2atk","重装型：攻撃倍率",0.8,0.1,10,0.05],["a2eva","重装型：回避率（%）",2,0,100,1],["a3hp","呪い型：HP倍率",0.9,0.1,10,0.05],["a3atk","呪い型：攻撃倍率",1.15,0.1,10,0.05],["a3eva","呪い型：回避率（%）",8,0,100,1]]],
 ["守護竜",[["bh","HP（通常の敵の何倍か）",6.25,0.5,50,0.25],["ba","攻撃力（通常の敵の何倍か）",1.68,0.5,20,0.02],["bEva","回避率（%）",5,0,100,1],["bossExp","経験値（通常の敵の何倍か）",5,0,100,0.5],["regenAt","自己再生を使うHP（最大HPの%以下）",50,0,100,5],["regenHeal","自己再生の回復量（最大HPの%）",50,0,100,5]]],
 ["クイズの効果",[["base","基本値・不正解時の効果（%）",5,0,100,1],["perLv","難易度1つごとの上昇（%）",5,0,50,0.5],["sp1","速さ補正：残り80%以上",15,-100,100,1],["sp2","速さ補正：残り60%以上",10,-100,100,1],["sp3","速さ補正：残り40%以上",5,-100,100,1],["sp4","速さ補正：残り20%以上",0,-100,100,1],["sp5","速さ補正：残り20%未満",-5,-100,100,1],["t_lv1","制限時間：Lv1（秒）",20,1,300,1],["t_lv2","制限時間：Lv2（秒）",20,1,300,1],["t_lv3","制限時間：Lv3（秒）",30,1,300,1],["t_lv4","制限時間：Lv4（秒）",30,1,300,1],["t_lv5","制限時間：Lv5（秒）",40,1,300,1],["t_lv6","制限時間：Lv6（秒）",40,1,300,1],["t_lv7","制限時間：Lv7（秒）",40,1,300,1],["t_lv8","制限時間：Lv8（秒）",50,1,300,1],["t_lv9","制限時間：Lv9（秒）",50,1,300,1],["t_lv10","制限時間：Lv10（秒）",60,1,300,1],["time","制限時間の全体倍率",1,0.2,10,0.1]]],
 ["必殺技・とくぎ",[["spPow","必殺技の威力（通常の何倍か）",3,0.5,50,0.1],["spSureLv","必殺技が必中になるLv",10,1,999,1],["spDrainLv","必殺技が吸収を得るLv",20,1,999,1],["spDrain","必殺技の吸収量（与ダメージの%）",20,0,100,1],["spAllLv","必殺技が全体攻撃になるLv",30,1,999,1],["s1lv","二連切：習得Lv",5,1,999,1],["s1mp","二連切：消費MP",4,0,999,1],["s1pow","二連切：1発の威力（%）",60,1,1000,5],["s2lv","回転切り：習得Lv",10,1,999,1],["s2mp","回転切り：消費MP",6,0,999,1],["s2pow","回転切り：威力（%）",60,1,1000,5],["s3lv","三連斬：習得Lv",15,1,999,1],["s3mp","三連斬：消費MP",8,0,999,1],["s3pow","三連斬：1発の威力（%）",50,1,1000,5],["s4lv","竜巻切り：習得Lv",20,1,999,1],["s4mp","竜巻切り：消費MP",10,0,999,1],["s4pow","竜巻切り：威力（%）",70,1,1000,5]]],
 ["回復",[["stairHeal","階段を降りたときのHP・MP回復（%）",20,0,100,1],["revive","復活の首飾りで戻るHP（%）",50,1,100,1]]],
 ["どうぐ",[["iPot","初期所持：ポーション",3,0,99,1],["iEth","初期所持：まりょくの水",2,0,99,1],["iWing","初期所持：導きのコンパス",1,0,99,1],["iGate","初期所持：さいしんの渦",1,0,99,1],["iNeck","初期所持：復活の首飾り",1,0,99,1],["chestMin","1階あたりの宝箱の数",1,0,10,1],["chest2","宝箱がもう1つ出る確率（%）",40,0,100,1],["dNeck","宝箱：復活の首飾りの確率（%）",1.5,0,100,0.1],["dPot","宝箱：ポーションの比率",50,0,1000,1],["dEth","宝箱：まりょくの水の比率",28,0,1000,1],["dWing","宝箱：コンパスの比率",12,0,1000,1],["dGate","宝箱：さいしんの渦の比率",10,0,1000,1]]],
 ["学習ポイント",[["ptQuiz","正解時：難易度(1〜10)×この値",1,0,999,1],["ptFloor","踏破時：階層×この値×深度倍率",150,0,9999,1],["ptBoss","守護竜撃退：階層(10,20,…,100)×この値",50,0,9999,1]]],
 ["プレイ時間上限（分/日）",[
   ["playLim1","月曜",10,0,600,1],["playLim2","火曜",10,0,600,1],["playLim3","水曜",10,0,600,1],
   ["playLim4","木曜",10,0,600,1],["playLim5","金曜",10,0,600,1],
   ["playLim6","土曜",60,0,600,1],["playLim0","日曜",60,0,600,1]
 ]],
 ["階ごとの最低難易度（これ未満は選べない）",[
   ["diffMinBand0","1〜5階",1,1,10,1],["diffMinBand1","6〜10階",2,1,10,1],["diffMinBand2","11〜15階",3,1,10,1],
   ["diffMinBand3","16〜20階",4,1,10,1],["diffMinBand4","21〜25階",5,1,10,1],["diffMinBand5","26〜30階",6,1,10,1],
   ["diffMinBand6","31〜35階",7,1,10,1],["diffMinBand7","36〜40階",8,1,10,1],["diffMinBand8","41〜45階",9,1,10,1],
   ["diffMinBand9","46〜50階",10,1,10,1],["diffMinBand10","51階以降（1＝全難易度フリー）",1,1,10,1]
 ]]
];
const DEF={}; SCHEMA.forEach(g=>g[1].forEach(r=>{DEF[r[0]]=r[2]}));
const CFG=Object.assign({},DEF), CKEY="tango-meikyu-v1-cfg";
function setCfg(o){if(o)for(const k in DEF)if(typeof o[k]==="number"&&isFinite(o[k]))CFG[k]=o[k]}
function saveCfg(){try{localStorage.setItem(CKEY,JSON.stringify(CFG))}catch(e){}}
try{setCfg(JSON.parse(localStorage.getItem(CKEY)))}catch(e){}

/* ---- 階ごとの選択可能難易度 ---- */
function getDiffMinForFloor_(floor) {
  const f = Math.max(1, Math.min(100, Math.round(Number(floor) || 1)));
  if (f >= 51) {
    const v = Number(CFG.diffMinBand10);
    return Math.max(1, Math.min(10, isFinite(v) ? v : 1));
  }
  const band = Math.min(9, Math.floor((f - 1) / 5));
  const v = Number(CFG["diffMinBand" + band]);
  const fallback = band + 1;
  return Math.max(1, Math.min(10, isFinite(v) ? v : fallback));
}
function getAllowedDiffRange_(floor) {
  const min = getDiffMinForFloor_(floor);
  return { min: min, max: 10 };
}
function clampDiffToFloor_() {
  if (!S) return;
  const floor = S.floor || 1;
  const range = getAllowedDiffRange_(floor);
  let d = Math.round(Number(S.diff) || range.min);
  if (d < range.min) d = range.min;
  if (d > range.max) d = range.max;
  if (typeof isDiffSelectable_ === "function" && !isDiffSelectable_(d, floor)) {
    let found = 0;
    for (let n = d; n <= range.max; n++) {
      if (isDiffSelectable_(n, floor)) { found = n; break; }
    }
    if (!found) {
      for (let n = d - 1; n >= range.min; n--) {
        if (isDiffSelectable_(n, floor)) { found = n; break; }
      }
    }
    if (found) d = found;
  }
  S.diff = d;
}

/* ---- 曜日別プレイ時間上限 ----
 * ・ユーザー単位の合計（塔ごとではない）
 * ・単語迷宮セクションを開いている間の実時間（Date.now 差分）
 * ・日付が変わったとき（ローカル 0:00）に使用時間をリセット
 */
function getDungeonUserId_() {
  try {
    const u = JSON.parse(localStorage.getItem("app_kid_user") || "null");
    if (u && u.id) return String(u.id);
  } catch (_) {}
  return "guest";
}
function getDungeonUserName_() {
  try {
    const u = JSON.parse(localStorage.getItem("app_kid_user") || "null");
    if (u && u.name) return String(u.name);
  } catch (_) {}
  return "プレイヤー";
}
function todayStrLocal_() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}
function playLimitMinutesToday_() {
  const dow = new Date().getDay(); // 0=日 … 6=土
  const key = "playLim" + dow;
  const v = Number(CFG[key]);
  if (!isFinite(v) || v < 0) return dow === 0 || dow === 6 ? 60 : 10;
  return v;
}
function playTimeStorageKey_() {
  // 塔IDを含めない＝全塔共通の合計プレイ時間
  return "tango-meikyu-playtime-" + getDungeonUserId_();
}
function loadPlayTimeState_() {
  try {
    const raw = JSON.parse(localStorage.getItem(playTimeStorageKey_()) || "null");
    const today = todayStrLocal_();
    // 日付キーが違う＝ローカル 0:00 を過ぎて日付が変わった → 使用時間リセット
    if (raw && raw.date === today && typeof raw.usedMs === "number") {
      return { date: today, usedMs: Math.max(0, raw.usedMs) };
    }
  } catch (_) {}
  return { date: todayStrLocal_(), usedMs: 0 };
}
function savePlayTimeState_(st) {
  try { localStorage.setItem(playTimeStorageKey_(), JSON.stringify(st)); } catch (_) {}
}
function getPlayRemainMs_() {
  const limitMs = playLimitMinutesToday_() * 60 * 1000;
  const st = loadPlayTimeState_();
  return Math.max(0, limitMs - (st.usedMs || 0));
}
function isPlayTimeExhausted_() {
  if (S && S.practice) return false;
  return getPlayRemainMs_() <= 0;
}
function accumulatePlayMs_(ms) {
  if (!ms || ms <= 0) return;
  if (S && S.practice) return;
  // 単語迷宮を開いている間（塔選択含む）。塔ごとではなくユーザー合計。
  if (!isDungeonActive()) return;
  const st = loadPlayTimeState_();
  st.date = todayStrLocal_();
  st.usedMs = (st.usedMs || 0) + ms;
  savePlayTimeState_(st);
}
function formatRemainClock_(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m + ":" + String(s).padStart(2, "0");
}
function updatePlayTimeHud_() {
  const els = document.querySelectorAll("#playTimeRemain, .play-time-remain, #dungeonSelectPlayTime");
  if (!els.length) return;
  const remain = getPlayRemainMs_();
  const exhausted = remain <= 0 && !(S && S.practice);
  const text = exhausted ? "残り 0:00（本日終了・0:00リセット）" : ("残り " + formatRemainClock_(remain));
  els.forEach(function (el) {
    el.textContent = text;
    el.classList.toggle("is-exhausted", exhausted);
  });
}
let playTimeTickTimer_ = null;
let playTimeLastTs_ = 0;
function flushPlayTimeWallClock_() {
  const now = Date.now();
  const prev = playTimeLastTs_ || now;
  playTimeLastTs_ = now;
  if (!isDungeonActive()) return;
  if (S && S.practice) return;
  let delta = now - prev;
  if (delta < 0) delta = 0;
  // 1ギャップの加算上限＝本日の上限（日付またぎや長時間放置の暴増を抑える）
  const dayCap = playLimitMinutesToday_() * 60 * 1000;
  if (dayCap > 0 && delta > dayCap) delta = dayCap;
  if (delta > 0) accumulatePlayMs_(delta);
  updatePlayTimeHud_();
  if (isPlayTimeExhausted_() && S && S.screen === "explore") {
    const w = winEl();
    if (w && !w.querySelector("#btnSaveQuit")) {
      try { winExploreMenuTimeUp_(); } catch (_) {}
    }
  }
}
function ensurePlayTimeTicker_() {
  if (playTimeTickTimer_) return;
  playTimeLastTs_ = Date.now();
  playTimeTickTimer_ = setInterval(function () {
    flushPlayTimeWallClock_();
  }, 1000);
  // タブ復帰時も、迷宮を開いたままの実時間差分を反映
  if (typeof document !== "undefined" && !document.__dungeonPlayTimeVisBound) {
    document.__dungeonPlayTimeVisBound = true;
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") flushPlayTimeWallClock_();
    });
  }
}

/* ---- 塔ランキング（最深踏破） ---- */
const RANK_LOCAL_KEY_ = "tango-meikyu-rankings-v1";
function loadRankingsLocal_() {
  try { return JSON.parse(localStorage.getItem(RANK_LOCAL_KEY_) || "{}") || {}; } catch (_) { return {}; }
}
function saveRankingsLocal_(all) {
  try { localStorage.setItem(RANK_LOCAL_KEY_, JSON.stringify(all || {})); } catch (_) {}
}
function mergeRankingEntry_(list, entry, limit) {
  const lim = limit || 20;
  const arr = Array.isArray(list) ? list.slice() : [];
  const uid = String(entry.userId || "");
  const filtered = arr.filter(function (r) { return String(r.userId) !== uid; });
  filtered.push({
    userId: uid,
    name: String(entry.name || "プレイヤー"),
    floor: Math.max(0, Math.round(Number(entry.floor) || 0)),
    lv: Math.max(1, Math.round(Number(entry.lv) || 1)),
    at: String(entry.at || new Date().toISOString())
  });
  filtered.sort(function (a, b) {
    if (b.floor !== a.floor) return b.floor - a.floor;
    return String(b.at).localeCompare(String(a.at));
  });
  return filtered.slice(0, lim);
}
/** 塔ランキングの現在1位の踏破階（ローカルキャッシュ。未登録は0） */
function getTowerRankingLeaderFloor_(towerId) {
  if (!towerId) return 0;
  const list = (loadRankingsLocal_()[towerId]) || [];
  let top = 0;
  for (let i = 0; i < list.length; i++) {
    const f = Math.round(Number(list[i] && list[i].floor) || 0);
    if (f > top) top = f;
  }
  return top;
}
/**
 * この踏破階が「全体ランキング1位の記録を更新」するか。
 * （既存1位より深い／まだ1位がいない）
 */
function wouldUpdateRankingFirst_(towerId, clearedFloor) {
  const f = Math.max(0, Math.round(Number(clearedFloor) || 0));
  if (!towerId || f < 1) return false;
  return f > getTowerRankingLeaderFloor_(towerId);
}
function submitTowerRanking_(towerId, floor, lv) {
  if (!towerId || !floor || floor < 1) return Promise.resolve();
  const entry = {
    userId: getDungeonUserId_(),
    name: getDungeonUserName_(),
    floor: floor,
    lv: lv || 1,
    at: new Date().toISOString()
  };
  const localAll = loadRankingsLocal_();
  const prev = localAll[towerId] || [];
  const bestPrev = prev.find(function (r) { return String(r.userId) === entry.userId; });
  if (bestPrev && bestPrev.floor > entry.floor) {
    // 自己ベスト更新なし
  } else {
    localAll[towerId] = mergeRankingEntry_(prev, entry, 20);
    saveRankingsLocal_(localAll);
  }

  const db = (typeof getFirestoreDb === "function") ? getFirestoreDb() : (window.firebaseDb || null);
  if (!db) return Promise.resolve(localAll[towerId] || []);
  const ref = db.collection("system").doc("dungeon_rankings");
  return ref.get().then(function (doc) {
    const data = doc.exists ? (doc.data() || {}) : {};
    const towers = data.towers && typeof data.towers === "object" ? data.towers : {};
    const merged = mergeRankingEntry_(towers[towerId] || localAll[towerId] || [], entry, 20);
    // 自己ベストより浅いならクラウドも更新しない
    const mine = (towers[towerId] || []).find(function (r) { return String(r.userId) === entry.userId; });
    if (mine && mine.floor > entry.floor) return towers[towerId];
    towers[towerId] = merged;
    localAll[towerId] = merged;
    saveRankingsLocal_(localAll);
    return ref.set({
      towers: towers,
      updatedAt: (typeof firebase !== "undefined" && firebase.firestore && firebase.firestore.FieldValue)
        ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
    }, { merge: true }).then(function () { return merged; });
  }).catch(function () {
    return localAll[towerId] || [];
  });
}
function fetchTowerRanking_(towerId) {
  const local = (loadRankingsLocal_()[towerId]) || [];
  const db = (typeof getFirestoreDb === "function") ? getFirestoreDb() : (window.firebaseDb || null);
  if (!db) return Promise.resolve(local);
  return db.collection("system").doc("dungeon_rankings").get().then(function (doc) {
    if (!doc.exists) return local;
    const data = doc.data() || {};
    const list = data.towers && data.towers[towerId] ? data.towers[towerId] : local;
    const all = loadRankingsLocal_();
    all[towerId] = list;
    saveRankingsLocal_(all);
    return list;
  }).catch(function () { return local; });
}
function formatRankAt_(iso) {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso || "");
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return y + "/" + m + "/" + day + " " + hh + ":" + mm;
  } catch (_) { return ""; }
}
function renderRankingHtml_(list) {
  if (!list || !list.length) {
    return '<div class="dungeon-rank-box"><div class="dungeon-rank-title">🏆 最深踏破ランキング</div><p class="dungeon-rank-empty">まだ記録がありません</p></div>';
  }
  const rows = list.slice(0, 10).map(function (r, i) {
    return '<li><span class="rk">' + (i + 1) + '</span><span class="nm">' + escapeHtmlDungeon_(r.name) +
      '</span><span class="fl">地下' + r.floor + '階</span><span class="lv">Lv' + r.lv +
      '</span><span class="at">' + escapeHtmlDungeon_(formatRankAt_(r.at)) + '</span></li>';
  }).join("");
  return '<div class="dungeon-rank-box"><div class="dungeon-rank-title">🏆 最深踏破ランキング</div><ol class="dungeon-rank-list">' + rows + '</ol></div>';
}
function escapeHtmlDungeon_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 学習ポイント集計の初期値（踏破＝階段クリアした階。到達だけでは加算しない） */
function emptyPointStats_() {
  return {
    ok: 0, total: 0, kills: 0,
    ptsQuiz: 0, ptsFloor: 0, ptsBoss: 0, ptsTotal: 0,
    ptsFlushed: 0,
    awardedFloors: {},
    awardedBosses: {}
  };
}
function ensurePointStats_(st) {
  if (!st || typeof st !== "object") return emptyPointStats_();
  if (typeof st.ptsQuiz !== "number") st.ptsQuiz = 0;
  if (typeof st.ptsFloor !== "number") st.ptsFloor = 0;
  if (typeof st.ptsBoss !== "number") st.ptsBoss = 0;
  if (typeof st.ptsTotal !== "number") st.ptsTotal = st.ptsQuiz + st.ptsFloor + st.ptsBoss;
  if (typeof st.ptsFlushed !== "number") st.ptsFlushed = 0;
  if (!st.awardedFloors || typeof st.awardedFloors !== "object") st.awardedFloors = {};
  if (!st.awardedBosses || typeof st.awardedBosses !== "object") st.awardedBosses = {};
  return st;
}
function addDungeonPoints_(kind, amount, meta) {
  if (!S || S.practice) return 0;
  const pts = Math.max(0, Math.round(Number(amount) || 0));
  if (!pts) return 0;
  S.st = ensurePointStats_(S.st);
  if (kind === "quiz") S.st.ptsQuiz += pts;
  else if (kind === "floor") S.st.ptsFloor += pts;
  else if (kind === "boss") S.st.ptsBoss += pts;
  S.st.ptsTotal = S.st.ptsQuiz + S.st.ptsFloor + S.st.ptsBoss;
  if (meta && meta.toast !== false) {
    try { showHudPointsGain_(pts); } catch (_) {}
  }
  return pts;
}
function awardQuizPoints_(diffLv) {
  const L = Math.max(1, Math.min(10, Math.round(Number(diffLv) || S.diff || 1)));
  const mult = Number(CFG.ptQuiz);
  const pts = L * (isFinite(mult) ? mult : 1);
  return addDungeonPoints_("quiz", pts, { toast: pts > 0 });
}
/**
 * 階層踏破の深度倍率。
 * - 最深踏破の記録がまだない（0）→ 常に 1.0倍（「0より深い」で初回から2倍にしない）
 * - 記録と同じ階 → 1.0倍
 * - 1階浅い毎に -20%（下限 0.2）／1階深い毎に +20%（上限 2.0）
 */
function floorClearDepthMult_(floorNum, deepestCleared) {
  const f = Math.max(1, Math.round(Number(floorNum) || 1));
  const deep = Math.max(0, Math.round(Number(deepestCleared) || 0));
  if (deep <= 0) return 1;
  let m = 1 + 0.2 * (f - deep);
  if (m < 0.2) m = 0.2;
  if (m > 2) m = 2;
  return Math.round(m * 100) / 100;
}
function getTowerBestClearedFloor_() {
  if (!REC) return 0;
  const n = normalizeTowerRec_(REC);
  REC.best = n.best;
  REC.bestCleared = n.bestCleared;
  return Math.max(0, n.bestCleared || 0);
}
function noteTowerClearedFloor_(clearedFloor) {
  const f = Math.max(0, Math.round(Number(clearedFloor) || 0));
  if (!REC || f <= 0) return;
  if (typeof REC.bestCleared !== "number") REC.bestCleared = 0;
  if (f > REC.bestCleared) REC.bestCleared = f;
  if (f > (REC.best || 0)) REC.best = f;
}
/**
 * @param {number} floorNum 踏破した階
 * @param {number} [deepestBeforeOpt] この踏破前の最深踏破階（省略時は塔記録）
 * @param {string} [towerIdOpt] ランキング判定用の塔ID
 * @returns {number} 付与ポイント（ランキング1位更新ボーナス込み）
 */
function awardFloorClearPoints_(floorNum, deepestBeforeOpt, towerIdOpt) {
  const f = Math.max(1, Math.min(100, Math.round(Number(floorNum) || 0)));
  if (!f || !S || S.practice) return 0;
  S.st = ensurePointStats_(S.st);
  const key = String(f);
  if (S.st.awardedFloors[key]) return 0;
  S.st.awardedFloors[key] = true;
  const deepestBefore = deepestBeforeOpt != null
    ? Math.max(0, Math.round(Number(deepestBeforeOpt) || 0))
    : getTowerBestClearedFloor_();
  const depthMult = floorClearDepthMult_(f, deepestBefore);
  const baseMult = Number(CFG.ptFloor);
  const basePts = Math.max(0, Math.round(f * (isFinite(baseMult) ? baseMult : 150) * depthMult));
  const tid = towerIdOpt || getActiveRunTowerId_();
  const leaderBefore = getTowerRankingLeaderFloor_(tid);
  const isRankFirstUpdate = wouldUpdateRankingFirst_(tid, f);
  // 全体ランキング1位更新 → 踏破ボーナスにさらに50%上乗せ
  const rankBonusPts = isRankFirstUpdate ? Math.max(0, Math.round(basePts * 0.5)) : 0;
  const pts = basePts + rankBonusPts;
  const gained = addDungeonPoints_("floor", pts, { toast: pts > 0 });
  if (gained > 0 && S.st) {
    S.st.lastFloorDepthMult = depthMult;
    S.st.lastFloorDeepestBefore = deepestBefore;
    S.st.lastFloorBasePts = basePts;
    S.st.lastFloorRankBonusPts = rankBonusPts;
    S.st.lastFloorRankLeaderBefore = leaderBefore;
    S.st.lastFloorRankFirstUpdate = isRankFirstUpdate;
  }
  return gained;
}
function awardBossPoints_(floorNum) {
  const f = Math.max(1, Math.min(100, Math.round(Number(floorNum) || 0)));
  if (!f || f % 10 !== 0 || !S || S.practice) return 0;
  S.st = ensurePointStats_(S.st);
  const key = String(f);
  if (S.st.awardedBosses[key]) return 0;
  S.st.awardedBosses[key] = true;
  const mult = Number(CFG.ptBoss);
  const pts = f * (isFinite(mult) ? mult : 50);
  return addDungeonPoints_("boss", pts, { toast: pts > 0 });
}
function pendingDungeonPoints_() {
  if (!S || !S.st) return 0;
  S.st = ensurePointStats_(S.st);
  return Math.max(0, Math.round(S.st.ptsTotal - (S.st.ptsFlushed || 0)));
}

/** 進行中の清算 Promise（並行呼び出しを1本化） */
let dungeonFlushInFlight_ = null;

function syncDungeonUserPoints_(userId, newTotal) {
  if (typeof newTotal !== "number" || !isFinite(newTotal)) return;
  try {
    const u = JSON.parse(localStorage.getItem("app_kid_user") || "null");
    if (u && String(u.id) === String(userId)) {
      u.points = Math.max(0, Math.round(newTotal));
      if (typeof window.saveAppKidUserToLocal === "function") window.saveAppKidUserToLocal(u);
      else localStorage.setItem("app_kid_user", JSON.stringify(u));
    }
  } catch (_) {}
}

/**
 * 未清算ポイントを口座へ反映。
 * 重要: pending は送信前に ptsFlushed へ即予約し、終了→塔選択→ホームの連続操作でも二重加算しない。
 */
function flushDungeonPointsToAccount_(reason) {
  if (dungeonFlushInFlight_) return dungeonFlushInFlight_;
  if (!S || S.practice) {
    return Promise.resolve({ earnedPoints: 0, skipped: true });
  }
  S.st = ensurePointStats_(S.st);
  const pending = Math.max(0, Math.round(S.st.ptsTotal - (S.st.ptsFlushed || 0)));
  if (!pending) {
    return Promise.resolve({ earnedPoints: 0, skipped: true });
  }
  let user = null;
  try { user = JSON.parse(localStorage.getItem("app_kid_user") || "null"); } catch (_) {}
  if (!user || !user.id) {
    return Promise.resolve({ earnedPoints: 0, skipped: true, reason: "no-user" });
  }

  // ★ 同期的に予約（この時点で pending は 0 になる）
  const earned = pending;
  S.st.ptsFlushed = (S.st.ptsFlushed || 0) + earned;
  if (!S.st._flushRunId) {
    S.st._flushRunId = String(Date.now()) + "_" + Math.floor(Math.random() * 1e6);
  }
  // セーブがある進行中なら、予約済み ptsFlushed をすぐ永続化（再開時の再清算防止）
  try {
    if (S.screen === "explore" || S.screen === "battle") autosave();
  } catch (_) {}

  // 同一ラン・同一清算水位で submitId を安定化（リトライ時の二重セッション防止）
  const submitId = "dungeon_" + (currentTower && currentTower.id ? currentTower.id : "tower") +
    "_" + S.st._flushRunId + "_to" + S.st.ptsFlushed;

  const payload = {
    action: "save_learning_session",
    userId: user.id,
    sessionSubmitId: submitId,
    unitId: "DUNGEON_" + (currentTower && currentTower.id ? currentTower.id : "default"),
    unitSheetName: "単語迷宮:" + (currentTower && currentTower.name ? currentTower.name : "百階"),
    learningCategory: "english",
    challengeType: "dungeon",
    earnedPoints: earned,
    results: [],
    dungeonMeta: {
      reason: reason || "",
      ptsQuiz: S.st.ptsQuiz,
      ptsFloor: S.st.ptsFloor,
      ptsBoss: S.st.ptsBoss,
      ptsTotal: S.st.ptsTotal,
      ptsFlushed: S.st.ptsFlushed,
      cleared: S.cleared,
      floor: S.floor
    }
  };

  const fetcher = (typeof window.gasApiFetchJson === "function")
    ? window.gasApiFetchJson
    : (typeof gasApiFetchJson === "function" ? gasApiFetchJson : null);

  const finishLocalOnly_ = function () {
    const base = Number(user.points) || 0;
    // sessionStore 未経由時のみローカル加算。既に口座へ載っている場合は上書きしないよう再読込して加算
    let latest = base;
    try {
      const u = JSON.parse(localStorage.getItem("app_kid_user") || "null");
      if (u && String(u.id) === String(user.id) && typeof u.points === "number") latest = u.points;
    } catch (_) {}
    // ptsFlushed 予約済み分がまだ口座に無いときだけ加算するマーカー
    const markerKey = "dungeon-flush-applied-" + submitId;
    let already = false;
    try { already = !!localStorage.getItem(markerKey); } catch (_) {}
    if (!already) {
      const newTotal = latest + earned;
      syncDungeonUserPoints_(user.id, newTotal);
      try { localStorage.setItem(markerKey, "1"); } catch (_) {}
      return { earnedPoints: earned, newTotal: newTotal, localOnly: true };
    }
    return { earnedPoints: earned, newTotal: latest, localOnly: true, alreadyApplied: true };
  };

  dungeonFlushInFlight_ = Promise.resolve().then(function () {
    if (!fetcher) return finishLocalOnly_();
    return fetcher(payload).then(function (d) {
      // ptsFlushed は予約済み。口座残高だけ同期する（再加算しない）
      if (d && d.alreadyProcessed) {
        if (typeof d.newTotal === "number") syncDungeonUserPoints_(user.id, d.newTotal);
        try { localStorage.setItem("dungeon-flush-applied-" + submitId, "1"); } catch (_) {}
        return d;
      }
      if (d && typeof d.newTotal === "number") {
        syncDungeonUserPoints_(user.id, d.newTotal);
        try { localStorage.setItem("dungeon-flush-applied-" + submitId, "1"); } catch (_) {}
        return d || { earnedPoints: earned, newTotal: d.newTotal };
      }
      // サーバーが newTotal を返さない場合も、sessionStore 側で既に加算済みの可能性がある
      try { localStorage.setItem("dungeon-flush-applied-" + submitId, "1"); } catch (_) {}
      return d || { earnedPoints: earned };
    }).catch(function (err) {
      console.warn("[dungeon points] flush failed, local fallback", err);
      return finishLocalOnly_();
    });
  }).then(function (res) {
    dungeonFlushInFlight_ = null;
    return res;
  }, function (err) {
    dungeonFlushInFlight_ = null;
    throw err;
  });

  return dungeonFlushInFlight_;
}

const pAtk=L=>CFG.atk0+CFG.atkLv*(L-1);
const pMaxHp=L=>CFG.hp0+CFG.hpLv*(L-1);
const pMaxMp=L=>CFG.mp0+CFG.mpLv*(L-1);
const SK=[["二連切",2,false],["回転切り",1,true],["三連斬",3,false],["竜巻切り",1,true]];
const skills=()=>SK.map((k,i)=>({n:k[0],hits:k[1],all:k[2],lv:CFG["s"+(i+1)+"lv"],mp:CFG["s"+(i+1)+"mp"],pow:CFG["s"+(i+1)+"pow"]/100}));
const firstSkillLv=()=>Math.min(CFG.s1lv,CFG.s2lv,CFG.s3lv,CFG.s4lv);
const expNext=L=>Math.max(1,CFG.exp0+CFG.expLv*(L-1));

const GEAR=["ブロンズ","アイアン","スチール","シルバー","プラチナ","ダークスチール","ミスリル","アダマンタイト","ヒヒイロカネ","オリハルコン"];
const SLOTS=[["helm","ヘルム","⛑️"],["armor","アーマー","👕"],["legs","レギンス","👖"],["gaunt","ガントレット","🧤"],["boots","ブーツ","👢"],["shield","シールド","🛡️"],["sword","ソード","🗡️"]];
const gearVal=(slot,t)=>t<1?0:CFG["g"+t+(slot==="sword"?"s":"d")];
const tierAt=f=>Math.min(10,Math.floor((f-1)/10)+1);
const expAtk=f=>pAtk(f)+gearVal("sword",tierAt(f));
const expDef=f=>6*gearVal("helm",tierAt(f));
const atkNow=()=>pAtk(S.p.lv)+gearVal("sword",S.p.eq.sword);
const defNow=()=>SLOTS.reduce((a,x)=>a+(x[0]==="sword"?0:gearVal(x[0],S.p.eq[x[0]])),0);
const needEquip=()=>SLOTS.some(x=>S.p.eq[x[0]]<S.p.gearMax);
const fullSet=t=>{const o={};SLOTS.forEach(x=>{o[x[0]]=t});return o};
function fillGear(p,cleared){if(!p.eq||!p.gearMax){p.gearMax=Math.min(10,Math.floor((cleared||0)/10)+1);p.eq=fullSet(p.gearMax)}}
const kHits=f=>CFG.K*(1+CFG.depth*(f-1)/99);
const nHits=f=>CFG.N/(1+CFG.depth*(f-1)/99);
const archOf=i=>({hp:CFG["a"+i+"hp"],atk:CFG["a"+i+"atk"],eva:CFG["a"+i+"eva"]});
const MON=[
 [["🦠","スライム"],["🦇","コウモリ"],["🐢","おおガメ"],["👻","ゴースト"]],
 [["🐍","どくヘビ"],["🕷️","おおグモ"],["🐗","あばれイノシシ"],["💀","スケルトン"]],
 [["🦂","おおサソリ"],["🦅","まちょう"],["🗿","ゴーレム"],["🧟","ゾンビ"]],
 [["🐺","ヤミオオカミ"],["🧛","きゅうけつき"],["👹","オーガ"],["🧙","まどうし"]],
 [["👿","アークデーモン"],["😈","インプ"],["🦖","だいきょうりゅう"],["☠️","しにがみ"]]
];
const bandOf=f=>Math.min(4,Math.floor((f-1)/20));
function monStats(f,a,boss){
  const hp=Math.round(expAtk(f)*kHits(f)*a.hp*(boss?CFG.bh:1));
  const atk=Math.round(pMaxHp(f)/nHits(f)*a.atk*(boss?CFG.ba:1)+expDef(f)*CFG.defCoef);
  const exp=Math.round(expNext(f)/CFG.expDiv*a.hp*a.atk*(boss?CFG.bossExp:1));
  return {hp,atk,exp};
}
function makeMon(f,ai,boss){
  const a=boss?{hp:1,atk:1,eva:CFG.bEva}:archOf(ai), s=monStats(f,a,boss), v=boss?["🐉",f+"階の守護竜"]:MON[bandOf(f)][ai];
  return {g:v[0],name:v[1],hp:s.hp,max:s.hp,atk:s.atk,exp:s.exp,eva:a.eva,boss:!!boss};
}

/* ---------- 記録とセーブ（塔ごとに best + 進行中セーブ1件） ---------- */
const LEGACY_KEY = "tango-meikyu-v1";
function loadRec() {
  // 起動直後は currentTower 基準。塔切替時は loadTowerRec で差し替える
  return loadTowerRec(getActiveRunTowerId_());
}
function saveRec() {
  const tid = getActiveRunTowerId_();
  saveTowerRec(REC, tid);
  // 旧グローバルキーへもミラー（後方互換・移行用）
  try {
    if (tid === "default") {
      localStorage.setItem(LEGACY_KEY, JSON.stringify(REC));
    }
  } catch (e) {}
}
function migrateLegacyRecIfNeeded_(towerId) {
  try {
    if (localStorage.getItem("tango-meikyu-rec-migrated")) return;
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (!legacy) {
      localStorage.setItem("tango-meikyu-rec-migrated", "1");
      return;
    }
    // 旧・全体セーブは指定塔（なければはじまりの塔）へ1回だけ移す
    const tid = towerId || "tower_starter";
    const towerKey = getTowerRecKey(tid);
    if (!localStorage.getItem(towerKey)) {
      localStorage.setItem(towerKey, legacy);
    }
    localStorage.setItem("tango-meikyu-rec-migrated", "1");
  } catch (e) {}
}
let REC = (function () {
  const tid = (currentTower && currentTower.id) || "default";
  migrateLegacyRecIfNeeded_(tid);
  return loadTowerRec(tid);
})();
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- どうぐ・クイズの種類 ---------- */
const ITEMS={pot:{ic:"🧪",n:"ポーション"},eth:{ic:"💧",n:"まりょくの水"},wing:{ic:"🧭",n:"導きのコンパス"},gate:{ic:"🌀",n:"さいしんの渦"},neck:{ic:"📿",n:"復活の首飾り"}};
const fillItems=it=>Object.assign({pot:0,eth:0,wing:0,gate:0,neck:0},it);
const loot=()=>{
  if(roll(CFG.dNeck))return "neck";
  const w=[["pot",CFG.dPot],["eth",CFG.dEth],["wing",CFG.dWing],["gate",CFG.dGate]],tot=w.reduce((a,x)=>a+x[1],0);
  let r=Math.random()*tot;for(const x of w){r-=x[1];if(r<0)return x[0]}
  return "pot";
};
const KIND={
  atk:["⚔️","こうげき",L=>"クリティカル率 "+bonus(L)+"%"],
  skill:["🗡️","とくぎ",L=>"1発ごとのクリティカル率 "+bonus(L)+"%"],
  guard:["🛡️","ぼうぎょ",L=>"被ダメージを "+(100-CFG.perLv*L)+"% に"],
  evade:["👟","かいひ",L=>"回避率 "+bonus(L)+"%"],
  heal:["💖","HPかいふく",L=>"最大HPの "+bonus(L)+"% 回復"],
  mp:["💧","MPかいふく",L=>"最大MPの "+bonus(L)+"% 回復"],
  first:["⚡","先制",L=>"先制率 "+bonus(L)+"%"],
  flee:["🏃","にげる",L=>"成功率 "+bonus(L)+"%"]
};

/* ---------- 状態 ---------- */
let S={screen:"title"};
const W=11,H=11,DIRS=[[1,0],[-1,0],[0,1],[0,-1]];

function genFloor(f){
  const cells=new Array(W*H).fill(1);
  let x=1+ri(W-2),y=1+ri(H-2);const sx=x,sy=y;let open=1,guard=0;cells[y*W+x]=0;
  while(open<50&&guard++<8000){
    const d=DIRS[ri(4)],nx=x+d[0],ny=y+d[1];
    if(nx<1||ny<1||nx>W-2||ny>H-2)continue;
    x=nx;y=ny;if(cells[y*W+x]){cells[y*W+x]=0;open++}
  }
  const dist=new Array(W*H).fill(-1);dist[sy*W+sx]=0;const q=[sy*W+sx];let far=sy*W+sx;
  while(q.length){
    const c=q.shift(),cx=c%W,cy=(c-cx)/W;
    for(const d of DIRS){const i=(cy+d[1])*W+cx+d[0];
      if(cells[i]===0&&dist[i]<0){dist[i]=dist[c]+1;q.push(i);if(dist[i]>dist[far])far=i}}
  }
  const free=[];for(let i=0;i<W*H;i++)if(cells[i]===0&&i!==far&&dist[i]>=2)free.push(i);
  shuffle(free);
  const ents={},boss=f%10===0;
  const nm=CFG.monMin+ri(Math.max(0,CFG.monMax-CFG.monMin)+1),nc=CFG.chestMin+(roll(CFG.chest2)?1:0);
  for(let k=0;k<nm&&free.length;k++)ents[free.pop()]={t:"mon",a:ri(4)};
  for(let k=0;k<nc&&free.length;k++)ents[free.pop()]={t:"chest"};
  if(boss)ents[far]={t:"boss"};
  S.map={cells,seen:new Array(W*H).fill(0),px:sx,py:sy,stairs:far,ents};
  reveal();
}
function reveal(){
  const m=S.map;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const x=m.px+dx,y=m.py+dy;if(x>=0&&y>=0&&x<W&&y<H)m.seen[y*W+x]=1;
  }
}
function log(t){S.log.push(t);if(S.log.length>40)S.log.shift();renderLog()}

function newState(f,practice){
  return {screen:"explore",floor:f,practice:!!practice,cleared:practice?f-1:0,diff:(S&&S.diff)||5,
    towerId: (currentTower && currentTower.id) || null,
    depthRefBest:null,
    p:{lv:f,exp:0,hp:pMaxHp(f),mp:pMaxMp(f),gauge:0,gearMax:practice?tierAt(f):1,eq:fullSet(practice?tierAt(f):1),it:{pot:CFG.iPot,eth:CFG.iEth,wing:CFG.iWing,gate:CFG.iGate,neck:CFG.iNeck}},st:emptyPointStats_(),log:[],b:null,map:null};
}
function start(f,practice){
  S=newState(f,practice);
  S.towerId = (currentTower && currentTower.id) || S.towerId;
  // ラン開始時の最深踏破を深度倍率の基準にする（このラン中は固定）
  S.depthRefBest = practice ? 0 : getTowerBestClearedFloor_();
  // 「最初から」は当該塔の進行中セーブを消す（最高記録 best は残す）
  if(!practice){REC.save=null;saveRec()}
  se("game_start");enterFloor("地下 "+f+" 階に おりたった。");
  forceBgmRestart_();
}
function resume(){
  const v=REC.save;
  if(!v){ start(1,false); return; }
  S=newState(v.floor,false);
  S.towerId = (currentTower && currentTower.id) || S.towerId || (v.towerId || null);
  S.cleared=v.cleared;S.diff=v.diff||5;S.p=clone(v.p);S.p.it=fillItems(S.p.it);fillGear(S.p,S.cleared);S.st=ensurePointStats_(clone(v.st)||emptyPointStats_());
  // セーブに基準があればそれを使い、無ければ現在の塔記録（旧セーブ互換）
  S.depthRefBest = (v.depthRefBest != null && isFinite(Number(v.depthRefBest)))
    ? Math.max(0, Math.round(Number(v.depthRefBest) || 0))
    : getTowerBestClearedFloor_();
  se("game_start");enterFloor("地下 "+v.floor+" 階から さいかい。");
  forceBgmRestart_();
}
function enterFloor(msg){
  clampDiffToFloor_();
  genFloor(S.floor);S.screen="explore";S.b=null;log(msg);
  lastBgmSyncedScreen_ = null; // 階入室時は BGM 再同期
  render();curtain("地下 "+S.floor+" 階");
  ensurePlayTimeTicker_();
  ensureAutosaveHeartbeat_();
  bindDungeonEmergencySaveOnce_();
  updatePlayTimeHud_();
  winExplore(S.floor%10===0?"つよい けはいが する…":"どちらへ すすむ？");
  // 同じ探索BGMは巻き戻さず継続（途切れ防止）
  ensureBgmPlaying_();
  try { autosave(); } catch (_) {}
  // クイズ中に保留した向き変更レイアウトを、探索復帰の安全なタイミングで適用
  tryApplyPendingLayoutRefresh_();
}
/** ランキング提出の重複抑制（心拍セーブで Firestore を叩かない） */
let lastRankSubmittedCleared_ = -1;
let lastRankSubmittedTower_ = "";
let lastAutosaveTs_ = 0;
let autosaveHeartbeatTimer_ = null;

function autosave(opts){
  if(!S || S.practice)return;
  if(S.screen!=="explore" && S.screen!=="battle")return;
  const tid = getActiveRunTowerId_();
  if (!tid) return;
  try {
    // currentTower が UI 用に一時切替されても、ラン中の塔IDへ必ず書く
    if (S.floor > (REC.best || 0)) REC.best = S.floor;
    // 最深踏破は階段クリア済み階のみ（到達だけでは更新しない）
    if (S.cleared > 0) noteTowerClearedFloor_(S.cleared);
    // 各塔につき進行中セーブは1件（上書き）
    REC.save = {
      floor: S.floor,
      cleared: S.cleared,
      diff: S.diff,
      towerId: tid,
      depthRefBest: (S.depthRefBest != null ? S.depthRefBest : getTowerBestClearedFloor_()),
      p: clone(S.p),
      st: clone(S.st)
    };
    saveTowerRec(REC, tid);
    lastAutosaveTs_ = Date.now();
  } catch (e) {
    try { console.warn("[dungeon] autosave failed", e); } catch (_) {}
    return;
  }
  // 進行中の最深踏破もランキングに反映（自己ベスト更新時のみ／明示指定時）
  const forceRank = !!(opts && opts.rank);
  if (S.cleared > 0 && tid) {
    if (forceRank || tid !== lastRankSubmittedTower_ || S.cleared > lastRankSubmittedCleared_) {
      lastRankSubmittedTower_ = tid;
      lastRankSubmittedCleared_ = S.cleared;
      try { submitTowerRanking_(tid, S.cleared, S.p && S.p.lv); } catch (_) {}
    }
  }
}

/** 操作不能時の保険：探索／戦闘中は定期的にローカルセーブ＋BGM復帰 */
function ensureAutosaveHeartbeat_() {
  if (autosaveHeartbeatTimer_) return;
  autosaveHeartbeatTimer_ = setInterval(function () {
    try {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (!isDungeonActive()) return;
      if (!S || S.practice) return;
      if (S.screen !== "explore" && S.screen !== "battle") return;
      // BGM が勝手に止まった場合の保険（毎 render の play はしない）
      // ※裏画面・ロック中は絶対に起こさない
      try { ensureBgmPlaying_(); } catch (_b) {}
      // 直近でセーブ済みならスキップ（階段直後など）
      if (Date.now() - lastAutosaveTs_ < 4000) return;
      autosave();
    } catch (_) {}
  }, 8000);
}

/** タブ閉じ・非表示・フリーズ直前の保険セーブ＋BGM停止 */
function bindDungeonEmergencySaveOnce_() {
  if (typeof window === "undefined" || window.__dungeonEmergencySaveBound) return;
  window.__dungeonEmergencySaveBound = true;
  const flushSave = function () {
    try {
      if (!S || S.practice) return;
      if (S.screen !== "explore" && S.screen !== "battle") return;
      autosave();
    } catch (_) {}
  };
  const stopAudioOnLeave = function () {
    // ロック／タスクキル／タブ閉じ：再開禁止を維持して完全停止
    try { stopAllBgm_({ hold: true }); } catch (_) {}
  };
  // タブ閉じ／タスクキル／バックグラウンド化：BGMを残さない
  window.addEventListener("pagehide", function () {
    flushSave();
    stopAudioOnLeave();
  });
  window.addEventListener("beforeunload", function () {
    flushSave();
    stopAudioOnLeave();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      flushSave();
      stopAudioOnLeave();
    } else if (document.visibilityState === "visible") {
      // 前面に戻ったときだけ hold 解除。本編中のみ再開
      try { releaseBgmHold_(); } catch (_) {}
      try { ensureBgmPlaying_(); } catch (_) {}
    }
  });
  // iOS / PWA 向け（バックグラウンド凍結）
  window.addEventListener("freeze", stopAudioOnLeave);
  // 画面オフ・省電力などでページが残っても音を止める
  window.addEventListener("blur", function () {
    try {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        stopAudioOnLeave();
      }
    } catch (_) {}
  });
}

/* ==========================================================================
   🔊 オーディオシステム (SE & BGM) + サウンドテスター機能
   ========================================================================== */
const AUDIO_MANIFEST=[
  {type:"bgm",id:1,name:"探索 BGM",file:"BGM01_Overworld_Bound.mp3"},
  {type:"bgm",id:2,name:"通常戦闘 BGM",file:"BGM02_Steel_Meets_Magic.mp3"},
  {type:"bgm",id:3,name:"守護竜戦 BGM",file:"BGM03_Crown_of_the_Valiant.mp3"},
  {type:"bgm",id:4,name:"百階踏破 BGM",file:"BGM04_Arrival_at_the_Zenith.mp3"},
  {type:"se",id:"attack_hit",name:"攻撃ヒット",file:"se01_attack_hit__sword-slash3.mp3"},
  {type:"se",id:"attack_miss",name:"攻撃ミス",file:"se02_attack_miss__sword-gesture2.mp3"},
  {type:"se",id:"attack_critical",name:"会心の一撃",file:"se03_attack_critical__ax-slash-2.mp3"},
  {type:"se",id:"skill_nirengiri",name:"二連切",file:"se04_skill_nirengiri__sword-slash4.mp3"},
  {type:"se",id:"skill_kaitengiri",name:"回転切り",file:"se05_skill_kaitengiri__sword-gesture1.mp3"},
  {type:"se",id:"skill_sanrenzan",name:"三連斬",file:"se06_skill_sanrenzan__sword-slash5.mp3"},
  {type:"se",id:"skill_tatsumakigiri",name:"竜巻切り",file:"se07_skill_tatsumakigiri__magic-wind1.mp3"},
  {type:"se",id:"special_start",name:"必殺発動",file:"se08_special_start__super-arts-motion1.mp3"},
  {type:"se",id:"special_hit",name:"必殺ヒット",file:"se09_special_hit__sword-slash6.mp3"},
  {type:"se",id:"special_drain",name:"HP吸収",file:"se10_special_drain__magic-drain1.mp3"},
  {type:"se",id:"enemy_hit",name:"被ダメージ",file:"se11_enemy_hit__blow2.mp3"},
  {type:"se",id:"enemy_critical",name:"痛恨被弾",file:"se12_enemy_critical__super-arts-hit1.mp3"},
  {type:"se",id:"guard",name:"ぼうぎょ",file:"se13_guard__shield1.mp3"},
  {type:"se",id:"evade",name:"かいひ",file:"se14_evade__highspeed-movement1.mp3"},
  {type:"se",id:"encounter",name:"敵遭遇",file:"se15_encounter__goblin-cry2.mp3"},
  {type:"se",id:"boss_encounter",name:"守護竜咆哮",file:"se16_boss_encounter__dragon-cry1.mp3"},
  {type:"se",id:"boss_regen",name:"自己再生",file:"se17_boss_regen__magic-drain2.mp3"},
  {type:"se",id:"enemy_down",name:"敵撃破",file:"se18_enemy_down__down1.mp3"},
  {type:"se",id:"boss_down",name:"守護竜撃破",file:"se19_boss_down__trumpet1.mp3"},
  {type:"se",id:"levelup",name:"レベルアップ",file:"se20_levelup__levelup1.mp3"},
  {type:"se",id:"skill_learn",name:"とくぎ習得",file:"se21_skill_learn__decision10.mp3"},
  {type:"se",id:"first_strike",name:"先制攻撃",file:"se22_first_strike__shakin1.mp3"},
  {type:"se",id:"flee",name:"にげる",file:"se23_flee__flee1.mp3"},
  {type:"se",id:"heal_hp",name:"HP回復",file:"se24_heal_hp__magic-cure2.mp3"},
  {type:"se",id:"heal_mp",name:"MP回復",file:"se25_heal_mp__gauge-recovery2.mp3"},
  {type:"se",id:"revive",name:"首飾り復活",file:"se26_revive__magic-cure4.mp3"},
  {type:"se",id:"chest",name:"宝箱",file:"se27_chest__treasure-chest1.mp3"},
  {type:"se",id:"equip",name:"そうび変更",file:"se28_equip__decision14.mp3"},
  {type:"se",id:"gear_get",name:"新装備入手",file:"se29_gear_get__item-get2.mp3"},
  {type:"se",id:"stairs",name:"階段移動",file:"se30_stairs__sceneswitch2.mp3"},
  {type:"se",id:"warp",name:"ワープ",file:"se31_warp__magic-worp1.mp3"},
  {type:"se",id:"quiz_correct",name:"クイズ正解",file:"se32_quiz_correct__correct2.mp3"},
  {type:"se",id:"quiz_wrong",name:"クイズ不正解",file:"se33_quiz_wrong__incorrect1.mp3"},
  {type:"se",id:"quiz_hurry",name:"制限時間警告",file:"se34_quiz_hurry__warning1.mp3"},
  {type:"se",id:"speed_bonus",name:"速度ボーナス",file:"se35_speed_bonus__kira2.mp3"},
  {type:"se",id:"select",name:"カーソル移動",file:"se36_select__cursor5.mp3"},
  {type:"se",id:"decide",name:"決定",file:"se37_decide__decision23.mp3"},
  {type:"se",id:"cancel",name:"キャンセル",file:"se38_cancel__cancel8.mp3"},
  {type:"se",id:"disabled",name:"壁/不可",file:"se39_disabled__beep1.mp3"},
  {type:"se",id:"menu_open",name:"メニュー開く",file:"se40_menu_open__menu4.mp3"},
  {type:"se",id:"game_start",name:"ゲーム開始",file:"se41_game_start__decision18.mp3"},
  {type:"se",id:"game_over",name:"ゲームオーバー",file:"se42_game_over__curse-melody1.mp3"},
  {type:"se",id:"game_clear",name:"百階踏破ファンファーレ",file:"se43_game_clear__jajean1.mp3"},
  {type:"se",id:"new_record",name:"新記録達成",file:"se44_new_record__decision37.mp3"}
];

const SE={}, SE_TOTAL=44;
const BGM={}, BGM_TOTAL=4;
let seOn=true, bgmOn=true;
let seVol=0.7, bgmVol=0.35;
let bgmCur=0;
/** ブラウザが play() を拒否したまま無音で固まらないよう、次の操作で必ず再試行する */
let bgmPlayBlocked_ = false;
/** stopAllBgm_ 中／直後に自動再開しないためのガード */
let bgmStopping_ = false;
/** ロック・タブ非表示・アプリ終了中は play を一切許可しない（前面復帰まで維持） */
let bgmHeldByLeave_ = false;
let bgmStoppingTimer_ = null;

function isBgmForegroundOk_() {
  try {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return false;
  } catch (_v) {}
  if (bgmHeldByLeave_ || bgmStopping_) return false;
  return true;
}

/** ロック画面のメディアスライダーに乗らないよう Media Session を空にする */
function clearBgmMediaSession_() {
  try {
    if (!navigator.mediaSession) return;
    navigator.mediaSession.playbackState = "none";
    try { navigator.mediaSession.metadata = null; } catch (_m) {}
  } catch (_e) {}
}

function bindBgmMediaSessionOnce_() {
  if (typeof navigator === "undefined" || !navigator.mediaSession) return;
  if (window.__dungeonBgmMediaSessionBound) return;
  window.__dungeonBgmMediaSessionBound = true;
  const stopFromOs_ = function () {
    try { stopAllBgm_({ hold: true }); } catch (_s) {}
    clearBgmMediaSession_();
  };
  try {
    // ロック画面の一時停止／停止は「止めたまま」。自動再開しない
    navigator.mediaSession.setActionHandler("pause", stopFromOs_);
    navigator.mediaSession.setActionHandler("stop", stopFromOs_);
    navigator.mediaSession.setActionHandler("play", function () {
      // 裏・ロックからの再生要求は拒否。アプリ前面かつ本編中だけ
      if (!isBgmForegroundOk_() || !isDungeonActive()) {
        clearBgmMediaSession_();
        return;
      }
      if (!S || (S.screen !== "explore" && S.screen !== "battle")) {
        clearBgmMediaSession_();
        return;
      }
      try { ensureBgmPlaying_(); } catch (_p) {}
    });
  } catch (_h) {}
}

function releaseBgmHold_() {
  bgmHeldByLeave_ = false;
  bgmStopping_ = false;
  if (bgmStoppingTimer_) {
    try { clearTimeout(bgmStoppingTimer_); } catch (_t) {}
    bgmStoppingTimer_ = null;
  }
}

try{
  const v=JSON.parse(localStorage.getItem("tango-meikyu-se")||"null");
  if(v){
    if(typeof v.on==="boolean")seOn=v.on;
    if(typeof v.bgm==="boolean")bgmOn=v.bgm;
    if(typeof v.seVol==="number")seVol=v.seVol;
    if(typeof v.bgmVol==="number")bgmVol=v.bgmVol;
  }
}catch(e){}

function saveSnd(){
  try{localStorage.setItem("tango-meikyu-se",JSON.stringify({on:seOn,bgm:bgmOn,seVol,bgmVol}))}catch(e){}
}

function bgmWant(){
  // 全滅・踏破クリア後はBGM停止（ファンファーレ等は SE で鳴らす）
  if(S.screen==="over" || S.screen==="clear" || S.screen==="retire" || S.screen==="title") return 0;
  if(S.screen==="explore")return 1;
  if(S.screen==="battle")return S.b&&S.b.m.boss?3:2;
  return 0;
}

/** 常駐させる BGM（探索曲）。それ以外は停止時にバッファを解放する */
const BGM_KEEP_LOADED_ID_ = 1;

function bgmRememberSrc_(aud) {
  if (!aud || aud._bgmSrc) return;
  const src = aud.getAttribute("src") || aud.currentSrc || aud.src || "";
  if (src) aud._bgmSrc = src;
}

/** 解放済みの要素へ src を戻す（play 直前に呼ぶ） */
function bgmRestoreSrc_(aud) {
  if (!aud || !aud._bgmReleased) return;
  aud._bgmReleased = false;
  if (aud._bgmSrc) {
    try { aud.src = aud._bgmSrc; } catch (_s) {}
  }
}

/**
 * 停止した BGM のデコード済みデータを捨てる。
 * preload を none に戻すだけでは読み込み済みバッファは残るため、src を外して load() する。
 */
function bgmReleaseBuffer_(aud) {
  if (!aud || aud._bgmReleased) return;
  if (aud._bgmId === BGM_KEEP_LOADED_ID_) return;
  bgmRememberSrc_(aud);
  if (!aud._bgmSrc) return;
  aud._bgmReleased = true;
  try { aud.pause(); } catch (_p) {}
  try { aud.preload = "none"; } catch (_pr) {}
  try { aud.removeAttribute("src"); aud.load(); } catch (_l) {}
}

/**
 * すべてのBGMを即停止（ラン終了・塔選択・ホーム復帰・タブ閉じ時）
 * opts.hold: ロック／非表示中。前面復帰まで play を禁止し続ける
 */
function stopAllBgm_(opts){
  const hold = !!(opts && opts.hold);
  bgmStopping_ = true;
  if (hold) bgmHeldByLeave_ = true;
  bgmCur = 0;
  if (bgmStoppingTimer_) {
    try { clearTimeout(bgmStoppingTimer_); } catch (_t) {}
    bgmStoppingTimer_ = null;
  }
  try{
    Object.keys(BGM).forEach(function(k){
      const a = BGM[k];
      if(!a) return;
      try{
        a.pause();
        if (!a._bgmReleased) a.currentTime = 0;
      }catch(e){}
      bgmReleaseBuffer_(a);
    });
  }catch(e){}
  bgmPlayBlocked_ = false;
  clearBgmMediaSession_();
  // hold 中は解除しない（visibility visible で releaseBgmHold_）
  if (!hold) {
    bgmStoppingTimer_ = setTimeout(function () {
      bgmStoppingTimer_ = null;
      if (!bgmHeldByLeave_) bgmStopping_ = false;
    }, 400);
  }
}

/** play() の成否を追跡。拒否されたら次のユーザー操作で必ずやり直す */
function playBgmEl_(aud) {
  if (!aud) return;
  if (!isBgmForegroundOk_()) return;
  try {
    bindBgmMediaSessionOnce_();
    bgmRestoreSrc_(aud);
    // 再生する1曲だけ auto。止めたら bgmReleaseBuffer_ で none に戻して解放する
    if (aud.preload !== "auto") aud.preload = "auto";
    aud.muted = false;
    aud.volume = bgmVol;
    const pr = aud.play();
    if (pr && typeof pr.then === "function") {
      pr.then(function () {
        if (!isBgmForegroundOk_()) {
          // play 完了時すでに裏なら即止める（レース対策）
          try { aud.pause(); aud.currentTime = 0; } catch (_p) {}
          clearBgmMediaSession_();
          return;
        }
        bgmPlayBlocked_ = false;
        try {
          if (navigator.mediaSession) navigator.mediaSession.playbackState = "playing";
        } catch (_ms) {}
      }).catch(function () {
        bgmPlayBlocked_ = true;
        if (bgmCur && BGM[bgmCur] === aud) bgmCur = 0;
        clearBgmMediaSession_();
      });
    }
  } catch (_e) {
    bgmPlayBlocked_ = true;
    bgmCur = 0;
  }
}

/**
 * 再生中の BGM を止めずに維持／一時停止中なら同じ位置から再開する。
 * （操作のたびに巻き戻さない）
 */
function ensureBgmPlaying_(){
  if (!isBgmForegroundOk_()) return;
  if (!bgmOn) return;
  // 塔選択・ホームなど本編外では絶対に鳴らさない
  if (!isDungeonActive()) return;
  if (!S || (S.screen !== "explore" && S.screen !== "battle")) return;
  const want = bgmWant();
  if (!want) return;
  const a = BGM[want];
  if (!a) {
    bgmUpdate();
    return;
  }
  if (bgmPlayBlocked_ || bgmCur !== want || a.paused) {
    bgmCur = 0;
    bgmUpdate();
    return;
  }
  try {
    setupBgmElement(a, want);
    a.volume = bgmVol;
  } catch (e) {}
}

/**
 * 再入室・再開時に BGM を先頭から強制再生
 * （塔選択から入室した直後など、明示的に始め直すときだけ使う）
 * 音声がまだ無い／自動再生が拒否された場合は bgmCur を 0 のまま残し、
 * 次の操作・ロード完了で ensureBgmPlaying_ / bgmUpdate が再試行できるようにする。
 */
function forceBgmRestart_(){
  if (!isBgmForegroundOk_()) return;
  if (!bgmOn) return;
  if (!isDungeonActive()) return;
  if (!S || (S.screen !== "explore" && S.screen !== "battle")) return;
  const want = bgmWant();
  if (!want) {
    stopAllBgm_();
    return;
  }
  const a = BGM[want];
  if (!a) {
    // ファイル未登録のまま bgmCur を進めると、以後「再生中」扱いで無音のまま固まる
    bgmCur = 0;
    return;
  }
  // 同じ曲でも先頭から再開
  try {
    if (bgmCur && BGM[bgmCur] && BGM[bgmCur] !== a) {
      try { BGM[bgmCur].pause(); BGM[bgmCur].currentTime = 0; } catch (_p) {}
      bgmReleaseBuffer_(BGM[bgmCur]);
    }
    setupBgmElement(a, want);
    bgmRestoreSrc_(a);
    try { a.currentTime = 0; } catch (_ct) {}
    a.volume = bgmVol;
    bgmCur = want;
    playBgmEl_(a);
  } catch (e) {
    bgmCur = 0;
    bgmPlayBlocked_ = true;
  }
}

function setupBgmElement(aud, id){
  if(!aud) return;
  aud._bgmId = id;
  bgmRememberSrc_(aud);
  aud.loop = true;
  aud.volume = bgmVol;
  try { bindBgmMediaSessionOnce_(); } catch (_b) {}

  // ended イベントでも確実にループ再開（ブラウザのloop属性停止対策）
  // ※ pause での自動再開はしない（ロック画面の一時停止を即再生し直す原因だった）
  if(!aud._hasBgmLoopHook){
    aud._hasBgmLoopHook = true;
    aud.addEventListener("ended", function () {
      if (!isBgmForegroundOk_()) return;
      if (!bgmOn || bgmCur !== id) return;
      if (!isDungeonActive()) return;
      if (!S || (S.screen !== "explore" && S.screen !== "battle")) return;
      try { aud.currentTime = 0; } catch (_ct) {}
      playBgmEl_(aud);
    });
  }
}

function bgmUpdate(){
  if (!isBgmForegroundOk_()) return;
  if(!bgmOn){
    if(bgmCur && BGM[bgmCur]){
      try { BGM[bgmCur].pause(); } catch(e){}
      bgmReleaseBuffer_(BGM[bgmCur]);
    }
    bgmCur = 0;
    clearBgmMediaSession_();
    return;
  }
  if (!isDungeonActive() || !S || (S.screen !== "explore" && S.screen !== "battle")) {
    // 本編外への描画更新では再生を起こさない（停止は呼び出し側の stopAllBgm_）
    return;
  }

  const k = bgmWant();
  const a = BGM[k];

  // 違うBGMに切り替わっていない場合（同じBGM）:
  // 曲を巻き戻さず、ずっとループ再生を維持する
  if(k === bgmCur && !bgmPlayBlocked_){
    if(a){
      setupBgmElement(a, k);
      if(a.paused) playBgmEl_(a);
    }
    return;
  }

  // ===== 違うBGMに切り替わる場合 =====
  // 1. 直前の古いBGMを停止して先頭リセット
  if(bgmCur && BGM[bgmCur]){
    try {
      BGM[bgmCur].pause();
      BGM[bgmCur].currentTime = 0;
    } catch(e){}
    bgmReleaseBuffer_(BGM[bgmCur]);
  }

  // 2. 新しいBGMを先頭からループ再生開始
  // 要素がまだ無いときは bgmCur を進めない（未ロードなのに「再生済み」になって無音固定になる）
  if(!a){
    bgmCur = 0;
    return;
  }
  bgmCur = k;

  setupBgmElement(a, k);
  try { a.currentTime = 0; } catch (_ct) {}
  a.volume = bgmVol;
  playBgmEl_(a);
}

/** SE プール（重ね再生用）。毎回 new Audio するとメディア資源が枯渇してフリーズする */
const SE_POOL_ = Object.create(null);
const SE_POOL_MAX_ = 2;
const SE_LAST_TS_ = Object.create(null);
/** 連打されやすい SE の最短間隔（ms） */
const SE_MIN_GAP_MS_ = {
  select: 45,
  disabled: 90,
  decide: 80,
  cancel: 80,
  menu_open: 120
};

function se(k, delay) {
  if (!seOn) return;
  const a = SE[k];
  if (!a) return;
  const go = function () {
    try {
      const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      const gap = SE_MIN_GAP_MS_[k] || 0;
      if (gap && SE_LAST_TS_[k] && (now - SE_LAST_TS_[k]) < gap) return;
      SE_LAST_TS_[k] = now;

      // 再生中でなければ本体を再利用
      if (a.paused || a.ended || a.currentTime < 0.02) {
        try { a.pause(); } catch (_p) {}
        try { a.currentTime = 0; } catch (_c) {}
        a.volume = seVol;
        const pr = a.play();
        if (pr && typeof pr.catch === "function") pr.catch(function () {});
        return;
      }

      // 重ね再生は固定サイズのプールのみ（無制限 new Audio 禁止）
      let pool = SE_POOL_[k];
      if (!pool) {
        pool = [];
        SE_POOL_[k] = pool;
      }
      let cl = null;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].paused || pool[i].ended) {
          cl = pool[i];
          break;
        }
      }
      if (!cl) {
        if (pool.length >= SE_POOL_MAX_) {
          cl = pool[0];
          try { cl.pause(); } catch (_p2) {}
        } else {
          try {
            cl = a.cloneNode ? a.cloneNode(true) : new Audio(a.currentSrc || a.src);
          } catch (_n) {
            // clone 失敗時は本体を先頭から鳴らし直す（落ちない方を優先）
            try { a.pause(); a.currentTime = 0; } catch (_r) {}
            a.volume = seVol;
            const pr2 = a.play();
            if (pr2 && typeof pr2.catch === "function") pr2.catch(function () {});
            return;
          }
          cl.preload = "auto";
          pool.push(cl);
        }
      }
      try { cl.currentTime = 0; } catch (_c2) {}
      cl.volume = seVol;
      const pr3 = cl.play();
      if (pr3 && typeof pr3.catch === "function") pr3.catch(function () {});
    } catch (e) {}
  };
  if (delay) setTimeout(go, delay);
  else go();
}

function seLoadFromFiles(files){
  let n=0;
  for(const f of files){
    const bm=/^bgm0*(\d+)[_\-. ]/i.exec(f.name);
    if(bm&&/\.(mp3|m4a|ogg|wav|aac)$/i.test(f.name)){
      const k=+bm[1];
      if(BGM[k]){BGM[k].pause();URL.revokeObjectURL(BGM[k].src);if(bgmCur===k)bgmCur=0}
      const b=new Audio(URL.createObjectURL(f));
      setupBgmElement(b, k);
      BGM[k]=b; n++; continue;
    }
    const m=/^se\d{2}_([a-z_]+?)__.*\.mp3$/i.exec(f.name);
    if(!m)continue;
    const k=m[1].toLowerCase();
    if(SE[k])URL.revokeObjectURL(SE[k].src);
    const a=new Audio(URL.createObjectURL(f));
    a.preload="auto"; SE[k]=a; n++;
  }
  updateSoundUI();
  return n;
}

/** Firebase Storage → IndexedDB 経由で SE/BGM を読み込む（失敗時は相対パス SE/ にフォールバック） */
let audioLoadPromise_ = null;
function registerDungeonAudio_(item, aud) {
  if (!item || !aud) return;
  if (item.type === "bgm") {
    const prev = BGM[item.id];
    const keepPlaying = !!(prev && bgmCur === item.id && !prev.paused && bgmOn);
    let keepTime = 0;
    if (keepPlaying) {
      try { keepTime = prev.currentTime || 0; } catch (_) { keepTime = 0; }
      try { prev.pause(); } catch (_) {}
    }
    setupBgmElement(aud, item.id);
    BGM[item.id] = aud;
    if (keepPlaying) {
      try {
        aud.volume = bgmVol;
        if (keepTime > 0 && isFinite(keepTime)) aud.currentTime = keepTime;
        playBgmEl_(aud);
      } catch (_) {}
    } else if (bgmOn && bgmWant() === item.id && (bgmCur === 0 || bgmCur === item.id)) {
      // 入室時点でファイルが無く force が空振りしたあとでも、ロード完了で鳴らす
      bgmCur = 0;
      bgmUpdate();
    }
  } else {
    aud.volume = seVol;
    SE[item.id] = aud;
  }
}

function autoLoadRelativeAudio() {
  return loadDungeonAudioFromCache_();
}

/** Hosting の /SE/ を直接再生する（IndexedDB 全件完了を待たない） */
function attachHostingAudioNow_() {
  AUDIO_MANIFEST.forEach(function (item) {
    // すでに再生できている要素は差し替えない
    if (item.type === "bgm" && BGM[item.id] && BGM[item.id].readyState >= 2) return;
    if (item.type !== "bgm" && SE[item.id] && SE[item.id].readyState >= 2) return;
    const path = "SE/" + item.file;
    const aud = new Audio(path);
    // BGM は探索曲だけ先読み。他は再生時に読み込む（4曲同時にデコード領域を確保しない）
    aud.preload = item.type === "bgm" ? (item.id === 1 ? "auto" : "none") : "metadata";
    registerDungeonAudio_(item, aud);
    const kick = function () {
      try { registerDungeonAudio_(item, aud); } catch (_k) {}
      updateSoundUI();
    };
    aud.addEventListener("loadeddata", kick, { once: true });
    aud.addEventListener("canplay", kick, { once: true });
    aud.addEventListener("error", function () {
      try { console.warn("[dungeon audio] hosting load failed", path); } catch (_e) {}
      updateSoundUI();
    }, { once: true });
  });
  updateSoundUI();
  try {
    if (bgmOn && bgmWant()) {
      bgmCur = 0;
      bgmUpdate();
    }
  } catch (_b) {}
}

function loadDungeonAudioFromCache_() {
  if (audioLoadPromise_) return audioLoadPromise_;
  const statEl = $("#mSoundStatus");

  // 再生は Hosting 直リンク（HTTP キャッシュ）のみ。
  // 以前は IndexedDB 全件を Object URL 化していたが、再生に使われず全音声（BGM 約16MB 含む）を
  // メモリに常駐させ、モバイルでタブがメモリ不足で落ちる（再読み込みでホームに戻る）原因になっていた。
  attachHostingAudioNow_();
  if (statEl) statEl.textContent = "読み込み状態: 音声を再生準備中…";
  audioLoadPromise_ = Promise.resolve({ ok: 0, fail: 0, mode: "hosting" });
  return audioLoadPromise_;
}

function updateSoundUI(){
  const nSE = Object.keys(SE).length;
  const nBGM = Object.keys(BGM).length;
  const stText = (nSE || nBGM)
    ? `効果音 ${nSE}/${SE_TOTAL} ・ BGM ${nBGM}/${BGM_TOTAL}（Firebase→IndexedDB）`
    : `音未読み込み（Firebase取得中、またはフォルダ選択で読込）`;
  
  const statEl = $("#mSoundStatus");
  if(statEl) statEl.textContent = "読み込み状態: " + stText;

  const seMuteBtn = $("#mSeMute");
  const bgmMuteBtn = $("#mBgmMute");
  if(seMuteBtn){
    seMuteBtn.className = "sound-toggle-btn " + (seOn?"on":"off");
    $("#mSeMuteTxt").textContent = seOn?"ON 🔊":"OFF 🔇";
  }
  if(bgmMuteBtn){
    bgmMuteBtn.className = "sound-toggle-btn " + (bgmOn?"on":"off");
    $("#mBgmMuteTxt").textContent = bgmOn?"ON 🎵":"OFF 🚫";
  }
}

const SKEY={"二連切":"skill_nirengiri","回転切り":"skill_kaitengiri","三連斬":"skill_sanrenzan","竜巻切り":"skill_tatsumakigiri"};

/* ---------- エフェクト ---------- */
function pulse(cls,ms){
  const wrap=$(".stagewrap"); if(!wrap)return;
  wrap.classList.remove(cls); void wrap.offsetWidth; wrap.classList.add(cls);
  setTimeout(()=>wrap.classList.remove(cls),ms||600);
}
function pop(text,cls,delay,me){
  setTimeout(()=>{
    const fxEl=$("#fx"); if(!fxEl)return;
    const e=document.createElement("div"); e.className="pop "+(cls||""); e.textContent=text;
    e.style.left=(me?50:30+Math.random()*40)+"%"; e.style.top=(me?78:34+Math.random()*14)+"%";
    fxEl.appendChild(e); setTimeout(()=>e.remove(),1150);
  },delay||0);
}
function gl(cls){
  const g=$("#glyph"); if(!g)return;
  g.classList.remove("hit","crit","dodge","lunge","appear","regen"); void g.offsetWidth; g.classList.add(cls);
}
function curtain(text){
  const fxEl=$("#fx"); if(!fxEl)return;
  const e=document.createElement("div"); e.className="curtain"; e.textContent=text;
  fxEl.appendChild(e); setTimeout(()=>e.remove(),1150);
}

/* ---------- 描画 ---------- */
/** 直前に BGM を合わせた画面（毎 render で play() しない） */
let lastBgmSyncedScreen_ = null;

function render(){
  renderStage();
  renderHUD();
  renderStatus();
  renderLog();
  // 画面種が変わったときだけ BGM 切替。毎移動で play() すると負荷・無音化の原因になる
  if (S && S.screen !== lastBgmSyncedScreen_) {
    lastBgmSyncedScreen_ = S.screen;
    try { bgmUpdate(); } catch (_) {}
  }
  const bEl=$("#best"); if(bEl) bEl.textContent=REC.best?"地下 "+REC.best+" 階":"—";
}

function mini(c,v,mx,l){
  return '<span class="mini"><em>'+l+' '+v+'</em><span class="bar '+c+'"><i style="width:'+(Math.max(0,Math.min(100,100*v/Math.max(1,mx))))+'%"></i></span></span>';
}

function getAppKidPointsBase_() {
  try {
    const u = JSON.parse(localStorage.getItem("app_kid_user") || "null");
    if (u && typeof u.points === "number") return Math.max(0, Math.round(u.points));
  } catch (_) {}
  return 0;
}
/** HUD表示用：口座保有pt + まだ未反映の迷宮獲得分 */
function getDisplayedAppPoints_() {
  return getAppKidPointsBase_() + pendingDungeonPoints_();
}

function showHudPointsGain_(amount) {
  const pts = Math.max(0, Math.round(Number(amount) || 0));
  if (!pts) return;
  renderHUD();
  const hudEl = $("#hudBar");
  const ptsWrap = hudEl && hudEl.querySelector(".mini-apppts");
  const ptsNum = hudEl && hudEl.querySelector("#hudAppPtsNum");
  if (ptsNum) {
    ptsNum.classList.remove("hud-pts-bump");
    void ptsNum.offsetWidth;
    ptsNum.classList.add("hud-pts-bump");
    setTimeout(function () { ptsNum.classList.remove("hud-pts-bump"); }, 900);
  }
  if (ptsWrap) {
    ptsWrap.classList.remove("hud-pts-flash");
    void ptsWrap.offsetWidth;
    ptsWrap.classList.add("hud-pts-flash");
    setTimeout(function () { ptsWrap.classList.remove("hud-pts-flash"); }, 900);
  }
  // HUD上に大げさな "+50" フロート
  const host = ptsWrap || hudEl;
  if (host) {
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const floater = document.createElement("div");
    floater.className = "hud-pts-float";
    floater.textContent = "+" + pts;
    host.appendChild(floater);
    setTimeout(function () { try { floater.remove(); } catch (_) {} }, 1600);
  }
  // ステージ中央にも大きめに重ね表示
  try {
    pop("+" + pts + "pt", "pts", 0, true);
    pulse("fx-pts", 700);
  } catch (_) {}
}

function showHudExpGain_(amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  if (!n) return;
  renderHUD();
  const xpWrap = $("#hudBar") && $("#hudBar").querySelector(".mini-xp");
  if (xpWrap) {
    xpWrap.classList.remove("hud-xp-flash");
    void xpWrap.offsetWidth;
    xpWrap.classList.add("hud-xp-flash");
    setTimeout(function () { xpWrap.classList.remove("hud-xp-flash"); }, 800);
    if (getComputedStyle(xpWrap).position === "static") xpWrap.style.position = "relative";
    const floater = document.createElement("div");
    floater.className = "hud-xp-float";
    floater.textContent = "+" + n + " EXP";
    xpWrap.appendChild(floater);
    setTimeout(function () { try { floater.remove(); } catch (_) {} }, 1400);
  }
}

function renderHUD(){
  const hudEl = $("#hudBar");
  if(!hudEl) return;
  if(!S.p){
    hudEl.innerHTML = '<span class="fl">単語迷宮 百階</span><span style="color:var(--muted)">ぼうけんを はじめよう</span>';
    return;
  }
  const p = S.p;
  const need = Math.max(1, expNext(p.lv));
  const have = Math.max(0, Number(p.exp) || 0);
  const remain = Math.max(0, need - have);
  const appPts = getDisplayedAppPoints_();
  hudEl.innerHTML =
    '<span class="fl">地下 ' + S.floor + ' 階' + (S.floor % 10 === 0 ? " 🐉" : "") + '</span>' +
    '<span>Lv' + p.lv + (S.practice ? "・練習" : "") + '</span>' +
    mini("hp", p.hp, pMaxHp(p.lv), "HP") +
    mini("mp", p.mp, pMaxMp(p.lv), "MP") +
    mini("sp", p.gauge, 100, "必殺") +
    '<span class="mini mini-xp"><em>次Lvまで ' + remain + '</em><span class="bar xp"><i style="width:' +
      (Math.max(0, Math.min(100, 100 * have / need))) + '%"></i></span></span>' +
    '<span class="mini mini-apppts"><em>Pt <b id="hudAppPtsNum">' + appPts + '</b></em>' +
      '<span class="bar pts"><i style="width:100%"></i></span></span>';
}

function renderStage(){
  const stage=$("#stage"); if(!stage) return;
  if(S.screen==="title" || S.screen==="tower_select"){
    stage.innerHTML='<div class="result"><div class="big">百階</div><p>正解の むずかしさと速さが、そのまま力になる。</p><p style="color:var(--muted)">地下100階まで、どこまで もぐれるか。</p></div>';
    return;
  }
  if(S.screen==="over"||S.screen==="clear"||S.screen==="retire"){
    const r=S.result;
    const ptsLine = r.practice ? '' :
      ('<p style="margin-top:6px;">獲得ポイント <b style="color:var(--gold)">' + (r.ptsAwarded != null ? r.ptsAwarded : (r.ptsTotal || 0)) + ' pt</b>' +
        '<br><span style="font-size:12px;color:var(--muted)">正解 ' + (r.ptsQuiz || 0) +
        ' ／ 踏破 ' + (r.ptsFloor || 0) +
        ' ／ 守護竜 ' + (r.ptsBoss || 0) + '</span></p>');
    const bigLabel = S.screen==="clear" ? "踏破" : (S.screen==="retire" ? "冒険終了" : "全滅");
    stage.innerHTML='<div class="result"><div class="big">'+bigLabel+'</div>'+
      '<p>到達 地下 '+r.floor+' 階 ／ 最終踏破 地下 '+(r.cleared != null ? r.cleared : 0)+' 階 ／ Lv '+r.lv+'</p>'+
      '<p>正答率 '+r.acc+'%（'+r.ok+' / '+r.total+'）・たおした数 '+r.kills+'</p>'+
      ptsLine+
      (r.isNew?'<p class="new">★ きろく こうしん！ ★</p>':'')+
      (r.practice?'<p style="color:var(--muted)">練習のため記録・ポイントなし</p>':'')+
      (S.screen==="retire"?'<p style="color:var(--muted);font-size:12px;">自分の判断で切り上げました。セーブは消えています。</p>':'')+
      '</div>';
    return;
  }
  if(S.screen==="battle"){
    if(!S.b || !S.b.m){ stage.innerHTML=""; return; }
    const m=S.b.m;
    stage.innerHTML='<div class="scene"><div class="glyph'+(m.boss?" boss":"")+'" id="glyph">'+m.g+'</div><div class="mname">'+m.name+'</div><div class="bar"><i style="width:'+(100*m.hp/m.max)+'%"></i></div><div style="color:var(--muted);font-size:12px;font-family:var(--game)">HP '+m.hp+' / '+m.max+'　こうげき '+m.atk+'</div></div>';
    return;
  }
  const m=S.map;
  if(!m || !m.cells || !m.seen){
    // マップ未生成（塔選択直後の applyLayout など）で落とさない
    stage.innerHTML="";
    return;
  }
  let h='<div class="map">';
  for(let i=0;i<W*H;i++){
    const x=i%W, y=(i-x)/W;
    let cls="c", g="";
    if(!m.seen[i]) cls+=" u";
    else if(m.cells[i]===0){
      cls+=" f"; const e=m.ents[i];
      if(x===m.px&&y===m.py){ cls+=" me"; g="🤺"; }
      else if(e){
        if(e.t==="mon"){ cls+=" mon"; g=MON[bandOf(S.floor)][e.a][0]; }
        else if(e.t==="boss"){ cls+=" boss"; g="🐉"; }
        else{ cls+=" chest"; g="🎁"; }
      }
      else if(i===m.stairs){ cls+=" st"; g="🪜"; }
      if(Math.abs(x-m.px)+Math.abs(y-m.py)===1) cls+=" adj";
    }
    h+='<div class="'+cls+'" data-i="'+i+'">'+g+'</div>';
  }
  stage.innerHTML=h+'</div>';
}

function renderStatus(){
  const el=$("#mStatGrid"); if(!el) return;
  if(!S.p){
    el.innerHTML='<div class="stat-item"><span>状態</span><span>ゲーム未開始</span></div>';
    return;
  }
  const p=S.p, mxHp=pMaxHp(p.lv), mxMp=pMaxMp(p.lv), it=p.it;
  el.innerHTML=`
    <div class="stat-item"><span>レベル</span><span>Lv ${p.lv}</span></div>
    <div class="stat-item"><span>HP</span><span>${p.hp} / ${mxHp}</span></div>
    <div class="stat-item"><span>MP</span><span>${p.mp} / ${mxMp}</span></div>
    <div class="stat-item"><span>こうげき</span><span>${atkNow()} (剣+${gearVal("sword",p.eq.sword)})</span></div>
    <div class="stat-item"><span>ぼうぎょ</span><span>${defNow()}</span></div>
    <div class="stat-item"><span>必殺ゲージ</span><span>${p.gauge}%</span></div>
    <div class="stat-item"><span>経験値</span><span>${p.exp} / ${expNext(p.lv)}</span></div>
    <div class="stat-item"><span>踏破記録</span><span>${S.cleared ? "地下 "+S.cleared+" 階" : "未踏破"}</span></div>
    <div class="stat-item"><span>クイズ正答</span><span>${S.st.ok} / ${S.st.total}</span></div>
    <div class="stat-item"><span>獲得pt</span><span>${(S.st && S.st.ptsTotal) ? S.st.ptsTotal : 0}</span></div>
    <div class="stat-item" style="grid-column: 1 / -1"><span>所持アイテム</span><span>${Object.keys(ITEMS).map(k=>ITEMS[k].ic+it[k]).join("　")}</span></div>
  `;
}

function renderLog(){
  const el=$("#mLogBox"); if(!el) return;
  el.innerHTML=(S.log||[]).map(t=>"<p>"+t+"</p>").join("");
  el.scrollTop=el.scrollHeight;
}

/* ---------- ウィンドウ & ゲームパッドナビゲーション ---------- */
let quizKey=null, raf=0;
/** 穴埋めクイズ中のカーソル操作（矢印キー等）。finish で null にする */
let dungeonFillCtrl_ = null;
const winEl=()=>$("#win");

let padFocusRow = 0; // 0: 難易度行, 1: コマンド行
let padBtnIndex = 0; // コマンドボタン行内インデックス
let choiceIndex = 0; // 4択クイズの選択肢インデックス (0..3)
let curDiffRefresh = null; // 現在の難易度再描画コールバック

function changeDiff(delta){
  const floor = S.floor || 1;
  const range = getAllowedDiffRange_(floor);
  const step = delta > 0 ? 1 : -1;
  let nextDiff = S.diff;
  for (let n = S.diff + step; n >= range.min && n <= range.max; n += step) {
    if (typeof isDiffSelectable_ !== "function" || isDiffSelectable_(n, floor)) {
      nextDiff = n;
      break;
    }
  }
  if(nextDiff !== S.diff){
    S.diff = nextDiff;
    se("select");
    if(typeof curDiffRefresh === "function"){
      curDiffRefresh();
    } else {
      updatePadFocus();
    }
  } else {
    se("disabled");
  }
}

function updatePadFocus(){
  const w = winEl(); if(!w) return;
  const root = $("#appRoot");
  const qp = $("#quizPane");
  const isQuizActive = root && root.classList.contains("is-quiz") && qp && qp.style.display !== "none";

  w.querySelectorAll(".pad-focus").forEach(el=>el.classList.remove("pad-focus"));
  if(qp) qp.querySelectorAll(".pad-focus").forEach(el=>el.classList.remove("pad-focus"));

  // 1. クイズ4択画面中（quizPane または w 内）
  const quizHost = (isQuizActive && qp && qp.querySelector(".choices")) ? qp : w;
  const cBtns = [...quizHost.querySelectorAll(".choices button:not(:disabled)")];
  if(cBtns.length){
    choiceIndex = Math.max(0, Math.min(cBtns.length - 1, choiceIndex));
    if(cBtns[choiceIndex]){
      cBtns[choiceIndex].classList.add("pad-focus");
      try{ cBtns[choiceIndex].scrollIntoView({block:"nearest", inline:"nearest"}); }catch(e){}
    }
    return;
  }

  // 2. 難易度チップがある画面
  const chips = [...w.querySelectorAll(".dchip")];
  const cmdBtns = [...w.querySelectorAll(".btns button:not(:disabled)")];

  if(chips.length && padFocusRow === 0){
    // 難易度行がフォーカス
    const curChip = w.querySelector(`.dchip[data-l="${S.diff}"]`);
    if(curChip){
      curChip.classList.add("pad-focus");
      try{ curChip.scrollIntoView({block:"nearest", inline:"nearest"}); }catch(e){}
    }
  } else if(cmdBtns.length){
    // コマンドボタン行がフォーカス
    padFocusRow = 1;
    padBtnIndex = Math.max(0, Math.min(cmdBtns.length - 1, padBtnIndex));
    if(cmdBtns[padBtnIndex]){
      cmdBtns[padBtnIndex].classList.add("pad-focus");
      try{ cmdBtns[padBtnIndex].scrollIntoView({block:"nearest", inline:"nearest"}); }catch(e){}
    }
  }
}

function clearQuizState(){
  const root = $("#appRoot");
  const qp = $("#quizPane");
  // is-quiz が残ると Switch で quiz-pane が !important 表示され中央が真っ暗に見える
  if (root) root.classList.remove("is-quiz");
  if (qp) {
    qp.style.display = "none";
    try { qp.innerHTML = ""; } catch (_q) {}
  }
}

function say(t){
  const w=winEl(); if(w) w.innerHTML='<p class="msg">'+t+'</p>';
}

function winMenu(msg){
  clearQuizState();
  const v=REC.save;
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">'+msg+'</p><div class="btns">'+(v?'<button id="cont" type="button">つづきから<small>地下 '+v.floor+' 階・Lv '+v.p.lv+'</small></button>':'')+'<button id="go" type="button">地下1階から はじめる'+(v?'<small>セーブは消えます</small>':'')+'</button></div>';
  if(v) $("#cont").onclick=resume;
  let armed=!v;
  $("#go").onclick=()=>{
    if(armed) return start(1,false);
    armed=true;
    $("#go").innerHTML='ほんとうに はじめから？<small>もういちど押すと開始</small>';
  };
  padFocusRow = 1; padBtnIndex = v ? 0 : 0;
  curDiffRefresh = null;
  updatePadFocus();
}
function winTitle(){ winMenu("ぼうけんを はじめますか？"); }
function winEnd(){
  if (S.screen === "clear") {
    winMenu("百階を ふみこえた！");
    return;
  }
  if (S.screen === "retire") {
    const cleared = (S.result && S.result.cleared) ? S.result.cleared : (S.cleared || 0);
    const pts = (S.result && typeof S.result.ptsTotal === "number") ? S.result.ptsTotal : 0;
    winMenu("ここで冒険を終えた！最深踏破 地下 " + cleared + " 階。獲得 " + pts + "pt を清算した。");
    return;
  }
  winMenu(REC.save && !S.practice
    ? "ちからつきた… 地下 " + REC.save.floor + " 階の はじめから やりなおせる。"
    : "ちからつきた…");
}

function diffRow(){
  clampDiffToFloor_();
  const range = getAllowedDiffRange_(S.floor || 1);
  let h='<div class="diff"><span class="dtitle">難易度</span>';
  let anyUsedUp = false;
  for(let n=1;n<=10;n++){
    const floorOk = n >= range.min && n <= range.max;
    const usedUp = floorOk && typeof isDiffAskExhausted_ === "function" && isDiffAskExhausted_(n);
    if (usedUp) anyUsedUp = true;
    const allowed = floorOk && !usedUp;
    const why = !floorOk ? "（この階では選べません）" : (usedUp ? "（出題回数の上限）" : "");
    h += '<button type="button" class="dchip' + (n === S.diff ? " on" : "") + (allowed ? "" : " locked") +
      '" data-l="' + n + '"' + (allowed ? "" : " disabled") +
      ' aria-label="難易度' + n + why + '">' + n + '</button>';
  }
  h+='<span class="dnav-hint">◀▶選択 / ▼コマンド</span></div>';
  const lvName = (typeof dungeonLvDisplayName_ === "function") ? dungeonLvDisplayName_(S.diff) : ("Lv " + S.diff);
  const lockNote = range.min > 1
    ? '（この階は難易度 ' + range.min + '〜' + range.max + '）'
    : '';
  const usedNote = anyUsedUp ? '（出題回数の上限に達した難易度は選べません）' : '';
  return h+'<p class="dnote">'+lvName+'・正解で効果 '+bonus(S.diff)+'%＋速さ補正（不正解は '+CFG.base+'%）'+lockNote+usedNote+'</p>';
}
function bindDiff(refresh){
  const w=winEl(); if(!w) return;
  curDiffRefresh = refresh;
  clampDiffToFloor_();
  w.querySelectorAll(".dchip").forEach(b=>b.onclick=()=>{
    if (b.disabled || b.classList.contains("locked")) { se("disabled"); return; }
    const range = getAllowedDiffRange_(S.floor || 1);
    let next = +b.dataset.l;
    if (next < range.min || next > range.max) { se("disabled"); return; }
    S.diff = next;
    refresh();
    updatePadFocus();
  });
}

function winNext(t){
  clearQuizState();
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">'+t+'</p><div class="btns"><button id="next" type="button">🪜 次の階へ おりる ▶</button></div>';
  const b=$("#next"); b.onclick=()=>{b.disabled=true;se("stairs");descend();};
  setTimeout(()=>{try{b.focus()}catch(e){}},400);
  padFocusRow = 1; padBtnIndex = 0; curDiffRefresh = null;
  updatePadFocus();
}

function winExplore(t){
  clearQuizState();
  const w=winEl(); if(!w) return;
  if (isPlayTimeExhausted_()) {
    winExploreMenuTimeUp_();
    return;
  }
  w.innerHTML='<div class="explore-idle"><p class="msg">'+t+'</p><div class="explore-nav-bar"><span class="nav-hint">🧭 十字キーで移動</span><button id="btnOpenMenu" type="button" class="btn-field-menu">📋 メニュー [START/＋]</button></div></div>';
  const b=$("#btnOpenMenu");
  if(b) b.onclick=()=>winExploreMenu();
  padFocusRow = 0; padBtnIndex = 0; curDiffRefresh = null;
  updatePadFocus();
}

function winExploreMenuTimeUp_(){
  const w=winEl(); if(!w) return;
  w.innerHTML='<div class="explore-menu"><p class="msg" style="color:var(--danger);font-weight:bold;">⏰ きょうのプレイ時間が終わりました</p>'+
    '<p class="msg" style="font-size:13px;color:var(--muted);">移動はできません。セーブして終了してください。</p><div class="btns">'+
    '<button id="btnSaveQuit" type="button" style="background:var(--gold);color:#000;font-weight:bold;">💾 セーブして塔選択へ</button>'+
    '<button id="btnSystemSettings" type="button">⚙️ せってい</button>'+
    '</div></div>';
  const sq = $("#btnSaveQuit");
  if (sq) sq.onclick = function () {
    // 清算→ptsFlushed込みでセーブは backToTowerSelect 内で行う（先セーブだと再付与の原因になる）
    stopAllBgm_();
    backToTowerSelect();
  };
  const setBtn = $("#btnSystemSettings");
  if (setBtn) setBtn.onclick = function () { openMenu(); };
  padFocusRow = 1; padBtnIndex = 0; curDiffRefresh = null;
  updatePadFocus();
}

function winExploreMenu(){
  se("menu_open");
  const w=winEl(); if(!w) return;
  if (isPlayTimeExhausted_()) {
    winExploreMenuTimeUp_();
    return;
  }
  const clearedNow = S.cleared || 0;
  w.innerHTML='<div class="explore-menu"><p class="msg">📋 探索メニュー</p><div class="btns">'+
    '<button id="bag" type="button">🎒 どうぐ</button>'+
    '<button id="eqb" type="button">🛡️ そうび'+(needEquip()?'<span class="badge">NEW</span>':'')+'</button>'+
    '<button id="btnSaveQuit" type="button">💾 セーブして塔選択へ</button>'+
    '<button id="btnRetire" type="button" style="border-color:#e8604f;color:#ffb4a8;">🏁 ここで冒険を終える<small>最深踏破 '+clearedNow+'階・ポイント清算</small></button>'+
    '<button id="btnSystemSettings" type="button">⚙️ せってい<small>[SELECT / ー]</small></button>'+
    '<button id="btnCloseMenu" type="button">◀ とじる<small>[Bボタン]</small></button>'+
    '</div></div>';
  $("#bag").onclick=()=>winItems("どちらへ すすむ？");
  $("#eqb").onclick=winEquip;
  const sq = $("#btnSaveQuit");
  if (sq) sq.onclick = function () {
    // 清算→ptsFlushed込みセーブは backToTowerSelect 内（先セーブによる二重清算を防止）
    stopAllBgm_();
    backToTowerSelect();
  };
  const retireBtn = $("#btnRetire");
  if (retireBtn) retireBtn.onclick = confirmAndRetireAdventure_;
  $("#btnSystemSettings").onclick=()=>openMenu();
  $("#btnCloseMenu").onclick=()=>{
    se("cancel");
    winExplore("どちらへ すすむ？");
  };
  padFocusRow = 1; padBtnIndex = 0; curDiffRefresh = null;
  updatePadFocus();
}

/** 自分の判断でランを切り上げ、ポイントを清算して終了画面へ */
function confirmAndRetireAdventure_(){
  if (!S || S.practice) {
    alert("練習モードでは冒険終了は使えません。");
    return;
  }
  if (S.screen !== "explore" && S.screen !== "battle") return;
  const cleared = S.cleared || 0;
  const pending = pendingDungeonPoints_();
  const ok = confirm(
    "ここで冒険を終えますか？\n\n" +
    "・最深踏破: 地下 " + cleared + " 階\n" +
    "・清算ポイント: " + pending + " pt\n" +
    "・進行中のセーブは消えます（塔選択からやり直せます）"
  );
  if (!ok) { se("cancel"); return; }
  se("decide");
  finishRun("retire");
}

function toggleFieldMenu(){
  if(S.screen!=="explore") return;
  const w=winEl();
  if(w && w.querySelector(".explore-menu")){
    if (isPlayTimeExhausted_()) {
      se("disabled");
      winExploreMenuTimeUp_();
      return;
    }
    se("cancel");
    winExplore("どちらへ すすむ？");
  } else {
    winExploreMenu();
  }
}

function winEquip(){
  const p=S.p; const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">🛡️ そうび（攻 '+atkNow()+'・防 '+defNow()+'）</p><div class="eqlist">'+SLOTS.map(x=>{
    const sw=x[0]==="sword"; let o="";
    for(let t=1;t<=p.gearMax;t++) o+='<option value="'+t+'"'+(p.eq[x[0]]===t?" selected":"")+'>'+GEAR[t-1]+x[1]+'（'+(sw?"攻":"防")+' +'+gearVal(x[0],t)+'）</option>';
    return '<label class="eqrow" for="eq_'+x[0]+'"><span>'+x[2]+' '+x[1]+(p.eq[x[0]]<p.gearMax?'<span class="badge">NEW</span>':'')+'</span><select id="eq_'+x[0]+'">'+o+'</select></label>';
  }).join("")+'</div><div class="btns" style="margin-top:8px"><button id="eqBest" type="button"'+(needEquip()?"":" disabled")+'>最強装備にする</button><button id="back" type="button">もどる</button></div>';
  SLOTS.forEach(x=>{$("#eq_"+x[0]).onchange=e=>{p.eq[x[0]]=+e.target.value;se("equip");renderStatus();winEquip();}});
  $("#eqBest").onclick=()=>{
    p.eq=fullSet(p.gearMax);se("equip");log(GEAR[p.gearMax-1]+"の装備を 身につけた。");
    renderStatus();renderLog();pop("🛡️ そうび！","guard",0,true);winEquip();
  };
  $("#back").onclick=()=>winExploreMenu();
  padFocusRow = 1; padBtnIndex = needEquip() ? 0 : 1; curDiffRefresh = null;
  updatePadFocus();
}

function winItems(t){
  const p=S.p, it=p.it, inB=S.screen==="battle", b=bonus(S.diff), newest=Math.min(100,S.cleared+1);
  const row=(k,dis,sub)=>'<button type="button" data-it="'+k+'"'+(it[k]<1||dis?" disabled":"")+'>'+ITEMS[k].ic+' '+ITEMS[k].n+' ×'+it[k]+'<small>'+sub+'</small></button>';
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">🎒 どうぐ'+(inB?"（つかうと 1ターン消費）":"")+'</p>'+diffRow()+'<div class="btns">'+
    row("pot",p.hp>=pMaxHp(p.lv),"クイズ正解で HP "+b+"% 回復")+
    row("eth",p.mp>=pMaxMp(p.lv),"クイズ正解で MP "+b+"% 回復")+
    row("wing",inB||S.cleared<1,inB?"戦闘中は使えない":S.cleared<1?"踏破した階が まだない":"踏破階（1〜"+S.cleared+"）へ。戻った階で倒れても最深踏破は残る")+
    row("gate",inB||S.floor===newest,inB?"戦闘中は使えない":S.floor===newest?"いまが最新階":"地下 "+newest+" 階へワープ")+
    row("neck",true,"戦闘で倒れると自動発動（1戦闘1回）")+
    '<button id="back" type="button">もどる</button></div>';
  bindDiff(()=>winItems(t));
  w.querySelectorAll("button[data-it]").forEach(x=>x.onclick=()=>{
    const k=x.dataset.it;
    if(k==="pot") ask(S.diff,"heal",r=>doItem("pot",r));
    else if(k==="eth") ask(S.diff,"mp",r=>doItem("eth",r));
    else if(k==="wing") winWarp(t);
    else warp(newest,"gate");
  });
  $("#back").onclick=()=>inB?winCmd(t):winExploreMenu();
  padFocusRow = 0; padBtnIndex = 0;
  updatePadFocus();
}

function winWarp(t){
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">🧭 どの階へ とぶ？（1〜'+S.cleared+'）</p><form class="typed" id="wform"><input type="number" id="warpF" min="1" max="'+S.cleared+'" value="'+S.cleared+'" aria-label="ワープ先の階"><button type="submit">ワープする</button><button id="back" type="button">もどる</button></form>';
  $("#wform").addEventListener("submit",e=>{e.preventDefault();warp(Math.max(1,Math.min(S.cleared,Math.round(+$("#warpF").value||1))),"wing")});
  $("#back").onclick=()=>winItems(t);
  padFocusRow = 1; padBtnIndex = 0; curDiffRefresh = null;
  updatePadFocus();
}

function warp(f,key){
  S.p.it[key]--; S.floor=f; se("warp"); pulse("fx-warp",800);
  enterFloor(ITEMS[key].n+"で 地下 "+f+" 階へ ワープした。");
}

function winFirst(){
  clearQuizState();
  const m=S.b.m; const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">'+m.name+'が あらわれた！</p>'+diffRow()+'<div class="btns"><button id="go" type="button">⚡ 先制クイズ<small>正解で先制率 '+bonus(S.diff)+'%</small></button></div>';
  bindDiff(winFirst);
  $("#go").onclick=()=>{
    $("#go").classList.add("pad-focus");
    ask(S.diff,"first",doFirst);
  };
  padFocusRow = 0; padBtnIndex = 0;
  updatePadFocus();
}

function winCmd(t){
  clearQuizState();
  const p=S.p, m=S.b.m, b=bonus(S.diff), it=p.it;
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">'+t+'</p>'+diffRow()+'<div class="btns"><button id="cA" type="button">⚔️ こうげき<small>クリティカル率 '+b+'%・ゲージ +'+b+'</small></button><button id="cS" type="button"'+(p.gauge<100?" disabled":"")+'>💥 ひっさつ<small>'+(p.gauge<100?"ゲージ "+p.gauge+"%":CFG.spPow+"倍"+(p.lv>=CFG.spSureLv?"・必中":"")+(p.lv>=CFG.spDrainLv?"・吸収"+CFG.spDrain+"%":"")+(p.lv>=CFG.spAllLv?"・全体":""))+'</small></button><button id="cQ" type="button"'+(p.lv<firstSkillLv()?" disabled":"")+'>🗡️ とくぎ<small>'+(p.lv<firstSkillLv()?"Lv"+firstSkillLv()+"で習得":"MP "+p.mp)+'</small></button><button id="cH" type="button">🎒 どうぐ<small>🧪'+it.pot+'　💧'+it.eth+'</small></button><button id="cF" type="button"'+(m.boss?" disabled":"")+'>🏃 にげる<small>成功率 '+b+'%</small></button></div>';
  bindDiff(()=>winCmd(t));
  $("#cA").onclick=()=>{
    $("#cA").classList.add("pad-focus");
    ask(S.diff,"atk",doAttack);
  };
  $("#cS").onclick=doSpecial;
  $("#cQ").onclick=()=>winSkill(t);
  $("#cH").onclick=()=>winItems(t);
  $("#cF").onclick=()=>{
    $("#cF").classList.add("pad-focus");
    ask(S.diff,"flee",doFlee);
  };
  padFocusRow = 0; padBtnIndex = 0;
  updatePadFocus();
}

function winSkill(t){
  clearQuizState();
  const p=S.p; const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">🗡️ とくぎ（MP '+p.mp+' / '+pMaxMp(p.lv)+'）</p>'+diffRow()+'<div class="btns">'+skills().map((k,i)=>'<button type="button" data-k="'+i+'"'+(p.lv<k.lv||p.mp<k.mp?" disabled":"")+'>'+k.n+'<small>'+(p.lv<k.lv?"Lv"+k.lv+"で習得":"MP "+k.mp+"・威力"+Math.round(k.pow*100)+"%"+(k.all?" 敵全体":" ×"+k.hits+"回"))+'</small></button>').join("")+'<button id="back" type="button">もどる</button></div>';
  bindDiff(()=>winSkill(t));
  w.querySelectorAll("button[data-k]").forEach(b=>b.onclick=()=>{
    b.classList.add("pad-focus");
    const k=skills()[+b.dataset.k];
    ask(S.diff,"skill",r=>{S.p.mp-=k.mp;strike(r,k.pow,k.hits,k.n)},k.n);
  });
  $("#back").onclick=()=>winCmd(t);
  padFocusRow = 0; padBtnIndex = 0;
  updatePadFocus();
}

function winDefend(t){
  clearQuizState();
  const m=S.b.m, b=bonus(S.diff);
  const w=winEl(); if(!w) return;
  w.innerHTML='<p class="msg">'+t+' '+m.name+'が おそいかかる！</p>'+diffRow()+'<div class="btns"><button id="dG" type="button">🛡️ ぼうぎょ<small>被ダメージ '+(100-CFG.perLv*S.diff)+'% に軽減</small></button><button id="dE" type="button">👟 かいひ<small>回避率 '+b+'%・失敗で満額</small></button></div>';
  bindDiff(()=>winDefend(t));
  $("#dG").onclick=()=>{
    $("#dG").classList.add("pad-focus");
    ask(S.diff,"guard",r=>doDefend("guard",r));
  };
  $("#dE").onclick=()=>{
    $("#dE").classList.add("pad-focus");
    ask(S.diff,"evade",r=>doDefend("evade",r));
  };
  padFocusRow = 0; padBtnIndex = 0;
  updatePadFocus();
}

/* ---------- クイズ (Lv1〜10 全形式対応) ---------- */
let currentRecognition = null;

function ask(L, kind, done, name) {
  const safeDone = function (payload) {
    try {
      if (typeof done === "function") done(payload);
    } catch (err) {
      try { console.warn("[Dungeon] quiz done callback failed", err); } catch (_e) {}
    }
  };
  let K;
  let q;
  try {
    K = KIND[kind] || KIND.atk;
    q = makeQ(L);
  } catch (err) {
    try { console.warn("[Dungeon] makeQ failed", err); } catch (_e) {}
    clearQuizState();
    safeDone({ ok: false, r: 1, L: L, sp: 0 });
    return;
  }
  const limit = tlim(L) * 1000;
  const t0 = performance.now();
  let fin = false, hurry = false;

  const qp = $("#quizPane");
  const targetBox = qp || winEl();
  if (!targetBox) {
    safeDone({ ok: false, r: 1, L: L, sp: 0 });
    return;
  }

  const root = $("#appRoot");
  const isGB = root && root.classList.contains("mode-gb");

  if (root) root.classList.add("is-quiz");
  if (qp) qp.style.display = "flex";

  if (!q) {
    if (root) root.classList.remove("is-quiz");
    if (qp) qp.style.display = "none";
    if (typeof curDiffRefresh === "function") {
      curDiffRefresh();
      return;
    }
    safeDone({ ok: false, r: 1, L: L, sp: 0 });
    return;
  }
  recordAskShown_(q);

  let h = '<div class="qkind"><span class="qic" aria-hidden="true">' + K[0] + '</span><div><b>' + (name || K[1]) + 'クイズ</b><small>正解で ' + K[2](L) + '</small></div><span class="sec" id="qsec"></span></div>' +
    '<div class="qhead"><span>難易度 ' + L + '・' + (q.fm || dungeonLvDisplayName_(L)) + '</span></div>' +
    '<div class="tbar"><i id="tfill"></i></div>' +
    '<p class="qprompt">' + q.prompt + (q.hint ? '<small>' + q.hint + '</small>' : '') + '</p>';

  if (q.audioText) {
    h += '<div class="dungeon-audio-row" style="text-align:center;margin:4px 0 8px;">' +
      '<button type="button" id="dungeonListenBtn" style="background:#1e88e5;color:#fff;font-size:14px;padding:8px 18px;border-radius:20px;font-family:var(--game);border:none;cursor:pointer;">🔊 英語をきく</button>' +
      '</div>';
  }
  if (q.flashText) {
    h += '<div id="dungeonFlashBox" style="text-align:center;margin:6px 0;min-height:2.2em;font-size:22px;font-weight:bold;color:var(--gold);letter-spacing:0.04em;">' +
      '<span id="dungeonFlashText">' + String(q.flashText).replace(/</g, "&lt;") + '</span>' +
      '</div>';
  }

  if (q.refEn) {
    h += '<div class="sort-ref-en" style="background:rgba(0,0,0,0.55);border:2px solid #00d2d3;border-radius:8px;padding:8px 12px;margin:6px 0 10px 0;font-size:18px;font-weight:bold;color:#00d2d3;text-align:center;letter-spacing:0.04em;box-shadow:0 0 10px rgba(0,210,211,0.25);">' +
      '<span style="font-size:11px;display:block;color:#8395a7;font-weight:normal;margin-bottom:2px;">空所のある英文</span>' +
      q.refEn +
      '</div>';
  }

  if (q.type === "choice") {
    h += '<div class="choices' + (q.is5Choice ? ' choices-5' : '') + '">' +
      q.choices.map((c, i) => '<button data-c="' + i + '" type="button">' + c + '</button>').join("") +
      '</div>';
  } else if (q.type === "fill") {
    // 英語学習と同じ：単語中の blank-box を1マスずつ埋める
    const word = String(q.fillWord || "");
    const blanks = Array.isArray(q.fillBlanks) ? q.fillBlanks : [];
    let blankHtml = '<div class="dungeon-fill-wrap word-blank-container" id="dungeonFillWord" style="font-size:clamp(28px,6vw,40px);font-weight:bold;letter-spacing:4px;margin:10px 0;text-align:center;word-break:break-all;">';
    let bi = 0;
    for (let i = 0; i < word.length; i++) {
      const bd = blanks.find(function (b) { return b.originalIndex === i; });
      if (bd) {
        blankHtml +=
          '<span class="blank-box' + (bi === 0 ? " active" : "") + '" data-fill-ui="' + bi + '" id="dungeon-fill-blank-' + bi + '" ' +
          'style="display:inline-block;min-width:28px;min-height:40px;border-bottom:4px solid #90caf9;text-align:center;margin:0 3px;color:#ffb74d;cursor:pointer;vertical-align:bottom;">_</span>';
        bi++;
      } else {
        blankHtml += "<span>" + String(word.charAt(i)).replace(/</g, "&lt;") + "</span>";
      }
    }
    blankHtml += "</div>";
    blankHtml += '<p style="font-size:11px;color:var(--muted);text-align:center;margin:0 0 6px;">← → で穴を移動 / タップでも選べる</p>';
    if (q.fillMode === "4choice") {
      blankHtml += '<div id="dungeonFillChoices" class="fill-choices" style="display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin:10px 0;"></div>';
    } else {
      blankHtml +=
        '<form class="typed" id="qform" style="margin-top:8px;">' +
        '<input type="text" id="qin" ' + DUNGEON_TEXT_INPUT_ATTRS_ + ' placeholder="（仮想キーボードで1文字ずつ）" aria-label="穴埋め入力" style="opacity:0;position:absolute;width:1px;height:1px;">' +
        '<button type="submit" id="dungeonFillSubmit" disabled style="width:100%;background:#2ed573;color:#000;font-weight:bold;font-size:15px;padding:8px;border:none;border-radius:6px;cursor:pointer;opacity:0.45;">これで回答する ▶</button>' +
        "</form>";
    }
    if (q.fillMode === "4choice") {
      blankHtml +=
        '<button type="button" id="dungeonFillSubmit" disabled style="display:none;width:100%;margin-top:10px;background:#2ed573;color:#000;font-weight:bold;font-size:15px;padding:8px;border:none;border-radius:6px;cursor:pointer;">これで回答する ▶</button>';
    }
    h += blankHtml;
  } else if (q.type === "spell") {
    h += '<div class="spell-display" style="font-size:22px;letter-spacing:4px;color:var(--gold);text-align:center;margin:6px 0;font-family:var(--game);font-weight:bold;">' + q.hint + '</div>' +
      '<form class="typed" id="qform"><input type="text" id="qin" ' + DUNGEON_TEXT_INPUT_ATTRS_ + ' placeholder="抜けた文字または単語を入力" aria-label="英語で入力"><button type="submit">こたえる</button></form>';
  } else if (q.type === "voice") {
    h += '<div class="voice-box" style="display:flex;flex-direction:column;align-items:center;gap:8px;margin:6px 0;">' +
      '<button type="button" id="voiceBtn" style="background:#1e88e5;color:#fff;font-size:14px;padding:8px 16px;border-radius:20px;font-family:var(--game);border:none;cursor:pointer;">🎙️ マイクを押して英語で発音</button>' +
      '<div id="voiceStatus" style="font-size:12px;color:var(--muted);font-family:var(--game);">ボタンを押して英語で話してね</div>' +
      '<button type="button" id="voiceSwitchBtn" style="font-size:11px;padding:3px 8px;background:none;border:1px solid #555;color:var(--muted);font-family:var(--game);cursor:pointer;">⌨️ 文字入力に切り替え</button>' +
      '<form class="typed" id="qform" style="display:none;width:100%;margin-top:6px;"><input type="text" id="qin" ' + DUNGEON_TEXT_INPUT_ATTRS_ + ' placeholder="英語で入力"><button type="submit">こたえる</button></form>' +
      '</div>';
  } else if (q.type === "sort") {
    h += '<div class="sort-area" style="display:flex;flex-direction:column;gap:8px;margin:4px 0;">' +
      (q.variant === 'missing' ? '<div style="display:flex;gap:6px;align-items:center;"><input type="text" id="sortMissingIn" ' + DUNGEON_TEXT_INPUT_ATTRS_ + ' placeholder="足りない単語を入力..." style="font-size:15px;padding:6px 10px;flex:1;background:#111;color:#fff;border:1px solid #4fc3f7;border-radius:6px;"><button type="button" id="sortAddBtn" style="font-size:13px;padding:6px 12px;background:#4caf50;color:#fff;font-weight:bold;border:none;border-radius:6px;cursor:pointer;">＋追加</button></div>' : '') +
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);font-family:var(--game);">' +
      '<span>回答枠（タップして外す）:</span>' +
      '<button type="button" id="sortClearBtn" style="font-size:11px;padding:3px 8px;background:#2b2942;color:#fff;border:none;border-radius:4px;cursor:pointer;">ぜんぶ戻す</button>' +
      '</div>' +
      '<div id="sortSlots" style="min-height:46px;border:2px dashed var(--gold);border-radius:8px;padding:6px;display:flex;flex-wrap:wrap;gap:6px;background:rgba(245,176,39,0.12);align-items:center;"></div>' +
      '<div style="font-size:12px;color:var(--muted);font-family:var(--game);">単語カード' + (q.variant === 'dummy' ? '（1語不要なものがあるよ！）' : '') + ':</div>' +
      '<div id="sortPool" style="min-height:46px;border:1px solid var(--line);border-radius:8px;padding:6px;display:flex;flex-wrap:wrap;gap:6px;background:rgba(0,0,0,0.25);align-items:center;"></div>' +
      '<button type="button" id="sortSubmit" style="width:100%;margin-top:6px;background:#2ed573;color:#000;font-weight:bold;font-size:15px;padding:8px;border:none;border-radius:6px;cursor:pointer;display:none;box-shadow:0 2px 4px rgba(0,0,0,0.3);">これで回答する ▶</button>' +
      '</div>';
  } else if (q.type === "sansu") {
    h += '<div class="sansu-quiz">' +
      '<div class="sansu-answer-display" id="sansuAnswerDisplay" aria-live="polite">（入力）</div>' +
      (q.sansuNeedMemo
        ? '<div class="sansu-memo-wrap">' +
          '<div class="sansu-memo-head"><span>筆算メモ（問題は印刷済み・答えはテンキー）</span>' +
          '<button type="button" id="sansuMemoClear" class="sansu-memo-clear">かきけす</button></div>' +
          '<div class="sansu-memo-stage">' +
          '<canvas id="sansuMemoPrint" class="sansu-memo-canvas sansu-memo-print" width="320" height="220" aria-hidden="true"></canvas>' +
          '<canvas id="sansuMemoCanvas" class="sansu-memo-canvas sansu-memo-ink" width="320" height="220"></canvas>' +
          '</div></div>'
        : '') +
      '<div class="sansu-tenkey" id="sansuTenkey" role="group" aria-label="テンキー">' +
      '<button type="button" data-sk="7">7</button><button type="button" data-sk="8">8</button><button type="button" data-sk="9">9</button>' +
      '<button type="button" data-sk="4">4</button><button type="button" data-sk="5">5</button><button type="button" data-sk="6">6</button>' +
      '<button type="button" data-sk="1">1</button><button type="button" data-sk="2">2</button><button type="button" data-sk="3">3</button>' +
      (q.sansuAllowRemainder
        ? '<button type="button" data-sk="あまり" class="sansu-key-amari">あまり</button>'
        : '<button type="button" data-sk="" class="sansu-key-spacer" disabled aria-hidden="true"></button>') +
      '<button type="button" data-sk="0">0</button>' +
      '<button type="button" data-sk="BS" class="sansu-key-bs">⌫</button>' +
      '<button type="button" data-sk="OK" class="sansu-key-ok">こたえる</button>' +
      '</div></div>';
  } else {
    // type
    h += '<form class="typed" id="qform"><input type="text" id="qin" ' + DUNGEON_TEXT_INPUT_ATTRS_ + ' placeholder="英語で入力..." aria-label="英語で入力"><button type="submit">こたえる</button></form>';
  }

  targetBox.innerHTML = h + '<p class="qres" id="qres"></p>';
  // ネイティブソフトキーボード抑止（readonly / inputmode=none / コピペ遮断）
  targetBox.querySelectorAll("#qin, #sortMissingIn").forEach(hardenDungeonTextInput_);

  const fill = $("#tfill"), sec = $("#qsec");

  // 音声出題：自動再生＋聞き直し
  if (q.audioText) {
    const listenBtn = targetBox.querySelector("#dungeonListenBtn");
    const playAudio = function () { dungeonSpeakEnglish_(q.audioText); };
    if (listenBtn) listenBtn.onclick = playAudio;
    setTimeout(playAudio, 280);
  }
  // フラッシュ：数秒表示して消す
  if (q.flashText) {
    const flashEl = targetBox.querySelector("#dungeonFlashText");
    setTimeout(function () {
      if (flashEl) flashEl.textContent = "（かくれたよ。思い出して答えよう）";
      if (flashEl) flashEl.style.color = "var(--muted)";
      if (flashEl) flashEl.style.fontSize = "14px";
    }, 2200);
  }

  function closeQuizAndDone_(payload) {
    clearQuizState();
    if (window.AppKeyboard) {
      try { AppKeyboard.hide(); AppKeyboard.resetTarget(); } catch (_k) {}
    }
    safeDone(payload);
    // 戦闘演出中に DOM 全再生成すると中央が真っ暗になるため、安全なタイミングまで待つ
    tryApplyPendingLayoutRefresh_();
  }

  function finish(ok, timeout, btn) {
    if (fin) return;
    fin = true;
    try {
      cancelAnimationFrame(raf);
      quizKey = null;
      dungeonFillCtrl_ = null;

      if (currentRecognition) {
        try { currentRecognition.abort(); } catch (e) {}
        currentRecognition = null;
      }
      try {
        if (window.PiperTtsStore && typeof window.PiperTtsStore.stop === "function") window.PiperTtsStore.stop();
      } catch (_ps) {}
      try {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      } catch (_ss) {}

      // 回答終了時にソフトウェアキーボードを直ちに格納
      if (window.AppKeyboard) {
        try { AppKeyboard.hide(); AppKeyboard.resetTarget(); } catch (_kb) {}
      }

      const r = Math.min(1, (performance.now() - t0) / limit);
      if (S) S.st = ensurePointStats_(S.st);
      if (S && S.st) S.st.total++;
      let quizPts = 0;
      if (ok && S && S.st) {
        S.st.ok++;
        try { quizPts = awardQuizPoints_(L); } catch (_ap) { quizPts = 0; }
      }
      const sp = spdOf(r);
      const correctDisplay = dungeonQuizAnswerPairLabel_(q);
      const answerPairNote = (q.qFormat === "かな→ローマ字" || q.kanaAnswer)
        ? (" こたえ：" + correctDisplay)
        : "";
      const resTxt = ok
        ? "せいかい！ 速さ補正 " + (sp > 0 ? "+" : sp < 0 ? "−" : "±") + Math.abs(sp) + "% → 効果 " + (bonus(L) + sp) + "%" +
          (quizPts > 0 ? " ／ +" + quizPts + "pt" : "") + answerPairNote
        : (timeout ? "じかんぎれ… " : "ざんねん… ") + "こたえは " + correctDisplay;
      const resTxtSafe = escapeHtmlDungeon_(resTxt);

      try { se(ok ? "quiz_correct" : "quiz_wrong"); } catch (_se) {}
      if (ok && sp >= CFG.sp1 && CFG.sp1 > CFG.sp2) {
        try { se("speed_bonus", 250); } catch (_se2) {}
      }

      // クイズ解答直後にも到達状況を保存（クラッシュ耐性）
      try {
        if (S && !S.practice && (S.screen === "explore" || S.screen === "battle")) autosave();
      } catch (_as) {}

      const quizPayload = { ok: ok, r: r, L: L, sp: sp };
      const confirmBtnHtml =
        '<button type="button" id="dungeonConfirmAnswerBtn" class="dungeon-btn" ' +
        'style="display:block;width:100%;max-width:320px;margin:12px auto 0;font-size:15px;font-weight:bold;padding:10px 16px;">答えを確認した</button>';

      function bindConfirmAnswerBtn_(container) {
        const liveRoot = container && document.body.contains(container) ? container : (winEl() || targetBox);
        const cBtn = liveRoot && liveRoot.querySelector("#dungeonConfirmAnswerBtn");
        if (!cBtn) {
          closeQuizAndDone_(quizPayload);
          return;
        }
        cBtn.disabled = false;
        cBtn.onclick = function () {
          cBtn.disabled = true;
          closeQuizAndDone_(quizPayload);
        };
      }

      // GB / Switch 共通: 直後に is-quiz を外し、結果は下部ウィンドウへ出す
      // （Switch で is-quiz が残ると右半分〜中央が暗い空 quiz-pane のまま固まる）
      if (root) root.classList.remove("is-quiz");
      if (qp) {
        qp.style.display = "none";
        try { qp.innerHTML = ""; } catch (_q) {}
      }
      const w = winEl();
      if (w) {
        w.innerHTML =
          '<p class="msg ' + (ok ? "ok" : "ng") + '" style="color:' + (ok ? "var(--heal)" : "var(--danger)") + ';font-weight:bold;">' +
          (ok ? "⭕ " : "❌ ") + resTxtSafe + "</p>" +
          (ok ? "" : confirmBtnHtml);
      }
      if (ok) {
        setTimeout(function () { closeQuizAndDone_(quizPayload); }, 2000);
      } else {
        bindConfirmAnswerBtn_(w);
      }
    } catch (err) {
      try { console.warn("[Dungeon] quiz finish failed", err); } catch (_e) {}
      clearQuizState();
      safeDone({ ok: !!ok, r: 1, L: L, sp: 0 });
      tryApplyPendingLayoutRefresh_();
    }
  }

  // クイズ形式別の入力・キーボード紐づけ
  if (q.type === "choice") {
    if (window.AppKeyboard) {
      AppKeyboard.hide();
      AppKeyboard.resetTarget();
    }
    const bs = targetBox.querySelectorAll("button[data-c]");
    bs.forEach(b => b.onclick = () => finish(q.choices[+b.dataset.c] === q.answer, false, b));
    quizKey = k => {
      const n = "12345".indexOf(k);
      if (n >= 0 && bs[n]) bs[n].click();
    };
    choiceIndex = 0;
    updatePadFocus();
  } else if (q.type === "sansu") {
    if (window.AppKeyboard) {
      AppKeyboard.hide();
      AppKeyboard.resetTarget();
    }
    let sansuBuf = "";
    const disp = targetBox.querySelector("#sansuAnswerDisplay");
    const syncDisp = function () {
      if (disp) disp.textContent = sansuBuf || "（入力）";
    };
    const submitSansu = function () {
      const val = normalizeSansuAnswer_(sansuBuf);
      const ok = q.validAnswers
        ? q.validAnswers.some(function (a) { return normalizeSansuAnswer_(a) === val; })
        : normalizeSansuAnswer_(q.answer) === val;
      finish(ok, false, null);
    };
    const pressSansu = function (key) {
      if (fin) return;
      if (key === "OK") {
        if (!sansuBuf) { se("disabled"); return; }
        submitSansu();
        return;
      }
      if (key === "BS") {
        sansuBuf = sansuBuf.slice(0, -1);
        syncDisp();
        se("select");
        return;
      }
      if (key === "あまり") {
        if (!q.sansuAllowRemainder) { se("disabled"); return; }
        if (sansuBuf.indexOf("あまり") >= 0) { se("disabled"); return; }
        if (!sansuBuf) { se("disabled"); return; }
        sansuBuf += "あまり";
        syncDisp();
        se("select");
        return;
      }
      if (/^[0-9]$/.test(key)) {
        if (sansuBuf.length >= 12) { se("disabled"); return; }
        sansuBuf += key;
        syncDisp();
        se("select");
      }
    };
    targetBox.querySelectorAll("#sansuTenkey button[data-sk]").forEach(function (btn) {
      const k = btn.getAttribute("data-sk") || "";
      if (!k) return;
      btn.onclick = function () { pressSansu(k); };
    });
    quizKey = function (k) {
      if (k === "Enter") return pressSansu("OK");
      if (k === "Backspace") return pressSansu("BS");
      if (/^[0-9]$/.test(k)) return pressSansu(k);
    };
    quizKey.handlesNav = true;
    // 筆算メモ（採点しない）: 下層=印刷済み問題 / 上層=手書き
    if (q.sansuNeedMemo) {
      const stage = targetBox.querySelector(".sansu-memo-stage");
      const printCv = targetBox.querySelector("#sansuMemoPrint");
      const inkCv = targetBox.querySelector("#sansuMemoCanvas");
      const clearBtn = targetBox.querySelector("#sansuMemoClear");
      const hissan = resolveSansuHissan_(q);
      let inkCtx = null;

      const measureMemo_ = function () {
        const rect = (stage && stage.getBoundingClientRect()) || (inkCv && inkCv.getBoundingClientRect()) || { width: 320, height: 220 };
        return {
          w: Math.max(200, Math.floor(rect.width || 320)),
          h: Math.max(200, Math.floor(rect.height || 220))
        };
      };

      const paintPrint_ = function () {
        if (!printCv) return;
        const m = measureMemo_();
        const sized = sizeSansuMemoCanvas_(printCv, m.w, m.h);
        if (!sized) return;
        sized.ctx.fillStyle = "#f7f4ea";
        sized.ctx.fillRect(0, 0, sized.w, sized.h);
        try {
          drawSansuHissanTemplate_(sized.ctx, sized.w, sized.h, hissan);
        } catch (err) {
          try { console.warn("[Dungeon] hissan print failed", err); } catch (_e) {}
        }
      };

      const INK_W = 2.35;
      const INK_MIN_DIST = 0.85; // 近すぎる点は間引き（ジッター抑制）
      const applyInkStyle_ = function (ctx) {
        if (!ctx) return;
        ctx.strokeStyle = "#1565c0";
        ctx.fillStyle = "#1565c0";
        ctx.lineWidth = INK_W;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        // ごく薄い影でアンチエイリアスっぽく見せる
        ctx.shadowColor = "rgba(21, 101, 192, 0.22)";
        ctx.shadowBlur = 0.9;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      };

      const paintInkClear_ = function () {
        if (!inkCv) return;
        const m = measureMemo_();
        const sized = sizeSansuMemoCanvas_(inkCv, m.w, m.h);
        if (!sized) return;
        inkCtx = sized.ctx;
        // 透明のまま（下の印刷レイヤーが見える）
        inkCtx.clearRect(0, 0, sized.w, sized.h);
        applyInkStyle_(inkCtx);
      };

      const paintAll_ = function () {
        paintPrint_();
        paintInkClear_();
      };

      paintAll_();
      // レイアウト確定後にも再描画（初回 getBoundingClientRect が 0 になる対策）
      requestAnimationFrame(function () {
        paintAll_();
        requestAnimationFrame(paintAll_);
      });

      if (inkCv && inkCv.getContext) {
        let drawing = false;
        let lastPt = null;
        let midPt = null;
        const pos = function (ev) {
          const r = inkCv.getBoundingClientRect();
          // CSSピクセル座標（setTransform 済み）
          return { x: ev.clientX - r.left, y: ev.clientY - r.top };
        };
        const dist2_ = function (a, b) {
          const dx = a.x - b.x, dy = a.y - b.y;
          return dx * dx + dy * dy;
        };
        const drawDot_ = function (p) {
          if (!inkCtx) return;
          inkCtx.beginPath();
          inkCtx.arc(p.x, p.y, INK_W * 0.48, 0, Math.PI * 2);
          inkCtx.fill();
        };
        // 中点二次曲線で折れ線の角をならす（全パス再strokeしない）
        const strokeTo_ = function (p) {
          if (!inkCtx || !lastPt || !midPt) return;
          const nextMid = { x: (lastPt.x + p.x) * 0.5, y: (lastPt.y + p.y) * 0.5 };
          inkCtx.beginPath();
          inkCtx.moveTo(midPt.x, midPt.y);
          inkCtx.quadraticCurveTo(lastPt.x, lastPt.y, nextMid.x, nextMid.y);
          inkCtx.stroke();
          midPt = nextMid;
          lastPt = p;
        };
        inkCv.addEventListener("pointerdown", function (ev) {
          if (!inkCtx) paintInkClear_();
          if (!inkCtx) return;
          drawing = true;
          try { inkCv.setPointerCapture(ev.pointerId); } catch (_e) {}
          const p = pos(ev);
          lastPt = p;
          midPt = p;
          applyInkStyle_(inkCtx);
          drawDot_(p);
          ev.preventDefault();
        });
        inkCv.addEventListener("pointermove", function (ev) {
          if (!drawing || !inkCtx || !lastPt) return;
          const p = pos(ev);
          if (dist2_(p, lastPt) < INK_MIN_DIST * INK_MIN_DIST) {
            ev.preventDefault();
            return;
          }
          strokeTo_(p);
          ev.preventDefault();
        });
        const endDraw = function (ev) {
          if (!drawing) return;
          drawing = false;
          // 最後の点まで伸ばして先端を丸く閉じる
          if (inkCtx && lastPt && midPt && ev) {
            try {
              const p = pos(ev);
              if (dist2_(p, lastPt) >= 0.25) strokeTo_(p);
              else drawDot_(lastPt);
            } catch (_e) {}
          }
          lastPt = null;
          midPt = null;
          try { inkCv.releasePointerCapture(ev.pointerId); } catch (_e) {}
        };
        inkCv.addEventListener("pointerup", endDraw);
        inkCv.addEventListener("pointercancel", endDraw);
        if (clearBtn) {
          clearBtn.onclick = function () {
            // 印刷は残し、手書きだけ消す
            paintInkClear_();
            se("cancel");
          };
        }
      }
    }
  } else if (q.type === "sort") {
    if (window.AppKeyboard) {
      AppKeyboard.hide();
      AppKeyboard.resetTarget();
    }
    const slotsEl = targetBox.querySelector("#sortSlots");
    const poolEl = targetBox.querySelector("#sortPool");
    const submitBtn = targetBox.querySelector("#sortSubmit");
    const clearBtn = targetBox.querySelector("#sortClearBtn");
    const missingIn = targetBox.querySelector("#sortMissingIn");
    const addBtn = targetBox.querySelector("#sortAddBtn");

    let placedWords = [];
    let poolWords = (q.cards && q.cards.length > 0) ? q.cards.slice() : [];

    function renderSort() {
      if (!slotsEl || !poolEl) return;
      slotsEl.innerHTML = placedWords.map((w, idx) => '<button type="button" class="sort-card placed" data-idx="' + idx + '" style="padding:6px 12px;font-size:15px;font-weight:bold;background:var(--gold);color:#000;border:2px solid #fff;border-radius:6px;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,0.4);user-select:none;">' + w + '</button>').join("");
      poolEl.innerHTML = poolWords.map((w, idx) => '<button type="button" class="sort-card in-pool" data-idx="' + idx + '" style="padding:6px 12px;font-size:15px;font-weight:bold;background:#1e88e5;color:#fff;border:2px solid #64b5f6;border-radius:6px;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,0.4);user-select:none;">' + w + '</button>').join("");

      slotsEl.querySelectorAll(".sort-card.placed").forEach(b => {
        b.onclick = () => {
          const idx = +b.dataset.idx;
          const removed = placedWords.splice(idx, 1)[0];
          poolWords.push(removed);
          renderSort();
          se("select");
        };
      });

      poolEl.querySelectorAll(".sort-card.in-pool").forEach(b => {
        b.onclick = () => {
          const idx = +b.dataset.idx;
          const picked = poolWords.splice(idx, 1)[0];
          placedWords.push(picked);
          renderSort();
          se("select");
        };
      });

      if (submitBtn) {
        submitBtn.style.display = placedWords.length >= 1 ? "block" : "none";
      }
    }

    if (clearBtn) {
      clearBtn.onclick = () => {
        poolWords = poolWords.concat(placedWords);
        placedWords = [];
        renderSort();
        se("cancel");
      };
    }

    if (addBtn && missingIn) {
      const doAdd = () => {
        const val = missingIn.value.trim();
        if (!val) return;
        placedWords.push(val);
        missingIn.value = "";
        renderSort();
        se("decide");
        if (window.AppKeyboard) AppKeyboard.hide();
      };
      addBtn.onclick = doAdd;
      missingIn.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doAdd();
        }
      };
      hardenDungeonTextInput_(missingIn);
      missingIn.onfocus = () => {
        hardenDungeonTextInput_(missingIn);
        if (window.AppKeyboard) {
          AppKeyboard.setMode('english');
          AppKeyboard.setTarget(missingIn);
          AppKeyboard.show();
        }
      };
    }

    if (submitBtn) {
      submitBtn.onclick = () => {
        const formed = placedWords.join(" ");
        const norm = normalizeText(formed);
        const ok = (q.validAnswers && q.validAnswers.length > 0)
          ? q.validAnswers.some(a => normalizeText(a) === norm)
          : normalizeText(q.answer) === norm;
        finish(ok, false, submitBtn);
      };
    }

    renderSort();
    quizKey = null;
  } else if (q.type === "voice") {
    const vBtn = targetBox.querySelector("#voiceBtn");
    const vStat = targetBox.querySelector("#voiceStatus");
    const swBtn = targetBox.querySelector("#voiceSwitchBtn");
    const qform = targetBox.querySelector("#qform");
    const inp = targetBox.querySelector("#qin");

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    const submitVoice = (val) => {
      const norm = normalizeText(val);
      const ok = q.validAnswers ? q.validAnswers.some(a => normalizeText(a) === norm) : normalizeText(q.answer) === norm;
      finish(ok, false, null);
    };

    if (swBtn && qform && inp) {
      hardenDungeonTextInput_(inp);
      swBtn.onclick = () => {
        if (vBtn) vBtn.style.display = "none";
        if (vStat) vStat.style.display = "none";
        swBtn.style.display = "none";
        qform.style.display = "flex";
        hardenDungeonTextInput_(inp);
        inp.focus();
        if (window.AppKeyboard) {
          AppKeyboard.setMode('english');
          AppKeyboard.setTarget(inp);
          AppKeyboard.show();
        }
      };
    }

    if (!SpeechRec) {
      if (vStat) vStat.textContent = "音声入力非対応のため、文字入力をお使いください";
      if (swBtn) swBtn.click();
    } else if (vBtn) {
      vBtn.onclick = () => {
        if (currentRecognition) return;
        try {
          const rec = new SpeechRec();
          rec.lang = 'en-US';
          rec.continuous = false;
          rec.interimResults = false;
          currentRecognition = rec;
          vStat.textContent = "🎙️ 聞き取り中... 英語で話してね";
          vBtn.style.background = "#e50914";

          rec.onresult = (ev) => {
            const transcript = ev.results[0][0].transcript;
            vStat.textContent = "「" + transcript + "」と認識しました";
            setTimeout(() => submitVoice(transcript), 400);
          };
          rec.onerror = (err) => {
            vStat.textContent = "認識できませんでした。もう一度試すか文字入力をお使いください";
            vBtn.style.background = "#1e88e5";
            currentRecognition = null;
          };
          rec.onend = () => {
            vBtn.style.background = "#1e88e5";
            currentRecognition = null;
          };
          rec.start();
        } catch(e) {
          vStat.textContent = "音声認識エラー。文字入力をお使いください";
        }
      };
    }

    if (qform && inp) {
      qform.onsubmit = (e) => {
        e.preventDefault();
        submitVoice(inp.value);
      };
    }
  } else if (q.type === "fill") {
    // 英語学習と同じ：blank-box を1マスずつ埋める（4択 / タイピング）
    const blanks = (Array.isArray(q.fillBlanks) ? q.fillBlanks : []).map(function (b) {
      return {
        originalIndex: b.originalIndex,
        correctChar: b.correctChar,
        userInput: "",
        uiIndex: b.uiIndex
      };
    });
    let activeIdx = 0;
    const submitBtn = targetBox.querySelector("#dungeonFillSubmit");
    const is4 = q.fillMode === "4choice";
    const word = String(q.fillWord || "");

    function selectBlank(idx) {
      if (idx < 0 || idx >= blanks.length) return;
      activeIdx = idx;
      targetBox.querySelectorAll(".blank-box").forEach(function (el) { el.classList.remove("active"); });
      const el = targetBox.querySelector("#dungeon-fill-blank-" + idx);
      if (el) {
        el.classList.add("active");
        el.style.borderBottomColor = "#ffb74d";
      }
      targetBox.querySelectorAll(".blank-box:not(.active)").forEach(function (el) {
        el.style.borderBottomColor = "#90caf9";
      });
      if (is4) renderChoices();
    }

    function renderChoices() {
      const container = targetBox.querySelector("#dungeonFillChoices");
      if (!container || !blanks[activeIdx]) return;
      container.innerHTML = "";
      const correctChar = blanks[activeIdx].correctChar;
      let letters = "abcdefghijklmnopqrstuvwxyz";
      if (correctChar === String(correctChar).toUpperCase() && /[A-Z]/.test(correctChar)) {
        letters = letters.toUpperCase();
      }
      const choices = [correctChar];
      while (choices.length < 4) {
        const r = letters.charAt(Math.floor(Math.random() * letters.length));
        if (choices.indexOf(r) < 0) choices.push(r);
      }
      shuffle(choices);
      choices.forEach(function (c) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = c;
        btn.style.cssText = "min-width:52px;height:52px;font-size:22px;font-weight:bold;background:#1e88e5;color:#fff;border:2px solid #64b5f6;border-radius:8px;cursor:pointer;";
        btn.onclick = function () { handleInput(c); };
        container.appendChild(btn);
      });
    }

    function updateSubmit() {
      const allFilled = blanks.length > 0 && blanks.every(function (b) { return b.userInput !== ""; });
      if (!submitBtn) return;
      submitBtn.disabled = !allFilled;
      if (is4) {
        submitBtn.style.display = allFilled ? "block" : "none";
        submitBtn.style.opacity = "1";
      } else {
        submitBtn.style.opacity = allFilled ? "1" : "0.45";
      }
    }

    function handleInput(char) {
      if (!blanks[activeIdx]) return;
      const ch = String(char || "");
      if (!/^[a-zA-Z]$/.test(ch)) return;
      blanks[activeIdx].userInput = ch;
      const el = targetBox.querySelector("#dungeon-fill-blank-" + activeIdx);
      if (el) el.textContent = ch;
      const next = blanks.findIndex(function (b) { return b.userInput === ""; });
      if (next !== -1) selectBlank(next);
      else updateSubmit();
      try { se("select"); } catch (_e) {}
    }

    function handleBackspace() {
      if (!blanks[activeIdx]) return;
      if (blanks[activeIdx].userInput) {
        blanks[activeIdx].userInput = "";
        const el = targetBox.querySelector("#dungeon-fill-blank-" + activeIdx);
        if (el) el.textContent = "_";
      } else if (activeIdx > 0) {
        selectBlank(activeIdx - 1);
        blanks[activeIdx].userInput = "";
        const el = targetBox.querySelector("#dungeon-fill-blank-" + activeIdx);
        if (el) el.textContent = "_";
      }
      updateSubmit();
    }

    function submitFill() {
      if (!blanks.length || !blanks.every(function (b) { return b.userInput !== ""; })) return;
      let constructed = "";
      for (let i = 0; i < word.length; i++) {
        const bd = blanks.find(function (b) { return b.originalIndex === i; });
        constructed += bd ? bd.userInput : word.charAt(i);
      }
      const ok = normalizeText(constructed) === normalizeText(q.answer);
      finish(ok, false, submitBtn);
    }

    targetBox.querySelectorAll(".blank-box").forEach(function (el) {
      el.onclick = function () { selectBlank(+el.getAttribute("data-fill-ui")); };
    });
    if (submitBtn) {
      submitBtn.onclick = function (e) {
        if (e) e.preventDefault();
        submitFill();
      };
    }
    const qform = targetBox.querySelector("#qform");
    if (qform) {
      qform.onsubmit = function (e) {
        e.preventDefault();
        submitFill();
      };
    }

    if (!is4) {
      const inp = targetBox.querySelector("#qin");
      if (inp) {
        hardenDungeonTextInput_(inp);
        inp.addEventListener("input", function () {
          const v = String(inp.value || "");
          inp.value = "";
          const prev = $("#vkPreviewInput");
          if (prev) prev.value = "";
          for (let i = 0; i < v.length; i++) {
            if (/^[a-zA-Z]$/.test(v.charAt(i))) handleInput(v.charAt(i));
          }
        });
        if (window.AppKeyboard) {
          AppKeyboard.setMode("english");
          AppKeyboard.setTarget(inp);
          AppKeyboard.show();
        }
      }
    } else {
      if (window.AppKeyboard) {
        AppKeyboard.hide();
        AppKeyboard.resetTarget();
      }
      renderChoices();
    }

    selectBlank(0);
    updateSubmit();

    dungeonFillCtrl_ = {
      move: function (dir) {
        selectBlank(Math.max(0, Math.min(blanks.length - 1, activeIdx + dir)));
      },
      input: function (ch) { handleInput(ch); },
      backspace: function () { handleBackspace(); },
      submit: function () { submitFill(); },
      is4choice: is4
    };
    quizKey = null;
  } else {
    // spell または type（ネイティブKBは起動させず、アプリ内仮想KBのみ）
    const inp = targetBox.querySelector("#qin");
    const qform = targetBox.querySelector("#qform");
    if (inp) {
      hardenDungeonTextInput_(inp);
      inp.focus();
      inp.addEventListener("input", () => {
        const sanitized = inp.value.replace(/[^a-zA-Z0-9\s'’\-]/g, "");
        if (inp.value !== sanitized) {
          inp.value = sanitized;
          const prev = $("#vkPreviewInput");
          if (prev) prev.value = sanitized;
        }
      });
      if (window.AppKeyboard) {
        AppKeyboard.setMode('english');
        AppKeyboard.setTarget(inp);
        AppKeyboard.show();
      }
    }

    if (qform) {
      qform.onsubmit = (e) => {
        e.preventDefault();
        if (window.AppKeyboard) {
          AppKeyboard.hide();
          AppKeyboard.resetTarget();
        }
        const val = normalizeText(inp ? inp.value : "");
        let ok = false;
        if (q.type === "spell") {
          ok = (val === normalizeText(q.rawWord)) || (val === normalizeText(q.missingChars));
        } else {
          ok = q.validAnswers ? q.validAnswers.some(a => normalizeText(a) === val) : normalizeText(q.answer) === val;
        }
        finish(ok, false, null);
      };
    }
    quizKey = null;
  }

  (function tick() {
    if (fin) return;
    const el = performance.now() - t0, left = Math.max(0, limit - el);
    if (fill) fill.style.width = (100 * left / limit) + "%";
    if (!hurry && left < limit * 0.2) { hurry = true; se("quiz_hurry"); }
    if (sec) sec.textContent = (left / 1000).toFixed(1) + " 秒";
    if (left <= 0) return finish(false, true, null);
    raf = requestAnimationFrame(tick);
  })();
}

/* ---------- 行動 ---------- */
function doFirst(res){
  if(roll(pct(res))){
    log("先手を とった！"); pop("⚡ 先制！","crit",0,true); se("first_strike");
    winCmd("先手を とった！ どうする？");
  }else{
    log("先手を とられた！"); winDefend("先手を とられた！");
  }
}

function hitMon(total,t,evs){
  const m=S.b.m; m.hp=Math.max(0,m.hp-total); log(t); render();
  evs.forEach((e,i)=>pop(e.k==="miss"?"MISS":(e.k==="crit"?"クリティカル "+e.d:e.d),e.k==="hit"?"":e.k,i*220));
  const anyCrit=evs.some(e=>e.k==="crit");
  gl(anyCrit?"crit":total?"hit":"dodge");
  if(anyCrit) pulse("fx-crit",350);
  if(m.hp<=0){
    say(t);
    setTimeout(()=>{const g=$("#glyph");if(g)g.classList.add("dead");},300);
    return setTimeout(victory,950);
  }
  if(m.boss&&!m.regen&&m.hp<=m.max*CFG.regenAt/100){
    m.regen=true; say(t);
    return setTimeout(()=>{
      const h=Math.min(m.max-m.hp,Math.round(m.max*CFG.regenHeal/100));
      m.hp+=h;
      const t2=m.name+"の 自己再生！ HPが "+h+" 回復した。";
      log(t2); render(); gl("regen"); se("boss_regen"); pulse("fx-heal",700); pop("+"+h,"heal",150);
      winCmd(t2+" どうする？");
    },1100);
  }
  winDefend(t);
}

function strike(res,pow,hits,label,sure,drain){
  const p=S.p, m=S.b.m, parts=[], evs=[]; let total=0;
  const cr=res?pct(res):CFG.base;
  for(let h=0;h<hits;h++){
    if(!sure&&roll(m.eva)){parts.push("ミス");evs.push({k:"miss"});continue;}
    const crit=roll(cr), d=Math.max(1,Math.round(atkNow()*CFG.dmgBase*pow*(crit?CFG.critMul:1)*rnd(0.9,1.1)));
    total+=d; parts.push((crit?"クリティカル ":"")+d); evs.push({k:crit?"crit":"hit",d});
  }
  if(res&&res.ok) p.gauge=Math.min(100,p.gauge+pct(res));
  let t=(label?label+"！ ":"")+m.name+"に "+parts.join("・")+(total?" のダメージ。":"… あたらなかった。");
  if(drain&&total){
    const h=Math.min(pMaxHp(p.lv)-p.hp,Math.round(total*drain));
    p.hp+=h; t+=" HPを "+h+" すいとった。"; pop("💖 +"+h,"heal",300,true); se("special_drain",350);
  }
  if(label==="ひっさつ") se("special_hit"); else if(label) se(SKEY[label]);
  evs.forEach((e,i)=>{if(!label||e.k!=="hit")se(e.k==="miss"?"attack_miss":e.k==="crit"?"attack_critical":"attack_hit",i*220);});
  hitMon(total,t,evs);
}

function doAttack(res){ strike(res,1,1,""); }
function doSpecial(){
  const lv=S.p.lv; S.p.gauge=0; se("special_start"); pulse("fx-crit",350);
  strike(null,CFG.spPow,1,"ひっさつ",lv>=CFG.spSureLv,lv>=CFG.spDrainLv?CFG.spDrain/100:0);
}

function doItem(k,res){
  const p=S.p, hpItem=k==="pot", mx=hpItem?pMaxHp(p.lv):pMaxMp(p.lv), cur=hpItem?p.hp:p.mp;
  p.it[k]--;
  const amt=Math.min(Math.max(1,Math.round(mx*pct(res)/100)),mx-cur);
  if(hpItem) p.hp+=amt; else p.mp+=amt;
  const t=ITEMS[k].n+"を つかった。"+(hpItem?"HP":"MP")+"が "+amt+" 回復した。"+(res.ok?"":"（不正解で効果はわずか）");
  log(t); render();
  pulse(hpItem?"fx-heal":"fx-mp",650); se(hpItem?"heal_hp":"heal_mp");
  pop((hpItem?"💖 +":"💧 +")+amt,hpItem?"heal":"mp",0,true);
  if(S.screen==="battle") winDefend(t); else winExplore(t);
}

function doFlee(res){
  if(roll(pct(res))){
    se("flee"); log("うまく にげきった。"); S.screen="explore"; S.b=null; render();
    winExplore("うまく にげきった。");
  }else{
    log("にげられなかった！"); winDefend("にげられなかった！");
  }
}

function doDefend(stance,res){
  const p=S.p, m=S.b.m, ec=roll(CFG.eCrit);
  let dmg=Math.max(1,m.atk-defNow()*CFG.defCoef)*rnd(0.85,1.15)*(ec?CFG.eCritMul:1), t, fx;
  const pre=ec?"つうこんの いちげき！ ":"";
  if(stance==="evade"&&roll(pct(res))){
    dmg=0; t=m.name+"の こうげきを ひらりと かわした！"; fx="dodge";
  }else if(stance==="evade"){
    dmg=Math.max(1,Math.round(dmg)); t=pre+"かわしきれず "+dmg+" のダメージ。"; fx=ec?"hurt2":"hurt";
  }else{
    const mul=res.ok?Math.max(0,1-(pct(res)-CFG.base)/100):1;
    dmg=Math.max(1,Math.round(dmg*mul));
    t=pre+m.name+"の こうげき。"+(res.ok?"みがまえて ":"")+dmg+" のダメージ"+(res.ok?"（"+Math.round(mul*100)+"%に軽減）。":"。");
    fx=res.ok?"guard":(ec?"hurt2":"hurt");
  }
  p.hp=Math.max(0,p.hp-dmg); log(t); render(); gl("lunge");
  if(fx==="dodge"){ se("evade"); pulse("fx-dodge",450); pop("👟 かわした！","guard",0,true); }
  else if(fx==="guard"){ se("guard"); pulse("fx-guard",500); pop("🛡️ -"+dmg,"guard",0,true); }
  else{ se(ec?"enemy_critical":"enemy_hit"); pulse("fx-"+fx,700); pop((ec?"痛恨 -":"-")+dmg,ec?"crit":"hurt",0,true); }

  if(p.hp<=0){
    if(p.it.neck>0&&!S.b.rev){
      S.b.rev=true; p.it.neck--; say(t);
      return setTimeout(()=>{
        p.hp=Math.max(1,Math.round(pMaxHp(p.lv)*CFG.revive/100));
        const t2="復活の首飾りが くだけ散った！ HP "+p.hp+" で よみがえった。";
        log(t2); render(); pulse("fx-heal",700); se("revive"); pop("📿 ふっかつ！","heal",0,true);
        winCmd(t2+" どうする？");
      },1000);
    }
    say(t); return setTimeout(()=>finishRun("over"),1000);
  }
  winCmd(t+" どうする？");
}

function victory(){
  const p=S.p, m=S.b.m, i=S.b.i;
  S.st.kills++; const gainedExp = m.exp; p.exp+=gainedExp; const lv0=p.lv;
  let t=m.name+"を たおした！ けいけんち "+m.exp+"。", up=false;
  while(p.exp>=expNext(p.lv)){
    p.exp-=expNext(p.lv); p.lv++; up=true;
    p.hp+=pMaxHp(p.lv)-pMaxHp(p.lv-1); p.mp+=pMaxMp(p.lv)-pMaxMp(p.lv-1);
    t+=" レベル "+p.lv+" に あがった！";
    const sk=skills().find(k=>k.lv===p.lv); if(sk) t+=" "+sk.n+"を おぼえた！";
  }
  try { showHudExpGain_(gainedExp); } catch (_) {}
  if(m.boss){
    p.it.pot++; p.it.eth++; p.hp=pMaxHp(p.lv); p.mp=pMaxMp(p.lv);
    t+=" ポーションと まりょくの水を てにいれた。HPとMPが 全回復した！";
    const nt=Math.min(10,Math.floor(S.floor/10)+1);
    if(nt>p.gearMax){
      p.gearMax=nt; se("gear_get",2200);
      t+=" "+GEAR[nt-1]+"の装備一式を てにいれた！";
    }
    const bossPts = awardBossPoints_(S.floor);
    if (bossPts > 0) t += " 守護竜撃退 +" + bossPts + "pt！";
  }
  log(t);

  // マップ上のエンティティ削除
  if(i != null && S.map.ents && S.map.ents[i]){
    delete S.map.ents[i];
  }

  // プレイヤーの移動: 通常遭遇で敵のマスへ前進した場合のみ敵マスへ移動
  // 不意打ち（敵から襲われた場合）やテスター戦闘（i == null）では現在位置を維持
  const isAmbush = !!(S.b && S.b.ambush);
  if(!isAmbush && i != null && i > 0 && i < W * H && S.map.cells[i] === 0){
    S.map.px = i % W;
    S.map.py = (i - S.map.px) / W;
  }

  // 念のためプレイヤー座標が壁内やマップ外にならないよう安全確認
  const curIdx = S.map.py * W + S.map.px;
  if(S.map.cells[curIdx] !== 0){
    // 万が一壁に入っていた場合は最も近い床マスへ自動補正
    for(let r = 1; r < Math.max(W, H); r++){
      let found = false;
      for(let dy = -r; dy <= r; dy++){
        for(let dx = -r; dx <= r; dx++){
          const nx = S.map.px + dx, ny = S.map.py + dy, idx = ny * W + nx;
          if(nx >= 0 && ny >= 0 && nx < W && ny < H && S.map.cells[idx] === 0){
            S.map.px = nx; S.map.py = ny; found = true; break;
          }
        }
        if(found) break;
      }
      if(found) break;
    }
  }

  reveal();
  S.screen="explore"; S.b=null; render();
  se(m.boss?"boss_down":"enemy_down");
  if(up){ pop("LEVEL UP!","crit",0,true); se("levelup",700); }
  if(skills().some(k=>k.lv>lv0&&k.lv<=p.lv)) se("skill_learn",1600);
  if(i != null && i===S.map.stairs) winNext(t); else winExplore(t);
}

function startBattle(i,e,ambush){
  S.b={i: (i != null ? i : null), m:makeMon(S.floor,e.a,e.t==="boss"), ambush:!!ambush}; S.screen="battle";
  log(S.b.m.name+(ambush?"が おそいかかってきた！":"が あらわれた！")); render();
  se(S.b.m.boss?"boss_encounter":"encounter"); pulse("fx-enc",650); gl("appear"); winFirst();
  // 戦闘突入時点でも保険セーブ（フリーズ時に階進行を失いにくくする）
  try { autosave(); } catch (_) {}
}

function moveMonsters(){
  const m=S.map, pi=m.py*W+m.px, done=new Set();
  for(const k of Object.keys(m.ents)){
    const i=+k, e=m.ents[i]; if(!e||e.t!=="mon"||done.has(e))continue; done.add(e);
    const x=i%W, y=(i-x)/W, d=Math.abs(x-m.px)+Math.abs(y-m.py);
    if(d===1) return i;
    const opts=[];
    for(const dr of DIRS){
      const nx=x+dr[0], ny=y+dr[1], j=ny*W+nx;
      if(nx<0||ny<0||nx>=W||ny>=H||m.cells[j]!==0||m.ents[j]||j===m.stairs||j===pi)continue;
      opts.push([j,Math.abs(nx-m.px)+Math.abs(ny-m.py)]);
    }
    if(!opts.length)continue;
    let pick=null;
    if(d<=CFG.chase){const near=opts.filter(o=>o[1]<d);if(near.length)pick=near[ri(near.length)];}
    if(!pick) pick=opts[ri(opts.length)];
    delete m.ents[i]; m.ents[pick[0]]=e;
  }
  return null;
}

/** キーリピート／連打で移動・SEが詰まらないよう最短間隔 */
let lastMoveTs_ = 0;
const MOVE_MIN_GAP_MS_ = 70;
let lastHapticTs_ = 0;

function move(dx,dy){
  if(S.screen!=="explore")return;
  const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  if (now - lastMoveTs_ < MOVE_MIN_GAP_MS_) return;
  lastMoveTs_ = now;
  if(isPlayTimeExhausted_()){
    se("disabled");
    try { winExploreMenuTimeUp_(); } catch (_) {}
    return;
  }
  const m=S.map, nx=m.px+dx, ny=m.py+dy, i=ny*W+nx;
  if(nx<0||ny<0||nx>=W||ny>=H||m.cells[i]!==0){ se("disabled"); return; }
  if (now - lastHapticTs_ > 90) {
    lastHapticTs_ = now;
    haptic(15);
  }
  const e=m.ents[i];
  if(e&&(e.t==="mon"||e.t==="boss")) return startBattle(i,e,false);
  m.px=nx; m.py=ny; reveal();
  let msg=null, got=null;
  if(e&&e.t==="chest"){
    delete m.ents[i]; got=loot(); S.p.it[got]++; msg=ITEMS[got].n+"を みつけた！";
    se("chest"); log("たからばこから "+ITEMS[got].n+"を みつけた。");
  }
  if(i===m.stairs){
    render(); se("stairs"); say("かいだんを おりる…"); setTimeout(descend,400); return;
  }
  const a=moveMonsters();
  if(a!=null) return startBattle(a,m.ents[a],true);
  render();
  if(got){ pop(ITEMS[got].ic+" "+ITEMS[got].n,"guard",0,true); winExplore(msg); }
}

function descend(){
  // 階段を降りた＝その階を「踏破」。たどり着いただけでは踏破にならない。
  const clearedFloor = S.floor;
  const prevCleared = S.cleared || 0;
  // 深度倍率の基準はラン開始時の最深踏破（S.depthRefBest）。ラン中は固定。
  const deepestBefore = (S.depthRefBest != null && isFinite(Number(S.depthRefBest)))
    ? Math.max(0, Math.round(Number(S.depthRefBest) || 0))
    : getTowerBestClearedFloor_();
  S.cleared = Math.max(prevCleared, clearedFloor);
  if (S.cleared > prevCleared) {
    const runTowerId = getActiveRunTowerId_();
    const floorPts = awardFloorClearPoints_(clearedFloor, deepestBefore, runTowerId);
    const depthMult = floorClearDepthMult_(clearedFloor, deepestBefore);
    if (floorPts > 0) {
      const baseMult = Number(CFG.ptFloor);
      const base = clearedFloor * (isFinite(baseMult) ? baseMult : 150);
      const rankBonus = (S.st && S.st.lastFloorRankBonusPts) ? S.st.lastFloorRankBonusPts : 0;
      const rankNote = rankBonus > 0
        ? (" ／🏆ランキング1位更新ボーナス +" + rankBonus + "pt（踏破の+50%）")
        : "";
      log(
        "地下 " + clearedFloor + " 階を 踏破！ +" + floorPts + "pt" +
        "（" + base + "×深度" + depthMult +
        "／基準最深" + deepestBefore + "階／踏破合計" + (S.st && S.st.ptsFloor ? S.st.ptsFloor : floorPts) +
        rankNote + "）"
      );
      if (rankBonus > 0) {
        try { pop("🏆 ランキング1位更新！", "crit", 0, true); } catch (_p) {}
        try { se("new_record"); } catch (_s) {}
      }
    }
    if (!S.practice) {
      noteTowerClearedFloor_(clearedFloor);
      try { saveRec(); } catch (_) {}
      // ランキングへ即反映（次階の1位判定を正確にするため）
      try {
        submitTowerRanking_(runTowerId, S.cleared, S.p && S.p.lv);
      } catch (_r) {}
    }
  }
  if (S.floor >= 100) return finishRun("clear");
  S.floor++;
  const p = S.p, mx = pMaxHp(p.lv), h = Math.min(mx - p.hp, Math.round(mx * CFG.stairHeal / 100));
  p.hp += h; p.mp = Math.min(pMaxMp(p.lv), p.mp + Math.round(pMaxMp(p.lv) * CFG.stairHeal / 100));
  enterFloor("地下 " + S.floor + " 階へ。ひといきついて HP " + h + " 回復。");
  autosave();
}

function finishRun(kind){
  S.st = ensurePointStats_(S.st);
  // 全滅時: 踏破記録は階段クリア済みの S.cleared のまま
  // （到達階 S.floor は踏破に含めない。導きのコンパスで戻った階で倒れても最深踏破は維持）
  const st = S.st;
  const r = {
    floor: S.floor,
    cleared: S.cleared || 0,
    lv: S.p.lv,
    ok: st.ok,
    total: st.total,
    kills: st.kills,
    acc: st.total ? Math.round(100 * st.ok / st.total) : 0,
    practice: S.practice,
    isNew: false,
    ptsQuiz: st.ptsQuiz,
    ptsFloor: st.ptsFloor,
    ptsBoss: st.ptsBoss,
    ptsTotal: st.ptsTotal,
    ptsPending: pendingDungeonPoints_()
  };
  // 最高記録: 自主終了は最深踏破階、全滅/クリアは到達階も考慮
  const bestCand = (kind === "retire")
    ? r.cleared
    : Math.max(S.floor || 0, r.cleared || 0);
  const runTowerId = getActiveRunTowerId_();
  if (!S.practice) {
    const prevBestCleared = getTowerBestClearedFloor_();
    if (r.cleared > 0) noteTowerClearedFloor_(r.cleared);
    if (bestCand > (REC.best || 0)) { REC.best = bestCand; r.isNew = true; }
    // 踏破記録の更新も「新記録」扱い
    if (r.cleared > prevBestCleared) r.isNew = true;
    saveTowerRec(REC, runTowerId);
  }
  // 最深踏破ランキング（踏破済み階＝cleared）を提出
  if (!S.practice && r.cleared > 0 && runTowerId) {
    try { submitTowerRanking_(runTowerId, r.cleared, r.lv); } catch (_) {}
  }
  if (kind === "over" || kind === "clear" || kind === "retire") {
    // ラン終了時はセーブを消す（コンパスで戻れる踏破階は REC に残さない＝新規スタート想定）
    // 最高記録 best / bestCleared は必ず残す
    if (!S.practice) {
      REC.save = null;
      saveTowerRec(REC, runTowerId);
    }
  }
  S.result = r; S.screen = kind;
  stopAllBgm_();
  render(); winEnd();
  if (kind === "clear") se("game_clear");
  else if (kind === "retire") se("flee");
  else se("game_over");
  if (r.isNew) se("new_record", 2600);
  const flushReason = kind === "clear" ? "clear" : (kind === "retire" ? "retire" : "over");
  flushDungeonPointsToAccount_(flushReason).then(function (d) {
    const earned = d && d.earnedPoints ? d.earnedPoints : 0;
    if (S.result) {
      S.result.ptsAwarded = earned;
      S.result.ptsPending = pendingDungeonPoints_();
    }
    render();
    winEnd();
  });
}

/* ==========================================================================
   🕹️ ソフトウェアパッド連動ロジック
   十字キー、A/B/X/Yボタン、START/SELECT/+/-ボタンの処理
   ========================================================================== */
function padAction(action){
  const nowH = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  if (nowH - lastHapticTs_ > 90) {
    lastHapticTs_ = nowH;
    haptic(20);
  }
  if(action==="up") handleDirection(0,-1);
  else if(action==="down") handleDirection(0,1);
  else if(action==="left") handleDirection(-1,0);
  else if(action==="right") handleDirection(1,0);
  else if(action==="A") handleButtonA();
  else if(action==="B") handleButtonB();
  else if(action==="X") handleButtonX();
  else if(action==="Y") handleButtonY();
  else if(action==="START" || action==="PLUS"){
    // ① メニューボタン (GB: START / Switch: PLUS)
    if(S.screen==="explore"){
      toggleFieldMenu();
    } else {
      openMenu();
    }
  }
  else if(action==="SELECT" || action==="MINUS" || action==="MENU"){
    // ② 設定ボタン (GB: SELECT / Switch: MINUS, HOME)
    const modal=$("#menuModal");
    if(modal && modal.classList.contains("open")) closeMenu();
    else openMenu();
  }
}

function handleDirection(dx,dy){
  const w = winEl();
  const root = $("#appRoot");
  const qp = $("#quizPane");
  const isQuizActive = root && root.classList.contains("is-quiz") && qp && qp.style.display !== "none";
  const quizHost = (isQuizActive && qp && qp.querySelector(".choices button")) ? qp : w;

  // 1. クイズ4択画面中
  if(quizHost && quizHost.querySelector(".choices button")){
    const cBtns = [...quizHost.querySelectorAll(".choices button:not(:disabled)")];
    if(cBtns.length){
      if(dx !== 0){
        if(choiceIndex % 2 === 0 && dx > 0 && choiceIndex + 1 < cBtns.length) choiceIndex++;
        else if(choiceIndex % 2 === 1 && dx < 0) choiceIndex--;
        else choiceIndex = (choiceIndex + dx + cBtns.length) % cBtns.length;
      } else if(dy !== 0){
        if(dy > 0 && choiceIndex + 2 < cBtns.length) choiceIndex += 2;
        else if(dy < 0 && choiceIndex - 2 >= 0) choiceIndex -= 2;
        else choiceIndex = (choiceIndex + dy + cBtns.length) % cBtns.length;
      }
      se("select");
      updatePadFocus();
      return;
    }
  }

  // 2. ウィンドウ内に難易度チップまたはコマンドボタンが存在する場合
  if(w){
    const chips = [...w.querySelectorAll(".dchip")];
    const cmdBtns = [...w.querySelectorAll(".btns button:not(:disabled)")];

    if(chips.length > 0){
      // 難易度行がある画面（戦闘画面など）
      if(padFocusRow === 0){
        // --- 難易度行にいる時 ---
        if(dx !== 0){
          // 左右キーで難易度1〜10を変更
          changeDiff(dx);
          return;
        } else if(dy > 0){
          // ↓キー押し込みでコマンド行へ移動！
          if(cmdBtns.length){
            padFocusRow = 1;
            padBtnIndex = 0;
            se("select");
            updatePadFocus();
          }
          return;
        }
      } else {
        // --- コマンド行にいる時 ---
        if(dy < 0){
          // ↑キーで難易度行へ復帰！
          padFocusRow = 0;
          se("select");
          updatePadFocus();
          return;
        } else if(dx !== 0 || dy > 0){
          // 左右キーまたは↓キーでコマンド選択を循環
          if(cmdBtns.length){
            const step = (dx !== 0 ? dx : dy);
            padBtnIndex = (padBtnIndex + step + cmdBtns.length) % cmdBtns.length;
            se("select");
            updatePadFocus();
          }
          return;
        }
      }
    } else if(cmdBtns.length > 0){
      // 探索中かつメニュー非表示時（.explore-idle）は十字キーで直接マップ移動！
      if(S.screen === "explore" && !w.querySelector(".explore-menu")){
        move(dx, dy);
        return;
      }
      // 難易度行がないボタン一覧（探索メニュー、リザルト、階段など）
      padFocusRow = 1;
      const step = (dx !== 0 ? dx : dy);
      padBtnIndex = (padBtnIndex + step + cmdBtns.length) % cmdBtns.length;
      se("select");
      updatePadFocus();
      return;
    }
  }

  // 3. 探索画面の通常移動
  if(S.screen==="explore"){
    move(dx,dy);
  }
}

function handleButtonA(){
  const w = winEl(); if(!w) return;
  const root = $("#appRoot");
  const qp = $("#quizPane");
  const isQuizActive = root && root.classList.contains("is-quiz") && qp && qp.style.display !== "none";
  const quizHost = (isQuizActive && qp && qp.querySelector(".choices button")) ? qp : w;

  // 1. クイズ4択画面中なら選択中の選択肢を実行
  const cBtns = [...quizHost.querySelectorAll(".choices button:not(:disabled)")];
  if(cBtns.length){
    choiceIndex = Math.max(0, Math.min(cBtns.length - 1, choiceIndex));
    if(cBtns[choiceIndex]){
      cBtns[choiceIndex].click();
      return;
    }
  }

  // 2. テキスト入力クイズの送信ボタン
  const qFormSubmit = $("#qform button[type=submit]");
  if(qFormSubmit && !qFormSubmit.disabled){ qFormSubmit.click(); return; }

  // 3. ワープフォーム送信ボタン
  const wFormSubmit = $("#wform button[type=submit]");
  if(wFormSubmit && !wFormSubmit.disabled){ wFormSubmit.click(); return; }

  // 4. 難易度行にいる時にAボタンを押した場合はコマンド行へ移動
  const chips = [...w.querySelectorAll(".dchip")];
  const cmdBtns = [...w.querySelectorAll(".btns button:not(:disabled)")];

  if(chips.length > 0 && padFocusRow === 0){
    if(cmdBtns.length){
      padFocusRow = 1;
      padBtnIndex = 0;
      se("decide");
      updatePadFocus();
      return;
    }
  }

  // 5. コマンド行にいる時: 現在フォーカス中のコマンドを実行
  if(cmdBtns.length){
    padBtnIndex = Math.max(0, Math.min(cmdBtns.length - 1, padBtnIndex));
    if(cmdBtns[padBtnIndex]){
      cmdBtns[padBtnIndex].click();
      return;
    }
  }

  // 6. 探索時
  if(S.screen==="explore"){
    se("decide");
  }
}

function handleButtonB(){
  const modal = $("#menuModal");
  if(modal && modal.classList.contains("open")){
    closeMenu();
    return;
  }
  const w = winEl(); if(!w) return;

  // 探索メニューが開いていれば閉じる（時間切れ時はセーブ画面を維持）
  if(S.screen === "explore" && w.querySelector(".explore-menu")){
    if (isPlayTimeExhausted_()) {
      se("disabled");
      winExploreMenuTimeUp_();
      return;
    }
    se("cancel");
    winExplore("どちらへ すすむ？");
    return;
  }

  // もどるボタンがあれば実行
  const backBtn = $("#back");
  if(backBtn && !backBtn.disabled){ backBtn.click(); return; }

  // 戦闘中、コマンド行にいるなら難易度行に戻る
  const chips = [...w.querySelectorAll(".dchip")];
  if(chips.length > 0 && padFocusRow === 1){
    padFocusRow = 0;
    se("cancel");
    updatePadFocus();
    return;
  }

  // 戦闘中なら「にげる」ショートカット
  const fleeBtn = $("#cF");
  if(fleeBtn && !fleeBtn.disabled){ fleeBtn.click(); return; }

  se("cancel");
}

function handleButtonX(){
  // 🎒 どうぐショートカット
  const bagBtn = $("#bag") || $("#cH");
  if(bagBtn && !bagBtn.disabled){ bagBtn.click(); }
  else { se("select"); }
}

function handleButtonY(){
  // 🗡️ とくぎ / そうびショートカット
  const skBtn = $("#cQ") || $("#eqb");
  if(skBtn && !skBtn.disabled){ skBtn.click(); }
  else { se("select"); }
}


/* ==========================================================================
   📱 🖥️ 画面レイアウト構築 (HTMLジェネレーター)
   ========================================================================== */
let currentDisplayMode = "auto"; // "auto" | "gb" | "switch"

/** クイズUI表示中か（向き変更で DOM 再生成すると致命的に壊れる） */
function isDungeonQuizUiActive_() {
  const root = $("#appRoot");
  return !!(root && root.classList.contains("is-quiz"));
}
let pendingLayoutRefresh_ = false;

/** 現在の向き／設定から望む mode-gb / mode-switch クラス */
function getDesiredDungeonModeClass_() {
  const isLandscape = window.innerWidth > window.innerHeight;
  let mode = currentDisplayMode;
  if (mode === "auto") mode = isLandscape ? "switch" : "gb";
  return mode === "switch" ? "mode-switch" : "mode-gb";
}

/**
 * クイズ後などに保留したレイアウト再生成を、安全なタイミングで適用する。
 * 既に正しい mode なら HTML を作り直さない（真っ暗化の主因を回避）。
 */
function tryApplyPendingLayoutRefresh_() {
  if (!pendingLayoutRefresh_) return;
  if (isDungeonQuizUiActive_()) return;
  // 戦闘演出の最中に DOM を壊さない
  if (S && S.screen === "battle") return;
  const root = $("#appRoot");
  const desired = getDesiredDungeonModeClass_();
  if (root && root.classList.contains(desired) && root.querySelector("#win") && root.querySelector("#stage")) {
    pendingLayoutRefresh_ = false;
    return;
  }
  pendingLayoutRefresh_ = false;
  try {
    applyLayout({ force: true });
  } catch (_e) {
    pendingLayoutRefresh_ = false;
  }
}

function applyLayout(opts){
  const force = !!(opts && opts.force);
  // クイズ中の orientation 切替で appRoot を作り直すと、回答不能／コールバック孤児化→体感クラッシュになる
  if (!force && isDungeonQuizUiActive_()) {
    pendingLayoutRefresh_ = true;
    return;
  }

  const desiredClass = getDesiredDungeonModeClass_();
  const root = $("#appRoot");
  if (!root) return;

  const canReuse =
    root.classList.contains(desiredClass) &&
    root.querySelector("#win") &&
    root.querySelector("#stage");

  // 向き変更の保留解消など「ソフト」時だけシェル再利用。
  // startDungeonWithTower の force では、再利用してもパッド再バインドは必ず行う。
  if (canReuse && !force) {
    pendingLayoutRefresh_ = false;
    root.classList.remove("is-quiz");
    const qpKeep = $("#quizPane");
    if (qpKeep) {
      qpKeep.style.display = "none";
      try { qpKeep.innerHTML = ""; } catch (_q) {}
    }
    return;
  }

  pendingLayoutRefresh_ = false;
  if (!canReuse) {
    root.className = desiredClass;
    if (desiredClass === "mode-switch") {
      renderSwitchHTML(root);
    } else {
      renderGameBoyHTML(root);
    }
  } else {
    // force + 同 mode: シェルは残しつつクイズ残骸だけ掃除
    root.classList.remove("is-quiz");
    const qpKeep = $("#quizPane");
    if (qpKeep) {
      qpKeep.style.display = "none";
      try { qpKeep.innerHTML = ""; } catch (_q) {}
    }
  }

  bindPadButtons();
  try { render(); } catch (_r) {}
  ensurePlayTimeTicker_();
  updatePlayTimeHud_();

  // 現在の画面に応じたウィンドウを確実に再描画
  try {
    if (S.screen === "title") {
      winTitle();
    } else if (S.screen === "explore") {
      winExplore(S.floor % 10 === 0 ? "つよい けはいが する…" : "どちらへ すすむ？");
    } else if (S.screen === "battle") {
      if (S.b && S.b.m) winCmd("どうする？");
    } else if (S.screen === "over" || S.screen === "clear" || S.screen === "retire") {
      winEnd();
    }
    // tower_select は塔選択DOM側。ここは触らない（直後に start/resume が描画する）
  } catch (_w) {}
}

function renderGameBoyHTML(root){
  root.innerHTML = `
    <div class="screen-wrapper">
      <header class="top-nav">
        <div class="top-left">
          <button class="btn-back-menu" id="topBackBtn" type="button" aria-label="戻る">◀ 戻る</button>
          <h1 class="game-title">単語迷宮<small>百階</small><span id="playTimeRemain" class="play-time-remain" aria-live="polite">残り —</span></h1>
        </div>
        <div class="top-right">
          <div class="best-tag">最高 <b id="best">—</b></div>
          <button class="btn-menu-trigger" id="topMenuBtn" type="button">⚙️ MENU</button>
        </div>
      </header>

      <div class="screen-body">
        <div class="battle-main" id="battleMain">
          <div class="stagewrap">
            <div id="stage"></div>
            <div id="fx"></div>
          </div>

          <div class="hud" id="hudBar"></div>

          <div class="window-cmd" id="win"></div>
        </div>

        <div class="quiz-pane" id="quizPane" style="display:none;"></div>
      </div>
    </div>

    <!-- ゲームボーイ風下部操作パネル -->
    <div class="gb-pad-area">
      <div class="gb-top-row">
        <!-- 十字キー -->
        <div class="dpad-cross">
          <button class="dpad-up" data-act="up" type="button" aria-label="上">▲</button>
          <button class="dpad-down" data-act="down" type="button" aria-label="下">▼</button>
          <button class="dpad-left" data-act="left" type="button" aria-label="左">◀</button>
          <button class="dpad-right" data-act="right" type="button" aria-label="右">▶</button>
          <div class="dpad-center"></div>
        </div>

        <!-- B / A ボタン (斜め配置) -->
        <div class="gb-ab-group">
          <div class="gb-btn-wrap">
            <button class="gb-round-btn" data-act="B" type="button" aria-label="Bボタン">B</button>
            <span class="gb-btn-label">CANCEL</span>
          </div>
          <div class="gb-btn-wrap">
            <button class="gb-round-btn" data-act="A" type="button" aria-label="Aボタン">A</button>
            <span class="gb-btn-label">ACTION</span>
          </div>
        </div>
      </div>

      <!-- SELECT / START ボタン -->
      <div class="gb-bottom-row">
        <div class="gb-pill-wrap">
          <button class="gb-pill-btn" data-act="SELECT" type="button" aria-label="SELECT"></button>
          <span class="gb-pill-label">SELECT</span>
        </div>
        <div class="gb-pill-wrap">
          <button class="gb-pill-btn" data-act="START" type="button" aria-label="START"></button>
          <span class="gb-pill-label">START</span>
        </div>
      </div>
    </div>
  `;
}

function renderSwitchHTML(root){
  root.innerHTML = `
    <!-- 左Joy-Con (Blue) -->
    <div class="switch-joycon joycon-left">
      <button class="joycon-btn-minus" data-act="MINUS" type="button" aria-label="マイナスボタン">ー</button>
      
      <div class="stick-deco">
        <div class="stick-deco-inner"></div>
      </div>

      <div class="switch-dpad">
        <button class="s-dpad-up" data-act="up" type="button" aria-label="上">▲</button>
        <button class="s-dpad-down" data-act="down" type="button" aria-label="下">▼</button>
        <button class="s-dpad-left" data-act="left" type="button" aria-label="左">◀</button>
        <button class="s-dpad-right" data-act="right" type="button" aria-label="右">▶</button>
      </div>

      <button class="btn-capture" data-act="SELECT" type="button" aria-label="キャプチャボタン"></button>
    </div>

    <!-- 中央 スクリーン本体 -->
    <div class="screen-wrapper">
      <header class="top-nav">
        <div class="top-left">
          <button class="btn-back-menu" id="topBackBtn" type="button" aria-label="戻る">◀ 戻る</button>
          <h1 class="game-title">単語迷宮<small>百階</small><span id="playTimeRemain" class="play-time-remain" aria-live="polite">残り —</span></h1>
        </div>
        <div class="top-right">
          <div class="best-tag">最高 <b id="best">—</b></div>
          <button class="btn-menu-trigger" id="topMenuBtn" type="button">⚙️ MENU</button>
        </div>
      </header>

      <div class="screen-body">
        <div class="battle-main" id="battleMain">
          <div class="stagewrap">
            <div id="stage"></div>
            <div id="fx"></div>
          </div>

          <div class="hud" id="hudBar"></div>

          <div class="window-cmd" id="win"></div>
        </div>

        <div class="quiz-pane" id="quizPane" style="display:none;"></div>
      </div>
    </div>

    <!-- 右Joy-Con (Red) -->
    <div class="switch-joycon joycon-right">
      <button class="joycon-btn-plus" data-act="PLUS" type="button" aria-label="プラスボタン">＋</button>

      <div class="switch-abxy">
        <button class="s-btn-x" data-act="X" type="button" aria-label="Xボタン">X</button>
        <button class="s-btn-a" data-act="A" type="button" aria-label="Aボタン">A</button>
        <button class="s-btn-b" data-act="B" type="button" aria-label="Bボタン">B</button>
        <button class="s-btn-y" data-act="Y" type="button" aria-label="Yボタン">Y</button>
      </div>

      <div class="stick-deco">
        <div class="stick-deco-inner"></div>
      </div>

      <button class="btn-home" data-act="MENU" type="button" aria-label="HOMEボタン">⌂</button>
    </div>
  `;
}

function bindPadButtons(){
  $$("[data-act]").forEach(b=>{
    b.addEventListener("pointerdown",e=>{
      e.preventDefault();
      b.classList.add("active");
      padAction(b.dataset.act);
    });
    const clear=()=>{ b.classList.remove("active"); };
    b.addEventListener("pointerup", clear);
    b.addEventListener("pointerleave", clear);
    b.addEventListener("pointercancel", clear);
  });

  const mBtn = $("#topMenuBtn");
  if(mBtn) mBtn.onclick = ()=>openMenu();

  const bBtn = $("#topBackBtn");
  if (bBtn) {
    bBtn.onclick = (e) => {
      e.preventDefault();
      handleTopBack();
    };
  }
}

let lastIsLandscape = window.innerWidth > window.innerHeight;
window.addEventListener("resize", function () {
  if (!isDungeonActive()) return;
  const curLandscape = window.innerWidth > window.innerHeight;
  if (currentDisplayMode === "auto" && curLandscape !== lastIsLandscape) {
    lastIsLandscape = curLandscape;
    if (isDungeonQuizUiActive_()) {
      pendingLayoutRefresh_ = true;
      return;
    }
    applyLayout();
  }
});


/* ==========================================================================
   ⚙️ メニューモーダル管理
   ========================================================================== */
function openMenu(tabId="tab-sound"){
  se("menu_open");
  const modal = $("#menuModal");
  modal.classList.add("open");
  switchMenuTab(tabId);
  renderStatus();
  renderLog();
  renderTune();
  updateSoundUI();
}

function closeMenu(){
  se("cancel");
  const modal = $("#menuModal");
  modal.classList.remove("open");
}

function switchMenuTab(tabId){
  $$(".menu-tab-btn").forEach(b=>{
    b.classList.toggle("active", b.dataset.tab === tabId);
  });
  $$(".tab-content").forEach(c=>{
    c.classList.toggle("active", c.id === tabId);
  });
}

$("#modalCloseBtn").onclick = closeMenu;
$("#menuModal").onclick = (e)=>{
  if(e.target === $("#menuModal")) closeMenu();
};

$$(".menu-tab-btn").forEach(b=>{
  b.onclick = ()=>{
    se("select");
    switchMenuTab(b.dataset.tab);
  };
});

/* サウンドコントロール イベント */
$("#mSeMute").onclick = ()=>{
  seOn = !seOn; saveSnd(); updateSoundUI(); se("select");
};
$("#mBgmMute").onclick = ()=>{
  bgmOn = !bgmOn; saveSnd(); updateSoundUI(); bgmUpdate();
};

$("#mSeVol").oninput = (e)=>{
  seVol = parseFloat(e.target.value);
  $("#mSeVolTxt").textContent = Math.round(seVol*100)+"%";
  saveSnd();
};
$("#mSeVol").onchange = ()=>se("select");

$("#mBgmVol").oninput = (e)=>{
  bgmVol = parseFloat(e.target.value);
  $("#mBgmVolTxt").textContent = Math.round(bgmVol*100)+"%";
  saveSnd();
  if(bgmCur && BGM[bgmCur]) BGM[bgmCur].volume = bgmVol;
};

$("#mAutoLoadBtn").onclick = ()=>{
  audioLoadPromise_ = null;
  loadDungeonAudioFromCache_().then(function () { se("decide"); });
};
$("#mDirBtn").onclick = ()=> $("#mInputSeDir").click();
$("#mFileBtn").onclick = ()=> $("#mInputSeFiles").click();

[["#mInputSeDir"],["#mInputSeFiles"]].forEach(([id])=>$(id).addEventListener("change",e=>{
  const n = seLoadFromFiles(e.target.files||[]);
  e.target.value="";
  if(!n){
    $("#mSoundStatus").textContent = "se01_〜 や BGM01_〜 で始まるファイルが見つかりませんでした";
  }else{
    se("decide"); bgmUpdate();
  }
}));

/* サウンドテスター一覧の構築 */
function buildSoundTestGrid(){
  const grid = $("#soundTestGrid"); if(!grid) return;
  grid.innerHTML = AUDIO_MANIFEST.map(item=>`
    <button class="st-btn" data-st-type="${item.type}" data-st-id="${item.id}" type="button">
      ▶ ${item.name}
    </button>
  `).join("");

  grid.querySelectorAll(".st-btn").forEach(b=>{
    b.onclick = ()=>{
      const type = b.dataset.stType;
      const id = b.dataset.stId;
      if(type==="bgm"){
        const num = +id;
        if(BGM[num]){
          if(bgmCur && BGM[bgmCur] && bgmCur !== num) {
            BGM[bgmCur].pause();
            BGM[bgmCur].currentTime = 0;
            bgmReleaseBuffer_(BGM[bgmCur]);
          }
          bgmCur = num;
          setupBgmElement(BGM[num], num);
          bgmRestoreSrc_(BGM[num]);
          BGM[num].preload = "auto";
          BGM[num].currentTime = 0;
          BGM[num].volume = bgmVol;
          BGM[num].play().catch(()=>{});
        }else{
          alert("このBGMはまだ読み込まれていません。");
        }
      }else{
        if(SE[id]){
          try{
            SE[id].currentTime = 0;
            SE[id].volume = seVol;
            const pr = SE[id].play();
            if(pr) pr.catch(e => console.warn("SE play failed:", e));
          }catch(e){
            console.warn("SE error:", e);
          }
        }else{
          alert("この効果音はまだ読み込まれていません。");
        }
      }
    };
  });
}

/* デバッグテスター・チートボタン イベント（存在チェック付き） */
  if ($("#chHeal")) { $("#chHeal").onclick = ()=>{ if(!S.p) return; S.p.hp = pMaxHp(S.p.lv); S.p.mp = pMaxMp(S.p.lv); log("【テスター】HPとMPを全回復した！"); render(); pop("💖 全回復！","heal",0,true); se("heal_hp"); }; }
  if ($("#chGauge")) { $("#chGauge").onclick = ()=>{ if(!S.p) return; S.p.gauge = 100; log("【テスター】必殺ゲージをMAX(100%)にした！"); render(); pop("💥 必殺MAX！","crit",0,true); se("special_start"); }; }
  if ($("#chItems")) { $("#chItems").onclick = ()=>{ if(!S.p) return; Object.keys(S.p.it).forEach(k=>S.p.it[k]+=5); log("【テスター】どうぐを各5個補充した！"); render(); pop("🎒 アイテム補充！","guard",0,true); se("chest"); }; }
  if ($("#chGear")) { $("#chGear").onclick = ()=>{ if(!S.p) return; S.p.gearMax = 10; S.p.eq = fullSet(10); log("【テスター】最高位のオリハルコン装備一式を装備した！"); render(); pop("🛡️ 最強装備！","guard",0,true); se("gear_get"); }; }
  if ($("#chSkip")) { $("#chSkip").onclick = ()=>{ if(!S.p) return; log("【テスター】階段を降りて次の階へスキップした！"); closeMenu(); descend(); }; }
  if ($("#chBattle")) { $("#chBattle").onclick = ()=>{ if(!S.p) return; closeMenu(); startBattle(null, {t:"mon", a:ri(4)}, false); }; }
  if ($("#chBoss")) { $("#chBoss").onclick = ()=>{ if(!S.p) return; closeMenu(); startBattle(null, {t:"boss"}, false); }; }
(function bindResetSaveBtn_() {
  const rSaveBtn = $("#mResetSaveBtn");
  if (!rSaveBtn) return;
  rSaveBtn.onclick = function () {
    if (confirm("この塔のセーブデータを初期化しますか？（最高記録もリセットされます）")) {
      REC = { best: 0, bestCleared: 0, save: null };
      saveTowerRec(REC, getActiveRunTowerId_());
      renderStatus();
      try { renderTowerCards(); } catch (_) {}
      alert("この塔のセーブデータを初期化しました。");
    }
  };
})();

/* 画面モード切り替え */
$$(".mode-btn").forEach(b=>{
  b.onclick = ()=>{
    $$(".mode-btn").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    currentDisplayMode = b.dataset.mode;
    applyLayout();
    se("select");
  };
});

/* 触覚振動トグル */
const hapticsEl = $("#mHapticsToggle");
  if (hapticsEl) {
    hapticsEl.onchange = (e) => {
      hapticsEnabled = e.target.checked;
    };
  }


/* ==========================================================================
   🛠️ バランス調整 (テスター用 SCHEMA 管理)
   ========================================================================== */
function renderTable(){
  const tbl=$("#mTtable"); if(!tbl) return;
  let h="<tr><th>階</th><th>想定Lv</th><th>主HP</th><th>主攻</th><th>主防</th><th>敵HP</th><th>敵攻</th><th>必要攻撃</th><th>耐久</th><th>竜HP</th><th>竜攻</th></tr>";
  for(const f of [1,10,30,50,80,100]){
    const s=monStats(f,archOf(0),false), b=f%10===0?monStats(f,archOf(0),true):null;
    h+="<tr><td>"+f+"</td><td>"+f+"</td><td>"+pMaxHp(f)+"</td><td>"+expAtk(f)+"</td><td>"+expDef(f)+"</td><td>"+s.hp+"</td><td>"+s.atk+"</td><td>"+kHits(f).toFixed(1)+"</td><td>"+nHits(f).toFixed(1)+"</td><td>"+(b?b.hp:"—")+"</td><td>"+(b?b.atk:"—")+"</td></tr>";
  }
  tbl.innerHTML=h;
}

function buildParams(){
  const pBox=$("#mParams"); if(!pBox) return;
  const open=[...document.querySelectorAll("#mParams .pgroup")].map(d=>d.open);
  pBox.innerHTML=SCHEMA.map((g,gi)=>'<details class="pgroup"'+(open[gi]?" open":"")+'><summary>'+g[0]+'</summary>'+g[1].map(r=>'<label class="prow" for="p_'+r[0]+'"><span>'+r[1]+'</span><input type="number" id="p_'+r[0]+'" min="'+r[3]+'" max="'+r[4]+'" step="'+r[5]+'" value="'+CFG[r[0]]+'"></label>').join("")+'</details>').join("");
  SCHEMA.forEach(g=>g[1].forEach(r=>{
    const el=$("#p_"+r[0]);
    if(el) el.addEventListener("change",e=>{
      let v=parseFloat(e.target.value); if(!isFinite(v)) v=DEF[r[0]];
      v=Math.max(r[3],Math.min(r[4],v)); CFG[r[0]]=v; e.target.value=v; applyCfg();
    });
  }));
}

function applyCfg(){
  saveCfg(); renderTable();
  if(S.p&&(S.screen==="explore"||S.screen==="battle")){
    S.p.hp=Math.max(1,Math.min(S.p.hp,pMaxHp(S.p.lv)));
    S.p.mp=Math.min(S.p.mp,pMaxMp(S.p.lv));
    renderStage(); renderStatus();
  }
}
function renderTune(){ buildParams(); renderTable(); }

let resetArmed=false;
const cResetBtn = $("#mCfgReset");
  if (cResetBtn) {
    cResetBtn.onclick = () => {
      if (!resetArmed) { resetArmed = true; if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "もう一度押すとすべての数値が初期値に戻ります。"; return; }
      resetArmed = false; Object.assign(CFG, DEF); buildParams(); applyCfg();
      if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "初期値に戻しました。";
    };
  }
  const cOutBtn = $("#mCfgOut");
  if (cOutBtn) {
    cOutBtn.onclick = () => {
      const t = JSON.stringify(CFG); if ($("#mCfgText")) $("#mCfgText").value = t;
      const done = () => { if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "設定JSONを書き出しました。"; };
      try { navigator.clipboard.writeText(t).then(() => { if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "設定をクリップボードにコピーしました！"; }, done); } catch (e) { done(); }
    };
  }
  const cInBtn = $("#mCfgIn");
  if (cInBtn) {
    cInBtn.onclick = () => {
      try {
        const o = JSON.parse($("#mCfgText") ? $("#mCfgText").value : "");
        if (!o || typeof o !== "object") throw 0;
        setCfg(o); buildParams(); applyCfg();
        if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "設定を読み込みました。";
      } catch (e) {
        if ($("#mCfgMsg")) $("#mCfgMsg").textContent = "読み込めませんでした。正しいJSON形式で貼り付けてください。";
      }
    };
  }
  const tryBtn = $("#mTryBtn");
  if (tryBtn) {
    tryBtn.onclick = () => {
      const fInp = $("#mTryF");
      const f = fInp ? Math.max(1, Math.min(100, Math.round(+fInp.value || 1))) : 1;
      closeMenu();
      start(f, true);
    };
  }


/* ==========================================================================
   🎮 入力イベント (キーボード & タッチスワイプ & マップタップ)
   ========================================================================== */
document.addEventListener("click",e=>{ if(!isDungeonActive()) return; if(!isDungeonActive()) return;
  const b=e.target.closest("button");
  if(!b||b.disabled||b.type==="submit"||b.id==="topBackBtn"||b.closest(".choices,.dpad-cross,.switch-dpad,.switch-abxy,.gb-ab-group,.menu-card"))return;
  const id=b.id;
  if(b.classList.contains("dchip")) se("select");
  else if(id==="back") se("cancel");
  else if(["bag","eqb","cQ","cH"].includes(id)) se("menu_open");
  else if(["cA","cF","dG","dE","next","cont"].includes(id)||b.dataset.k!=null||b.dataset.it!=null) se("decide");
},true);

// マップタップ移動
document.addEventListener("click",e=>{
  const c=e.target.closest(".c.adj"); if(!c||!S.map) return;
  const i=+c.dataset.i, x=i%W, y=(i-x)/W;
  move(x-S.map.px, y-S.map.py);
});

// マップ上スワイプ移動
let sw=null;
document.addEventListener("touchstart",e=>{ if(!isDungeonActive()) return;
  if(e.target.closest(".map")){
    const t=e.touches[0]; sw=[t.clientX,t.clientY];
  }
},{passive:true});
document.addEventListener("touchend",e=>{
  if(!sw) return;
  const t=e.changedTouches[0], dx=t.clientX-sw[0], dy=t.clientY-sw[1]; sw=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<26) return;
  e.preventDefault();
  if(Math.abs(dx)>Math.abs(dy)) move(dx>0?1:-1, 0);
  else move(0, dy>0?1:-1);
});

// 物理キーボードをソフトウェアキーボードの各キーに対応するショートカットとして捕捉
window.addEventListener("keydown", e => { if(!isDungeonActive()) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^F\d+$/.test(e.key)) return;

  const qin = document.getElementById("qin");
  const isTypingActive = qin && document.body.contains(qin) && !qin.disabled;

  if (isTypingActive && window.AppKeyboard && window.AppKeyboard.activeInstance) {
    const handled = window.AppKeyboard.sendKey(e.code, e.key, e.shiftKey);
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
  }
}, true);

// キーボード操作 (矢印キー, WASD, 数字キー, Enter, Space, Esc, Z, X)
document.addEventListener("keydown",e=>{ if(!isDungeonActive()) return;
  // 穴埋め中：INPUT フォーカス中でも ←→ / Backspace / Enter / 文字入力を優先
  if (dungeonFillCtrl_) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      dungeonFillCtrl_.move(-1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      dungeonFillCtrl_.move(1);
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      dungeonFillCtrl_.backspace();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      dungeonFillCtrl_.submit();
      return;
    }
    if (!dungeonFillCtrl_.is4choice && e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      dungeonFillCtrl_.input(e.key);
      return;
    }
    // 穴埋め中はマップ移動キーを無効化（WASD / 上下矢印）
    if (e.key === "ArrowUp" || e.key === "ArrowDown" ||
        e.key === "w" || e.key === "W" || e.key === "s" || e.key === "S" ||
        e.key === "a" || e.key === "A" || e.key === "d" || e.key === "D") {
      e.preventDefault();
      return;
    }
  }
  if(e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA") return;
  if(e.key==="Escape"){
    const modal=$("#menuModal");
    if(modal.classList.contains("open")) closeMenu();
    else openMenu();
    return;
  }

  // Mキー / Tabキーで探索メニュー開閉
  if(e.key === "m" || e.key === "M" || e.key === "Tab"){
    e.preventDefault();
    if(S.screen === "explore") toggleFieldMenu();
    else openMenu();
    return;
  }

  // クイズ用キー（4択の数字／算数テンキー）
  if (quizKey && /^[0-9]$/.test(e.key)) {
    e.preventDefault();
    quizKey(e.key);
    return;
  }
  if (quizKey && quizKey.handlesNav && (e.key === "Enter" || e.key === "Backspace")) {
    e.preventDefault();
    quizKey(e.key);
    return;
  }

  // 十字キー (ArrowUp, ArrowDown, ArrowLeft, ArrowRight) および WASD
  const k={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[e.key];
  if(k){
    e.preventDefault();
    handleDirection(k[0], k[1]);
    return;
  }

  // Aボタン相当 (Enter, Space, Z, J)
  if(e.key==="Enter" || e.key===" " || e.key==="z" || e.key==="Z" || e.key==="j" || e.key==="J"){
    e.preventDefault();
    handleButtonA();
    return;
  }

  // Bボタン相当 (Backspace, x, X, k, K)
  if(e.key==="Backspace" || e.key==="x" || e.key==="X" || e.key==="k" || e.key==="K"){
    e.preventDefault();
    handleButtonB();
    return;
  }
});


/* ==========================================================================
   🚀 起動ブートストラップ
   ========================================================================== */
function boot(d){
  if(d&&d.CFG) setCfg(d.CFG);
  applyLayout();
  buildSoundTestGrid();
  renderTune();
  autoLoadRelativeAudio();
  if(window.AppKeyboard) AppKeyboard.init();

  if(d&&d.S&&d.S.p&&d.S.p.it&&(d.S.screen==="explore"||d.S.screen==="battle")){
    S=d.S; S.p.it=fillItems(S.p.it); fillGear(S.p,S.cleared);
    render();
    if(S.screen==="battle") winCmd("どうする？"); else winExplore("どちらへ すすむ？");
  }else{
    S={screen:"title"};
    render();
    winTitle();
  }
}

// boot will be invoked via startDungeonWithTower() or openDungeonGame()


/* ==========================================================================
   Virtual Keyboard System (keyboard-export/virtual-keyboard.js より移植)
   ========================================================================== */
/**
 * Virtual Keyboard System (VirtualKeyboard)
 * 
 * 英語・日本語（QWERTYローマ字 / JISかな）両対応 高機能オンスクリーンキーボード
 * - 依存ライブラリなし（Vanilla JS）
 * - タッチデバイス対応（pointerdown 最適化、タップ遅延・ダブルタップ拡大防止）
 * - 大文字/小文字/CapsLock (Shift長押し)
 * - 日本語ローマ字入力リアルタイム変換（拗音・促音・撥音・n自動確定）
 * - JISひらがな配列 ＆ 濁点/半濁点の後付け結合
 * - ひらがな ⇔ カタカナ 相互変換トグル
 * - 動的スケーリング（--kb-scale, --vk-font-px, --vk-pad-px）
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.VirtualKeyboard = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --- ローマ字・かな変換テーブル構築 ---
  let _romajiPairs = null;
  function getRomajiPairs() {
    if (_romajiPairs) return _romajiPairs;
    const M = {};
    const V = ["a", "i", "u", "e", "o"];
    const VA = ["あ", "い", "う", "え", "お"];
    V.forEach((v, i) => { M[v] = VA[i]; });

    function row(prefix, chars) {
      const arr = chars.split("");
      V.forEach((v, i) => {
        if (arr[i]) M[prefix + v] = arr[i];
      });
    }
    row("k", "かきくけこ");
    row("g", "がぎぐげご");
    row("s", "さしすせそ");
    row("z", "ざじずぜぞ");
    row("t", "たちつてと");
    row("d", "だぢづでど");
    row("n", "なにぬねの");
    row("h", "はひふへほ");
    row("b", "ばびぶべぼ");
    row("p", "ぱぴぷぺぽ");
    row("m", "まみむめも");
    row("r", "らりるれろ");
    M["ya"] = "や"; M["yi"] = "い"; M["yu"] = "ゆ"; M["ye"] = "いぇ"; M["yo"] = "よ";
    M["wa"] = "わ"; M["wi"] = "うぃ"; M["we"] = "うぇ"; M["wo"] = "を"; M["wu"] = "う";
    M["shi"] = "し"; M["si"] = "し";
    M["chi"] = "ち"; M["ti"] = "ち";
    M["tsu"] = "つ"; M["tu"] = "つ";
    M["fu"] = "ふ"; M["hu"] = "ふ";
    M["ji"] = "じ"; M["zi"] = "じ";

    const yoGo = [
      ["ky", "きゃ", "きゅ", "きょ"],
      ["gy", "ぎゃ", "ぎゅ", "ぎょ"],
      ["sh", "しゃ", "しゅ", "しょ"],
      ["ch", "ちゃ", "ちゅ", "ちょ"],
      ["ny", "にゃ", "にゅ", "にょ"],
      ["hy", "ひゃ", "ひゅ", "ひょ"],
      ["by", "びゃ", "びゅ", "びょ"],
      ["py", "ぴゃ", "ぴゅ", "ぴょ"],
      ["my", "みゃ", "みゅ", "みょ"],
      ["ry", "りゃ", "りゅ", "りょ"],
      ["jy", "じゃ", "じゅ", "じょ"],
      ["j", "じゃ", "じゅ", "じょ"]
    ];
    yoGo.forEach(rowY => {
      const p = rowY[0];
      M[p + "a"] = rowY[1];
      M[p + "u"] = rowY[2];
      M[p + "o"] = rowY[3];
    });

    M["nn"] = "ん"; M["xn"] = "ん";
    M["vu"] = "ゔ"; M["va"] = "ゔぁ"; M["vi"] = "ゔぃ"; M["ve"] = "ゔぇ"; M["vo"] = "ゔぉ";
    M["xtu"] = "っ"; M["xtsu"] = "っ"; M["ltu"] = "っ"; M["ltsu"] = "っ";
    M["xa"] = "ぁ"; M["xi"] = "ぃ"; M["xu"] = "ぅ"; M["xe"] = "ぇ"; M["xo"] = "ぉ";
    M["la"] = "ぁ"; M["li"] = "ぃ"; M["lu"] = "ぅ"; M["le"] = "ぇ"; M["lo"] = "ぉ";
    M["xya"] = "ゃ"; M["xyu"] = "ゅ"; M["xyo"] = "ょ";
    M["lya"] = "ゃ"; M["lyu"] = "ゅ"; M["lyo"] = "ょ";

    // 促音 (kk, ss, tt, pp, gg, bb, zz, etc.)
    ["k", "s", "t", "p", "g", "b", "z", "d", "j", "c"].forEach(c => {
      V.forEach(v => {
        const one = M[c + v];
        if (one) M[c + c + v] = "っ" + one;
      });
    });
    M["ssa"] = "っさ"; M["ssi"] = "っし"; M["ssu"] = "っす"; M["sse"] = "っせ"; M["sso"] = "っそ";
    M["tta"] = "った"; M["tti"] = "っち"; M["ttu"] = "っつ"; M["tte"] = "って"; M["tto"] = "っと";
    M["hha"] = "っは"; M["hhi"] = "っひ"; M["hhu"] = "っふ"; M["hhe"] = "っへ"; M["hho"] = "っほ";
    M["aa"] = "ああ"; M["ii"] = "いい"; M["uu"] = "うう"; M["ee"] = "ええ"; M["ei"] = "えい";
    M["oo"] = "おお"; M["ou"] = "おう";

    const pairs = Object.keys(M).map(k => [k, M[k]]);
    pairs.sort((a, b) => b[0].length - a[0].length);
    _romajiPairs = pairs;
    return pairs;
  }

  // --- ローマ字バッファ消化関数 ---
  function flushRomajiBuffer(buffer, pairs) {
    let outKana = "";
    let rest = String(buffer || "").toLowerCase().replace(/[^a-z\-]/g, "");
    while (rest.length) {
      let matched = false;
      for (let i = 0; i < pairs.length; i++) {
        const pat = pairs[i][0];
        const kana = pairs[i][1];
        if (rest.startsWith(pat)) {
          outKana += kana;
          rest = rest.slice(pat.length);
          matched = true;
          break;
        }
      }
      if (matched) continue;
      // 'n' の後に母音・y以外の子音が来た場合は 'ん' として確定
      if (rest.length >= 2 && rest.charAt(0) === "n") {
        const c2 = rest.charAt(1);
        if ("aeiouy".indexOf(c2) < 0 && c2 !== "n") {
          outKana += "ん";
          rest = rest.slice(1);
          continue;
        }
      }
      break;
    }
    return { kana: outKana, rest: rest };
  }

  // --- ひらがな ⇔ カタカナ 相互変換 ---
  function swapHiraKataString(str) {
    return Array.from(String(str || ""))
      .map(ch => {
        const c = ch.codePointAt(0);
        if (c >= 0x3041 && c <= 0x3096) return String.fromCodePoint(c + 0x60); // ひらがな→カタカナ
        if (c >= 0x30a1 && c <= 0x30f6) return String.fromCodePoint(c - 0x60); // カタカナ→ひらがな
        return ch;
      })
      .join("");
  }

  // ひらがなを指定スクリプト(kun: ひらがな, on: カタカナ)へ
  function hiraToScript(hira, scriptKind) {
    if (scriptKind === "on") {
      return Array.from(String(hira || ""))
        .map(ch => {
          const c = ch.codePointAt(0);
          if (c >= 0x3041 && c <= 0x3096) return String.fromCodePoint(c + 0x60);
          return ch;
        })
        .join("");
    }
    return String(hira || "");
  }

  // --- 濁点・半濁点の後付け結合 ---
  function applyDakutenToLast(targetInput, mark) {
    if (!targetInput || !targetInput.value) return false;
    const dakuten = {
      か: "が", き: "ぎ", く: "ぐ", け: "げ", こ: "ご",
      さ: "ざ", し: "じ", す: "ず", せ: "ぜ", そ: "ぞ",
      た: "だ", ち: "ぢ", つ: "づ", て: "で", と: "ど",
      は: "ば", ひ: "び", ふ: "ぶ", へ: "べ", ほ: "ぼ",
      う: "ゔ",
      カ: "ガ", キ: "ギ", ク: "グ", ケ: "ゲ", コ: "ゴ",
      サ: "ザ", シ: "ジ", ス: "ズ", セ: "ゼ", ソ: "ゾ",
      タ: "ダ", チ: "ヂ", ツ: "ヅ", テ: "デ", ト: "ド",
      ハ: "バ", ヒ: "ビ", フ: "ブ", ヘ: "ベ", ホ: "ボ",
      ウ: "ヴ"
    };
    const handakuten = {
      は: "ぱ", ひ: "ぴ", ふ: "ぷ", へ: "ぺ", ほ: "ぽ",
      ハ: "パ", ヒ: "ピ", フ: "プ", ヘ: "ペ", ホ: "ポ"
    };
    const map = mark === "゜" ? handakuten : dakuten;
    const chars = Array.from(targetInput.value);
    const last = chars[chars.length - 1];
    if (map[last]) {
      chars[chars.length - 1] = map[last];
      targetInput.value = chars.join("");
      targetInput.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
    return false;
  }

  // JIS ひらがな配列（106/109準拠）
  const JIS_KBD_LAYOUT = [
    [
      { kana: "ぬ", sub: "1" }, { kana: "ふ", sub: "2" }, { kana: "あ", sub: "3" },
      { kana: "う", sub: "4" }, { kana: "え", sub: "5" }, { kana: "お", sub: "6" },
      { kana: "や", sub: "7" }, { kana: "ゆ", sub: "8" }, { kana: "よ", sub: "9" },
      { kana: "わ", sub: "0" }, { kana: "ほ", sub: "-" }, { kana: "へ", sub: "^" }
    ],
    [
      { kana: "た", sub: "Q" }, { kana: "て", sub: "W" }, { kana: "い", sub: "E" },
      { kana: "す", sub: "R" }, { kana: "か", sub: "T" }, { kana: "ん", sub: "Y" },
      { kana: "な", sub: "U" }, { kana: "に", sub: "I" }, { kana: "ら", sub: "O" },
      { kana: "せ", sub: "P" }
    ],
    [
      { kana: "ち", sub: "A" }, { kana: "と", sub: "S" }, { kana: "し", sub: "D" },
      { kana: "は", sub: "F" }, { kana: "き", sub: "G" }, { kana: "く", sub: "H" },
      { kana: "ま", sub: "J" }, { kana: "の", sub: "K" }, { kana: "り", sub: "L" },
      { kana: "れ", sub: ";" }
    ],
    [
      { kana: "つ", sub: "Z" }, { kana: "さ", sub: "X" }, { kana: "そ", sub: "C" },
      { kana: "ひ", sub: "V" }, { kana: "こ", sub: "B" }, { kana: "み", sub: "N" },
      { kana: "も", sub: "M" }, { kana: "ね", sub: "," }, { kana: "る", sub: "." },
      { kana: "め", sub: "/" }
    ],
    [
      { kana: "ろ", sub: "\\" }, { kana: "ゃ", sub: "" }, { kana: "ゅ", sub: "" },
      { kana: "ょ", sub: "" }, { kana: "っ", sub: "" }, { kana: "゛", sub: "@" },
      { kana: "゜", sub: "[" }, { kana: "ー", sub: "−" }, { kana: "、", sub: "、" },
      { kana: "。", sub: "。" }
    ]
  ];

  // QWERTY 配列
  const QWERTY_YOMI_ROWS = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    ["z", "x", "c", "v", "b", "n", "m", "-"]
  ];

  // 英語用 配列
  const ENGLISH_ROWS = [
    ['!', '"', '$', '%', '&', "'", '(', ')', '-', '¥'],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '?']
  ];

  /**
   * タッチ最適化用キーイベントバインド関数
   * pointerdownで即座に実行し、clickはpreventDefaultで抑制
   */
  function bindKey(btn, onAction) {
    btn.addEventListener('pointerdown', function (ev) {
      if (btn.disabled) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      ev.preventDefault();
      onAction(ev);
    });
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
    });
  }

  function resolveElement(elOrSelector) {
    if (typeof elOrSelector === 'string') {
      return document.querySelector(elOrSelector);
    }
    return elOrSelector;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- メインクラス ---
  const VirtualKeyboard = {
    /**
     * 英語キーボードを描画する
     * @param {Object} options
     *   - container: string | HTMLElement (必須)
     *   - targetInput: string | HTMLElement (対象のinput/textarea)
     *   - scale: number (拡大率、デフォルト: 1.0)
     *   - fontSize: number (フォントサイズpx、デフォルト: 18)
     *   - actionLabel: string (決定ボタンのテキスト、デフォルト: 'けってい')
     *   - showSpace: boolean (Spaceボタンの有無、デフォルト: true)
     *   - onEnter: function (決定押下時のコールバック)
     *   - onInput: function (文字入力時のコールバック)
     */
    renderEnglish: function (options) {
      options = options || {};
      const container = resolveElement(options.container);
      if (!container) return null;
      container.innerHTML = "";

      const targetInput = resolveElement(options.targetInput);
      const scale = options.scale || 1.0;
      const fontPx = options.fontSize || 18;
      const padPx = Math.max(8, Math.round(fontPx * 0.72));
      const actionLabel = options.actionLabel !== undefined ? options.actionLabel : "けってい";

      const wrap = document.createElement('div');
      wrap.className = 'keyboard-scale-wrap vk-scale-wrap';
      wrap.style.setProperty('--kb-scale', String(scale));
      wrap.style.setProperty('--vk-font-px', String(fontPx));
      wrap.style.setProperty('--vk-pad-px', String(padPx));

      const board = document.createElement('div');
      board.className = 'keyboard vk-keyboard';

      // Shift状態管理
      let shiftMode = 0; // 0: 小文字, 1: 1文字大文字, 2: CapsLock
      let isShiftHoldMode = false;
      let isShiftPressing = false;
      let shiftPressedKeyCount = 0;
      let shiftPressStartTime = 0;
      let shiftTimer1s = null;
      let shiftTimer2s = null;

      function updateKeyboardDisplay() {
        const isUpper = shiftMode > 0 || isShiftHoldMode || isShiftPressing;
        const shiftBtn = wrap.querySelector('.vk-shift-btn');
        if (shiftBtn) {
          shiftBtn.classList.remove('vk-shift-1', 'vk-shift-2');
          if (shiftMode === 2) {
            shiftBtn.innerText = '⇪';
            shiftBtn.style.background = '#FF9800';
            shiftBtn.classList.add('vk-shift-2');
          } else if (shiftMode === 1 || isShiftHoldMode || isShiftPressing) {
            shiftBtn.innerText = '⇧';
            shiftBtn.style.background = '#e50914';
            shiftBtn.classList.add('vk-shift-1');
          } else {
            shiftBtn.innerText = '⇧';
            shiftBtn.style.background = '#444444';
          }
        }
        wrap.querySelectorAll('.key-char').forEach(btn => {
          const baseChar = btn.getAttribute('data-char');
          if (/[a-z]/.test(baseChar)) {
            btn.innerText = isUpper ? baseChar.toUpperCase() : baseChar;
          }
        });
      }

      function appendChar(char) {
        if (!targetInput) return;
        targetInput.value += char;
        targetInput.dispatchEvent(new Event('input', { bubbles: true }));
        if (typeof options.onInput === 'function') options.onInput(char, targetInput.value);
      }

      function backspace() {
        if (!targetInput) return;
        if (targetInput.value.length > 0) {
          targetInput.value = targetInput.value.slice(0, -1);
          targetInput.dispatchEvent(new Event('input', { bubbles: true }));
          if (typeof options.onInput === 'function') options.onInput('', targetInput.value);
        }
      }

      function flashKey(selector) {
        if (!wrap) return;
        const b = wrap.querySelector(selector);
        if (b) {
          b.classList.add('vk-active-flash');
          setTimeout(() => b.classList.remove('vk-active-flash'), 120);
        }
      }

      function pressChar(char) {
        const isUpper = shiftMode > 0 || isShiftHoldMode || isShiftPressing;
        if (isShiftPressing) shiftPressedKeyCount++;
        let c = char;
        if (/[a-z]/i.test(char)) {
          c = isUpper ? char.toUpperCase() : char.toLowerCase();
          flashKey('.key-char[data-char="' + char.toLowerCase() + '"]');
        } else {
          flashKey('.vk-key[data-char="' + char + '"]');
        }
        appendChar(c);
        if (shiftMode === 1) {
          shiftMode = 0;
          updateKeyboardDisplay();
        }
      }

      function pressBackspace() {
        flashKey('[data-action="backspace"]');
        backspace();
      }

      function pressEnter() {
        flashKey('[data-action="enter"]');
        if (typeof options.onEnter === 'function') {
          options.onEnter(targetInput ? targetInput.value : '');
        }
      }

      function pressSpace() {
        flashKey('[data-action="space"]');
        appendChar(' ');
      }

      ENGLISH_ROWS.forEach((row, rIdx) => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'key-row vk-row';

        // 4行目左端: Shiftキー
        if (rIdx === 3) {
          const shiftBtn = document.createElement('button');
          shiftBtn.type = 'button';
          shiftBtn.className = 'key key-wide vk-key vk-key-wide vk-shift-btn';
          shiftBtn.innerText = '⇧';

          shiftBtn.onpointerdown = (e) => {
            e.preventDefault();
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            if (shiftPressStartTime > 0) return;
            shiftPressStartTime = Date.now();
            isShiftPressing = true;
            shiftPressedKeyCount = 0;
            updateKeyboardDisplay();
            shiftTimer1s = setTimeout(() => {
              if (shiftBtn && !isShiftHoldMode) {
                shiftBtn.style.background = '#FF9800';
                shiftBtn.innerText = '⇪';
              }
            }, 1000);
            shiftTimer2s = setTimeout(() => {
              isShiftHoldMode = true;
              shiftMode = 0;
              isShiftPressing = false;
              updateKeyboardDisplay();
            }, 2000);
          };

          const handlePointerUp = (e) => {
            e.preventDefault();
            if (shiftPressStartTime === 0 && !isShiftPressing) return;
            clearTimeout(shiftTimer1s);
            clearTimeout(shiftTimer2s);
            const duration = Date.now() - shiftPressStartTime;
            shiftPressStartTime = 0;
            const hadHold = isShiftPressing;
            isShiftPressing = false;

            if (isShiftHoldMode) {
              isShiftHoldMode = false;
              shiftMode = 0;
            } else if (hadHold && shiftPressedKeyCount > 0) {
              shiftMode = 0;
            } else if (duration >= 1000) {
              shiftMode = (shiftMode === 2) ? 0 : 2;
            } else if (duration > 0 && duration < 1000) {
              shiftMode = (shiftMode === 1 || shiftMode === 2) ? 0 : 1;
            }
            updateKeyboardDisplay();
          };

          shiftBtn.onpointerup = handlePointerUp;
          shiftBtn.onpointerleave = handlePointerUp;
          shiftBtn.onpointercancel = handlePointerUp;
          shiftBtn.oncontextmenu = (e) => { e.preventDefault(); return false; };
          rowDiv.appendChild(shiftBtn);
        }

        row.forEach(char => {
          const keyBtn = document.createElement('button');
          keyBtn.type = 'button';
          keyBtn.innerText = char;
          if (/[a-z]/.test(char)) {
            keyBtn.className = 'key key-char vk-key';
            keyBtn.setAttribute('data-char', char);
          } else {
            keyBtn.className = 'key vk-key';
          }

          bindKey(keyBtn, () => {
            const isUpper = shiftMode > 0 || isShiftHoldMode || isShiftPressing;
            if (isShiftPressing) shiftPressedKeyCount++;
            let inputChar = char;
            if (/[a-z]/.test(char) && isUpper) inputChar = char.toUpperCase();
            appendChar(inputChar);
            if (shiftMode === 1) {
              shiftMode = 0;
              updateKeyboardDisplay();
            }
          });
          rowDiv.appendChild(keyBtn);
        });

        // 4行目右端: Backspaceキー
        if (rIdx === 3) {
          const bsBtn = document.createElement('button');
          bsBtn.type = 'button';
          bsBtn.className = 'key key-wide vk-key vk-key-wide';
          bsBtn.setAttribute('data-action', 'backspace');
          bsBtn.innerText = '⌫';
          bindKey(bsBtn, backspace);
          rowDiv.appendChild(bsBtn);
        }
        board.appendChild(rowDiv);
      });

      // 最下段: Space & 決定ボタン
      const bottomRow = document.createElement('div');
      bottomRow.className = 'key-row vk-row';

      if (options.showSpace !== false) {
        const spaceBtn = document.createElement('button');
        spaceBtn.type = 'button';
        spaceBtn.className = 'key vk-key';
        spaceBtn.setAttribute('data-action', 'space');
        spaceBtn.style.flex = "3";
        spaceBtn.innerText = "Space";
        bindKey(spaceBtn, () => appendChar(" "));
        bottomRow.appendChild(spaceBtn);
      }

      if (actionLabel) {
        const enterBtn = document.createElement('button');
        enterBtn.type = 'button';
        enterBtn.className = 'key key-action vk-key vk-key-action';
        enterBtn.setAttribute('data-action', 'enter');
        enterBtn.innerText = actionLabel;
        bindKey(enterBtn, () => {
          if (typeof options.onEnter === 'function') {
            options.onEnter(targetInput ? targetInput.value : '');
          }
        });
        bottomRow.appendChild(enterBtn);
      }

      board.appendChild(bottomRow);
      wrap.appendChild(board);
      container.appendChild(wrap);
      updateKeyboardDisplay();

      return {
        wrap: wrap,
        updateDisplay: updateKeyboardDisplay,
        pressChar: pressChar,
        backspace: pressBackspace,
        enter: pressEnter,
        space: pressSpace,
        setScale: (sc) => wrap.style.setProperty('--kb-scale', String(sc)),
        setFontSize: (fs) => {
          wrap.style.setProperty('--vk-font-px', String(fs));
          wrap.style.setProperty('--vk-pad-px', String(Math.max(8, Math.round(fs * 0.72))));
        }
      };
    },

    /**
     * 日本語（漢字読み仮名・ローマ字/JISかな）キーボードを描画する
     * @param {Object} options
     *   - container: string | HTMLElement (必須)
     *   - targetInput: string | HTMLElement (対象のinput/textarea)
     *   - layout: 'qwerty' | 'jis' (デフォルト: 'qwerty')
     *   - allowLayoutSwitch: boolean (QWERTY/JIS切り替えボタンを表示するか、デフォルト: true)
     *   - scale: number (拡大率、デフォルト: 1.0)
     *   - fontSize: number (フォントサイズpx、デフォルト: 18)
     *   - actionLabel: string (決定ボタンのテキスト、デフォルト: 'けってい')
     *   - onEnter: function (決定押下時のコールバック)
     *   - onInput: function (文字入力時のコールバック)
     */
    renderJapanese: function (options) {
      options = options || {};
      const container = resolveElement(options.container);
      if (!container) return null;
      container.innerHTML = "";

      const targetInput = resolveElement(options.targetInput);
      let kbdLayout = options.layout === "jis" ? "jis" : "qwerty";
      const allowSwitch = options.allowLayoutSwitch !== false;
      const scale = options.scale || 1.0;
      const fontPx = options.fontSize || 18;
      const padPx = Math.max(8, Math.round(fontPx * 0.72));
      const actionLabel = options.actionLabel !== undefined ? options.actionLabel : "けってい";

      // 状態管理
      let romajiTail = ""; // 入力中ローマ字バッファ
      let currentScriptKind = "kun"; // 'kun': ひらがな, 'on': カタカナ
      const pairs = getRomajiPairs();

      const wrap = document.createElement("div");
      wrap.className = "keyboard-scale-wrap vk-scale-wrap";
      wrap.style.setProperty("--kb-scale", String(scale));
      wrap.style.setProperty("--vk-font-px", String(fontPx));
      wrap.style.setProperty("--vk-pad-px", String(padPx));

      // レイアウト切り替えヘッダー
      if (allowSwitch) {
        const layoutRow = document.createElement("div");
        layoutRow.className = "kanji-yomi-kbd-layout-row vk-layout-row";
        layoutRow.setAttribute("role", "group");

        function makeLayoutBtn(label, mode) {
          const b = document.createElement("button");
          b.type = "button";
          const isActive = kbdLayout === mode;
          b.className = "kanji-yomi-kbd-layout-btn vk-layout-btn" + (isActive ? " is-active" : "");
          b.textContent = label;
          b.addEventListener("click", (ev) => {
            ev.preventDefault();
            if (kbdLayout === mode) return;
            kbdLayout = mode;
            options.layout = mode;
            VirtualKeyboard.renderJapanese(options);
          });
          return b;
        }

        layoutRow.appendChild(makeLayoutBtn("QWERTY（ローマ字）", "qwerty"));
        layoutRow.appendChild(makeLayoutBtn("JIS ひらがな", "jis"));
        wrap.appendChild(layoutRow);
      }

      // ガイド表示
      const hint = document.createElement("div");
      hint.className = "kanji-yomi-kbd-hint vk-hint";
      hint.textContent = kbdLayout === "jis"
        ? "JIS 配列：キーをタップしてひらがなを入力。左上の薄い文字は QWERTY 上の位置です。"
        : "ローマ字 → ひらがな で入力されます。カタカナで答える場合は「かな⇔カナ」ボタンで切替を。";
      wrap.appendChild(hint);

      // ローマ字入力中のプレビュー
      const tailHint = document.createElement("div");
      tailHint.className = "kanji-yomi-kbd-tail-hint vk-tail-hint";
      tailHint.style.display = kbdLayout === "jis" ? "none" : "";
      tailHint.innerHTML = '<span style="color:#666;">入力中:</span> <span class="vk-tail-val">―</span>';
      wrap.appendChild(tailHint);

      function updateTailDisplay() {
        const valEl = tailHint.querySelector('.vk-tail-val');
        if (valEl) valEl.textContent = romajiTail ? romajiTail : "―";
      }

      const board = document.createElement("div");
      board.className = "keyboard vk-keyboard" + (kbdLayout === "jis" ? " kbd-jis" : " kbd-qwerty");

      function applyChar(lower) {
        if (!targetInput) return;
        if (lower === "-") {
          // カタカナ時は長音符
          targetInput.value += "ー";
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          updateTailDisplay();
          if (typeof options.onInput === 'function') options.onInput("ー", targetInput.value);
          return;
        }
        if (!/^[a-z]$/.test(lower)) return;
        romajiTail += lower;
        const fl = flushRomajiBuffer(romajiTail, pairs);
        const piece = hiraToScript(fl.kana, currentScriptKind);
        romajiTail = fl.rest;
        if (piece) {
          targetInput.value += piece;
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          if (typeof options.onInput === 'function') options.onInput(piece, targetInput.value);
        }
        updateTailDisplay();
      }

      function applyJisKana(kana) {
        if (!targetInput || !kana) return;
        const piece = hiraToScript(kana, currentScriptKind);
        targetInput.value += piece;
        targetInput.dispatchEvent(new Event("input", { bubbles: true }));
        if (typeof options.onInput === 'function') options.onInput(piece, targetInput.value);
      }

      function applyJisKey(keyDef) {
        if (!targetInput || !keyDef) return;
        const kana = String(keyDef.kana || "");
        if (kana === "゛") {
          if (!applyDakutenToLast(targetInput, "゛")) applyJisKana("゛");
          return;
        }
        if (kana === "゜") {
          if (!applyDakutenToLast(targetInput, "゜")) applyJisKana("゜");
          return;
        }
        applyJisKana(kana);
      }

      function backspaceKey() {
        if (!targetInput) return;
        if (romajiTail.length > 0) {
          romajiTail = romajiTail.slice(0, -1);
          updateTailDisplay();
          return;
        }
        if (targetInput.value.length > 0) {
          targetInput.value = targetInput.value.slice(0, -1);
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          if (typeof options.onInput === 'function') options.onInput('', targetInput.value);
        }
      }

      function finalizeN() {
        if (!targetInput) return;
        if (romajiTail === "n") {
          const piece = hiraToScript("ん", currentScriptKind);
          targetInput.value += piece;
          romajiTail = "";
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          updateTailDisplay();
          if (typeof options.onInput === 'function') options.onInput(piece, targetInput.value);
        }
      }

      function toggleScriptKind() {
        if (!targetInput) return;
        targetInput.value = swapHiraKataString(targetInput.value);
        currentScriptKind = currentScriptKind === "on" ? "kun" : "on";
        refreshScriptBtn();
        targetInput.dispatchEvent(new Event("input", { bubbles: true }));
        updateTailDisplay();
      }

      // JIS 配列の組み立て
      if (kbdLayout === "jis") {
        JIS_KBD_LAYOUT.forEach((row, ri) => {
          const rowDiv = document.createElement("div");
          rowDiv.className = "key-row key-row-jis vk-row vk-row-jis";
          row.forEach(keyDef => {
            const keyBtn = document.createElement("button");
            keyBtn.type = "button";
            keyBtn.className = "key key-dual-label vk-key vk-key-dual";
            const sub = String(keyDef.sub || "").trim();
            if (sub) {
              keyBtn.innerHTML = '<span class="kj-kbd-sub vk-sub">' + escapeHtml(sub) + '</span><span class="kj-kbd-main vk-main">' + escapeHtml(keyDef.kana) + '</span>';
            } else {
              keyBtn.innerHTML = '<span class="kj-kbd-main kj-kbd-main-only vk-main">' + escapeHtml(keyDef.kana) + '</span>';
            }
            bindKey(keyBtn, () => applyJisKey(keyDef));
            rowDiv.appendChild(keyBtn);
          });
          board.appendChild(rowDiv);
        });
      } else {
        // QWERTY 配列の組み立て
        QWERTY_YOMI_ROWS.forEach(row => {
          const rowDiv = document.createElement("div");
          rowDiv.className = "key-row vk-row";
          row.forEach(ch => {
            const keyBtn = document.createElement("button");
            keyBtn.type = "button";
            keyBtn.className = "key vk-key";
            keyBtn.textContent = ch;
            keyBtn.setAttribute('data-char', ch.toLowerCase());
            bindKey(keyBtn, () => {
              if (/^[a-z]$/i.test(ch)) applyChar(ch.toLowerCase());
              else if (ch === "-") applyChar("-");
            });
            rowDiv.appendChild(keyBtn);
          });
          board.appendChild(rowDiv);
        });
      }

      // 操作行: かな ⇔ カナ トグル ＆ Backspace
      const rowBs = document.createElement("div");
      rowBs.className = "key-row vk-row";

      const scriptBtn = document.createElement("button");
      scriptBtn.type = "button";
      scriptBtn.className = "key key-wide vk-key vk-key-wide vk-script-btn";

      function refreshScriptBtn() {
        scriptBtn.classList.remove("vk-script-kun", "vk-script-on");
        if (currentScriptKind === "on") {
          scriptBtn.classList.add("vk-script-on");
          scriptBtn.innerHTML = '<span style="font-size:0.85em;color:#fff;opacity:0.95;">いま:カナ</span><br>かな ⇔ カナ';
          scriptBtn.style.background = "#ff8a65";
          scriptBtn.title = "現在カタカナ入力。タップでひらがなに切替（入力済みも相互変換）";
        } else {
          scriptBtn.classList.add("vk-script-kun");
          scriptBtn.innerHTML = '<span style="font-size:0.85em;color:#fff;opacity:0.95;">いま:かな</span><br>かな ⇔ カナ';
          scriptBtn.style.background = "#42a5f5";
          scriptBtn.title = "現在ひらがな入力。タップでカタカナに切替（入力済みも相互変換）";
        }
      }
      refreshScriptBtn();
      bindKey(scriptBtn, toggleScriptKind);
      rowBs.appendChild(scriptBtn);

      const bsBtn = document.createElement("button");
      bsBtn.type = "button";
      bsBtn.className = "key key-wide vk-key vk-key-wide";
      bsBtn.setAttribute('data-action', 'backspace');
      bsBtn.textContent = "⌫";
      bindKey(bsBtn, backspaceKey);
      rowBs.appendChild(bsBtn);
      board.appendChild(rowBs);

      // 最下段: 決定ボタン
      if (actionLabel) {
        const bottomRow = document.createElement("div");
        bottomRow.className = "key-row vk-row";
        const enterBtn = document.createElement("button");
        enterBtn.type = "button";
        enterBtn.className = "key key-action vk-key vk-key-action";
        enterBtn.setAttribute('data-action', 'enter');
        enterBtn.style.flex = "1";
        enterBtn.textContent = actionLabel;
        bindKey(enterBtn, () => {
          finalizeN();
          if (typeof options.onEnter === "function") {
            options.onEnter(targetInput ? targetInput.value : "");
          }
        });
        bottomRow.appendChild(enterBtn);
        board.appendChild(bottomRow);
      }

      wrap.appendChild(board);
      container.appendChild(wrap);
      updateTailDisplay();

      const JIS_FLAT_MAP = {};
      JIS_KBD_LAYOUT.forEach(r => {
        r.forEach(k => {
          if (k.sub) JIS_FLAT_MAP[k.sub.toLowerCase()] = k;
        });
      });

      function flashKey(selector) {
        if (!wrap) return;
        const b = wrap.querySelector(selector);
        if (b) {
          b.classList.add('vk-active-flash');
          setTimeout(() => b.classList.remove('vk-active-flash'), 120);
        }
      }

      function pressChar(char) {
        const lower = char.toLowerCase();
        flashKey('[data-char="' + lower + '"]');
        if (kbdLayout === "jis") {
          const found = JIS_FLAT_MAP[lower];
          if (found) applyJisKey(found);
          else if (/^[a-z\-]$/.test(lower)) applyChar(lower);
        } else {
          applyChar(lower);
        }
      }

      function pressBackspace() {
        flashKey('[data-action="backspace"]');
        backspaceKey();
      }

      function pressEnter() {
        flashKey('[data-action="enter"]');
        finalizeN();
        if (typeof options.onEnter === "function") {
          options.onEnter(targetInput ? targetInput.value : "");
        }
      }

      function pressSpace() {
        finalizeN();
        if (targetInput) {
          targetInput.value += " ";
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          if (typeof options.onInput === 'function') options.onInput(" ", targetInput.value);
        }
      }

      return {
        wrap: wrap,
        finalizeN: finalizeN,
        toggleScript: toggleScriptKind,
        pressChar: pressChar,
        backspace: pressBackspace,
        enter: pressEnter,
        space: pressSpace,
        setScale: (sc) => wrap.style.setProperty('--kb-scale', String(sc)),
        setFontSize: (fs) => {
          wrap.style.setProperty('--vk-font-px', String(fs));
          wrap.style.setProperty('--vk-pad-px', String(Math.max(8, Math.round(fs * 0.72))));
        }
      };
    }
  };

  return VirtualKeyboard;
});


/* ==========================================================================
   ⌨️ AppKeyboard: ゲーム連携コントローラー
   ========================================================================== */
window.AppKeyboard = {
  currentMode: 'english',
  scale: 1.0,
  fontSize: 18,
  /** 'retro' = DotGothic系 / 'readable' = 一般ゴシック */
  fontStyle: 'retro',
  activeInstance: null,
  customTarget: null,
  _initialized: false,
  _fontStyleKey: 'tango-meikyu-vk-font-style',

  loadFontStyle_() {
    try {
      const v = localStorage.getItem(this._fontStyleKey);
      this.fontStyle = (v === 'readable') ? 'readable' : 'retro';
    } catch (_e) {
      this.fontStyle = 'retro';
    }
  },

  saveFontStyle_() {
    try {
      localStorage.setItem(this._fontStyleKey, this.fontStyle === 'readable' ? 'readable' : 'retro');
    } catch (_e) {}
  },

  applyFontStyle_() {
    const overlay = document.getElementById('keyboardOverlay');
    const btn = document.getElementById('vkFontStyleBtn');
    const readable = this.fontStyle === 'readable';
    if (overlay) overlay.classList.toggle('vk-font-readable', readable);
    if (btn) {
      btn.classList.toggle('is-readable', readable);
      // ボタンは「次に切り替えられる先」を表示
      btn.textContent = readable ? 'レトロ' : '見やすい';
      btn.title = readable
        ? 'レトロゲーム風フォントに切替'
        : '見やすい一般フォントに切替';
      btn.setAttribute('aria-pressed', readable ? 'true' : 'false');
    }
  },

  toggleFontStyle() {
    this.fontStyle = (this.fontStyle === 'readable') ? 'retro' : 'readable';
    this.saveFontStyle_();
    this.applyFontStyle_();
    if (typeof se === 'function') se('select');
  },

  setMode(mode) {
    if (this.currentMode === mode && this.activeInstance) return;
    this.currentMode = mode;
    const modeTabs = document.querySelectorAll('.vk-tab-btn');
    modeTabs.forEach(b => {
      if (b.dataset.vkMode === mode) b.classList.add('active');
      else b.classList.remove('active');
    });
    this.render();
  },

  sendKey(code, key, shiftKey) {
    if (!this.activeInstance) return false;
    // Backspace
    if (code === 'Backspace' || key === 'Backspace') {
      if (this.activeInstance.backspace) {
        this.activeInstance.backspace();
        if (typeof se === 'function') se('select');
        return true;
      }
      return false;
    }
    // Enter
    if (code === 'Enter' || key === 'Enter') {
      if (this.activeInstance.enter) {
        this.activeInstance.enter();
        return true;
      }
      return false;
    }
    // Space
    if (code === 'Space' || key === ' ' || key === 'Spacebar') {
      if (this.activeInstance.space) {
        this.activeInstance.space();
        if (typeof se === 'function') se('select');
        return true;
      }
      return false;
    }
    // 文字キー
    let char = null;
    if (code && code.startsWith('Key')) {
      char = code.slice(3).toLowerCase();
      if (shiftKey && this.currentMode === 'english') char = char.toUpperCase();
    } else if (code && code.startsWith('Digit')) {
      char = code.slice(5);
    } else if (code === 'Minus' || key === '-') {
      char = '-';
    } else if (code === 'Quote' || key === "'" || key === '"') {
      char = "'";
    } else if (key && /^[a-zA-Z0-9\-']$/.test(key)) {
      char = (shiftKey && this.currentMode === 'english') ? key.toUpperCase() : key.toLowerCase();
    }

    if (char && this.activeInstance.pressChar) {
      this.activeInstance.pressChar(char);
      if (typeof se === 'function') se('select');
      return true;
    }
    return false;
  },

  init() {
    if (this._initialized) return;
    this._initialized = true;

    const overlay = document.getElementById('keyboardOverlay');
    const mountPoint = document.getElementById('vkMountPoint');
    const previewInput = document.getElementById('vkPreviewInput');
    const floatToggle = document.getElementById('vkFloatingToggle');
    const minBtn = document.getElementById('vkMinBtn');
    const clearBtn = document.getElementById('vkClearBtn');
    const sizeUpBtn = document.getElementById('vkSizeUpBtn');
    const sizeDownBtn = document.getElementById('vkSizeDownBtn');
    const fontStyleBtn = document.getElementById('vkFontStyleBtn');
    const modeTabs = document.querySelectorAll('.vk-tab-btn');

    if (!overlay || !mountPoint) return;

    this.loadFontStyle_();
    this.applyFontStyle_();
    hardenDungeonTextInput_(previewInput);

    modeTabs.forEach(btn => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        modeTabs.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentMode = btn.dataset.vkMode;
        this.render();
      });
    });

    if (minBtn) {
      minBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.hide();
      });
    }
    if (floatToggle) {
      floatToggle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.show();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const tgt = this.getTargetInput();
        if (tgt) {
          tgt.value = '';
          tgt.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (previewInput && previewInput !== tgt) {
          previewInput.value = '';
        }
      });
    }

    if (sizeDownBtn) {
      sizeDownBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.fontSize = Math.max(14, this.fontSize - 2);
        this.scale = Math.max(0.7, +(this.scale - 0.1).toFixed(1));
        if (this.activeInstance) {
          this.activeInstance.setFontSize(this.fontSize);
          this.activeInstance.setScale(this.scale);
        }
      });
    }
    if (sizeUpBtn) {
      sizeUpBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.fontSize = Math.min(26, this.fontSize + 2);
        this.scale = Math.min(1.5, +(this.scale + 0.1).toFixed(1));
        if (this.activeInstance) {
          this.activeInstance.setFontSize(this.fontSize);
          this.activeInstance.setScale(this.scale);
        }
      });
    }
    if (fontStyleBtn) {
      fontStyleBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.toggleFontStyle();
      });
    }

    this.render();
    this.hide();
  },

  getTargetInput() {
    if (this.customTarget && document.body.contains(this.customTarget)) {
      return this.customTarget;
    }
    const qin = document.getElementById('qin');
    if (qin && document.body.contains(qin) && !qin.disabled) {
      return qin;
    }
    const winp = document.getElementById('winp');
    if (winp && document.body.contains(winp) && !winp.disabled) {
      return winp;
    }
    return document.getElementById('vkPreviewInput');
  },

  setTarget(inputEl) {
    this.customTarget = inputEl;
    const previewInput = document.getElementById('vkPreviewInput');
    if (previewInput && inputEl) {
      previewInput.value = inputEl.value;
    }
    this.render();
  },

  resetTarget() {
    this.customTarget = null;
    this.render();
  },

  show() {
    const overlay = document.getElementById('keyboardOverlay');
    const floatToggle = document.getElementById('vkFloatingToggle');
    if (overlay) overlay.classList.remove('is-minimized');
    if (floatToggle) floatToggle.classList.add('is-hidden');
  },

  hide() {
    const overlay = document.getElementById('keyboardOverlay');
    const floatToggle = document.getElementById('vkFloatingToggle');
    if (overlay) overlay.classList.add('is-minimized');
    if (floatToggle) floatToggle.classList.remove('is-hidden');
  },

  render() {
    const mountPoint = document.getElementById('vkMountPoint');
    const previewInput = document.getElementById('vkPreviewInput');
    if (!mountPoint || typeof VirtualKeyboard === 'undefined') return;

    mountPoint.innerHTML = '';
    const target = this.getTargetInput();

    const handleInput = (piece, full) => {
      if (previewInput && previewInput !== target) {
        previewInput.value = full;
      }
      if (target && target !== previewInput) {
        target.value = full;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    const handleEnter = (val) => {
      this.hide();
      this.resetTarget();
      const qform = document.getElementById('qform');
      const wform = document.getElementById('wform');
      if (qform && document.body.contains(qform)) {
        qform.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      } else if (wform && document.body.contains(wform)) {
        wform.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
      if (typeof se === 'function') se('confirm');
    };

    if (this.currentMode === 'english') {
      this.activeInstance = VirtualKeyboard.renderEnglish({
        container: mountPoint,
        targetInput: target,
        scale: this.scale,
        fontSize: this.fontSize,
        actionLabel: 'けってい',
        onEnter: handleEnter,
        onInput: handleInput
      });
    } else if (this.currentMode === 'japanese-qwerty') {
      this.activeInstance = VirtualKeyboard.renderJapanese({
        container: mountPoint,
        targetInput: target,
        layout: 'qwerty',
        allowLayoutSwitch: false,
        scale: this.scale,
        fontSize: this.fontSize,
        actionLabel: 'けってい',
        onEnter: handleEnter,
        onInput: handleInput
      });
    } else if (this.currentMode === 'japanese-jis') {
      this.activeInstance = VirtualKeyboard.renderJapanese({
        container: mountPoint,
        targetInput: target,
        layout: 'jis',
        allowLayoutSwitch: false,
        scale: this.scale,
        fontSize: this.fontSize,
        actionLabel: 'けってい',
        onEnter: handleEnter,
        onInput: handleInput
      });
    }
  }
};

// 即時初期化トリガー
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (window.AppKeyboard) window.AppKeyboard.init();
  });
} else {
  if (window.AppKeyboard) window.AppKeyboard.init();
}



/* ==========================================================================
   🏰 塔選択画面 ＆ 画面遷移 ＆ 保護者管理画面連携
   ========================================================================== */
function handleTopBack() {
  if (S && S.screen && (S.screen === "explore" || S.screen === "battle")) {
    if (confirm("塔の選択画面に戻りますか？\n（ポイントを清算し、進行状況をセーブします）")) {
      if (window.AppKeyboard) AppKeyboard.hide();
      // flush→autosave は backToTowerSelect 内で実施
      backToTowerSelect();
    }
  } else {
    if (window.AppKeyboard) AppKeyboard.hide();
    backToTowerSelect();
  }
}

function bindDungeonBgmUnlockOnce_() {
  if (typeof document === "undefined" || document.__dungeonBgmUnlockBound) return;
  document.__dungeonBgmUnlockBound = true;
  // 自動再生拒否の解除は document で受ける。
  // 塔選択のボタンは section より先に click が処理され、迷宮セクション外のこともある。
  const unlock = function () {
    try {
      if (!bgmOn) return;
      if (!document.body.classList.contains("in-dungeon-game")) return;
      if (bgmWant() && (bgmPlayBlocked_ || !bgmCur || (BGM[bgmWant()] && BGM[bgmWant()].paused))) {
        ensureBgmPlaying_();
      }
    } catch (_) {}
  };
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("touchstart", unlock, true);
  document.addEventListener("keydown", unlock, true);
}

function openDungeonGame(startFloor, isPractice) {
  document.body.classList.add('in-dungeon-game');
  const sec = document.getElementById("section-dungeon");
  if (sec) {
    sec.style.display = "block";
    sec.classList.add("active");
  }
  if (typeof switchSection === "function") {
    switchSection("section-dungeon");
  } else if (typeof global.switchSection === "function") {
    global.switchSection("section-dungeon");
  } else {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    if (sec) sec.classList.add('active');
  }
  bindDungeonBgmUnlockOnce_();
  bindDungeonEmergencySaveOnce_();
  ensurePlayTimeTicker_();
  ensureAutosaveHeartbeat_();
  playTimeLastTs_ = Date.now();
  updatePlayTimeHud_();
  if (typeof startFloor === "number" && startFloor > 0) {
    startDungeonWithTower(currentTower.id, startFloor, !!isPractice);
  } else {
    backToTowerSelect();
  }
}

function backToTowerSelect() {
  document.body.classList.add('in-dungeon-game');
  if (window.AppKeyboard) AppKeyboard.hide();
  stopAllBgm_();
  clearQuizState();
  const afterFlush = function () {
    try {
      if (S && (S.screen === "explore" || S.screen === "battle") && !S.practice) autosave();
    } catch (_) {}
    // 心拍オートセーブが塔選択中に別塔へ書かないよう、ラン画面状態を解除
    if (S) S.screen = "tower_select";
    stopAllBgm_();
    const selectView = document.getElementById("dungeon-tower-select");
    const mainView = document.getElementById("dungeon-game-main");
    if (selectView) selectView.style.display = "block";
    if (mainView) mainView.style.display = "none";
    renderTowerCards();
    ensurePlayTimeTicker_();
    updatePlayTimeHud_();
  };
  Promise.resolve(flushDungeonPointsToAccount_("tower-select")).then(afterFlush).catch(afterFlush);
}

function startDungeonWithTower(towerId, startFloor, isPractice) {
  const tower = TOWERS.find(t => t.id === towerId) || TOWERS[0];
  currentTower = tower;
  document.body.classList.add('in-dungeon-game');

  const selectView = document.getElementById("dungeon-tower-select");
  const mainView = document.getElementById("dungeon-game-main");
  if (selectView) selectView.style.display = "none";
  if (mainView) mainView.style.display = "block";

  // 塔切替前にクイズ残留状態を掃除
  clearQuizState();
  pendingLayoutRefresh_ = false;

  try {
    applyLayout({ force: true });
  } catch (err) {
    try { console.warn("[Dungeon] applyLayout failed", err); } catch (_e) {}
    // シェルが空なら最低限 GB レイアウトを起こす
    const root = $("#appRoot");
    if (root && !root.querySelector("#stage")) {
      try {
        root.className = "mode-gb";
        renderGameBoyHTML(root);
        bindPadButtons();
      } catch (_r2) {}
    }
  }
  try { buildSoundTestGrid(); } catch (_b) {}
  try { renderTune(); } catch (_t) {}
  try { autoLoadRelativeAudio(); } catch (_a) {}
  if (window.AppKeyboard) {
    try { AppKeyboard.init(); } catch (_k) {}
  }
  bindDungeonEmergencySaveOnce_();
  ensureAutosaveHeartbeat_();

  migrateLegacyRecIfNeeded_(tower.id);
  REC = loadTowerRec(tower.id);
  // 全体ランキング1位判定用にクラウド／ローカルを先読み
  try {
    fetchTowerRanking_(tower.id).catch(function () {});
  } catch (_fr) {}
  const bestTag = $("#best");
  if (bestTag) bestTag.textContent = REC.best ? "地下 " + REC.best + " 階" : "—";

  // 本編開始はレイアウト成否に依存させない（ここまで来ないと中央が空のまま固まる）
  try {
    if (typeof startFloor === "number" && startFloor > 0) {
      // startFloor 明示指定＝最初から／指定階スタート（進行中セーブは start 内でクリア）
      start(startFloor, !!isPractice);
    } else if (REC.save && !isPractice) {
      resume();
    } else {
      start(1, false);
    }
  } catch (errStart) {
    try { console.warn("[Dungeon] start/resume failed", errStart); } catch (_e2) {}
  }
  // start/resume 内でも force するが、音声が後から届く場合に備えてここでも一度要求する
  try { forceBgmRestart_(); } catch (_bg) {}
  bindDungeonBgmUnlockOnce_();
}

/** 迷宮難易度 → 通常学習モードの出題設定 */
function getDungeonFormatsAtDiff_(lv) {
  const L = Math.max(1, Math.min(10, Math.round(Number(lv) || 1)));
  const fixed = getPresetLevelSpec_(L);
  if (fixed) return [fixed];
  return DUNGEON_EN_CATALOG.filter(function (e) { return e.diff === L; });
}

function getDungeonDiffPracticeConfig_(lv, formatIdOpt) {
  const L = Math.max(1, Math.min(10, Math.round(Number(lv) || 1)));
  const bandLabel = dungeonLvDisplayName_(L);
  const fixed = getPresetLevelSpec_(L);
  if (fixed) {
    return {
      difficulty: L,
      label: fixed.label || bandLabel,
      modeKind: fixed.modeKind,
      format: fixed.format,
      ansType: fixed.ansType,
      qFormat: fixed.qFormat,
      aFormat: fixed.aFormat,
      blankCount: fixed.blankCount || 0,
      timeSec: fixed.timeSec || null,
      vocabUnit: fixed.vocabUnit || null
    };
  }
  const atDiff = DUNGEON_EN_CATALOG.filter(function (e) { return e.diff === L; });
  const unlocked = DUNGEON_EN_CATALOG.filter(function (e) { return e.diff <= L; });
  let spec = null;
  if (formatIdOpt != null && formatIdOpt !== "") {
    const idx = Number(formatIdOpt);
    if (!isNaN(idx) && DUNGEON_EN_CATALOG[idx]) spec = DUNGEON_EN_CATALOG[idx];
  }
  if (!spec) {
    const pool = atDiff.length ? atDiff : unlocked;
    spec = pool[ri(pool.length)] || DUNGEON_EN_CATALOG[0];
  }
  return {
    difficulty: L,
    label: (spec && spec.label) ? (bandLabel + " / " + spec.label) : bandLabel,
    modeKind: spec.modeKind,
    format: spec.format,
    ansType: spec.ansType,
    qFormat: spec.qFormat,
    aFormat: spec.aFormat
  };
}

function getTowerPracticeUnits_(tower, modeKind) {
  if (!tower) return [];
  if (modeKind === "expr") {
    if (tower.vocabOnly === true || tower.quizPreset === "jiko_vocab" || tower.quizPreset === "romaji_hepburn" || tower.quizPreset === "sansu_arith") return [];
    if (Array.isArray(tower.exprUnits) && tower.exprUnits.length > 0) return tower.exprUnits.slice();
    return (ALL_EXPR_UNITS || []).slice();
  }
  if (tower.quizPreset === "sansu_arith") return [];
  if (Array.isArray(tower.vocabUnits) && tower.vocabUnits.length > 0) return tower.vocabUnits.slice();
  return (ALL_VOCAB_UNITS || []).slice();
}

function openRomajiTowerLevelReferencePanel_(towerId, difficulty) {
  const L = Math.max(1, Math.min(10, Math.round(Number(difficulty) || 1)));
  loadTowers();
  const tower = TOWERS.find(function (t) { return t.id === towerId; });
  const card = document.querySelector('.dungeon-tower-card[data-tower-id="' + towerId + '"]');
  const host = card && card.querySelector(".dungeon-practice-unit-host");
  if (!host || !tower) return;

  document.querySelectorAll(".dungeon-practice-unit-host").forEach(function (el) {
    if (el !== host) {
      el.style.display = "none";
      el.innerHTML = "";
    }
  });

  const prevTower = currentTower;
  currentTower = tower;
  const cfg = getDungeonDiffPracticeConfig_(L);
  currentTower = prevTower;

  const rows = getRomajiVocabRowsForLevel_(L);
  const sub = ROMAJI_HEPBURN_LEVEL_LABELS[L] || "";
  const listHtml = rows.map(function (row) {
    return '<li class="dungeon-romaji-ref-item">' +
      '<span class="dungeon-romaji-kana">' + escapeHtmlDungeon_(row.日本語) + "</span>" +
      '<span class="dungeon-romaji-eq" aria-hidden="true">→</span>' +
      '<span class="dungeon-romaji-rom">' + escapeHtmlDungeon_(row.英単語) + "</span>" +
      "</li>";
  }).join("");

  host.style.display = "block";
  host.innerHTML =
    '<p class="dungeon-practice-unit-title">Lv' + L + "：" + escapeHtmlDungeon_(cfg.label || ("難易度" + L)) + "</p>" +
    '<p class="dungeon-romaji-ref-desc">' + escapeHtmlDungeon_(sub) +
    "（" + rows.length + "語・厳格ヘボン）</p>" +
    '<ul class="dungeon-romaji-ref-list">' + listHtml + "</ul>" +
    '<div class="dungeon-romaji-ref-actions">' +
    '<button type="button" class="dungeon-btn dungeon-romaji-learn-btn">📚 学習モードで練習</button>' +
    '<button type="button" class="dungeon-btn dungeon-romaji-ref-close" data-cancel="1">とじる</button>' +
    "</div>";

  const unit = getRomajiUnitNameForLevel_(L);
  const learnBtn = host.querySelector(".dungeon-romaji-learn-btn");
  if (learnBtn) {
    learnBtn.onclick = function () {
      launchDungeonDiffPractice_(tower, unit, cfg);
    };
  }
  const closeBtn = host.querySelector("[data-cancel]");
  if (closeBtn) {
    closeBtn.onclick = function () {
      host.style.display = "none";
      host.innerHTML = "";
    };
  }
  try { host.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
}

function openSansuTowerLevelReferencePanel_(towerId, difficulty) {
  const L = Math.max(1, Math.min(10, Math.round(Number(difficulty) || 1)));
  loadTowers();
  const tower = TOWERS.find(function (t) { return t.id === towerId; });
  const card = document.querySelector('.dungeon-tower-card[data-tower-id="' + towerId + '"]');
  const host = card && card.querySelector(".dungeon-practice-unit-host");
  if (!host || !tower) return;

  document.querySelectorAll(".dungeon-practice-unit-host").forEach(function (el) {
    if (el !== host) {
      el.style.display = "none";
      el.innerHTML = "";
    }
  });

  const label = SANSU_LEVEL_LABELS[L] || ("難易度" + L);
  const modeName = SANSU_MODE_BY_LV[L] || "算数";
  const timeSec = (DUNGEON_QUIZ_PRESETS.sansu_arith && DUNGEON_QUIZ_PRESETS.sansu_arith.levels[L]
    && DUNGEON_QUIZ_PRESETS.sansu_arith.levels[L].timeSec) || 20;
  const uiNote = (L === 5 || L === 6)
    ? "テンキー＋「あまり」ボタンで回答（例: 4あまり2）"
    : (L >= 7 && L <= 9)
      ? "テンキーで回答。筆算メモ欄にスタイラスでメモ可（採点なし）"
      : (L === 10)
        ? "Lv9・6・4・2からランダム出題。UIは選ばれた種類に合わせる"
        : "テンキーで数字を入力して回答";

  host.style.display = "block";
  host.innerHTML =
    '<p class="dungeon-practice-unit-title">Lv' + L + "：" + escapeHtmlDungeon_(label) + "</p>" +
    '<p class="dungeon-romaji-ref-desc">モード：' + escapeHtmlDungeon_(modeName) +
    " ／ 制限時間 " + timeSec + " 秒<br>" + escapeHtmlDungeon_(uiNote) + "</p>" +
    '<p style="font-size:12px;color:var(--muted);margin:8px 0 0;">問題は毎回アプリが自動で作ります。塔に入って挑戦してね。</p>' +
    '<div class="dungeon-romaji-ref-actions">' +
    '<button type="button" class="dungeon-btn" data-cancel="1">とじる</button>' +
    "</div>";
  const closeBtn = host.querySelector("[data-cancel]");
  if (closeBtn) {
    closeBtn.onclick = function () {
      host.style.display = "none";
      host.innerHTML = "";
    };
  }
  try { host.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
}

function renderTowerPracticeDiffButtons_(towerId) {
  const tower = TOWERS.find(function (t) { return t.id === towerId; });
  const prevTower = currentTower;
  if (tower) currentTower = tower;
  const preset = getActiveQuizPreset_();
  const isRomajiTower = !!(tower && tower.quizPreset === "romaji_hepburn");
  const isSansuTower = !!(tower && tower.quizPreset === "sansu_arith");
  let h = '<div class="dungeon-practice-diffs">';
  if (preset && preset.mode === "fixed" && preset.levels) {
    for (let n = 1; n <= 10; n++) {
      const lv = preset.levels[n];
      const short = isRomajiTower
        ? "一覧"
        : (isSansuTower
          ? String(SANSU_MODE_BY_LV[n] || "算数")
          : (lv ? String(lv.label || "").replace(/^単語\s*/, "").slice(0, 10) : ("Lv" + n)));
      h += '<button type="button" class="dungeon-practice-diff-btn" title="' + escapeHtmlDungeon_(lv ? lv.label : ("難易度" + n)) + '" ' +
        'onclick="startDungeonDiffPractice(\'' + towerId + '\',' + n + ')">' +
        '<span class="dp-lv">Lv' + n + '</span><span class="dp-kind">' + escapeHtmlDungeon_(short) + '</span></button>';
    }
  } else {
    for (let n = 1; n <= 10; n++) {
      const formats = DUNGEON_EN_CATALOG.filter(function (e) { return e.diff === n; });
      const nFmt = formats.length || DUNGEON_EN_CATALOG.filter(function (e) { return e.diff <= n; }).length;
      h += '<button type="button" class="dungeon-practice-diff-btn" title="難易度' + n + 'で解禁される形式（' + nFmt + '種）" ' +
        'onclick="startDungeonDiffPractice(\'' + towerId + '\',' + n + ')">' +
        '<span class="dp-lv">Lv' + n + '</span><span class="dp-kind">' + nFmt + '形式</span></button>';
    }
  }
  h += '</div>';
  if (tower) currentTower = prevTower;
  return h;
}

function startDungeonDiffPractice(towerId, difficulty, formatCatalogIndex) {
  loadTowers();
  const tower = TOWERS.find(function (t) { return t.id === towerId; }) || TOWERS[0];
  if (!tower) {
    alert("塔が見つかりません。");
    return;
  }
  if (tower.quizPreset === "romaji_hepburn") {
    openRomajiTowerLevelReferencePanel_(towerId, difficulty);
    return;
  }
  if (tower.quizPreset === "sansu_arith") {
    openSansuTowerLevelReferencePanel_(towerId, difficulty);
    return;
  }
  const prevTower = currentTower;
  currentTower = tower;
  const card = document.querySelector('.dungeon-tower-card[data-tower-id="' + towerId + '"]');
  const host = card && card.querySelector(".dungeon-practice-unit-host");
  const preset = getActiveQuizPreset_();

  // 固定プリセット塔：形式選択を飛ばして単元選択へ
  if (preset && preset.mode === "fixed") {
    const cfg = getDungeonDiffPracticeConfig_(difficulty);
    currentTower = prevTower;
    const units = getTowerPracticeUnits_(tower, cfg.modeKind);
    if (!units.length) {
      alert("単語の単元がありません。塔の教材設定を確認してください。");
      return;
    }
    if (units.length === 1) {
      launchDungeonDiffPractice_(tower, units[0], cfg);
      return;
    }
    if (!host) {
      launchDungeonDiffPractice_(tower, units[0], cfg);
      return;
    }
    host.style.display = "block";
    host.innerHTML =
      '<p class="dungeon-practice-unit-title">Lv' + cfg.difficulty + '（' + escapeHtmlDungeon_(cfg.label) + '）の単元をえらんでね</p>' +
      '<div class="dungeon-practice-unit-list">' +
      units.map(function (u) {
        return '<button type="button" class="dungeon-btn dungeon-practice-unit-btn" data-unit="' +
          escapeHtmlDungeon_(u).replace(/"/g, "&quot;") + '">' + escapeHtmlDungeon_(u) + "</button>";
      }).join("") +
      '</div>' +
      '<button type="button" class="dungeon-btn" style="margin-top:8px;font-size:12px;" data-cancel="1">やめる</button>';
    host.querySelectorAll(".dungeon-practice-unit-btn").forEach(function (btn) {
      btn.onclick = function () {
        const unit = btn.getAttribute("data-unit") || btn.textContent;
        launchDungeonDiffPractice_(tower, unit, cfg);
      };
    });
    const cancelF = host.querySelector("[data-cancel]");
    if (cancelF) {
      cancelF.onclick = function () {
        host.style.display = "none";
        host.innerHTML = "";
      };
    }
    try { host.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
    return;
  }

  // 形式未指定 → その難易度帯の全形式から選ばせる（english_all）
  if (formatCatalogIndex == null || formatCatalogIndex === "") {
    const L = Math.max(1, Math.min(10, Math.round(Number(difficulty) || 1)));
    let formats = DUNGEON_EN_CATALOG.filter(function (e) { return e.diff === L; });
    if (!formats.length) {
      formats = DUNGEON_EN_CATALOG.filter(function (e) { return e.diff <= L; });
    }
    currentTower = prevTower;
    if (!host) {
      const cfg = getDungeonDiffPracticeConfig_(L);
      const units = getTowerPracticeUnits_(tower, cfg.modeKind);
      if (units.length) launchDungeonDiffPractice_(tower, units[0], cfg);
      return;
    }
    host.style.display = "block";
    host.innerHTML =
      '<p class="dungeon-practice-unit-title">難易度 ' + L + ' の出題形式をえらんでね（英語学習と同じ形式）</p>' +
      '<div class="dungeon-practice-unit-list">' +
      formats.map(function (f) {
        const idx = DUNGEON_EN_CATALOG.indexOf(f);
        return '<button type="button" class="dungeon-btn dungeon-practice-unit-btn" data-fmt-idx="' + idx + '">' +
          escapeHtmlDungeon_(f.label) + "</button>";
      }).join("") +
      '</div>' +
      '<button type="button" class="dungeon-btn" style="margin-top:8px;font-size:12px;" data-cancel="1">やめる</button>';
    host.querySelectorAll("[data-fmt-idx]").forEach(function (btn) {
      btn.onclick = function () {
        startDungeonDiffPractice(towerId, L, btn.getAttribute("data-fmt-idx"));
      };
    });
    const cancel0 = host.querySelector("[data-cancel]");
    if (cancel0) {
      cancel0.onclick = function () {
        host.style.display = "none";
        host.innerHTML = "";
      };
    }
    try { host.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
    return;
  }

  currentTower = prevTower;
  const cfg = getDungeonDiffPracticeConfig_(difficulty, formatCatalogIndex);
  const units = getTowerPracticeUnits_(tower, cfg.modeKind);
  if (!units.length) {
    alert((cfg.modeKind === "expr" ? "表現" : "単語") + "の単元がありません。塔の教材設定を確認してください。");
    return;
  }
  if (units.length === 1) {
    launchDungeonDiffPractice_(tower, units[0], cfg);
    return;
  }
  if (!host) {
    launchDungeonDiffPractice_(tower, units[0], cfg);
    return;
  }
  host.style.display = "block";
  host.innerHTML =
    '<p class="dungeon-practice-unit-title">' + escapeHtmlDungeon_(cfg.label) + ' の単元をえらんでね</p>' +
    '<div class="dungeon-practice-unit-list">' +
    units.map(function (u) {
      return '<button type="button" class="dungeon-btn dungeon-practice-unit-btn" data-unit="' +
        escapeHtmlDungeon_(u).replace(/"/g, "&quot;") + '">' + escapeHtmlDungeon_(u) + "</button>";
    }).join("") +
    '</div>' +
    '<button type="button" class="dungeon-btn" style="margin-top:8px;font-size:12px;" data-cancel="1">やめる</button>';
  host.querySelectorAll(".dungeon-practice-unit-btn").forEach(function (btn) {
    btn.onclick = function () {
      const unit = btn.getAttribute("data-unit") || btn.textContent;
      launchDungeonDiffPractice_(tower, unit, cfg);
    };
  });
  const cancel = host.querySelector("[data-cancel]");
  if (cancel) {
    cancel.onclick = function () {
      host.style.display = "none";
      host.innerHTML = "";
    };
  }
  try { host.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
}

function launchDungeonDiffPractice_(tower, unitName, cfg) {
  try { stopAllBgm_(); } catch (_) {}
  document.body.classList.remove("in-dungeon-game");
  if (window.AppKeyboard) {
    try { AppKeyboard.hide(); } catch (_) {}
  }
  const launcher = (typeof window.startEnglishLearnerFromDungeon === "function")
    ? window.startEnglishLearnerFromDungeon
    : null;
  if (!launcher) {
    alert("通常の学習モードを起動できませんでした。ページを再読み込みしてください。");
    return;
  }
  launcher({
    towerId: tower.id,
    towerName: tower.name,
    unitName: unitName,
    difficulty: cfg.difficulty,
    label: cfg.label,
    modeKind: cfg.modeKind,
    format: cfg.format,
    ansType: cfg.ansType,
    qFormat: cfg.qFormat,
    aFormat: cfg.aFormat
  });
}

function renderTowerCards() {
  const listEl = document.getElementById("dungeon-tower-list");
  if (!listEl) return;
  loadTowers();

  // 旧セーブ移行は1回だけ（先頭塔へ）
  if (TOWERS[0]) migrateLegacyRecIfNeeded_(TOWERS[0].id);

  const localAll = loadRankingsLocal_();
  listEl.innerHTML = TOWERS.map(tower => {
    const rec = loadTowerRec(tower.id);
    const hasSave = !!(rec.save && rec.save.floor);
    const isCleared = rec.best >= (tower.maxFloor || 100);
    const localRank = localAll[tower.id] || [];
    const presetMeta = DUNGEON_QUIZ_PRESETS[tower.quizPreset] || DUNGEON_QUIZ_PRESETS.english_all;
    const presetLabel = presetMeta && presetMeta.name ? presetMeta.name : "英語全形式ミックス";

    return `
      <div class="dungeon-tower-card ${isCleared ? 'best-cleared' : ''}" data-tower-id="${tower.id}">
        <div>
          <h2 class="dungeon-tower-title">🏰 ${tower.name}</h2>
          <p class="dungeon-tower-desc">${tower.desc || '問題に挑戦して最深階を目指そう！'}</p>
          <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">出題プリセット: ${escapeHtmlDungeon_(presetLabel)}</p>
        </div>
        <div class="dungeon-tower-meta">
          <span>最高到達: <b>${rec.best ? '地下 ' + rec.best + ' 階' : '未挑戦'}</b></span>
          <span>最深踏破: <b>${rec.bestCleared ? '地下 ' + rec.bestCleared + ' 階' : '—'}</b></span>
          <span>最大: <b>${tower.maxFloor || 100}階</b></span>
          <span>セーブ: <b>${hasSave ? '地下 ' + rec.save.floor + ' 階' : 'なし（各塔1件）'}</b></span>
        </div>
        <div class="dungeon-rank-host" data-rank-for="${tower.id}">${renderRankingHtml_(localRank)}</div>
        <div class="dungeon-practice-box">
          <div class="dungeon-practice-title">📚 難易度別${
            tower.quizPreset === "romaji_hepburn" ? "確認・練習"
              : (tower.quizPreset === "sansu_arith" ? "確認" : "練習（通常の学習モード）")
          }</div>
          <p class="dungeon-practice-hint">${
            tower.quizPreset === "romaji_hepburn"
              ? "Lvを押すと、その難易度のひらがなとヘボン式ローマ字の一覧を確認できます（学習モードへも進めます）"
              : (tower.quizPreset === "sansu_arith"
                ? "Lvを押すと、その難易度の出題内容と制限時間を確認できます（問題は塔の中で毎回自動生成）"
                : "迷宮と同じ形式で、設定画面からスタートできます")
          }</p>
          ${renderTowerPracticeDiffButtons_(tower.id)}
          <div class="dungeon-practice-unit-host" style="display:none;"></div>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px;">
          ${hasSave ? `<button type="button" class="dungeon-btn" style="flex:1;background:var(--gold);color:#000;font-weight:bold;font-size:13px;padding:6px;" onclick="startDungeonWithTower('${tower.id}')">▶ つづきから（地下 ${rec.save.floor} 階）</button>` : ''}
          <button type="button" class="dungeon-btn" style="flex:1;background:${hasSave ? '#201f30' : 'var(--gold)'};color:${hasSave ? '#fff' : '#000'};font-weight:bold;font-size:13px;padding:6px;" onclick="startDungeonWithTower('${tower.id}', 1, false)">${hasSave ? '最初から' : '⚔️ 挑戦する'}</button>
        </div>
      </div>
    `;
  }).join("");

  // クラウドの最新ランキングを非同期で差し替え
  TOWERS.forEach(function (tower) {
    fetchTowerRanking_(tower.id).then(function (list) {
      const host = listEl.querySelector('.dungeon-rank-host[data-rank-for="' + tower.id + '"]');
      if (host) host.innerHTML = renderRankingHtml_(list);
    }).catch(function () {});
  });
}

function exitDungeonToHome() {
  document.body.classList.remove('in-dungeon-game');
  if (window.AppKeyboard) AppKeyboard.hide();
  // 先にセーブ条件を満たす画面のまま止音（pause 再開ガード付き）
  stopAllBgm_();
  const goHome = function () {
    try {
      if (S && (S.screen === "explore" || S.screen === "battle") && !S.practice) autosave();
    } catch (_) {}
    try {
      if (S) S.screen = "title";
    } catch (_s2) {}
    stopAllBgm_();
    const user = JSON.parse(localStorage.getItem('app_kid_user') || 'null');
    if (typeof showHome === "function") {
      showHome(user);
    } else if (typeof switchSection === "function") {
      switchSection("section-home");
    }
  };
  Promise.resolve(flushDungeonPointsToAccount_("home")).then(goHome).catch(goHome);
}

/* ---------- 保護者管理画面 (16-parent-admin-dungeon.html) 連携 ---------- */
function openParentAdminDungeon() {
  document.body.classList.remove('in-dungeon-game');
  if (window.AppKeyboard) AppKeyboard.hide();
  stopAllBgm_();

  const sec = document.getElementById("section-parent-admin-dungeon");
  if (sec) {
    sec.style.display = "block";
    sec.classList.add("active");
  }
  if (typeof switchSection === "function") {
    switchSection("section-parent-admin-dungeon");
  } else if (typeof global.switchSection === "function") {
    global.switchSection("section-parent-admin-dungeon");
  } else {
    document.querySelectorAll('.section').forEach(s => {
      s.classList.remove('active');
      if (s.id !== "section-parent-admin-dungeon") s.style.display = 'none';
    });
    if (sec) sec.classList.add('active');
  }
  switchAdminDungeonTab('params');
  renderAdminParams();
  renderAdminTowerList();
}

function exitParentAdminDungeon() {
  const sec = document.getElementById("section-parent-admin-dungeon");
  if (sec) {
    sec.classList.remove('active');
    sec.style.display = 'none';
  }
  if (typeof switchSection === "function") {
    switchSection("section-parent-admin");
  } else if (typeof global.switchSection === "function") {
    global.switchSection("section-parent-admin");
  } else {
    document.querySelectorAll('.section').forEach(s => {
      s.classList.remove('active');
      s.style.display = 'none';
    });
    const pSec = document.getElementById("section-parent-admin");
    if (pSec) {
      pSec.classList.add('active');
      pSec.style.display = 'block';
    }
  }
}

function switchAdminDungeonTab(tab) {
  const tBtn = document.getElementById("dungeon-tab-towers-btn");
  const pBtn = document.getElementById("dungeon-tab-params-btn");
  const tPanel = document.getElementById("dungeon-admin-tab-towers");
  const pPanel = document.getElementById("dungeon-admin-tab-params");

  if (tab === 'towers') {
    if (tBtn) { tBtn.style.background = "var(--gold)"; tBtn.style.color = "#000"; tBtn.style.fontWeight = "bold"; }
    if (pBtn) { pBtn.style.background = "var(--panel)"; pBtn.style.color = "var(--fg)"; pBtn.style.fontWeight = "normal"; }
    if (tPanel) tPanel.style.display = "block";
    if (pPanel) pPanel.style.display = "none";
    renderAdminTowerList();
  } else {
    if (pBtn) { pBtn.style.background = "var(--gold)"; pBtn.style.color = "#000"; pBtn.style.fontWeight = "bold"; }
    if (tBtn) { tBtn.style.background = "var(--panel)"; tBtn.style.color = "var(--fg)"; tBtn.style.fontWeight = "normal"; }
    if (tPanel) tPanel.style.display = "none";
    if (pPanel) pPanel.style.display = "block";
    renderAdminParams();
  }
}

function renderAdminTowerList() {
  const container = document.getElementById("dungeon-admin-tower-cards");
  if (!container) return;
  loadTowers();

  container.innerHTML = TOWERS.map(tower => {
    const vCount = tower.vocabUnits && tower.vocabUnits.length > 0 ? tower.vocabUnits.length + ' 単元' : '全単語（' + ALL_VOCAB_UNITS.length + ' 単元）';
    const vocabOnly = tower.vocabOnly === true || tower.quizPreset === "jiko_vocab" || tower.quizPreset === "romaji_hepburn" || tower.quizPreset === "sansu_arith";
    const isSansu = tower.quizPreset === "sansu_arith";
    const eCount = vocabOnly
      ? (isSansu ? 'なし（算数）' : 'なし（単語のみ）')
      : (tower.exprUnits && tower.exprUnits.length > 0 ? tower.exprUnits.length + ' 単元' : '全表現（' + ALL_EXPR_UNITS.length + ' 単元）');
    const presetMeta = DUNGEON_QUIZ_PRESETS[tower.quizPreset] || DUNGEON_QUIZ_PRESETS.english_all;
    const presetLabel = presetMeta && presetMeta.name ? presetMeta.name : "英語全形式ミックス";
    const vLabel = isSansu ? 'アプリ内生成' : vCount;

    return `
      <div style="background:#1b1a2a;border:1px solid #37344f;border-radius:6px;padding:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="flex:1;min-width:220px;">
          <h3 style="margin:0 0 4px;font-size:16px;color:var(--gold);font-family:var(--game);">🏰 ${tower.name}</h3>
          <p style="margin:0 0 6px;font-size:12px;color:var(--muted);">${tower.desc || '説明なし'}</p>
          <div style="font-size:11px;color:var(--fg);display:flex;gap:12px;flex-wrap:wrap;">
            <span>最大: ${tower.maxFloor || 100}階</span>
            <span>制限時間: ${Math.round((tower.timeMultiplier || 1.0) * 100)}%</span>
            <span>出題回数: ${askLimitSummary_(tower)}</span>
            <span>プリセット: ${presetLabel}</span>
            <span>単語: ${vLabel}</span>
            <span>表現: ${eCount}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="dungeon-btn" style="font-size:12px;padding:4px 10px;" onclick="openTowerEditModal('${tower.id}')">✏️ 編集</button>
          ${TOWERS.length > 1 ? `<button type="button" class="dungeon-btn" style="font-size:12px;padding:4px 10px;color:var(--danger);border-color:var(--danger);" onclick="deleteTower('${tower.id}')">🗑️ 削除</button>` : ''}
        </div>
      </div>
    `;
  }).join("");
}

function openTowerEditModal(towerId) {
  const panel = document.getElementById("dungeon-tower-edit-panel");
  const title = document.getElementById("dungeon-tower-edit-title");
  if (!panel) return;

  const tower = towerId ? TOWERS.find(t => t.id === towerId) : {
    id: "tower_" + Date.now(),
    name: "",
    desc: "",
    maxFloor: 100,
    timeMultiplier: 1.0,
    quizPreset: "english_all",
    vocabOnly: false,
    vocabUnits: [],
    exprUnits: []
  };

  title.textContent = towerId ? "🏰 塔の編集: " + tower.name : "🏰 新しい塔の追加";
  document.getElementById("tower-edit-id").value = tower.id;
  document.getElementById("tower-edit-name").value = tower.name;
  document.getElementById("tower-edit-desc").value = tower.desc || "";
  document.getElementById("tower-edit-maxfloor").value = tower.maxFloor || 100;
  document.getElementById("tower-edit-timemul").value = Math.round((tower.timeMultiplier || 1.0) * 100);
  const presetSel = document.getElementById("tower-edit-quiz-preset");
  if (presetSel) {
    presetSel.value = tower.quizPreset || "english_all";
  }
  const vocabOnlyCb = document.getElementById("tower-edit-vocab-only");
  if (vocabOnlyCb) {
    vocabOnlyCb.checked = tower.vocabOnly === true || tower.quizPreset === "jiko_vocab" || tower.quizPreset === "romaji_hepburn" || tower.quizPreset === "sansu_arith";
  }
  fillAskLimitForm_(tower.askLimits);

  // 単元チェックボックス群の生成
  const vContainer = document.getElementById("tower-edit-vocab-units");
  if (vContainer) {
    vContainer.innerHTML = ALL_VOCAB_UNITS.map(u => {
      const checked = !tower.vocabUnits || tower.vocabUnits.length === 0 || tower.vocabUnits.includes(u);
      return `<label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" name="vocab_unit" value="${u}" ${checked ? 'checked' : ''}><span>${u}</span></label>`;
    }).join("");
  }

  const eContainer = document.getElementById("tower-edit-expr-units");
  const vocabOnly = tower.vocabOnly === true || tower.quizPreset === "jiko_vocab" || tower.quizPreset === "romaji_hepburn" || tower.quizPreset === "sansu_arith";
  if (eContainer) {
    eContainer.innerHTML = ALL_EXPR_UNITS.map(u => {
      // 単語のみ塔は表現を未選択。それ以外で空配列は「全単元」互換
      const checked = vocabOnly
        ? false
        : (!tower.exprUnits || tower.exprUnits.length === 0 || tower.exprUnits.includes(u));
      return `<label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" name="expr_unit" value="${u}" ${checked ? 'checked' : ''}><span>${u}</span></label>`;
    }).join("");
  }

  if (presetSel && !presetSel.__dungeonBound) {
    presetSel.__dungeonBound = true;
    presetSel.addEventListener("change", function () {
      const cb = document.getElementById("tower-edit-vocab-only");
      if ((presetSel.value === "jiko_vocab" || presetSel.value === "romaji_hepburn" || presetSel.value === "sansu_arith") && cb) {
        cb.checked = true;
        toggleAllUnits("expr", false);
      }
    });
  }

  panel.style.display = "block";
  panel.scrollIntoView({ behavior: 'smooth' });
}

function closeTowerEditModal() {
  const panel = document.getElementById("dungeon-tower-edit-panel");
  if (panel) panel.style.display = "none";
}

function toggleAllUnits(type, select) {
  const name = type === 'vocab' ? 'vocab_unit' : 'expr_unit';
  document.querySelectorAll('input[name="' + name + '"]').forEach(cb => {
    cb.checked = !!select;
  });
}

const towerForm = document.getElementById("dungeon-tower-edit-form");
if (towerForm) {
  towerForm.onsubmit = function(e) {
    e.preventDefault();
    const id = document.getElementById("tower-edit-id").value;
    const name = document.getElementById("tower-edit-name").value.trim();
    const desc = document.getElementById("tower-edit-desc").value.trim();
    const maxFloor = parseInt(document.getElementById("tower-edit-maxfloor").value, 10) || 100;
    const timeMul = (parseInt(document.getElementById("tower-edit-timemul").value, 10) || 100) / 100;

    const vSelected = [...document.querySelectorAll('input[name="vocab_unit"]:checked')].map(cb => cb.value);
    const eSelected = [...document.querySelectorAll('input[name="expr_unit"]:checked')].map(cb => cb.value);
    const presetEl = document.getElementById("tower-edit-quiz-preset");
    const vocabOnlyEl = document.getElementById("tower-edit-vocab-only");
    let quizPreset = (presetEl && presetEl.value) || "english_all";
    if (!DUNGEON_QUIZ_PRESETS[quizPreset]) quizPreset = "english_all";
    // 表現を1つも選ばない／チェックON／固定プリセット → 単語のみ塔
    let vocabOnly = !!(vocabOnlyEl && vocabOnlyEl.checked) || eSelected.length === 0 ||
      quizPreset === "jiko_vocab" || quizPreset === "romaji_hepburn" || quizPreset === "sansu_arith";
    if (quizPreset === "jiko_vocab" || quizPreset === "romaji_hepburn" || quizPreset === "sansu_arith") vocabOnly = true;

    const existingIdx = TOWERS.findIndex(t => t.id === id);
    const prev = existingIdx >= 0 ? TOWERS[existingIdx] : null;
    const newTower = {
      id: id || ("tower_" + Date.now()),
      name: name || "新しい塔",
      desc: desc,
      maxFloor: Math.max(10, Math.min(100, maxFloor)),
      timeMultiplier: Math.max(0.3, Math.min(3.0, timeMul)),
      quizPreset: quizPreset,
      vocabOnly: vocabOnly,
      // 全選択時は [] = 全単元（互換）。0件選択は vocabOnly で表現なしを表現
      vocabUnits: (vSelected.length === 0 || vSelected.length === ALL_VOCAB_UNITS.length) ? [] : vSelected,
      exprUnits: vocabOnly ? [] : ((eSelected.length === 0 || eSelected.length === ALL_EXPR_UNITS.length) ? [] : eSelected),
      askLimits: readAskLimitsFromForm_()
    };
    if (prev && prev.id === "tower_self_intro" && quizPreset === "jiko_vocab") {
      newTower.vocabOnly = true;
      newTower.exprUnits = [];
    }
    if (prev && prev.id === "tower_romaji" && quizPreset === "romaji_hepburn") {
      newTower.vocabOnly = true;
      newTower.vocabUnits = ROMAJI_VOCAB_UNIT_NAMES.slice();
      newTower.exprUnits = [];
    }
    if (prev && prev.id === "tower_sansu") {
      newTower.quizPreset = "sansu_arith";
      newTower.vocabOnly = true;
      newTower.vocabUnits = [];
      newTower.exprUnits = [];
      newTower.name = "算数の塔";
    }

    if (existingIdx >= 0) {
      TOWERS[existingIdx] = newTower;
    } else {
      TOWERS.push(newTower);
    }

    saveTowers();
    closeTowerEditModal();
    renderAdminTowerList();
    renderTowerCards();
    alert("塔の設定を保存しました！");
  };
}

function deleteTower(towerId) {
  if (TOWERS.length <= 1) {
    alert("塔は最低1つ必要です。");
    return;
  }
  if (towerId === "tower_romaji" || towerId === "tower_sansu" || towerId === "tower_self_intro" || towerId === "tower_starter" || towerId === "tower_hundred") {
    alert("アプリ組み込みの塔は削除できません。");
    return;
  }
  if (!confirm("この塔を削除しますか？")) return;
  TOWERS = TOWERS.filter(t => t.id !== towerId);
  saveTowers();
  renderAdminTowerList();
  renderTowerCards();
}

function renderAdminParams() {
  const pBox = document.getElementById("dungeon-admin-params");
  const tbl = document.getElementById("dungeon-admin-ttable");
  if (pBox) {
    pBox.innerHTML = SCHEMA.map((g, gi) => '<details class="pgroup"><summary style="cursor:pointer;color:var(--gold);margin-bottom:6px;">' + g[0] + '</summary><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;margin-bottom:8px;">' + g[1].map(r => '<label style="font-size:12px;display:flex;justify-content:space-between;align-items:center;padding:4px 6px;background:#11101e;border:1px solid #37344f;border-radius:4px;"><span>' + r[1] + '</span><input type="number" id="adm_p_' + r[0] + '" min="' + r[3] + '" max="' + r[4] + '" step="' + r[5] + '" value="' + CFG[r[0]] + '" style="width:70px;background:#000;color:#fff;border:1px solid var(--line);border-radius:3px;font-size:12px;padding:2px 4px;"></label>').join("") + '</div></details>').join("");
    SCHEMA.forEach(g => g[1].forEach(r => {
      const el = document.getElementById("adm_p_" + r[0]);
      if (el) el.addEventListener("change", e => {
        let v = parseFloat(e.target.value);
        if (!isFinite(v)) v = DEF[r[0]];
        v = Math.max(r[3], Math.min(r[4], v));
        CFG[r[0]] = v;
        e.target.value = v;
        applyCfg();
        renderAdminParamsTable();
      });
    }));
  }
  renderAdminParamsTable();

  const resetBtn = document.getElementById("dungeon-cfgReset");
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (confirm("パラメータをすべて初期値に戻しますか？")) {
        Object.assign(CFG, DEF);
        applyCfg();
        renderAdminParams();
        alert("初期値に戻しました。");
      }
    };
  }

  const outBtn = document.getElementById("dungeon-cfgOut");
  if (outBtn) {
    outBtn.onclick = () => {
      const t = JSON.stringify(CFG);
      const txt = document.getElementById("dungeon-cfgText");
      if (txt) txt.value = t;
      try { navigator.clipboard.writeText(t); } catch(e) {}
      const msg = document.getElementById("dungeon-cfgMsg");
      if (msg) msg.textContent = "設定JSONを書き出しました。クリップボードにもコピーしました。";
    };
  }

  const inBtn = document.getElementById("dungeon-cfgIn");
  if (inBtn) {
    inBtn.onclick = () => {
      const txt = document.getElementById("dungeon-cfgText");
      if (!txt) return;
      try {
        const o = JSON.parse(txt.value);
        setCfg(o);
        applyCfg();
        renderAdminParams();
        const msg = document.getElementById("dungeon-cfgMsg");
        if (msg) msg.textContent = "設定を読み込みました。";
      } catch(e) {
        alert("読み込めませんでした。正しいJSON形式で貼り付けてください。");
      }
    };
  }

  const tryBtn = document.getElementById("dungeon-tryBtn");
  if (tryBtn) {
    tryBtn.onclick = () => {
      const fInp = document.getElementById("dungeon-tryF");
      const f = fInp ? Math.max(1, Math.min(100, parseInt(fInp.value, 10) || 1)) : 1;
      openDungeonGame(f, true);
    };
  }
}

function adminCheatAction(type) {
  if (!S || !S.p) {
    alert("まず「練習モードで試走する ▶」を押してダンジョンを開始してください。");
    return;
  }
  if (type === 'heal') {
    S.p.hp = pMaxHp(S.p.lv);
    S.p.mp = pMaxMp(S.p.lv);
    se("heal_hp");
    alert("HP・MPを全回復しました！");
  } else if (type === 'gauge') {
    S.p.gauge = 100;
    se("special_start");
    alert("必殺ゲージをMAX（100%）にしました！");
  } else if (type === 'items') {
    for (let k in S.p.it) S.p.it[k] = (S.p.it[k] || 0) + 5;
    se("gear_get");
    alert("全アイテムを+5個補給しました！");
  } else if (type === 'gear') {
    S.p.gearMax = 10;
    S.p.eq = fullSet(10);
    se("equip");
    alert("オリハルコン（最強装備一式）を装備しました！");
  } else if (type === 'skip') {
    if (S.floor < (currentTower.maxFloor || 100)) {
      S.floor++;
      enterFloor("地下 " + S.floor + " 階に スキップした。");
      openDungeonGame(S.floor, true);
    } else {
      alert("最深階です。");
    }
  } else if (type === 'battle') {
    openDungeonGame(S.floor || 1, true);
    setTimeout(() => {
      startBattle(ri(4), false);
    }, 200);
  } else if (type === 'boss') {
    openDungeonGame(S.floor || 1, true);
    setTimeout(() => {
      startBattle(0, true);
    }, 200);
  }
}

function renderAdminParamsTable() {
  const tbl = document.getElementById("dungeon-admin-ttable");
  if (!tbl) return;
  let h = "<tr><th>階</th><th>想定Lv</th><th>主HP</th><th>主攻</th><th>主防</th><th>敵HP</th><th>敵攻</th><th>必要攻撃</th><th>耐久</th><th>竜HP</th><th>竜攻</th></tr>";
  for (const f of [1, 10, 30, 50, 80, 100]) {
    const s = monStats(f, archOf(0), false), b = f % 10 === 0 ? monStats(f, archOf(0), true) : null;
    h += "<tr><td>" + f + "</td><td>" + f + "</td><td>" + pMaxHp(f) + "</td><td>" + expAtk(f) + "</td><td>" + expDef(f) + "</td><td>" + s.hp + "</td><td>" + s.atk + "</td><td>" + kHits(f).toFixed(1) + "</td><td>" + nHits(f).toFixed(1) + "</td><td>" + (b ? b.hp : "—") + "</td><td>" + (b ? b.atk : "—") + "</td></tr>";
  }
  tbl.innerHTML = h;
}


  /* ==========================================================================
     🌐 グローバル公開 API
     ========================================================================== */
  global.DungeonGame = {
    open: openDungeonGame,
    openAdmin: openParentAdminDungeon,
    backToSelect: backToTowerSelect,
    exitHome: exitDungeonToHome,
    startWithTower: startDungeonWithTower,
    getTowers: () => TOWERS,
    setTower: (id) => { currentTower = TOWERS.find(t => t.id === id) || TOWERS[0]; }
  };

  global.openDungeonGame = openDungeonGame;
  global.backToTowerSelect = backToTowerSelect;
  global.exitDungeonToHome = exitDungeonToHome;
  global.startDungeonWithTower = startDungeonWithTower;
  global.startDungeonDiffPractice = startDungeonDiffPractice;
  global.getDungeonRomajiQuestionsForUnit = function (unitName) {
    return buildRomajiLearnerQuestions_(unitName);
  };

  global.openParentAdminDungeon = openParentAdminDungeon;
  global.exitParentAdminDungeon = exitParentAdminDungeon;
  global.switchAdminDungeonTab = switchAdminDungeonTab;
  global.openTowerEditModal = openTowerEditModal;
  global.closeTowerEditModal = closeTowerEditModal;
  global.toggleAllUnits = toggleAllUnits;
  global.resetTowersToDefault = resetTowersToDefault;
  global.deleteTower = deleteTower;
  global.adminCheatAction = adminCheatAction;

  // 初期化
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        renderTowerCards();
      });
    } else {
      renderTowerCards();
    }
  }

})(typeof window !== "undefined" ? window : this);
