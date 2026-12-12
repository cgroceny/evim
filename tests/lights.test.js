import test from "node:test";
import assert from "node:assert/strict";
import { lightCommand, lightView, mergeLightPatch } from "../src/lights.js";
import { initialState, liveCommands, validateState } from "../src/model.js";

const light = {
  ...initialState().lights[0],
  entityId: "light.tapo_1",
  colorMode: "color",
  color: "#abcdef",
};
const target = { entity_id: light.entityId };
const entity = {
  ...target,
  state: "on",
  attributes: {
    supported_color_modes: ["hs", "color_temp"],
    color_mode: "hs",
    brightness: 128,
    rgb_color: [56, 78, 99],
    min_color_temp_kelvin: 2500,
    max_color_temp_kelvin: 9000,
  },
};
const services = { light: { turn_on: {}, turn_off: {} } };
const step = { type: "light", targetId: light.id };
const manual = (patch, e = entity) =>
  lightCommand(light, { ...step, patch }, e, services);

test("Toggling and dimming send no saved RGB, brightness or white settings", () => {
  assert.deepEqual(manual({ on: true }), ["light", "turn_on", {}, target]);
  assert.deepEqual(manual({ on: false }), ["light", "turn_off", {}, target]);
  const steps = [{ ...step, patch: { on: true, brightness: 22 } }];
  const commands = liveCommands(
    { lights: [light] }, steps, { [light.entityId]: entity }, services,
  );
  assert.deepEqual(commands, [["light", "turn_on", { brightness_pct: 22 }, target]]);
});

test("Rapid edits keep brightness and the last color mode, and off cancels both", () => {
  let patch = mergeLightPatch({ on: true, brightness: 49 }, {
    colorMode: "white", kelvin: 8500,
  });
  assert.deepEqual(manual(patch)[2], { brightness_pct: 49, color_temp_kelvin: 8500 });
  patch = mergeLightPatch(patch, { colorMode: "color", color: "#ff0080" });
  assert.deepEqual(patch, { on: true, brightness: 49, colorMode: "color", color: "#ff0080" });
  assert.deepEqual(manual(patch)[2], { brightness_pct: 49, rgb_color: [255, 0, 128] });
  assert.deepEqual(mergeLightPatch(patch, { on: false }), { on: false });
});

test("Scenes still include explicit values and adapt to native white limits", () => {
  const state = initialState();
  state.lights[0] = light;
  state.scenes[0].steps[0].kelvin = 9200;
  const scene = validateState(state).scenes[0].steps[0];
  assert.deepEqual(lightCommand(light, scene, entity, services)[2], {
    brightness_pct: scene.brightness, color_temp_kelvin: 9000,
  });
  assert.deepEqual(lightCommand(light, { ...scene, colorMode: "color", color: "#112233" }, entity, services)[2], {
    brightness_pct: scene.brightness, rgb_color: [17, 34, 51],
  });
});

test("Unavailable, pending, remapped and invalid actions cannot produce light commands", () => {
  const action = { ...step, patch: { on: true } };
  for (const changed of [{ enabled: false }, { entityId: "" }, { entityId: "switch.tapo" }])
    assert.throws(() => lightCommand({ ...light, ...changed }, action, entity, services));
  assert.throws(() => manual(action.patch, { ...entity, state: "unavailable" }));
  assert.throws(() => manual(action.patch, { ...entity, entity_id: "light.other" }));
  assert.throws(() => lightCommand(light, action, entity, { light: { turn_off: {} } }));
  for (const patch of [{}, { on: 1 }, { brightness: 0 }, { brightness: NaN },
    { brightness: 101 }, { color: "red" }, { kelvin: 9200 }, { kelvin: 2000 }])
    assert.throws(() => manual(patch));
});

test("A white-only or on/off bulb exposes and accepts only its own controls", () => {
  const white = { ...entity, attributes: { supported_color_modes: ["color_temp"] } };
  const simple = { ...entity, attributes: { supported_color_modes: ["onoff"] } };
  assert.equal(lightView(light, white, true).colorSupported, false);
  assert.equal(lightView(light, simple, true).brightnessSupported, false);
  assert.deepEqual(manual({ brightness: 18 }, white)[2], { brightness_pct: 18 });
  assert.throws(() => manual({ color: "#111111" }, white));
  assert.throws(() => manual({ brightness: 18 }, simple));
  assert.throws(() => manual({ kelvin: 3100 }, simple));
  assert.deepEqual(manual({ on: true }, simple)[2], {});
});

test("Off lamps with missing measurements never present demo values as live data", () => {
  const view = lightView(light, entity, true);
  assert.equal(view.brightness, 50);
  assert.equal(view.color, "#384e63");
  assert.equal(view.colorMode, "color");
  assert.equal(view.maxKelvin, 9000);
  const off = lightView(light, { ...entity, state: "off", attributes: {} }, true);
  assert.ok(off.available && !off.on);
  for (const key of ["brightness", "kelvin", "color"]) assert.equal(off[key], null);
  const pending = lightView({ ...light, enabled: false, entityId: "" }, null, false);
  assert.equal(pending.available, false);
});
