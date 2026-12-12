import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDeviceAction, deviceCommand, deviceReading, entityCandidates, roomHumidity, supportsOperation,
} from "../src/devices.js";
import {
  initialState, template, validateState, saveRecord, applyScene, liveCommands, importEntities,
} from "../src/model.js";
import { toCelsius } from "../src/climate.js";
import { compileProgram } from "../src/programs.js";

const fan = { entity_id: "fan.purifier", state: "on", attributes: {
  supported_features: 57, preset_modes: ["Auto", "Favorite", "Sleep"], percentage: 50,
} };
const humidifier = { entity_id: "humidifier.pro", state: "off", attributes: {
  supported_features: 1, available_modes: ["auto", "sleep"],
  min_humidity: 35, max_humidity: 75, target_humidity_step: 5, current_humidity: 44, humidity: 55,
} };
const entities = { [fan.entity_id]: fan, [humidifier.entity_id]: humidifier };
function record(e) {
  const type = e.entity_id.split(".")[0];
  return { ...template("devices"), name: type, type, sensorClass: "generic", entityId: e.entity_id };
}
const services = {
  fan: { turn_on: {}, turn_off: {}, set_preset_mode: {}, set_percentage: {} },
  humidifier: { turn_on: {}, turn_off: {}, set_mode: {}, set_humidity: {} },
};
function call(e, operation, value) {
  return deviceCommand(record(e), { operation, value }, e, services);
}

test("Purifier speed and case-sensitive presets use separate HA actions and supported features", () => {
  assert.deepEqual(call(fan, "preset_mode", "Favorite"),
    ["fan", "set_preset_mode", { preset_mode: "Favorite" }, { entity_id: "fan.purifier" }]);
  assert.deepEqual(call(fan, "percentage", 25)[2], { percentage: 25 });
  assert.throws(() => call(fan, "percentage", 25.3));
  assert.throws(() => call(fan, "preset_mode", "favorite"));
  assert.throws(() => call({ ...fan, attributes: { ...fan.attributes, supported_features: 1 } }, "preset_mode", "Auto"));
  assert.throws(() => call({ ...fan, state: "unavailable" }, "on"));
  assert.throws(() => deviceCommand(record(fan), { operation: "on" }, fan, {}));
  assert.equal(call(fan, "off")[1], "turn_off");
});

test("Humidifier target, actual humidity, limits and mode stay separate", () => {
  assert.deepEqual(call(humidifier, "humidity", 45), [
    "humidifier", "set_humidity", { humidity: 45 }, { entity_id: "humidifier.pro" },
  ]);
  assert.deepEqual(call(humidifier, "mode", "auto").slice(1, 3), ["set_mode", { mode: "auto" }]);
  for (const value of [null, NaN, 10, 43, 80]) assert.throws(() => call(humidifier, "humidity", value));
  for (const change of [{ humidity: null }, { target_humidity_step: 0 }, { min_humidity: 80 }])
    assert.throws(() => call({ ...humidifier, attributes: { ...humidifier.attributes, ...change } }, "humidity", 45));
  assert.throws(() => call(humidifier, "mode", "unsupported"));
  assert.equal(supportsOperation("humidifier", "mode", { attributes: { available_modes: ["auto"] } }), false);
  assert.equal(roomHumidity([record(humidifier)], entities), 44);
  assert.equal(roomHumidity([record(humidifier)], {
    [humidifier.entity_id]: { ...humidifier, attributes: { humidity: 55 } },
  }), null);
});

test("Room data ignores missing temperatures and chooses the matching sensor without guessing", () => {
  assert.equal(toCelsius(null, "°F"), null);
  assert.equal(toCelsius(32, "°F"), 0);
  const a = { enabled: true, type: "sensor", sensorClass: "humidity", entityId: "sensor.a" };
  const b = { ...a, entityId: "sensor.b" };
  const data = { "sensor.a": { state: "0" }, "sensor.b": { state: "56" } };
  assert.equal(roomHumidity([a, b], data), null);
  assert.equal(roomHumidity([a, b], data, { entityId: "sensor.temp" }, [
    { entity_id: "sensor.temp", device_id: "same" }, { entity_id: a.entityId, device_id: "same" },
  ]), 0);
  assert.equal(roomHumidity([a], { "sensor.a": { state: "unknown" } }), null);
});

test("Pending devices survive save and backup, cannot run, and pair in place", () => {
  const s = initialState();
  for (const e of [fan, humidifier])
    s.devices.push({ ...record(e), enabled: false, entityId: "" });
  for (let i = 1; i <= 3; i++)
    s.lights.push({ ...template("lights"), name: "Tapo " + i, enabled: false });
  let next = validateState(JSON.parse(JSON.stringify(s)));
  assert.equal([...next.devices, ...next.lights].filter((d) => !d.enabled && !d.entityId).length, 5);
  const targetId = next.devices.at(-1).id;
  const action = { type: "device", targetId, operation: "on" };
  assert.throws(() => liveCommands(next, [action], entities, services));
  assert.throws(() => applyScene(next, { steps: [action] }));
  assert.throws(() => applyScene(next, { steps: [{ type: "light", targetId: next.lights.at(-1).id, on: true }] }));
  const before = next.devices.length;
  next = saveRecord(next, "devices", { ...next.devices.at(-1), entityId: humidifier.entity_id });
  assert.throws(() => liveCommands(next, [action], entities, services));
  next = saveRecord(next, "devices", { ...next.devices.at(-1), enabled: true });
  assert.equal(liveCommands(next, [action], entities, services)[0][1], "turn_on");
  assert.equal(next.devices.length, before);
  const list = entityCandidates(entities, next);
  assert.equal(list.find((c) => c.domain === "humidifier").bound, true);
  assert.equal(importEntities(next, list).devices.length, before + 1);
  assert.throws(() => saveRecord(next, "devices", record(humidifier)));
});

test("New actions compile to HA programs and demo changes keep the numeric setting", () => {
  const s = initialState();
  const air = [record(fan), record(humidifier)];
  s.devices.push(...air);
  const steps = [["preset_mode", "Auto"], ["humidity", 50], ["mode", "sleep"]].map(([operation, value], i) =>
    ({ id: String(i), type: "device", targetId: air[i ? 1 : 0].id, operation, value }));
  const scene = { ...template("scenes"), name: "Air", steps };
  s.scenes.push(scene);
  const p = { ...template("programs", s), name: "Air timer", action: "scene", targetId: scene.id };
  s.programs.push(p);
  const compiled = compileProgram(s, p, entities, { services, config: { time_zone: s.home.timeZone } });
  assert.deepEqual(compiled.actions.map((a) => a.action), ["fan.set_preset_mode", "humidifier.set_humidity", "humidifier.set_mode"]);
  const demo = validateState(applyScene(s, scene));
  const attrs = deviceReading(demo.devices.at(-1), {}, false).attributes;
  assert.equal(attrs.humidity, 50);
  assert.equal(attrs.mode, "sleep");
  assert.equal(applyDeviceAction(demo.devices.at(-1), { operation: "on" }).demoMode, "sleep");
  assert.deepEqual(applyScene(s, { steps: [{ type: "notify", title: "Test" }] }, { simulateDevices: false }).events, s.events);
});
