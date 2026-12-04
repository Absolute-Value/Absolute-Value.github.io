---
title: ここはどこ？写真で地点当てゲーム
date: "2026-12-05 00:00:00"
update: "2026-12-05 00:00:00"
category: "Blog"
hero: /blogs/images/photomap/hero.svg
tags: ["JavaScript"]
layout: blog
excerpt: '<span style="color: #42b983;">[遊べます！] </span>写真を見て、地図で場所を当てるゲーム'
---

写真を見て、撮影された場所を地図で推測するゲームです．東海・日本・世界の3つのモードがあり，出題はWikipediaからランダムに選ばれます．  
写真の作者とライセンスは，回答後に表示されます．

<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<style>
#geo{--ink:#1d2b33;--paper:#eef3f2;--accent:#e0662f;--gold:#d9a83c;--green:#2e7d52;margin:16px var(--content-x);padding:12px;background:var(--paper);color:var(--ink);border-radius:var(--radius);display:flex;flex-direction:column;align-items:center;}
#geo *{box-sizing:border-box;}
#geo p,#geo h2{margin:0;}
#geo .panel a{color:#1f6f8b;text-decoration:underline;}
#geo .gameHeader{
  width:100%;max-width:100%;display:flex;justify-content:space-between;align-items:baseline;
  border-bottom:3px solid var(--ink);padding-bottom:8px;margin-bottom:12px;
}
#geo .gameTitle{font-size:1.3rem;font-weight:bold;letter-spacing:.08em}
#geo .modes{display:flex;gap:6px;align-items:center}
#geo #genreSel,#geo #timeSel{font-family:inherit;font-size:.85rem;padding:6px 8px;border:2px solid var(--ink);border-radius:20px;background:#fff;color:var(--ink);cursor:pointer}
#geo #timerBar{width:100%;max-width:100%;margin-bottom:10px;display:flex;align-items:center;gap:14px;background:#fff;border:2px solid var(--ink);border-radius:10px;padding:8px 16px;box-shadow:4px 4px 0 rgba(29,43,51,.15)}
#geo #timerLabel{font-size:2rem;font-weight:bold;font-variant-numeric:tabular-nums;min-width:120px;text-align:center}
#geo #timerBar.warn #timerLabel{color:var(--accent);animation:geoPulse .5s infinite alternate}
@keyframes geoPulse{from{transform:scale(1)}to{transform:scale(1.12)}}
#geo .tbarTrack{flex:1;height:16px;background:#dfe7e6;border-radius:8px;overflow:hidden}
#geo .tbarFill{height:100%;background:var(--green);border-radius:8px;transition:width 1s linear,background .3s}
#geo #timerBar.warn .tbarFill{background:var(--accent)}
#geo .modeBtn{background:#fff;color:var(--ink);border:2px solid var(--ink);padding:6px 14px;border-radius:20px;font-size:.85rem}
#geo .modeBtn:hover{background:#dfe7e6}
#geo .modeBtn.active{background:var(--ink);color:#fff}
#geo .score{font-variant-numeric:tabular-nums}
#geo .round{font-size:.85rem;color:#5a6b70}
#geo .gameMain{width:100%;max-width:100%;display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:1000px){#geo .gameMain{grid-template-columns:1fr}}
#geo .panel{background:#fff;border:2px solid var(--ink);border-radius:10px;padding:12px;box-shadow:4px 4px 0 rgba(29,43,51,.15)}
#geo .catBadge{display:inline-block;background:var(--gold);color:#3a2c07;font-weight:bold;font-size:.85rem;padding:4px 14px;border-radius:14px;margin-bottom:8px}
#geo .photoWrap{position:relative;width:100%;min-height:300px;background:#1d2b33;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center}
#geo .photoWrap img{max-width:100%;max-height:78vh;width:auto;height:auto;object-fit:contain;display:block;transform-origin:0 0;cursor:zoom-in;user-select:none;-webkit-user-drag:none}
#geo .photoWrap.zoomed img{cursor:grab}
#geo .photoWrap.dragging img{cursor:grabbing}
#geo .pnav{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:56px;border-radius:8px;background:rgba(29,43,51,.55);color:#fff;font-size:1.6rem;line-height:1;display:none;align-items:center;justify-content:center;padding:0}
#geo .pnav:hover{background:rgba(29,43,51,.85)}
#geo #prevPhoto{left:8px}
#geo #nextPhoto{right:8px}
#geo .photoWrap.multi .pnav{display:flex}
#geo .pcount{position:absolute;left:50%;transform:translateX(-50%);bottom:8px;background:rgba(29,43,51,.75);color:#fff;font-size:.75rem;padding:3px 10px;border-radius:10px;display:none;pointer-events:none}
#geo .photoWrap.multi .pcount{display:block}
#geo .gridToggle{position:absolute;top:8px;right:8px;background:rgba(29,43,51,.65);color:#fff;font-size:.8rem;padding:5px 10px;border-radius:8px;display:none}
#geo .gridToggle:hover{background:rgba(29,43,51,.9)}
#geo .photoWrap.multi .gridToggle{display:block}
#geo .photoGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:8px}
#geo .photoGrid img{width:100%;height:220px;object-fit:cover;border-radius:6px;cursor:pointer;border:2px solid transparent}
#geo .photoGrid img:hover{border-color:var(--accent)}
#geo .zoomBadge{position:absolute;right:8px;bottom:8px;background:rgba(29,43,51,.75);color:#fff;font-size:.75rem;padding:3px 8px;border-radius:10px;pointer-events:none;opacity:0;transition:opacity .2s}
#geo .photoWrap.zoomed .zoomBadge{opacity:1}
#geo .photoLoading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7c8b8f;font-size:.9rem}
#geo .credit{font-size:.7rem;color:#8a979b;margin-top:4px;text-align:right}
#geo button{
  font-family:inherit;font-size:.9rem;background:var(--ink);color:#fff;border:none;border-radius:6px;
  padding:9px 16px;cursor:pointer;
}
#geo button:hover{background:#33505c}
#geo button:disabled{background:#9fb0b5;cursor:default}
#geo button.accent{background:var(--accent)}
#geo button.accent:hover{background:#c4531f}
#geo #leafmap{width:100%;height:min(60vh,520px);border-radius:6px;z-index:0}
#geo .instruction{font-size:.8rem;color:#5a6b70;margin-top:6px;text-align:center}
#geo #resultBox{margin-top:10px;display:none}
#geo .resultScore{font-size:1.5rem;font-weight:bold;color:var(--accent)}
#geo .resultDetail{font-size:.9rem;margin-top:4px;line-height:1.7}
#geo .explain{margin-top:8px;background:#e8f2ee;border-left:4px solid var(--green);padding:9px 12px;font-size:.88rem;line-height:1.7;border-radius:0 6px 6px 0}
#geo #finalBox{display:none;text-align:center;padding:40px 20px;max-width:1100px;width:100%}
#geo #finalBox .big{font-size:2.3rem;font-weight:bold;color:var(--accent);margin:10px 0}
#geo .gameFooter{padding-top:16px;font-size:.72rem;color:#7c8b8f;text-align:center}
#geo .photoWrap img,#geo .photoGrid img{margin:0}
#geo .photoGrid img{max-width:100%;max-height:none}
#geo #leafmap img{max-width:none;max-height:none}
#geo #creditBox{margin-top:8px;font-size:.72rem;color:#5a6b70;line-height:1.6;overflow-wrap:anywhere}
</style>
<div id="geo">
<div class="gameHeader">
<div class="gameTitle" id="gameTitle">🗾 ここはどこ？ 東海編</div>
<div class="modes">
<select id="genreSel" title="出題ジャンル">
<option value="all">🎲 全ジャンル</option>
<option value="stadium">🏟️ スタジアム・球場</option>
<option value="station">🚉 駅</option>
<option value="shrine">⛩️ 神社・寺</option>
<option value="castle">🏯 城</option>
<option value="school">🏫 学校</option>
<option value="nature">⛰️ 山・自然</option>
<option value="muni">🏙️ 市区町村</option>
</select>
<select id="timeSel" title="制限時間">
<option value="0">⏱ 無制限</option>
<option value="180">3分</option>
<option value="120">2分</option>
<option value="60">1分</option>
<option value="30" selected>30秒</option>
<option value="10">10秒</option>
<option value="5">5秒</option>
</select>
<button class="modeBtn" data-mode="world">世界</button>
<button class="modeBtn" data-mode="japan">日本</button>
<button class="modeBtn active" data-mode="tokai">東海</button>
</div>
<div>
<span class="round" id="roundLabel">ラウンド 1 / 5</span>&nbsp;
<span class="score">スコア: <b id="scoreLabel">0</b></span>
</div>
</div>
<div id="timerBar" style="display:none">
<div id="timerLabel">⏱</div>
<div class="tbarTrack"><div class="tbarFill" id="timerFill"></div></div>
</div>
<div class="gameMain" id="gameMain">
<div class="panel">
<div class="catBadge" id="catBadge"></div>
<div class="photoWrap">
<div class="photoLoading" id="photoLoading">写真を読み込み中…</div>
<img id="photo" alt="この場所はどこ?" style="display:none">
<div class="zoomBadge" id="zoomBadge"></div>
<button class="pnav" id="prevPhoto" title="前の写真">‹</button>
<button class="pnav" id="nextPhoto" title="次の写真">›</button>
<div class="pcount" id="photoCount"></div>
<button class="gridToggle" id="gridToggle" title="全枚数を並べて表示">⊞ 一覧</button>
</div>
<div class="photoGrid" id="photoGrid" style="display:none"></div>
<div class="credit">写真・解説: Wikipedia / Wikimedia Commons</div>
</div>
<div class="panel">
<div id="leafmap"></div>
<p class="instruction" id="instruction">地図をクリックして場所を推測しよう！（ズーム・移動できます）</p>
<div style="text-align:center;margin-top:8px">
<button class="accent" id="guessBtn" disabled>この場所で回答する</button>
</div>
<div id="resultBox">
<div class="resultScore" id="resultScore"></div>
<div class="resultDetail" id="resultDetail"></div>
<div class="explain" id="explainBox"></div>
<div id="creditBox"></div>
<div style="text-align:center;margin-top:10px">
<button id="nextBtn">次のラウンドへ ➡</button>
</div>
</div>
</div>
</div>
<div class="panel" id="finalBox">
<div class="resultScore">🏁 ゲーム終了！</div>
<div class="big" id="finalScore"></div>
<p id="finalComment"></p>
<button class="accent" id="restartBtn" style="margin-top:16px">もう一度あそぶ</button>
</div>
<div class="gameFooter">1ラウンド最大1000点 × 5ラウンド ｜ 地図: OpenStreetMap ｜ 写真: Wikimedia Commons</div>
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script src="/blogs/js/photomap.js"></script>
