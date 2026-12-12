import test from "node:test";
import assert from "node:assert/strict";
import { createBlobRepo } from "../server/blob-repo.js";
import { draftRevision } from "../src/cloud.js";

test("Draft migration accepts only a matching server revision", () => {
  assert.equal(draftRevision('W/"a"', '"a"'), '"a"');
  assert.equal(draftRevision('W/"a"', '"b"'), 'W/"a"');
  assert.equal(draftRevision(null, '"a"'), null);
  assert.equal(draftRevision('W/"a"', null), 'W/"a"');
});

const response = (etag) => ({
  stream: new Response(JSON.stringify({ name: "test" })).body, blob: { etag },
});

test("Large homes are read uncompressed with the exact strong revision used on save", async () => {
  let saved;
  const repo = createBlobRepo({
    readBlob: async (path, options) => {
      assert.equal(path, "homes/test.json");
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      return response(options.headers?.["Accept-Encoding"] === "identity" ? '"a"' : 'W/"a"');
    },
    writeBlob: async (path, body, options) => { saved = options; },
  });
  const home = await repo.read("homes/test.json");
  assert.deepEqual(home, { value: { name: "test" }, etag: '"a"' });
  await repo.write("homes/test.json", home.value, home.etag);
  assert.equal(saved.ifMatch, '"a"');
  assert.equal(saved.allowOverwrite, true);
  await repo.write("homes/test.json", home.value, null);
  assert.equal(saved.allowOverwrite, false);
  assert.equal(saved.ifMatch, undefined);
});

test("An old compressed draft needs a matching strong revision, never an unconditional overwrite", async () => {
  const writes = [];
  let tag = '"a"';
  const repo = createBlobRepo({
    readBlob: async () => response(tag),
    writeBlob: async (path, body, options) => writes.push(options.ifMatch),
  });
  await repo.write("home", {}, 'W/"a"');
  tag = '"b"';
  await assert.rejects(repo.write("home", {}, 'W/"a"'), { status: 409 });
  tag = 'W/"a"';
  await assert.rejects(repo.write("home", {}, 'W/"a"'), { status: 503 });
  tag = "";
  await assert.rejects(repo.read("home"), { status: 503 });
  assert.deepEqual(writes, ['"a"']);
});
