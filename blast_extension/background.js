let statsForToday = [];
let lastSavedDate = null;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'newStats') {
    msg.stats.forEach(s => {
      if (!statsForToday.some(x => x.timeISO === s.timeISO && x.value === s.value)) {
        statsForToday.push(s);
      }
    });
    sendResponse({status:'ok'});
  } else if (msg.type === 'downloadDaily') {
    downloadCSV(msg.filename, msg.csvText);
    sendResponse({status:'downloading'});
  }
});

function downloadCSV(filename, text) {
  const blob = new Blob([text], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({
    url: url,
    filename: filename,
    conflictAction: 'overwrite',
    saveAs: false
  }, id => {
    setTimeout(()=> URL.revokeObjectURL(url), 10000);
  });
}

setInterval(() => {
  const now = new Date();
  const today = now.toISOString().slice(0,10);

  if (lastSavedDate && lastSavedDate !== today) {
    const filename = `BlastStats_${lastSavedDate}.csv`;
    const csv = statsToCSV(statsForToday);
    downloadCSV(filename, csv);
    statsForToday = [];
  }

  lastSavedDate = today;
}, 60*60*1000);

function statsToCSV(arr) {
  if (!arr || arr.length === 0) return 'time,date,value\n';

  const header = 'time,date,value\n';
  const rows = arr.map(r => `${r.timeISO},${r.dateISO},${r.value}`);

  return header + rows.join('\n');
}
