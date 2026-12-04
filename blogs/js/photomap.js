// 写真で地点当てゲーム（_blogs/PhotoMapGame.md に埋め込み）
(()=>{
// フォールバック用の厳選データ（API失敗時に使用。解説文は自作）
const FALLBACK=[
 {name:"シャウエン（モロッコ）",lat:35.1714,lon:-5.2697,img:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Chefchauen%2C_tipically_blue-rinsed_houses.jpg/900px-Chefchauen%2C_tipically_blue-rinsed_houses.jpg",file:"Chefchauen,_tipically_blue-rinsed_houses.jpg",own:true,explain:"モロッコ北部の「青の街」。街全体が青く塗られている。"},
 {name:"ウユニ塩湖（ボリビア）",lat:-20.1338,lon:-67.4891,img:"https://upload.wikimedia.org/wikipedia/commons/thumb/0/06/Salar_de_Uyuni%2C_Bolivia%2C_2016-02-04%2C_DD_16-18_HDR.JPG/900px-Salar_de_Uyuni%2C_Bolivia%2C_2016-02-04%2C_DD_16-18_HDR.JPG",file:"Salar_de_Uyuni,_Bolivia,_2016-02-04,_DD_16-18_HDR.JPG",own:true,explain:"標高約3700mにある世界最大の塩原。雨季には「天空の鏡」になる。"},
 {name:"ハルシュタット（オーストリア）",lat:47.5622,lon:13.6493,img:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/1_hallstatt_austria.jpg/900px-1_hallstatt_austria.jpg",file:"1_hallstatt_austria.jpg",own:true,explain:"世界最古級の岩塩坑で栄えたアルプス湖畔の村。世界遺産。"},
 {name:"張家界（中国）",lat:29.3249,lon:110.4344,img:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Zhangjiajie-Hunan.jpg/900px-Zhangjiajie-Hunan.jpg",file:"Zhangjiajie-Hunan.jpg",own:true,explain:"3000本以上の砂岩の柱が立つ世界遺産。映画『アバター』のモデルとされる。"},
 {name:"ペトラ遺跡（ヨルダン）",lat:30.3285,lon:35.4444,img:"https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/Al_Khazneh_Petra_edit_2.jpg/900px-Al_Khazneh_Petra_edit_2.jpg",file:"Al_Khazneh_Petra_edit_2.jpg",own:true,explain:"約2000年前にナバテア人が岩壁を彫って築いた都市遺跡。"},
];

const ROUNDS=5;
let order=[],round=0,score=0,guessLatLng=null,answered=false;
let guessMarker=null,answerMarker=null,resultLine=null;
const $=id=>document.getElementById(id);

const map=L.map('leafmap',{
  worldCopyJump:true,
  scrollWheelZoom:true,      // マウスカーソル位置を中心にホイールでズーム
  wheelDebounceTime:20,
  wheelPxPerZoomLevel:80,    // ホイール1段あたりのズーム量（小さいほど速い）
  zoomSnap:0.5, zoomDelta:0.5,
  touchZoom:true, doubleClickZoom:true
}).setView([25,10],2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxZoom:18,attribution:'&copy; OpenStreetMap contributors',
  referrerPolicy:'strict-origin-when-cross-origin'
}).addTo(map);

const orangeIcon=L.divIcon({html:'<div style="width:16px;height:16px;background:#e0662f;border:3px solid #fff;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',className:'',iconSize:[16,16],iconAnchor:[8,8]});
const greenIcon=L.divIcon({html:'<div style="width:16px;height:16px;background:#2e7d52;border:3px solid #fff;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',className:'',iconSize:[16,16],iconAnchor:[8,8]});

map.on('click',e=>{
  if(answered)return;
  guessLatLng=e.latlng;
  if(guessMarker)guessMarker.setLatLng(e.latlng);
  else guessMarker=L.marker(e.latlng,{icon:orangeIcon}).addTo(map).bindTooltip("あなたの推測");
  $("guessBtn").disabled=false;
});

function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function haversine(la1,lo1,la2,lo2){
  const R=6371,d=Math.PI/180;
  const a=Math.sin((la2-la1)*d/2)**2+Math.cos(la1*d)*Math.cos(la2*d)*Math.sin((lo2-lo1)*d/2)**2;
  return 2*R*Math.asin(Math.sqrt(a));
}
function clearMapMarks(){
  [guessMarker,answerMarker,resultLine].forEach(m=>{if(m)map.removeLayer(m);});
  guessMarker=answerMarker=resultLine=null;
}

// ---- 出題モード ----
const MODES={
  world:{label:"世界",title:"🌍 ここはどこ？ 世界編",master:"世界地理マスター",view:[[25,10],2],decay:2000,perfect:25,minSep:200,boxes:null},
  japan:{label:"日本",title:"🗾 ここはどこ？ 日本編",master:"日本地理マスター",view:[[37,137],5],decay:250,perfect:5,minSep:30,boxes:[
    // [latMin,latMax,lonMin,lonMax] 日本列島を細かい矩形で近似（大陸・朝鮮半島を除外）
    [24.0,27.9,122.9,131.4],   // 沖縄・先島
    [28.0,30.9,129.0,131.3],   // 奄美・トカラ
    [30.9,34.0,129.3,132.2],   // 九州
    [32.7,34.8,132.0,134.9],   // 四国
    [33.8,35.75,130.8,136.2],  // 中国・関西
    [33.4,37.2,135.8,140.95],  // 中部・関東
    [36.7,41.6,139.5,142.15],  // 東北
    [41.3,45.6,139.7,145.9],   // 北海道
  ]},
  tokai:{label:"東海",title:"🗾 ここはどこ？ 東海編",master:"東海マスター",view:[[35.0,137.4],8],decay:30,perfect:1,minSep:8,boxes:[
    // 愛知・岐阜・三重・静岡の近似
    [34.55,35.45,136.65,137.85], // 愛知・岐阜南部
    [35.3,36.45,136.3,137.65],   // 岐阜北部
    [33.7,35.25,135.85,136.75],  // 三重
    [34.55,35.35,137.45,139.15], // 静岡
  ]},
};

// ---- 出題ジャンル ----
const GENRE_WORDS={
  stadium:["スタジアム","球場","競技場","アリーナ","体育館","ドーム"],
  station:["駅"],
  shrine:["神社","寺","大社","八幡宮"],
  castle:["城"],
  school:["大学","高等学校","中学校","小学校"],
  nature:["山","湖","川","滝","島","峠","渓谷"],
  muni:["市","町","村"],
};
const GENRES={
  all:null,
  stadium:/(スタジアム|球場|競技場|アリーナ|ドーム|体育館|陸上競技場)/,
  station:/駅$/,
  shrine:/(神社|大社|八幡宮|天満宮|稲荷|寺$|寺院)/,
  castle:/(城$|城跡|城址|城公園)/,
  school:/(大学|高等学校|中学校|小学校|学園)/,
  nature:/(山$|岳$|峠$|峰$|川$|湖$|沼$|池$|滝$|島$|海岸|渓谷|高原|湿原)/,
  muni:/[市町村区]$/,
};
let genre="all";
$("genreSel").onchange=()=>{genre=$("genreSel").value;startGame();};
let mode="tokai";
document.querySelectorAll(".modeBtn").forEach(b=>{
  b.onclick=()=>{
    if(b.dataset.mode===mode)return;
    mode=b.dataset.mode;
    document.querySelectorAll(".modeBtn").forEach(x=>x.classList.toggle("active",x===b));
    $("gameTitle").textContent=MODES[mode].title;
    startGame();
  };
});

// ---- Wikipedia API から出題データをランダム取得 ----
// 「場所」ではなく「出来事」の記事は除外（災害・事件・戦争など）
const NG_TITLE=/一覧|曖昧さ回避|画像|地図|カテゴリ|テンプレート|地震|津波|台風|豪雨|豪雪|噴火|洪水|土砂|噴煙|災害|事故|事件|殺人|火災|爆発|戦い|の乱|戦争|会戦|空襲|海戦|攻防|事変|虐殺|暴動|選挙|大会$|博覧会|オリンピック/;
const NG_IMG=/\.svg$|\.png$|map|Map|logo|Logo|flag|Flag|seal|Seal|locator|Locator/;

const COMMON_PROPS={
  prop:"coordinates|pageimages|extracts",
  piprop:"thumbnail|name",pithumbsize:"1000",
  exintro:"1",explaintext:"1",exsentences:"3",
  colimit:"max",
};

async function api(params){
  const p=new URLSearchParams({action:"query",format:"json",origin:"*",...COMMON_PROPS,...params});
  const r=await fetch("https://ja.wikipedia.org/w/api.php?"+p);
  const j=await r.json();
  return Object.values(j?.query?.pages||{});
}

function apiRandomBatch(){
  return api({generator:"random",grnnamespace:"0",grnlimit:"20"});
}
function apiSearchBatch(word,offset){
  return api({generator:"search",gsrsearch:"intitle:"+word,gsrnamespace:"0",gsrlimit:"20",gsroffset:String(offset)});
}
function apiGeoBatch(lat,lon){
  return api({generator:"geosearch",ggscoord:`${lat}|${lon}`,ggsradius:"10000",ggslimit:"50"});
}
function boxArea(b){return (b[1]-b[0])*(b[3]-b[2]);}
function randIn(boxes){
  const total=boxes.reduce((s,b)=>s+boxArea(b),0);
  let r=Math.random()*total;
  let box=boxes[0];
  for(const b of boxes){r-=boxArea(b);if(r<=0){box=b;break;}}
  return [box[0]+Math.random()*(box[1]-box[0]), box[2]+Math.random()*(box[3]-box[2])];
}
function isFarEnough(l,found,minSep){
  if(found.some(f=>f.name===l.name))return false;
  return found.every(f=>haversine(f.lat,f.lon,l.lat,l.lon)>=minSep);
}
function inBoxes(lat,lon,boxes){
  if(!boxes)return true;
  return boxes.some(b=>lat>=b[0]&&lat<=b[1]&&lon>=b[2]&&lon<=b[3]);
}
function pageToLoc(pg,boxes){
  const co=pg.coordinates&&pg.coordinates[0];
  const th=pg.thumbnail;
  if(!co||!th||co.globe&&co.globe!=="earth")return null;
  if(!inBoxes(co.lat,co.lon,boxes))return null;
  if(NG_TITLE.test(pg.title))return null;
  if(GENRES[genre]&&!GENRES[genre].test(pg.title))return null;
  if(isNgImg(th.source))return null;
  if(th.width<450||th.height<300)return null;
  let ex=(pg.extract||"").replace(/\s+/g," ").trim();
  if(ex.length<40)return null;
  if(ex.length>180)ex=ex.slice(0,178)+"…";
  return {name:pg.title,lat:co.lat,lon:co.lon,img:th.source,file:pg.pageimage,explain:ex};
}

async function fetchLocations(n){
  const cfg=MODES[mode];
  const found=[];
  const myGen=++fetchGen;
  const maxTries=genre==="all"?25:60;
  for(let tries=0;tries<maxTries&&found.length<n;tries++){
    if(myGen!==fetchGen)return null; // モード変更で中断
    try{
      let pages;
      if(genre!=="all"){
        // ジャンル指定時はキーワード検索でまとめて探す（地域絞りは座標フィルタで）
        const words=GENRE_WORDS[genre];
        const w=words[Math.floor(Math.random()*words.length)];
        pages=await apiSearchBatch(w,Math.floor(Math.random()*300));
        for(const pg of pages){
          const l=pageToLoc(pg,cfg.boxes);
          if(l&&isFarEnough(l,found,cfg.minSep))found.push(l);
          if(found.length>=n)break;
        }
      }else if(cfg.boxes){
        const [la,lo]=randIn(cfg.boxes);
        pages=await apiGeoBatch(la,lo);
        // 同じ検索からは1件のみ + 既出地点の近く（同じ市町村になりがち）は除外
        for(const pg of pages){
          const l=pageToLoc(pg,cfg.boxes);
          if(l&&isFarEnough(l,found,cfg.minSep)){found.push(l);break;}
        }
      }else{
        pages=await apiRandomBatch();
        for(const pg of pages){
          const l=pageToLoc(pg,null);
          if(l&&isFarEnough(l,found,cfg.minSep))found.push(l);
          if(found.length>=n)break;
        }
      }
      if(myGen===fetchGen)$("photoLoading").textContent=`出題地点を探索中… ${found.length} / ${n}`;
    }catch(e){break;}
  }
  return myGen===fetchGen?shuffle(found):null;
}
let fetchGen=0;


// ---- 画像の事前読み込み ----
function preloadImage(url,timeoutMs=12000){
  return new Promise(res=>{
    const im=new Image();
    const to=setTimeout(()=>res(false),timeoutMs);
    im.onload=()=>{clearTimeout(to);res(true);};
    im.onerror=()=>{clearTimeout(to);res(false);};
    im.src=url;
  });
}
async function preparePhotos(loc){
  if(loc.prepPromise)return loc.prepPromise;
  loc.prepPromise=(async()=>{
    const main=makePhoto(loc.img,loc.file);
    loc.imgs=[main];
    await fetchExtraImages(loc);
    const results=await Promise.all(loc.imgs.map(ph=>preloadImage(ph.url)));
    loc.imgs=loc.imgs.filter((ph,i)=>results[i]);
    if(!loc.imgs.length)loc.imgs=[main];
    loc.ready=true;
  })();
  return loc.prepPromise;
}
async function startGame(){
  $("finalBox").style.display="none";
  $("gameMain").style.display="grid";
  $("photo").style.display="none";
  $("photoLoading").style.display="flex";
  $("photoLoading").textContent="出題地点を探索中…";
  $("guessBtn").disabled=true;
  round=0;score=0;
  stopTimer();renderTimer();
  const locs=await fetchLocations(ROUNDS);
  if(locs===null)return; // モード変更で別ゲームが開始済み
  if(locs.length&&locs.length<ROUNDS){
    order=locs; // 見つかった分だけで開催
  }else{
    order=locs.length>=ROUNDS?locs:shuffle([...FALLBACK]).slice(0,ROUNDS);
  }
  loadRound();
}

async function loadRound(){
  const loc=order[round];
  answered=false;guessLatLng=null;
  clearMapMarks();
  map.setView(...MODES[mode].view);
  $("roundLabel").textContent=`ラウンド ${round+1} / ${order.length}`;
  $("scoreLabel").textContent=score;
  $("guessBtn").disabled=true;
  $("resultBox").style.display="none";
  $("catBadge").textContent="お題: "+classify(loc);
  gridOn=false;stopAuto();
  // この問題の全写真を読み込み終えるまで待ってから表示＆タイマー開始
  const img=$("photo");
  img.style.display="none";
  $("photoGrid").style.display="none";
  photoWrap.style.display="flex";
  $("photoLoading").style.display="flex";
  $("photoLoading").textContent="この問題の写真を読み込み中…";
  $("instruction").textContent="";
  $("timerBar").style.display="none";
  const myGen=fetchGen;
  await preparePhotos(loc);
  if(myGen!==fetchGen||order[round]!==loc)return;
  photoIdx=0;
  syncGridView();
  showPhoto(0);
  $("instruction").textContent="地図をクリックして場所を推測しよう！（ズーム・移動できます）";
  setTimeout(()=>map.invalidateSize(),50);
  startTimer();
  // 次の問題の写真は裏で先読み
  if(order[round+1])preparePhotos(order[round+1]);
}

// ---- 写真のズーム＆パン ----
const photoWrap=document.querySelector(".photoWrap");
const photoImg=$("photo");
let zScale=1,zX=0,zY=0,dragging=false,dragStart=null;

function applyZoom(){
  // 平行移動を範囲内にクランプ
  const w=photoImg.offsetWidth*zScale, h=photoImg.offsetHeight*zScale;
  const cw=photoWrap.clientWidth, ch=photoWrap.clientHeight;
  const minX=Math.min(0,cw-w), minY=Math.min(0,ch-h);
  zX=Math.max(minX,Math.min(0,zX));
  zY=Math.max(minY,Math.min(0,zY));
  photoImg.style.transform=`translate(${zX}px,${zY}px) scale(${zScale})`;
  photoWrap.classList.toggle("zoomed",zScale>1.001);
  $("zoomBadge").textContent=`×${zScale.toFixed(1)}（ダブルクリックでリセット）`;
}
function resetZoom(){zScale=1;zX=0;zY=0;photoImg.style.transform="";photoWrap.classList.remove("zoomed");}

photoWrap.addEventListener("wheel",e=>{
  if(photoImg.style.display==="none")return;
  e.preventDefault();
  const rect=photoImg.getBoundingClientRect();
  // 画像要素の左上を原点とした、カーソルの画像内座標（現在のスケール適用前の座標系）
  const px=(e.clientX-rect.left)/zScale;
  const py=(e.clientY-rect.top)/zScale;
  const factor=e.deltaY<0?1.2:1/1.2;
  const ns=Math.max(1,Math.min(8,zScale*factor));
  if(ns===zScale)return;
  // カーソル位置が画面上で動かないように平行移動を補正
  const wrapRect=photoWrap.getBoundingClientRect();
  const staticLeft=photoImg.offsetLeft, staticTop=photoImg.offsetTop;
  zX=(e.clientX-wrapRect.left)-px*ns-staticLeft;
  zY=(e.clientY-wrapRect.top)-py*ns-staticTop;
  zScale=ns;
  if(zScale<=1.001){resetZoom();return;}
  applyZoom();
},{passive:false});

photoWrap.addEventListener("mousedown",e=>{
  if(zScale<=1)return;
  dragging=true;dragStart={x:e.clientX-zX,y:e.clientY-zY};
  photoWrap.classList.add("dragging");
  e.preventDefault();
});
window.addEventListener("mousemove",e=>{
  if(!dragging)return;
  zX=e.clientX-dragStart.x;zY=e.clientY-dragStart.y;
  applyZoom();
});
window.addEventListener("mouseup",()=>{dragging=false;photoWrap.classList.remove("dragging");});
photoWrap.addEventListener("dblclick",()=>resetZoom());


// ---- 1地点につき複数写真を取得 ----
function isNgImg(url){return NG_IMG.test(url.split("?")[0]);}
// ファイル名の表記ゆれ（名前空間・アンダースコア）をそろえる
function fileKey(t){return t.replace(/^(File|ファイル):/i,"").replace(/_/g," ");}
function makePhoto(url,file){
  return {url,file:file?fileKey(file):"",artist:"",license:"",licenseUrl:"",
    filePage:file?"https://ja.wikipedia.org/wiki/File:"+encodeURIComponent(file):""};
}
// 作者名は HTML で返るのでテキストだけを取り出す
function plainText(html){
  const doc=new DOMParser().parseFromString(html||"","text/html");
  return doc.body.textContent.replace(/\s+/g," ").trim();
}

async function fetchExtraImages(loc){
  const main=loc.imgs[0];
  let files=[];
  // フォールバックのデータは記事がないので代表写真の情報だけ取得する
  if(!loc.own){
    try{
      const p1=new URLSearchParams({action:"query",format:"json",origin:"*",
        titles:loc.name,prop:"images",imlimit:"25"});
      const r1=await fetch("https://ja.wikipedia.org/w/api.php?"+p1);
      const j1=await r1.json();
      const pg=Object.values(j1?.query?.pages||{})[0];
      files=(pg?.images||[]).map(i=>i.title)
        .filter(t=>/\.(jpe?g)$/i.test(t)&&!NG_IMG.test(t)&&fileKey(t)!==main.file)
        .slice(0,10);
    }catch(e){}
  }
  const titles=(main.file?["File:"+main.file]:[]).concat(files);
  if(!titles.length)return;
  try{
    const p2=new URLSearchParams({action:"query",format:"json",origin:"*",
      titles:titles.join("|"),prop:"imageinfo",iiprop:"url|size|extmetadata",
      iiextmetadatafilter:"Artist|LicenseShortName|LicenseUrl",iiurlwidth:"1000"});
    const r2=await fetch("https://ja.wikipedia.org/w/api.php?"+p2);
    const j2=await r2.json();
    for(const q of Object.values(j2?.query?.pages||{})){
      const ii=q.imageinfo&&q.imageinfo[0];
      if(!ii)continue;
      const u=ii.thumburl||ii.url;
      const meta=ii.extmetadata||{};
      const isMain=fileKey(q.title)===main.file;
      if(!isMain&&(loc.imgs.length>=5||ii.width<450||ii.height<300||!u||isNgImg(u)))continue;
      const ph=isMain?main:makePhoto(u,fileKey(q.title));
      if(isMain&&loc.own&&u)ph.url=u;
      ph.filePage=ii.descriptionurl||ph.filePage;
      ph.artist=plainText(meta.Artist?.value);
      ph.license=plainText(meta.LicenseShortName?.value);
      ph.licenseUrl=meta.LicenseUrl?.value||"";
      if(!isMain)loc.imgs.push(ph);
    }
  }catch(e){}
}

// ---- 出典・クレジット表示（回答後のみ。回答前は答えが分かるため） ----
function link(href,text){
  const a=document.createElement("a");
  a.textContent=text;
  if(/^(https?:)?\/\//.test(href)){a.href=href;a.target="_blank";a.rel="noopener";}
  return a;
}
function renderCredits(loc){
  const box=$("creditBox");
  box.innerHTML="";
  if(!loc.own){
    const p=document.createElement("div");
    p.append("解説: Wikipedia「",
      link("https://ja.wikipedia.org/wiki/"+encodeURIComponent(loc.name),loc.name),
      "」から一部を抜粋（",
      link("https://creativecommons.org/licenses/by-sa/4.0/deed.ja","CC BY-SA 4.0"),"）");
    box.appendChild(p);
  }
  (loc.imgs||[]).forEach((ph,i)=>{
    if(!ph.filePage)return;
    const p=document.createElement("div");
    p.append(`写真${i+1}: `,ph.artist||"作者はファイルページを参照"," / ");
    if(ph.license)p.append(ph.licenseUrl?link(ph.licenseUrl,ph.license):ph.license," / ");
    p.append(link(ph.filePage,"ファイルページ"));
    box.appendChild(p);
  });
}


// ---- お題の種類を判定 ----
const CATEGORIES=[
 [/駅$/, "🚉 駅"],
 [/(市|町|村|区)$/, "🏙️ 市区町村"],
 [/(神社|大社|八幡宮|天満宮|稲荷)/, "⛩️ 神社"],
 [/(寺|寺院|院|大仏)/, "🛕 寺院"],
 [/(城|城跡|城址)/, "🏯 城"],
 [/(大学|高等学校|中学校|小学校|学園)/, "🏫 学校"],
 [/(公園|庭園|植物園|動物園|水族館)/, "🌳 公園・園"],
 [/(山|岳|峠|峰)$/, "⛰️ 山"],
 [/(川|河川|湖|沼|池|滝|湾|海岸|島)$/, "🌊 自然（水辺・島）"],
 [/(空港|港|インターチェンジ|ジャンクション|道の駅|バスターミナル)/, "🚏 交通施設"],
 [/(美術館|博物館|資料館|記念館|図書館|ホール|スタジアム|球場|競技場|タワー|ダム|橋|市場|商店街)/, "🏛️ 施設・建造物"],
 [/(遺跡|古墳|史跡)/, "🗿 遺跡・史跡"],
 [/(教会|大聖堂|聖堂|モスク)/, "⛪ 宗教建築"],
];
function classify(loc){
  const t=loc.name;
  for(const [re,label] of CATEGORIES){ if(re.test(t)) return label; }
  const ex=loc.explain||"";
  for(const [re,label] of CATEGORIES){ if(re.test(ex.slice(0,60))) return label; }
  return "📍 その他の地点";
}
let photoIdx=0;
function updatePhotoNav(){
  const loc=order[round];
  const n=(loc.imgs||[]).length;
  photoWrap.classList.toggle("multi",n>1);
  $("photoCount").textContent=`${photoIdx+1} / ${n}`;
}
function showPhoto(i){
  const loc=order[round];
  const imgs=loc.imgs;
  photoIdx=(i+imgs.length)%imgs.length;
  const img=$("photo");
  img.style.display="none";
  $("photoLoading").style.display="flex";
  $("photoLoading").textContent="写真を読み込み中…";
  img.onload=()=>{$("photoLoading").style.display="none";img.style.display="block";resetZoom();};
  img.onerror=()=>{$("photoLoading").textContent="⚠ 写真を読み込めませんでした";};
  img.src=imgs[photoIdx].url;
  updatePhotoNav();
}

// ---- 制限時間 ----
let timeLimit=30,timeLeft=0,timerId=null;
$("timeSel").onchange=()=>{timeLimit=+$("timeSel").value;startGame();};

function stopTimer(){if(timerId){clearInterval(timerId);timerId=null;}}
function fmtTime(s){return s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`:`${s}`;}
function renderTimer(){
  const bar=$("timerBar");
  if(!timeLimit){bar.style.display="none";return;}
  bar.style.display="flex";
  $("timerLabel").textContent="⏱ "+fmtTime(Math.max(0,timeLeft))+(timeLimit<60?"秒":"");
  $("timerFill").style.width=(Math.max(0,timeLeft)/timeLimit*100)+"%";
  bar.classList.toggle("warn",timeLeft<=10&&timeLeft>0||timeLeft<=Math.ceil(timeLimit*0.3));
}
function startTimer(){
  stopTimer();
  if(!timeLimit){$("timerBar").style.display="none";return;}
  timeLeft=timeLimit;
  renderTimer();
  timerId=setInterval(()=>{
    timeLeft--;
    renderTimer();
    if(timeLeft<=0){clearInterval(timerId);timerId=null;onTimeUp();}
  },1000);
}
function onTimeUp(){
  if(answered)return;
  if(guessLatLng){submitGuess(true);}
  else{
    // 未回答: 0点で正解を表示
    answered=true;stopAuto();
    const loc=order[round];
    answerMarker=L.marker([loc.lat,loc.lon],{icon:greenIcon}).addTo(map).bindTooltip("正解");
    map.setView([loc.lat,loc.lon],Math.max(map.getZoom(),5));
    $("guessBtn").disabled=true;
    $("resultScore").textContent="⏰ 時間切れ +0 点";
    $("resultDetail").innerHTML=`正解: <b>${loc.name}</b>`;
    $("explainBox").textContent="📖 "+loc.explain;renderCredits(loc);
    $("resultBox").style.display="block";
    $("nextBtn").textContent=(round===order.length-1)?"結果を見る 🏁":"次のラウンドへ ➡";
    $("instruction").textContent="";
  }
}

// ---- 自動スライドショー（制限時間内に全枚数を見せる） & 一覧表示 ----
let autoId=null,gridOn=false;
function stopAuto(){if(autoId){clearInterval(autoId);autoId=null;}}
function startAuto(){
  stopAuto();
  const n=(order[round].imgs||[]).length;
  if(!timeLimit||n<2||gridOn||answered)return;
  const iv=Math.max(2000,Math.floor(timeLimit*1000/n));
  autoId=setInterval(()=>{
    if(answered){stopAuto();return;}
    showPhoto(photoIdx+1);
  },iv);
}
function renderGrid(){
  const g=$("photoGrid");
  g.innerHTML="";
  (order[round].imgs||[]).forEach((ph,i)=>{
    const im=document.createElement("img");
    im.src=ph.url;
    im.onclick=()=>{gridOn=false;syncGridView();showPhoto(i);};
    g.appendChild(im);
  });
}
function syncGridView(){
  $("photoGrid").style.display=gridOn?"grid":"none";
  photoWrap.style.display=gridOn?"none":"flex";
  $("gridToggle").textContent=gridOn?"▣ 1枚表示":"⊞ 一覧";
  if(gridOn){stopAuto();renderGrid();}else startAuto();
}
$("gridToggle").onclick=()=>{gridOn=!gridOn;syncGridView();};
$("prevPhoto").onclick=()=>{stopAuto();showPhoto(photoIdx-1);};
$("nextPhoto").onclick=()=>{stopAuto();showPhoto(photoIdx+1);};

function submitGuess(fromTimer){
  if(!guessLatLng||answered)return;
  answered=true;
  stopTimer();stopAuto();
  const loc=order[round];
  const dist=haversine(guessLatLng.lat,guessLatLng.lng,loc.lat,loc.lon);
  const cfg=MODES[mode];
  const eff=Math.max(0,dist-cfg.perfect);
  const pts=Math.round(1000*Math.exp(-eff/cfg.decay));
  score+=pts;
  $("scoreLabel").textContent=score;
  answerMarker=L.marker([loc.lat,loc.lon],{icon:greenIcon}).addTo(map).bindTooltip("正解");
  resultLine=L.polyline([[guessLatLng.lat,guessLatLng.lng],[loc.lat,loc.lon]],{color:"#1d2b33",dashArray:"6,6",weight:2}).addTo(map);
  map.fitBounds(resultLine.getBounds(),{padding:[40,40]});
  $("guessBtn").disabled=true;
  $("resultScore").textContent=`+${pts} 点`;
  $("resultDetail").innerHTML=`正解: <b>${loc.name}</b><br>あなたの推測との距離: 約 <b>${Math.round(dist).toLocaleString()} km</b>`;
  $("explainBox").textContent="📖 "+loc.explain;renderCredits(loc);
  $("resultBox").style.display="block";
  if(fromTimer)$("resultScore").textContent="⏰ 時間切れ "+$("resultScore").textContent;
  $("nextBtn").textContent=(round===order.length-1)?"結果を見る 🏁":"次のラウンドへ ➡";
  $("instruction").textContent="";
}
$("guessBtn").onclick=()=>submitGuess(false);

$("nextBtn").onclick=()=>{
  round++;
  if(round<order.length){loadRound();}
  else{
    $("gameMain").style.display="none";
    $("finalBox").style.display="block";
    $("finalScore").textContent=`${score} / ${order.length*1000} 点`;
    const rate=score/(order.length*1000);
    const c=rate>=0.84?`🌟 ${MODES[mode].master}！素晴らしい！`:
            rate>=0.56?"✈️ 立派なトラベラー！なかなかの腕前！":
            rate>=0.24?"🧭 冒険はこれから。もう一度挑戦してみよう！":
            "🗺️ 地図とにらめっこして再チャレンジ！";
    $("finalComment").textContent=c;
  }
};

$("restartBtn").onclick=startGame;
startGame();
})();
