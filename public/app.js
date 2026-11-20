import { evaluate, resultAsInput } from '/calculator.js';

const display = document.getElementById('display');
let input = '';            // expression being typed, always text that evaluate() reads
let justEvaluated = false; // the display is showing a result

function show(text) {
  display.textContent = text || '0';
}

document.querySelector('.keys').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.action === 'clear') {
    input = '';
    justEvaluated = false;
    show(input);
  } else if (btn.dataset.action === 'equals') {
    try {
      const value = evaluate(input);
      input = resultAsInput(value);
      justEvaluated = true;
      show(String(value));
    } catch (err) {
      input = '';
      justEvaluated = false;
      show(err.message);
    }
  } else {
    const key = btn.dataset.key;
    // after "=": a digit, point or "(" starts a new calculation, ")" is ignored
    // (nothing is open), and an operator or % carries on from the result
    if (justEvaluated && key === ')') return;
    if (justEvaluated && /[\d.(]/.test(key)) input = '';
    justEvaluated = false;
    input += key;
    show(input);
  }
});
