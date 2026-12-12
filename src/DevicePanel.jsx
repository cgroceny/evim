import React, { useState } from "react";
import {
  Radio,
  Star,
  Power,
  Play,
  Pause,
  Square,
  ArrowUp,
  ArrowDown,
  Wind,
  Droplets,
  Search,
  Plus,
  PlugZap,
} from "lucide-react";
import {
  DEVICE_TYPES,
  OPERATIONS,
  valueOperation,
  optionOperation,
  operationOptions,
  humidityLimits,
  deviceReading,
  stateLabel,
  supportsOperation,
} from "./devices.js";
import ClimateControls, { CompanionControls } from "./ClimateControls.jsx";
import { companionEntities, greeDemoCompanions } from "./companions.js";
import {
  climateOptionLabel,
  demoClimateEntity,
  isRoomThermostat,
} from "./climate.js";
function DeviceSetting({ device, op, label, reading, disabled, onCommand }) {
  const [draft, setDraft] = useState(null);
  const attrs = reading.attributes;
  const choice = optionOperation(op);
  const options = operationOptions(op, attrs);
  const mode = op === "mode" || op === "preset_mode";
  const current = op === "option" || op === "value"
    ? reading.state
    : op === "position" ? attrs.current_position
    : op === "volume" ? Number.isFinite(attrs.volume_level) ? Math.round(attrs.volume_level * 100) : null
    : attrs[op];
  const value = draft ?? (choice
    ? options.includes(current) ? current : ""
    : current != null && current !== "" && Number.isFinite(Number(current)) ? current : "");
  const limits = op === "humidity" ? humidityLimits(attrs)
    : op === "value" ? { min: attrs.min, max: attrs.max, step: attrs.step || 1 }
    : { min: 0, max: 100, step: 1 };
  const input = {
    "aria-label": device.name + " " + label,
    value, required: true, disabled, onChange: (e) => setDraft(e.target.value),
  };
  return (
    <form className="device-value" onSubmit={(event) => {
      event.preventDefault();
      if (disabled || value === "") return;
      onCommand(device, { operation: op, value: choice ? value : Number(value) });
      setDraft(null);
    }}>
      <label>
        {label}
        {choice ? (
          <select {...input}>
            <option value="">Seçenek seç</option>
            {options.map((o) => (
              <option key={o} value={o}>{mode ? climateOptionLabel(o) : o}</option>
            ))}
          </select>
        ) : (
          <input type="number" {...limits} {...input} />
        )}
      </label>
      <button className="primary-button" type="submit" disabled={disabled}
        aria-label={device.name + " " + label + " uygula"}>
        Uygula
      </button>
    </form>
  );
}
function DeviceCard({
  device: d,
  entities,
  live,
  temperatureUnit,
  disabled,
  onCommand,
  onFavorite,
  onRoom,
  registry,
  onCompanion,
  onPair,
  excluded,
}) {
  const reading = deviceReading(d, entities, live);
  const pending = !d.enabled && !d.entityId;
  const air = ["fan", "humidifier"].includes(d.type);
  const Glyph = d.type === "fan" ? Wind : d.type === "humidifier" ? Droplets : Radio;
  const e = live ? entities[d.entityId] : d.type === "climate" ? demoClimateEntity(d) : null;
  const controls = !d.enabled ? [] : (OPERATIONS[d.type] || [])
    .filter(([op]) => supportsOperation(d.type, op, e));
  const currentHumidity = reading.attributes.current_humidity;
  const icons = {
    on: Power,
    off: Power,
    open: ArrowUp,
    close: ArrowDown,
    stop: Square,
    play: Play,
    pause: Pause,
    run: Play,
    press: Play,
  };
  return (
    <article className="device-card">
      <div className="device-card-head">
        <span className="record-icon">
          <Glyph size={21} />
        </span>
        <div>
          <h3>{d.name}</h3>
          <p>
            {d.type === "climate"
              ? isRoomThermostat(d, e)
                ? "Vana / termostat"
                : "Klima / bağımsız termostat"
              : DEVICE_TYPES[d.type]}{" "}
            · {pending ? "Eşleştirme bekliyor" : !d.enabled ? "Devre dışı" : live
              ? reading.available ? "Canlı" : "Bağlantı yok" : "Demo"}
          </p>
        </div>
        <button
          className={
            "icon-button favorite-button " + (d.favorite ? "selected" : "")
          }
          aria-label={d.name + " favori"}
          aria-pressed={d.favorite}
          onClick={() => onFavorite(d)}
        >
          <Star size={19} />
        </button>
      </div>
      {pending ? (
        <div className="pair-device">
          <p className="small-note">Home Assistant’ta {d.type} varlığını seçerek bağlayabilirsin.</p>
          <button className="secondary-button" onClick={() => onPair("devices", d)}>
            <PlugZap size={16} /> Eşleştir
          </button>
        </div>
      ) : <div
        className={
          "device-reading " + (!reading.available ? "unavailable" : "")
        }
      >
        <strong>
          {reading.available
            ? d.type === "climate"
              ? climateOptionLabel(reading.state)
              : stateLabel(reading.state)
            : d.enabled
              ? "Erişilemiyor"
              : "Devre dışı"}
        </strong>
        {reading.unit && d.type !== "climate" && <span>{reading.unit}</span>}
        {reading.available && d.type === "humidifier" && Number.isFinite(currentHumidity) && (
          <span>Ortam nemi %{currentHumidity}</span>
        )}
      </div>}
      {reading.available && reading.updated && (
        <p className="small-note">
          Son güncelleme {new Date(reading.updated).toLocaleString("tr-TR")}
        </p>
      )}
      <div className="device-controls">
        {controls
          .filter(([op]) => !valueOperation(op))
          .map(([op, label]) => {
            const Icon = icons[op] || Play;
            return (
              <button
                key={op}
                className="secondary-button"
                disabled={disabled || !reading.available}
                onClick={() => onCommand(d, { operation: op })}
              >
                <Icon size={16} />
                {label}
              </button>
            );
          })}
      </div>
      {d.type !== "climate" && reading.available && controls
        .filter(([op]) => valueOperation(op))
        .map(([op, label]) => (
          <DeviceSetting
            key={[d.entityId, live, op].join(":")}
            device={d}
            op={op}
            label={label}
            reading={reading}
            disabled={disabled}
            onCommand={onCommand}
          />
        ))}
      {live && air && reading.available && onCompanion && (
        <CompanionControls
          items={companionEntities(d.entityId, registry, entities)
            .filter((item) => !excluded.has(item.entityId))}
          disabled={disabled}
          onCompanion={(item, action) => onCompanion(d, item, action)}
        />
      )}
      {d.enabled && d.type === "climate" && (
        <ClimateControls
          device={d}
          entity={e}
          live={live}
          disabled={disabled || !reading.available}
          temperatureUnit={temperatureUnit}
          onCommand={onCommand}
          companions={
            live
              ? companionEntities(d.entityId, registry, entities)
                .filter((item) => !excluded.has(item.entityId))
              : d.climateRole === "independent"
                ? greeDemoCompanions(d.climateDemo?.features)
                : []
          }
          onCompanion={
            onCompanion ? (item, action) => onCompanion(d, item, action) : null
          }
        />
      )}
      {d.enabled && isRoomThermostat(d, e) && (
        <button
          className="text-button"
          disabled={!d.roomId}
          onClick={() => onRoom(d.roomId)}
        >
          Odanın sıcaklığını ayarla
        </button>
      )}
      {d.notes && <p className="small-note">{d.notes}</p>}
    </article>
  );
}
export default function DevicePanel({
  state,
  entities,
  live,
  temperatureUnit,
  disabled,
  onCommand,
  onFavorite,
  onRoom,
  onAdd,
  onDiscover,
  onPair,
  actions,
  registry,
  onCompanion,
  children,
}) {
  const [query, setQuery] = useState(""),
    [room, setRoom] = useState(""),
    [type, setType] = useState(""),
    [favorites, setFavorites] = useState(false);
  const excluded = new Set(state.devices.filter((d) => !d.enabled && d.entityId).map((d) => d.entityId));
  const list = state.devices.filter(
    (d) =>
      (!room || d.roomId === room) &&
      (!type || d.type === type) &&
      (!favorites || d.favorite) &&
      (d.name + " " + d.entityId + " " + DEVICE_TYPES[d.type])
        .toLocaleLowerCase("tr")
        .includes(query.toLocaleLowerCase("tr")),
  );
  return (
    <>
      <header className="feature-heading">
        <div>
          <p className="eyebrow">BÜTÜN CİHAZLARIN BİR ARADA</p>
          <h1>Evinle bağlantıda kal.</h1>
          <p>Prizden sensöre, farklı markalar tek ekranda.</p>
        </div>
        <button className="primary-button" onClick={onDiscover}>
          <PlugZap size={18} />
          Cihazları keşfet
        </button>
      </header>
      {children}
      <div className="device-filter">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Cihazlarda ara"
            placeholder="Cihaz adı veya kimliği…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Odaya göre filtrele"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
        >
          <option value="">Bütün odalar</option>
          {state.rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Cihaz türüne göre filtrele"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Bütün türler</option>
          {Object.entries(DEVICE_TYPES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <button
          className={"secondary-button " + (favorites ? "selected" : "")}
          aria-pressed={favorites}
          onClick={() => setFavorites(!favorites)}
        >
          <Star size={16} />
          Favoriler
        </button>
        <button className="text-button" onClick={onAdd}>
          <Plus size={16} />
          Elle ekle
        </button>
      </div>
      <div className="device-grid">
        {list.map((d) => (
          <div className="editable-card" key={d.id}>
            <DeviceCard
              device={d}
              entities={entities}
              live={live}
              temperatureUnit={temperatureUnit}
              disabled={disabled}
              onCommand={onCommand}
              onFavorite={onFavorite}
              onRoom={onRoom}
              registry={registry}
              excluded={excluded}
              onPair={onPair}
              onCompanion={onCompanion}
            />
            {actions(
              "devices",
              d,
              state.devices.findIndex((x) => x.id === d.id),
            )}
          </div>
        ))}
      </div>
      {!list.length && (
        <div className="feature-panel feature-empty">
          <Radio size={38} />
          <h3>Bu filtreye uygun cihaz yok.</h3>
          <p>
            Filtrelerini değiştir veya Home Assistant’tan cihazları içe aktar.
          </p>
          <button className="primary-button" onClick={onDiscover}>
            Cihazları keşfet
          </button>
        </div>
      )}
    </>
  );
}
