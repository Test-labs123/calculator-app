# Calculator App

A small calculator used as the test repo for **Archie**, the PR reviewer.

- `src/calculator.js`: the engine (add, subtract, multiply, divide, and a safe expression evaluator with no `eval`)
- `public/`: the browser UI
- `src/server.js`: a tiny static server, plus `POST /api/calc` and `GET /api/history?user=<name>` (last 10 calculations). History is **public**: there is no sign-in and the name is only a label, so don't store anything private in it.

```bash
npm test     # run the tests (Node 20+, no dependencies)
npm start    # then open http://localhost:3000
```

Every pull request is reviewed by Archie. `main` can only be merged once the **Archie review** check passes.
