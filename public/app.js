import { evaluate, evaluateWithPower } from '/calculator.js';

const display = document.getElementById('display');
let input = '';

function show(text) {
  display.textContent = text || '0';
}

document.querySelector('.keys').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.action === 'clear') {
    input = '';
  } else if (btn.dataset.action === 'equals') {
    try {
      input = String(input.includes('^') ? evaluateWithPower(input) : evaluate(input));
    } catch (err) {
      show(err.message);
      input = '';
      return;
    }
  } else {
    input += btn.dataset.key;
  }
  show(input);
});
