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
    skillModalTitle.textContent = button.querySelector("span").textContent;
    // 説明は _data/skills.yml の内容が、各ボタンの <template> に出力されている
    skillModalBody.replaceChildren(button.querySelector("template").content.cloneNode(true));
    skillModal.showModal();
}
