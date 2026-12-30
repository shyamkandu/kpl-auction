// Steady frame clock. Worker timers keep running when the page is not animating.
let id; onmessage = e => { clearInterval(id); const ms = 1000 / e.data; let next = performance.now() + ms; id = setInterval(() => { const n = performance.now(); if (n + 2 >= next) { postMessage(0); next = Math.max(next + ms, n - ms); } }, 4); };
