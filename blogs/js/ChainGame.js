(() => {
const dataDir = "/blogs/data/";
// カテゴリごとのお題。ファイル名がそのままお題の名前になる
const dataGroups = {
  "市町村": ["愛知県の市町村", "岐阜県の市町村", "静岡県の市町村", "東京都の市区町村", "大阪府の市町村"],
  "JR": ["東海道新幹線の駅", "山陽新幹線の駅", "東北新幹線の駅", "九州新幹線の駅", "北陸新幹線の駅", "JR東海道線(豊橋-米原)の駅", "JR東海道線(熱海-豊橋)の駅"],
  "名古屋市交通局": ["名古屋市営地下鉄東山線の駅", "名古屋市営地下鉄名城線の駅", "名古屋市営地下鉄鶴舞線の駅", "名古屋市営地下鉄桜通線の駅"],
  "名鉄": ["名鉄名古屋本線の駅", "名鉄犬山線の駅"],
  "高速道路のインター": ["東名・名神高速のインター", "新東名・新名神高速のインター", "中央道のインター", "東海北陸道のインター", "北陸道のインター", "名古屋高速の出入口", "名二環のインター", "東名阪道のインター"],
  "高速道路のSA・PA": ["東名・名神高速のSA・PA", "新東名・新名神高速のSA・PA", "中央道のSA・PA", "東海北陸道のSA・PA", "北陸道のSA・PA", "東名阪道のSA・PA"],
};
const isStation = file => file.endsWith("駅");
const isHighway = file => /(インター|SA・PA|出入口)$/.test(file);

const $ = id => document.getElementById(id);
const selector = $("dataFileSelector");
const input = $("chatInputField");
const board = $("chainBoard");

let items = [];       // {name, reading, done, cell, marker} をデータの順に持つ
let finished = true;  // 読み込み中・全問正解・ギブアップ後は入力を止める
let loadId = 0;

// 市町村と駅の位置。読み込めない場合は地図なしで遊べる
const coordsLoaded = fetch(dataDir + "coords.json")
  .then(response => response.ok ? response.json() : {})
  .catch(() => ({}));
let map = null;
// 名古屋市の区の境界（地下鉄のお題で使う）
const wardsLoaded = fetch(dataDir + "nagoya_wards.json")
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);
const wardsCredit = '<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html" target="_blank" rel="noopener">国土数値情報（行政区域）</a>を加工 (CC BY 4.0)';
const osmCredit = '位置の一部は © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
let markers = null;
let tiles = null;
let selected = null; // 一覧で選んでいる項目

// 各位置にグレーの点を置く。駅と高速道路のお題は順番に線で結ぶ
function setupMap(points, wards) {
  const box = $("chainMap");
  box.hidden = !points || !window.L;
  if (box.hidden) return;
  if (!map) {
    map = L.map(box, { scrollWheelZoom: false });
    // 白地図。どのタイルまで使うかは下でお題ごとに指定する
    tiles = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/blank/{z}/{x}/{y}.png", {
      minZoom: 5, maxZoom: 13,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>'
    }).addTo(map);
    markers = L.layerGroup().addTo(map);
  }
  map.invalidateSize();
  // ズーム10以上のタイルには市町村名が入る。駅と高速道路のお題では見せ、市町村のお題では 9 までを拡大して使う
  // （12以上は境界線がなくなるので、市町村名を見せるお題でも 11 まで）
  // 名古屋の地下鉄は区の地図を重ねるので、市名が重ならないようにする
  const showWards = selector.value.startsWith("名古屋市営地下鉄") && !!wards;
  tiles.options.maxNativeZoom = (isStation(selector.value) || isHighway(selector.value)) && !showWards ? 11 : 9;
  tiles.redraw();
  map.attributionControl.removeAttribution(wardsCredit);
  if (showWards) {
    map.attributionControl.addAttribution(wardsCredit);
    L.geoJSON(wards, { interactive: false, style: { color: "#777", weight: 1, fill: false } }).addTo(markers);
    wards.features.forEach(({ properties }) => {
      L.tooltip({ permanent: true, direction: "center", className: "ward-label" })
        .setLatLng(properties.label).setContent(properties.name).addTo(markers);
    });
  }
  map.attributionControl.removeAttribution(osmCredit);
  if (isHighway(selector.value)) map.attributionControl.addAttribution(osmCredit);
  if (isStation(selector.value) || isHighway(selector.value)) {
    // データの空行は、路線や区間の切れ目
    const paths = [[]];
    items.forEach(item => {
      if (item.newSegment) paths.push([]);
      if (points[item.name]) paths[paths.length - 1].push(points[item.name]);
    });
    if (selector.value.includes("名城線")) paths[0].push(paths[0][0]); // 環状線
    L.polyline(paths, { color: "#888", weight: 3, interactive: false }).addTo(markers);
  }
  items.forEach(item => {
    if (!points[item.name]) return;
    item.marker = L.circleMarker(points[item.name], { radius: 6, color: "#fff", weight: 1.5, fillColor: "#888", fillOpacity: 1 }).addTo(markers);
  });
  // 東京都の島しょ部は初期表示の範囲から外す
  const main = Object.values(points).filter(([lat]) => selector.value !== "東京都の市区町村" || lat > 35.4);
  map.fitBounds(main, { padding: [16, 16], animate: false });
}

// 点の色を変えて名前を表示する
function revealMarker(item, color) {
  if (!item.marker) return;
  item.marker.setStyle({ fillColor: color }).bringToFront();
  item.marker.bindTooltip(item.name, { permanent: true, direction: "top" });
}

// 一覧で選んだ項目の位置を地図の中心にして、点を大きくする（拡大率は変えない）。再度押すと解除
function focusItem(item) {
  if (!item.marker || $("chainMap").hidden) return;
  const previous = selected;
  if (selected) {
    selected.marker.setStyle({ color: "#fff", weight: 1.5 }).setRadius(6);
    selected.cell.classList.remove("selected");
    selected = null;
  }
  if (previous === item) return; // もう一度押したら選択を解除する
  selected = item;
  item.cell.classList.add("selected");
  item.marker.setStyle({ color: "#222", weight: 3 }).setRadius(10).bringToFront();
  map.panTo(item.marker.getLatLng());
  // 一覧が長くて地図が画面外にあるときは、地図が見える位置まで戻る
  $("chainMap").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

Object.entries(dataGroups).forEach(([label, files]) => {
  const group = document.createElement("optgroup");
  group.label = label;
  files.forEach(file => group.appendChild(new Option(file, file)));
  selector.appendChild(group);
});

// 全角半角の違い、空白、表記ゆれ（ヶとケ、驒と騨）をそろえる
const normalize = s => s.normalize("NFKC").replace(/\s/g, "").replace(/[ヶヵ]/g, "ケ").replace(/驒/g, "騨");
// 高速道路のお題では「IC」「SA」などは付けても付けなくても正解にする
const answerKey = s => isHighway(selector.value)
  ? normalize(s).toUpperCase().replace(/(スマートインターチェンジ|インターチェンジ|サービスエリア|パーキングエリア|スマートIC|SIC|IC|インター|SA|PA|出入口|出口|入口)$/, "")
  : normalize(s);

function showMessage(text, type = "") {
  const box = $("chainMessage");
  box.textContent = text;
  box.className = type;
}

function setFinished(value) {
  finished = value;
  input.disabled = $("chainAnswer").disabled = $("chainGiveUp").disabled = value;
}

function updateCount() {
  const done = items.filter(item => item.done).length;
  const rate = items.length ? Math.floor(done / items.length * 100) : 0;
  $("chainCount").textContent = `正解率 ${rate}%（${done} / ${items.length}）`;
  $("chainBar").style.width = items.length ? `${done / items.length * 100}%` : "0";
}

function loadDataFile() {
  const file = selector.value;
  const id = ++loadId;
  items = [];
  board.textContent = "";
  if (markers) markers.clearLayers();
  selected = null;
  $("chainMap").hidden = true;
  board.className = isStation(file) || isHighway(file) ? "line" : "";
  input.value = "";
  setFinished(true);
  updateCount();
  showMessage("読み込み中…");

  const textLoaded = fetch(dataDir + file + ".txt")
    .then(response => {
      if (!response.ok) throw new Error(response.status);
      return response.text();
    });

  Promise.all([textLoaded, coordsLoaded, wardsLoaded])
    .then(([text, coords, wards]) => {
      if (id !== loadId) return; // お題が切り替わった後の古い結果は捨てる
      // 1列目が名前、2列目があれば読み（別の書き方）。空行は区間の切れ目
      let newSegment = false;
      items = [];
      text.split("\n").forEach(line => {
        const [name, reading = ""] = line.split("\t").map(s => s.trim());
        if (!name) { newSegment = true; return; }
        items.push({ name, reading, done: false, newSegment, cell: document.createElement("li") });
        newSegment = false;
      });
      items.forEach(item => {
        item.cell.textContent = "？";
        // JR東海道線は西の駅（データの末尾）から順に、左上から並べる
        if (file.startsWith("JR")) board.prepend(item.cell);
        else board.appendChild(item.cell);
        item.cell.tabIndex = 0;
        item.cell.addEventListener("click", () => focusItem(item));
        item.cell.addEventListener("keydown", e => { if (e.key === "Enter") focusItem(item); });
      });
      setupMap(coords[file], wards);
      setFinished(false);
      updateCount();
      showMessage(`${file}は全部で${items.length}個あります。`);
    })
    .catch(() => {
      if (id === loadId) showMessage("データを読み込めませんでした。「最初から」でやり直してください。", "ng");
    });
}

// スマホでは、入力中は地図と入力欄だけを表示する（入力モード）
const chain = $("chain");
const viewport = window.visualViewport;
let typingScroll = null; // 入力モードに入る前のスクロール位置。null なら通常の表示

// キーボードを除いた、見えている範囲に合わせる
function fitTyping() {
  if (typingScroll === null) return;
  chain.style.top = `${viewport.offsetTop}px`;
  chain.style.height = `${viewport.height}px`;
  map.invalidateSize();
}

function startTyping() {
  if (typingScroll !== null || !viewport || $("chainMap").hidden || !matchMedia("(max-width: 600px)").matches) return;
  typingScroll = window.scrollY;
  chain.classList.add("typing");
  map.attributionControl.setPosition("topright"); // 下端は隠れることがある
  document.documentElement.style.overflow = "hidden";
  $("chainClose").hidden = false;
  fitTyping();
}

function endTyping() {
  if (typingScroll === null) return;
  const y = typingScroll;
  typingScroll = null;
  input.blur();
  chain.classList.remove("typing");
  map.attributionControl.setPosition("bottomright");
  chain.style.top = chain.style.height = "";
  document.documentElement.style.overflow = "";
  $("chainClose").hidden = true;
  map.invalidateSize();
  window.scrollTo({ top: y, behavior: "instant" });
}

input.addEventListener("focus", startTyping);
$("chainClose").addEventListener("click", endTyping);
// ボタンを押してもキーボードが閉じないようにする
$("chainAnswer").addEventListener("pointerdown", e => e.preventDefault());
if (viewport) {
  viewport.addEventListener("resize", fitTyping);
  viewport.addEventListener("scroll", fitTyping);
}

function giveUp() {
  if (finished) return;
  endTyping();
  const rest = items.filter(item => !item.done);
  rest.forEach(item => {
    item.cell.textContent = item.name;
    item.cell.classList.add("missed");
    revealMarker(item, "#e0662f");
  });
  setFinished(true);
  input.value = "";
  showMessage(`残り${rest.length}個を表示しました。`, "ng");
}

function handleInput() {
  if (finished) return;
  const value = normalize(input.value);
  if (!value) return;
  if (value === "ギブアップ") return giveUp();

  const key = answerKey(value);
  const matches = items.filter(item =>
    answerKey(item.name) === key || (item.reading && answerKey(item.reading) === key));
  const fresh = matches.filter(item => !item.done);
  input.value = "";

  if (!matches.length) return showMessage(`「${value}」は不正解です。`, "ng");
  if (!fresh.length) return showMessage(`「${matches[0].name}」は既に答えています。`, "ng");

  fresh.forEach(item => {
    item.done = true;
    item.cell.textContent = item.name;
    item.cell.classList.add("ok", "new");
    revealMarker(item, "#2e8b57");
  });
  // 正解した位置が地図の表示範囲の外にあれば、そこへ移動する（拡大率は変えない）
  const marker = fresh[0].marker;
  if (marker && !$("chainMap").hidden && !map.getBounds().pad(-0.05).contains(marker.getLatLng())) {
    map.panTo(marker.getLatLng());
  }
  // 地図があるときは、地図が隠れないようにスクロールしない
  if ($("chainMap").hidden) fresh[0].cell.scrollIntoView({ block: "nearest", behavior: "smooth" });
  updateCount();

  const rest = items.filter(item => !item.done).length;
  if (rest) return showMessage(`「${fresh[0].name}」正解！ 残り${rest}個です。`, "ok");
  setFinished(true);
  endTyping();
  showMessage("🎉 全て答えました。おめでとうございます！", "ok");
}

selector.addEventListener("change", loadDataFile);
$("chainReset").addEventListener("click", loadDataFile);
$("chainGiveUp").addEventListener("click", giveUp);
$("chainAnswer").addEventListener("click", () => {
  handleInput();
  input.focus();
});
input.addEventListener("keydown", e => {
  // 日本語入力の確定の Enter は無視する
  if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) handleInput();
});

loadDataFile();
})();
