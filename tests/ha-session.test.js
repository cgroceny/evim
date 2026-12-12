import test from "node:test";
import assert from "node:assert/strict";
import { createLongLivedTokenAuth } from "home-assistant-js-websocket";
import { automationUrl, canResumeHomeAssistant, disconnectHomeAssistant } from "../src/ha.js";

test("Automation requests use the actual websocket Auth origin and only an evim configuration path", () => {
  const path = "config/automation/config/evim_" + "a".repeat(32);
  const auth = createLongLivedTokenAuth("https://ha.example", "mock");
  assert.equal(automationUrl(auth, path), "https://ha.example/api/" + path);
  assert.throws(() => automationUrl(auth, "services/light/turn_on"));
  assert.throws(() => automationUrl(auth, path + "/other"));
  assert.throws(() => automationUrl({ data: { hassUrl: "http://ha.example" } }, path));
});

test("A restored Home Assistant session or OAuth redirect is scoped to its original account", async (t) => {
  const saved = new Map([["evim.ha.owner", "account-a"], ["evim.ha.session", "mock"]]);
  const original = { location: globalThis.location, sessionStorage: globalThis.sessionStorage };
  t.after(() => Object.assign(globalThis, original));
  globalThis.location = { search: "" };
  globalThis.sessionStorage = {
    getItem: (key) => saved.get(key),
    removeItem: (key) => saved.delete(key),
  };
  assert.ok(canResumeHomeAssistant("account-a"));
  assert.equal(canResumeHomeAssistant("account-b"), false);
  assert.equal(canResumeHomeAssistant(null), false);
  saved.delete("evim.ha.session");
  assert.equal(canResumeHomeAssistant("account-a"), false);
  globalThis.location.search = "?auth_callback=1";
  assert.ok(canResumeHomeAssistant("account-a"));
  assert.equal(canResumeHomeAssistant("account-b"), false);
  await disconnectHomeAssistant();
  assert.equal(canResumeHomeAssistant("account-a"), false);
});
