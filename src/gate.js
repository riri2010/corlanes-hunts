// The front door: one security question before the game loads.
// This is a static site, so it's a fun gate, not real security: anyone who reads the source can get past it.
const QUESTION = 'Who is the coolest employee?', ANSWER = 'riley', KEY = 'ch_gate';
const WRONG = ['Nope. Think cooler.', 'Not even close.', 'Wrong. Hint: look for the hat.', 'Good employee, sure. Coolest? No.'];

const passed = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const play = () => { document.getElementById('gate')?.remove(); document.getElementById('loading').classList.remove('hidden'); import('./main.js'); };

if (passed()) play();
else {
  const form = document.getElementById('gate'), input = form.querySelector('input'), msg = form.querySelector('[role=alert]'); let tries = 0;
  form.querySelector('label').textContent = QUESTION; form.classList.remove('hidden'); input.focus();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim().toLowerCase() === ANSWER) { try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode: just ask again next time */ } play(); return; }
    msg.textContent = input.value.trim() ? WRONG[tries++ % WRONG.length] : 'Type an answer first.'; input.select(); input.focus();
  });
}
