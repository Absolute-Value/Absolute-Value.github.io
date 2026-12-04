// スキルを押したときに、説明をモーダル（<dialog id="skill-modal">）で表示する
const skillModal = document.getElementById("skill-modal");
const skillModalTitle = document.getElementById("skill-modal-title");
const skillModalBody = document.getElementById("skill-modal-body");

// 閉じるボタン
skillModal.querySelector(".skill-modal-close").addEventListener("click", () => skillModal.close());

// モーダルの外側（背景）をクリックしたら閉じる。Esc キーでもブラウザ標準で閉じる
skillModal.addEventListener("click", e => {
    if (e.target === skillModal) skillModal.close();
});

// 閉じたら中身を消す（YouTube の再生も止まる）
skillModal.addEventListener("close", () => {
    skillModalBody.innerHTML = "";
});

// キーボードでも開けるようにする（Enter / Space）
document.querySelectorAll(".skill").forEach(skill => {
    skill.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            showDetails(skill);
        }
    });
});

function showDetails(button) {
    const spanText = button.querySelector("span").textContent;
    let html = "";

    switch (spanText) {
        case 'Python':
            html += '<li>最も使用している言語です．<a href="https://github.com/Absolute-Value/Automate-the-boring-stuff-with-python" class="bachelor" target="_blank"><b>繰り返しの作業の自動化</b></a>や<a href="https://github.com/Absolute-Value/python-GUI"  class="other" target="_blank"><b>GUIソフトの制作</b></a>，<a href="https://github.com/Absolute-Value/Cloth-Anomaly-Detection-pytorch" class=labo target="_blank"><b>Deep Learning</b></a>で使用しています．</li>';
            break
        case 'Pytorch':
            html += '<li><a href="https://github.com/Absolute-Value/Cloth-Anomaly-Detection-pytorch" class=labo target="_blank"><b>Deep Learning</b></a>で使用しているライブラリです．Tensorflowと比べて柔軟な実装が可能で最新手法の公開が早いです．Tensorflowもある程度使用できます．</li>';
            break
        case 'Java':
            html += '<li><a href="https://github.com/Absolute-Value/ShootingGame" class="other" target="_blank"><b>シューティングゲーム</b></a>や<a href="https://github.com/Absolute-Value/PinBall" class="other" target="_blank"><b>ピンボール</b></a>を作成しました．</li>';
            html += '<li><img src="/assets/images/FiShooting.png" width="400"/></li>';
            html += '<li>Androidアプリの<a href="https://github.com/gu-info/ToDoCalendar" class="other" target="_blank"><b>TODOリスト付きカレンダー</b></a>も作成しました．</li>';
            break
        case 'Unity':
            html += '<li>VRで蕎麦運びをするゲームとデバイスを作りました．</li>';
            // html += '<li><img src="/assets/images/VR.png" height="300"/></li>';
            html += '<li><iframe width="560" height="315" src="https://www.youtube.com/embed/w-wvB5HKACc?si=pbnVa_2gbt5WdpUl" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></li>';
            break
        case 'HTML':
        case 'CSS':
            html += '<li>本ページはjekyllを用いて，既存のテーマに頼らずhtmlとCSSから作成しました．</li>';
            html += '<li>ページの評判が良く，後輩も使うようになりました！採用実績は<a href="https://ia-gu.github.io/index" class="labo" target="_blank"><b>コチラ</b></a></li>';
            break
        case 'JavaScript':
            html += '<li>本ページにおけるダークモードの実装や下にあるGitHubのリポジトリの取得をしています．</li>';
            html += '<li>未完成ですが、<a href="/blogs/ShootingGame2.html" class="other" target="_blank"><b>シューティングゲーム</b></a>や<a href="/blogs/BaseBallGame.html" class="other" target="_blank"><b>野球ゲーム</b></a>を作成したりもしました．</li>';
            break
        case 'Ubuntu':
            html += '<li>DeepLearningの計算用ノードのOSです．無料なのに色々できて便利です．</li>';
            html += '<li>最近は<a href="https://github.com/Absolute-Value/gpu-setup-20.04" class="other" target="_blank"><b>セットアップ</b></a>や修理をしています．</li>';
            break
        case 'Docker':
            html += '<li>DeepLearningの計算用ノードの個別の環境構築に使用しています．</li>';
            html += '<li>これまでよくわからず使っていましたが，最近はお友達になりました．</li>';
            html += '<li>Dockerfileやdocker-compose.ymlを一から書きましたが，セキュリティの都合上，リポジトリは非公開です．</li>';
            break
        case 'GitHub':
            html += '<li>本ページはGitHub Pagesを使用しています．</li>';
            html += '<li>コード管理に使用しており，最近はブランチやプルリクエスト，マージを使えるようになりました．</li>';
            break
        default:
            html += '<li>' + spanText + '</li>';
    }

    skillModalTitle.textContent = spanText;
    skillModalBody.innerHTML = html;
    skillModal.showModal();
}