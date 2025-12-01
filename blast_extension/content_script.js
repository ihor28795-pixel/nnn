(function(){
  const MAX_HISTORY = 200;
  const EXCLUDE_FIRST_N = 2;

  const colorRules = [
    {min:1.00, max:1.50, style: 'color: white; background: red;'},
    {min:1.51, max:3.50, style: 'color: black; background: #bdbdbd;'},
    {min:3.51, max:10.0, style: 'color: white; background: #3b82f6;'},
    {min:10.1, max:50.0, style: 'color: black; background: #facc15;'},
    {min:50.1, max:100.0, style: 'color: white; background: #000000;'},
    {min:100.1, max:300.0, style: 'color: white; background: #7f1d1d;'},
    {min:300.1, max:700.0, style: 'color: white; background: #556b2f;'},
    {min:700.1, max:1000.0, style: 'color: black; background: #9be564;'},
    {min:1000.1, max:1000000, style: 'color: black; background: linear-gradient(90deg, red, blue, yellow);'}
  ];

  function styleForValue(v) {
    for (let r of colorRules) {
      if (v >= r.min && v <= r.max) return r.style;
    }
    return 'color: black; background: white;';
  }

  const overlay = document.createElement('div');
  overlay.id = 'blast-monitor-overlay';
  overlay.style.position = 'fixed';
  overlay.style.right = '12px';
  overlay.style.top = '12px';
  overlay.style.zIndex = 2147483647;
  overlay.style.width = '220px';
  overlay.style.maxHeight = '85vh';
  overlay.style.overflowY = 'auto';
  overlay.style.background = 'rgba(20,20,20,0.85)';
  overlay.style.border = '2px solid #444';
  overlay.style.borderRadius = '8px';
  overlay.style.padding = '8px';
  overlay.style.color = '#fff';
  overlay.style.fontFamily = 'monospace';
  overlay.style.fontSize = '12px';

  const title = document.createElement('div');
  title.textContent = 'Blast Monitor — История (последние 200)';
  title.style.fontWeight = 'bold';
  title.style.marginBottom = '6px';
  overlay.appendChild(title);

  const list = document.createElement('div');
  list.id = 'blast-monitor-list';
  overlay.appendChild(list);

  const controls = document.createElement('div');
  controls.style.marginTop = '6px';
  controls.style.display = 'flex';
  controls.style.gap = '6px';

  const btnCopy = document.createElement('button');
  btnCopy.textContent = 'Копировать CSV';
  btnCopy.style.flex = '1';
  btnCopy.onclick = copyCSV;
  controls.appendChild(btnCopy);

  const btnDownload = document.createElement('button');
  btnDownload.textContent = 'Сохранить сегодня';
  btnDownload.style.flex = '1';
  btnDownload.onclick = triggerDownload;
  controls.appendChild(btnDownload);

  overlay.appendChild(controls);
  document.documentElement.appendChild(overlay);

  let history = [];
  let dayStats = [];
  let currentRoundCount = 0;

  function addEntry(value) {
    const now = new Date();
    const timeISO = now.toISOString();
    const dateISO = timeISO.slice(0,10);

    if (currentRoundCount < EXCLUDE_FIRST_N) {
      currentRoundCount++;
      return;
    }

    const entry = {timeISO, dateISO, value};
    history.unshift(entry);
    dayStats.push(entry);

    if (history.length > MAX_HISTORY) history.pop();

    renderHistory();

    chrome.runtime.sendMessage({type:'newStats', stats:[entry]});
  }

  function renderHistory() {
    list.innerHTML = '';
    for (let e of history) {
      const v = parseFloat(e.value);
      
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.padding = '4px 6px';
      row.style.marginBottom = '3px';
      row.style.borderRadius = '4px';

      const time = document.createElement('div');
      time.textContent = e.timeISO.slice(11,19);
      time.style.minWidth = '68px';

      const coef = document.createElement('div');
      coef.textContent = v + 'x';
      const style = styleForValue(v);
      coef.style.cssText = style + '; padding:2px 6px; border-radius:4px; font-weight:bold;';

      row.appendChild(time);
      row.appendChild(coef);
      list.appendChild(row);
    }
  }

  function copyCSV(){
    const header = 'time,date,value\n';
    const csv = header + dayStats.map(s => `${s.timeISO},${s.dateISO},${s.value}`).join('\n');
    navigator.clipboard.writeText(csv).then(()=>{
      alert('Статистика скопирована в буфер обмена');
    });
  }

  function triggerDownload(){
    const header = 'time,date,value\n';
    const csv = header + dayStats.map(s => `${s.timeISO},${s.dateISO},${s.value}`).join('\n');

    const date = new Date().toISOString().slice(0,10);
    const filename = `BlastStats_${date}.csv`;

    chrome.runtime.sendMessage({
      type: 'downloadDaily',
      filename: filename,
      csvText: csv
    }, resp=>{
      alert('Файл сохранится в папку загрузок.');
    });
  }

  (function(){
    const OriginalWebSocket = window.WebSocket;

    function WrappedWebSocket(url, protocols) {
      const ws = protocols ? new OriginalWebSocket(url, protocols) : new OriginalWebSocket(url);

      ws.addEventListener('message', function(evt){
        try{
          const data = evt.data;
          let parsed = null;

          try { parsed = JSON.parse(data); } catch(e){}
          
          if (parsed) {
            const keys = ['multiplier','value','crashPoint','roundResult','mult'];
            for (let k of keys){
              if (parsed[k] !== undefined){
                const val = parseFloat(String(parsed[k]).replace('x',''));
                if (!isNaN(val)) addEntry(val);
                break;
              }
            }

            if (parsed.event && typeof parsed.event === 'object'){
              if (parsed.event.multiplier){
                addEntry(parseFloat(String(parsed.event.multiplier)));
              }
            }
          } else {
            const m = String(data).match(/(\d+\.?\d*)x/);
            if (m) addEntry(parseFloat(m[1]));
          }
        }catch(e){}
      });

      return ws;
    }

    WrappedWebSocket.prototype = OriginalWebSocket.prototype;
    window.WebSocket = WrappedWebSocket;
  })();

  (function(){
    const ctxProto = CanvasRenderingContext2D.prototype;
    const origFillText = ctxProto.fillText;

    ctxProto.fillText = function(text, x, y, maxWidth){
      try{
        if (typeof text === 'string'){
          const m = text.match(/(\d+\.?\d*)x/);
          if (m){
            const v = parseFloat(m[1]);
            if (!isNaN(v)) addEntry(v);
          }
        }
      }catch(e){}
      return origFillText.apply(this, arguments);
    };
  })();

  setInterval(() => {
    if (dayStats.length === 0) return;
    const last = dayStats[dayStats.length-1];
    const lv = parseFloat(last.value);

    if (!isNaN(lv) && lv <= 1.5) {
      currentRoundCount = 0;
    }
  }, 2000);

  renderHistory();
})();
