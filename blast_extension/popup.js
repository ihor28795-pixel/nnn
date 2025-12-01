document.getElementById('openOverlay').addEventListener('click', async ()=>{
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  chrome.scripting.executeScript({
    target:{tabId: tab.id},
    func: () => {
      const overlay = document.getElementById('blast-monitor-overlay');
      if (overlay) {
        overlay.style.display = overlay.style.display === 'none' ? 'block' : 'none';
      } else {
        alert('Оверлей не найден. Перейдите на страницу blast.');
      }
    }
  });
});

document.getElementById('copy').addEventListener('click', async ()=>{
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  chrome.scripting.executeScript({
    target:{tabId: tab.id},
    func: () => {
      const btns = document.querySelectorAll('button');
      for (let b of btns){
        if (b.textContent.includes('Копировать CSV')) {
          b.click();
          return;
        }
      }
      alert('Не найдено. Открой страницу blast и дождись появления оверлея.');
    }
  });
});
