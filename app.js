// Copy the exact prompt, preserving line breaks and the visible page position.
(function () {
  const toast = document.querySelector('.toast');
  let toastTimer;

  function announce(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  async function copyText(text, button) {
    try {
      if (window.isSecureContext && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Some browsers expose the Clipboard API but disallow writes.
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.className = 'copy-source';
    document.body.appendChild(area);
    try {
      area.focus({ preventScroll: true });
      area.select();
      area.setSelectionRange(0, area.value.length);
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
      button.focus({ preventScroll: true });
    }
  }

  document.querySelectorAll('button.copy').forEach(button => {
    const label = button.textContent;
    const source = document.getElementById(button.dataset.target);
    let reset;
    button.addEventListener('click', async () => {
      const ok = await copyText(source.textContent, button);
      clearTimeout(reset);
      button.classList.toggle('done', ok);
      button.textContent = ok ? '복사됨' : label;
      if (ok) {
        announce('복사했어요. AI 대화창에 붙여 넣으세요.');
        reset = setTimeout(() => {
          button.textContent = label;
          button.classList.remove('done');
        }, 2000);
      } else {
        source.focus({ preventScroll: true });
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        announce('자동 복사가 막혔어요. 선택된 문장을 직접 복사해 주세요.');
      }
    });
  });

  function openTarget() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest('details');
    if (panel && !panel.open) {
      panel.open = true;
      target.scrollIntoView({ block: 'start' });
    }
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();
