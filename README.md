# Calculator App

A small calculator used as the test repo for **Archie**, the PR reviewer.

- `src/calculator.js`: the engine (add, subtract, multiply, divide, power, percent) and a safe expression evaluator with no `eval`. It supports `+ - * /`, parentheses, `^` for powers and a trailing `%`:
  - `^` is right-associative and binds tighter than unary minus: `2^3^2 === 512`, `-2^2 === -4`
  - `%` divides the number before it by 100: `50% === 0.5`, `200 * 15% === 30`
  - division by zero and non-finite results (`0^-1`, `10^400`) throw a `RangeError`
- `public/`: the browser UI
- `src/server.js`: a tiny static server

```bash
npm test     # run the tests (Node 20+, no dependencies)
npm start    # then open http://localhost:3000
```

Every pull request is reviewed by Archie. `main` can only be merged once the **Archie review** check passes.
