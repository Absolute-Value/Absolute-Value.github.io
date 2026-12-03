// マウスのドラッグで横スクロールできるようにする（.drag-scroll を付けた要素が対象）
// タッチ操作はブラウザ標準のスクロールに任せる
document.querySelectorAll('.drag-scroll').forEach(el => {
  let isDown = false;
  let moved = false;
  let startX = 0;
  let startScroll = 0;

  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    isDown = true;
    moved = false;
    startX = e.clientX;
    startScroll = el.scrollLeft;
  });

  window.addEventListener('pointermove', e => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    // 少し動いてからドラッグ扱いにする（ただのクリックと区別するため）
    if (!moved && Math.abs(dx) > 5) {
      moved = true;
      el.classList.add('dragging');
    }
    if (moved) {
      el.scrollLeft = startScroll - dx;
    }
  });

  window.addEventListener('pointerup', () => {
    if (!isDown) return;
    isDown = false;
    el.classList.remove('dragging');
  });

  // ドラッグした直後のクリックでリンクが開かないようにする
  el.addEventListener('click', e => {
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      moved = false;
    }
  }, true);

  // 画像やリンクがブラウザ標準のドラッグで掴まれないようにする
  el.addEventListener('dragstart', e => e.preventDefault());
});
