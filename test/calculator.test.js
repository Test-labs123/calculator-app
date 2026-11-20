import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, subtract, multiply, divide, tokenize, evaluate } from '../src/calculator.js';

test('basic operations', () => {
  assert.equal(add(2, 3), 5);
  assert.equal(subtract(2, 3), -1);
  assert.equal(multiply(4, 2.5), 10);
  assert.equal(divide(9, 3), 3);
});

test('divide by zero throws', () => {
  assert.throws(() => divide(1, 0), RangeError);
});

test('tokenize splits numbers, operators and parentheses', () => {
  assert.deepEqual(tokenize('12.5 * (3-1)'), ['12.5', '*', '(', '3', '-', '1', ')']);
  assert.throws(() => tokenize('2 ^ 3'), SyntaxError);
});

test('evaluate respects precedence and parentheses', () => {
  assert.equal(evaluate('2 + 3 * 4'), 14);
  assert.equal(evaluate('(2 + 3) * 4'), 20);
  assert.equal(evaluate('10 / 4'), 2.5);
  assert.equal(evaluate('8 - 3 - 2'), 3);
});

test('unary minus', () => {
  assert.equal(evaluate('-3 + 5'), 2);
  assert.equal(evaluate('2 * -3'), -6);
  assert.equal(evaluate('-(2 + 3)'), -5);
  assert.equal(evaluate('--4'), 4);
});

test('evaluate rejects bad input', () => {
  assert.throws(() => evaluate(''), SyntaxError);
  assert.throws(() => evaluate('2 +'), SyntaxError);
  assert.throws(() => evaluate('(1 + 2'), SyntaxError);
  assert.throws(() => evaluate('()'), SyntaxError);
  assert.throws(() => evaluate('1 / 0'), RangeError);
});
