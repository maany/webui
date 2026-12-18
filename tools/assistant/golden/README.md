# Assistant golden capture

One-off check for the sdk-ai refactor (not run in CI or by `npm test`). `capture-golden.ts` records, for fixed inputs, the system prompt, the user turn, the request bodies the TanStack adapters send (tool names, descriptions and JSON schemas, with writes enabled and disabled), the compaction prompt, the scope classifier bodies and the exported identity values. `golden-3bcb0afc.json` is the capture from `feat/assistant-bot` at `3bcb0afc`.

```sh
node --import ./tools/assistant/golden/register.mjs tools/assistant/golden/capture-golden.ts --out /tmp/golden.json
diff tools/assistant/golden/golden-3bcb0afc.json /tmp/golden.json
```

Run it from the repo root after `npm ci`. `register.mjs` resolves the `@/` alias and transpiles TypeScript with the repo's `typescript` package. When a phase moves a module, update the imports at the top of `capture-golden.ts`; the only allowed diffs are the two changes in section 7 of the extraction spec.
