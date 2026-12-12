import { hexToRgb, rgbToHex } from "./core.js";

const colors = ["rgb", "rgbw", "rgbww", "hs", "xy"];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function capabilities(attrs) {
  const modes = Array.isArray(attrs.supported_color_modes)
    ? attrs.supported_color_modes
    : [];
  const colorSupported = modes.some((mode) => colors.includes(mode));
  const min = attrs.min_color_temp_kelvin ?? 2000;
  const max = attrs.max_color_temp_kelvin ?? 6535;
  const validBounds = Number.isInteger(min) && Number.isInteger(max) &&
    min >= 1000 && max <= 40000 && min <= max;
  return {
    colorSupported,
    brightnessSupported: colorSupported || modes.includes("color_temp") ||
      modes.includes("brightness"),
    tempSupported: modes.includes("color_temp") && validBounds,
    minKelvin: min,
    maxKelvin: max,
  };
}

function matches(light, entity) {
  return /^light\.[a-z0-9_]+$/.test(light?.entityId) &&
    entity?.entity_id === light.entityId &&
    ["on", "off"].includes(entity.state);
}

export function lightView(light, entity, live) {
  if (!live)
    return {
      ...light,
      live,
      available: light.enabled,
      brightnessSupported: true,
      colorSupported: true,
      tempSupported: true,
      minKelvin: Math.min(2000, light.kelvin),
      maxKelvin: Math.max(6500, light.kelvin),
    };
  const available = light.enabled && matches(light, entity);
  const attrs = available ? entity.attributes || {} : {};
  const caps = capabilities(attrs);
  // Off lamps often omit their last values. A saved demo setting is not a reading.
  return {
    ...light,
    ...caps,
    live,
    available,
    on: available && entity.state === "on",
    brightness: Number.isFinite(attrs.brightness)
      ? clamp(Math.round((attrs.brightness / 255) * 100), 1, 100)
      : null,
    colorMode: attrs.color_mode === "color_temp"
      ? "white"
      : colors.includes(attrs.color_mode) ? "color" : null,
    color: Array.isArray(attrs.rgb_color) && attrs.rgb_color.length === 3 &&
      attrs.rgb_color.every(Number.isFinite) ? rgbToHex(attrs.rgb_color) : null,
    kelvin: caps.tempSupported && Number.isFinite(attrs.color_temp_kelvin)
      ? clamp(Math.round(attrs.color_temp_kelvin), caps.minKelvin, caps.maxKelvin)
      : null,
  };
}

// A later color choice supersedes a pending white tone (and conversely).
// Brightness changes are independent and can share the same HA action.
export function mergeLightPatch(previous, next) {
  if (next.on === false) return { on: false };
  const patch = { ...previous, ...next };
  if (next.colorMode === "white") delete patch.color;
  if (next.colorMode === "color") delete patch.kelvin;
  return patch;
}

export function lightCommand(light, action, entity, services) {
  if (!light?.enabled || !matches(light, entity) || action.targetId !== light.id)
    throw new Error(
      (light?.name || "Lamba") + " için etkin, erişilebilir bir lamba eşleştirin.",
    );
  // Scene steps describe the full desired state. Manual controls only send
  // changed fields so a power toggle or dimmer never restores a stale color.
  const manual = action.patch !== undefined;
  const change = manual ? action.patch : action;
  if (!change ||
      (change.on !== undefined && typeof change.on !== "boolean") ||
      (change.on === undefined && change.brightness === undefined &&
        change.color === undefined && change.kelvin === undefined))
    throw new Error("Lamba ayarı geçersiz.");
  const service = change.on === false ? "turn_off" : "turn_on";
  if (services && !services.light?.[service])
    throw new Error(light.name + " için Home Assistant işlemi bulunamadı.");
  const target = { entity_id: light.entityId };
  if (change.on === false) return ["light", service, {}, target];

  const caps = capabilities(entity.attributes || {});
  const data = {};
  if (change.brightness !== undefined) {
    if (!Number.isFinite(change.brightness) ||
        change.brightness < 1 || change.brightness > 100)
      throw new Error("Parlaklık %1 ile %100 arasında olmalı.");
    if (caps.brightnessSupported) data.brightness_pct = change.brightness;
    else if (manual) throw new Error(light.name + " parlaklık ayarını desteklemiyor.");
  }
  const mode = change.colorMode ??
    (change.kelvin !== undefined ? "white" : change.color !== undefined ? "color" : null);
  if (mode === "color") {
    if (!caps.colorSupported) throw new Error(light.name + " renk ayarını desteklemiyor.");
    if (!/^#[\da-f]{6}$/i.test(change.color)) throw new Error("Renk geçersiz.");
    data.rgb_color = hexToRgb(change.color);
  } else if (mode === "white") {
    if (caps.tempSupported) {
      const { kelvin } = change;
      if (!Number.isInteger(kelvin) || kelvin < 1000 || kelvin > 40000 ||
          (manual && (kelvin < caps.minKelvin || kelvin > caps.maxKelvin)))
        throw new Error("Beyaz tonu lambanın desteklediği aralıkta olmalı.");
      data.color_temp_kelvin = clamp(kelvin, caps.minKelvin, caps.maxKelvin);
    } else if (manual) throw new Error(light.name + " beyaz tonu ayarını desteklemiyor.");
  } else if (mode !== null) throw new Error("Geçerli bir ışık rengi seçin.");
  return ["light", service, data, target];
}
