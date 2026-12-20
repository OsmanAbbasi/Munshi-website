import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// lib/memo.ts keeps a value in the server instance's memory for a short time.
const source = ts.transpileModule(await readFile(new URL("../lib/memo.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { instanceMemo } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("a value is reused until it is older than ttlMs, then read again", async () => {
  let clock = 0;
  let reads = 0;
  const get = instanceMemo(async () => ++reads, { ttlMs: 1000, now: () => clock });
  assert.equal(await get(), 1);
  clock = 999;
  assert.equal(await get(), 1);
  clock = 1000;
  assert.equal(await get(), 2);
  assert.equal(reads, 2);
});

test("requests that arrive during a read share it", async () => {
  let reads = 0;
  let release;
  const get = instanceMemo(() => new Promise((resolve) => { reads += 1; release = () => resolve("rows"); }), { ttlMs: 1000 });
  const waiting = [get(), get(), get()];
  release();
  assert.deepEqual(await Promise.all(waiting), ["rows", "rows", "rows"]);
  assert.equal(reads, 1);
});

test("a failed refresh serves the last good value for staleMs, then the error shows", async () => {
  let clock = 0;
  let fail = false;
  const get = instanceMemo(async () => { if (fail) throw new Error("down"); return "good"; }, { ttlMs: 100, staleMs: 50, now: () => clock });
  assert.equal(await get(), "good");
  fail = true;
  clock = 120;
  assert.equal(await get(), "good");
  clock = 150;
  await assert.rejects(get(), /down/);
  fail = false;
  assert.equal(await get(), "good", "the next request reads again");
});

test("a first read that fails is not remembered", async () => {
  let fail = true;
  const get = instanceMemo(async () => { if (fail) throw new Error("down"); return 1; }, { ttlMs: 1000, staleMs: 1000 });
  await assert.rejects(get(), /down/);
  fail = false;
  assert.equal(await get(), 1);
});
