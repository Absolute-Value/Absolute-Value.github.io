(() => {
const dataDir = "/blogs/data/";
const dataFiles = [
  "愛知県の市町村",
  "岐阜県の市町村",
  "静岡県の市町村",
  "東京都の市区町村",
  "大阪府の市町村",
  "東海道新幹線の駅",
  "山陽新幹線の駅",
  "東北新幹線の駅",
  "九州新幹線の駅",
  "北陸新幹線の駅",
  "JR東海道線(豊橋-米原)の駅",
  "JR東海道線(熱海-豊橋)の駅",
  "名古屋市営地下鉄東山線の駅",
  "名古屋市営地下鉄名城線の駅",
  "名古屋市営地下鉄鶴舞線の駅",
  "名古屋市営地下鉄桜通線の駅",
  "名鉄名古屋本線の駅",
  "名鉄犬山線の駅",
];

const $ = id => document.getElementById(id);
const selector = $("dataFileSelector");
const input = $("chatInputField");
const board = $("chainBoard");

let items = [];       // {name, reading, done, cell} をデータの順に持つ
let finished = true;  // 読み込み中・全問正解・ギブアップ後は入力を止める
let loadId = 0;

dataFiles.forEach(file => selector.add(new Option(file, file)));

// 全角半角の違いと空白をそろえる
const normalize = s => s.normalize("NFKC").replace(/\s/g, "");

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
  board.className = file.endsWith("駅") ? "line" : "";
  input.value = "";
  setFinished(true);
  updateCount();
  showMessage("読み込み中…");

  fetch(dataDir + file + ".txt")
    .then(response => {
      if (!response.ok) throw new Error(response.status);
      return response.text();
    })
    .then(text => {
      if (id !== loadId) return; // お題が切り替わった後の古い結果は捨てる
      // 1列目が名前、2列目があれば読み
      items = text.split("\n").map(line => line.split("\t").map(s => s.trim()))
        .filter(cols => cols[0])
        .map(([name, reading = ""]) => ({ name, reading, done: false, cell: document.createElement("li") }));
      items.forEach(item => {
        item.cell.textContent = "？";
        // JR東海道線は西の駅（データの末尾）から順に、左上から並べる
        if (file.startsWith("JR")) board.prepend(item.cell);
        else board.appendChild(item.cell);
      });
      setFinished(false);
      updateCount();
      showMessage(`${file}は全部で${items.length}個あります。`);
    })
    .catch(() => {
      if (id === loadId) showMessage("データを読み込めませんでした。「最初から」でやり直してください。", "ng");
    });
}

function giveUp() {
  if (finished) return;
  const rest = items.filter(item => !item.done);
  rest.forEach(item => {
    item.cell.textContent = item.name;
    item.cell.className = "missed";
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

  const matches = items.filter(item =>
    normalize(item.name) === value || (item.reading && normalize(item.reading) === value));
  const fresh = matches.filter(item => !item.done);
  input.value = "";

  if (!matches.length) return showMessage(`「${value}」は不正解です。`, "ng");
  if (!fresh.length) return showMessage(`「${matches[0].name}」は既に答えています。`, "ng");

  fresh.forEach(item => {
    item.done = true;
    item.cell.textContent = item.name;
    item.cell.className = "ok new";
  });
  fresh[0].cell.scrollIntoView({ block: "nearest", behavior: "smooth" });
  updateCount();

  const rest = items.filter(item => !item.done).length;
  if (rest) return showMessage(`「${fresh[0].name}」正解！ 残り${rest}個です。`, "ok");
  setFinished(true);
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
