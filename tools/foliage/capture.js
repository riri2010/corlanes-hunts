// Photographs the finished trees for the far distance: serve the repo (with three.js under /three) and run
//   node capture.js http://localhost:8124/tools/foliage/trees.html      then:  python make.py far shot.png
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }), p = await b.newPage({ viewport: { width: 2560, height: 1024 } }); p.on('console', (m) => console.log(m.text()));
  await p.goto(process.argv[2] + '?shot=1'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); const d = await p.evaluate(() => document.getElementById('c').toDataURL('image/png')); require('fs').writeFileSync(process.argv[3] || 'shot.png', Buffer.from(d.split(',')[1], 'base64')); await b.close(); })();
