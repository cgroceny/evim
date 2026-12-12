import React, { useMemo, useState } from "react";
import {
  PlugZap,
  Radio,
  Wifi,
  CheckCircle2,
  ArrowRight,
  Search,
  RefreshCw,
  ExternalLink,
  Plus,
  Cloud,
  Zap,
  Lightbulb,
  Wind,
  Droplets,
} from "lucide-react";
import { entityCandidates, DEVICE_TYPES } from "./devices.js";
import { safeHassUrl } from "./core.js";
const CATALOG = [
  [
    "xiaomi_home",
    "Xiaomi Home",
    "Smart Air Purifier Elite ve Humidifier Pro",
    "Xiaomi Home eklentisini HACS üzerinden kurabilirsin. Uygulamadaki bölgeyi ve evi seç. Kontrol Xiaomi bulutuna bağlı olabilir. Home Assistant sunuyorsa temizleyiciyi fan, nemlendiriciyi humidifier varlığıyla eşleştir.",
    "https://github.com/XiaoMi/ha_xiaomi_home#installation",
  ],
  [
    "tplink",
    "TP-Link Smart Home",
    "Tapo lambalar, Kasa ve akıllı prizler",
    "Lambalara Tapo uygulamasında farklı adlar ver. Home Assistant’ta TP-Link Smart Home’u ekle. Her lambayı kendi light varlığıyla eşleştir. Parlaklık, renk ve beyaz tonu seçenekleri modele göre değişir.",
    "https://www.home-assistant.io/integrations/tplink/",
  ],
  [
    "gree",
    "Gree klima",
    "Gree+ uyumlu klimalar · yerel Wi-Fi",
    "Klimayı Gree+ ile ev ağına bağla. Home Assistant’ta Gree Climate entegrasyonunu ekle. Burada klimayı odasına ata. Fan, kanat yönü ve ek ayarlar modele göre değişir. Enerji takibi için ölçüm verisi gerekir.",
    "https://www.home-assistant.io/integrations/gree/",
  ],
  [
    "zha",
    "Zigbee",
    "SONOFF, Aqara ve diğer Zigbee cihazları",
    "Zigbee koordinatörünü ev sunucuna bağla; ZHA üzerinden cihazı eşleştir.",
    "https://www.home-assistant.io/integrations/zha/",
  ],
  [
    "sonoff_trvzb",
    "SONOFF TRVZB vana",
    "Zigbee termostatik radyatör vanası",
    "Zigbee USB alıcı (ör. SONOFF ZBDongle-E) gerekir. Tüm ayarları (çocuk kilidi, açık pencere, vana açılma oranı, harici sensör) için Zigbee2MQTT önerilir. M30×1,5 vanaya doğrudan takılır; Danfoss RA için kutudaki adaptör kullanılır. 3 adet AA pil.",
    "https://www.zigbee2mqtt.io/devices/TRVZB.html",
  ],
  [
    "mqtt",
    "MQTT / Zigbee2MQTT",
    "Yerel ve esnek bağlantılar",
    "Zigbee2MQTT veya MQTT cihazını Home Assistant MQTT entegrasyonuna tanıt.",
    "https://www.home-assistant.io/integrations/mqtt/",
  ],
  [
    "shelly",
    "Shelly",
    "Ölçümlü priz, röle ve sayaçlar",
    "Desteklenen cihazların anahtar, güç ve enerji sensörlerini birlikte keşfet.",
    "https://www.home-assistant.io/integrations/shelly/",
  ],
  [
    "matter",
    "Matter",
    "Uyumlu cihazlar, ortak protokol",
    "Matter destekleyen cihazı Home Assistant’a ekle. Thread cihazlarında uygun sınır yönlendiricisi gerekir.",
    "https://www.home-assistant.io/integrations/matter/",
  ],
  [
    "tuya",
    "Tuya / Smart Life",
    "Farklı üreticilerin cihazları",
    "Home Assistant’ın resmi Tuya bağlantısıyla hesabındaki desteklenen cihazları getir.",
    "https://www.home-assistant.io/integrations/tuya/",
  ],
  [
    "xiaomi_miio",
    "Xiaomi Home (miio)",
    "Home Assistant’ın yerleşik seçeneği",
    "Model kodun rehberde listeleniyorsa yerleşik entegrasyonu deneyebilirsin. Aynı cihazı iki farklı entegrasyondan eklersen birden çok kayıt görebilirsin.",
    "https://www.home-assistant.io/integrations/xiaomi_miio/",
  ],
  [
    "esphome",
    "ESPHome",
    "Kendi sensörünü ve cihazını kur",
    "ESPHome ile hazırlanan uyumlu donanımı Home Assistant’a ekle.",
    "https://www.home-assistant.io/integrations/esphome/",
  ],
];
const searchKey = (value) =>
  value.trim().toLocaleLowerCase("tr").replaceAll("ı", "i");

function PairExisting({ candidate, records, disabled, onPair }) {
  const [recordId, setRecordId] = useState("");
  const record = records.find((item) => item.id === recordId);
  const kind = candidate.domain === "light" ? "lights" : "devices";
  return (
    <div className="import-toolbar" style={{ margin: "0 0 14px" }}>
      <select
        aria-label={candidate.name + " için bekleyen kayıt · " + candidate.id}
        value={record?.id ?? ""}
        disabled={disabled}
        onChange={(e) => setRecordId(e.target.value)}
      >
        <option value="">Bekleyen kaydı seç</option>
        {records.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <button
        className="secondary-button"
        aria-label={candidate.name + " ile eşleştir"}
        disabled={disabled || !record}
        onClick={() => onPair(kind, record, candidate.id)}
      >
        Eşleştir
      </button>
    </div>
  );
}

export function hassLink(url, path) {
  try {
    return safeHassUrl(url, true) + path;
  } catch {
    return null;
  }
}
export function SetupChecklist({
  state,
  connected,
  user,
  navigate,
  onConnect,
  onAccount,
}) {
  const mapped = [...state.devices, ...state.lights].filter(
    (d) => d.entityId,
  ).length;
  const items = [
    {
      title: "Hesabını eşitle",
      text: "Telefon ve bilgisayarda aynı ev.",
      done: !!user,
      icon: Cloud,
      action: onAccount,
    },
    {
      title: "Ev sunucuna bağlan",
      text: "Home Assistant güvenli bağlantısı.",
      done: connected,
      icon: Wifi,
      action: onConnect,
    },
    {
      title: "Cihazlarını keşfet",
      text: "Markaları tek düzende buluştur.",
      done: mapped > 0,
      icon: Radio,
      action: () => navigate("integrations"),
    },
    {
      title: "Enerjini izle",
      text: "Ana sayaç, alt sayaç ve tarife.",
      done: !!state.energy.meter || state.energy.submeters.length > 0,
      icon: Zap,
      action: () => navigate("energy"),
    },
  ];
  return (
    <section className="setup-checklist">
      <div className="panel-heading">
        <div>
          <h2>Evini adım adım tamamla</h2>
          <p>
            {items.filter((i) => i.done).length} / {items.length} adım hazır
          </p>
        </div>
        <PlugZap size={24} />
      </div>
      <div className="setup-grid">
        {items.map((i, index) => (
          <button key={i.title} onClick={i.action}>
            <span className={"setup-step " + (i.done ? "done" : "")}>
              {i.done ? <CheckCircle2 size={22} /> : index + 1}
            </span>
            <strong>{i.title}</strong>
            <small>{i.text}</small>
            <ArrowRight size={17} />
          </button>
        ))}
      </div>
    </section>
  );
}
export default function IntegrationsPage({
  state,
  entities,
  metadata,
  connected,
  busy,
  hassUrl,
  onConnect,
  onRefresh,
  onImport,
  onPair,
  onAdd,
  onEnergy,
}) {
  const [query, setQuery] = useState(""),
    [domain, setDomain] = useState(""),
    [selected, setSelected] = useState([]),
    [roomId, setRoomId] = useState(""),
    [useAreas, setUseAreas] = useState(true),
    [error, setError] = useState("");
  const all = useMemo(
    () => entityCandidates(entities, state, metadata),
    [entities, state, metadata],
  );
  const pending = new Map();
  for (const record of [...state.devices, ...state.lights]) {
    if (record.enabled || record.entityId) continue;
    const type = record.type ?? "light";
    if (!pending.has(type)) pending.set(type, []);
    pending.get(type).push(record);
  }
  const search = searchKey(query);
  const list = all.filter(
    (e) =>
      (!domain || e.domain === domain) &&
      (!search ||
        searchKey(
          [e.name, e.id, e.area, e.manufacturer, e.model].join(" "),
        ).includes(search)),
  );
  const chosen = all.filter(
    (c) => selected.includes(c.id) && !c.bound && !c.disabled,
  );
  const link = hassLink(hassUrl, "/config/integrations");
  return (
    <>
      <header className="feature-heading">
        <div>
          <p className="eyebrow">MARKADAN BAĞIMSIZ BİR EV</p>
          <h1>Her bağlantı burada başlar.</h1>
          <p>Cihaz Home Assistant’a, Home Assistant evim’e bağlanır.</p>
        </div>
        <button className="primary-button" onClick={onConnect}>
          <Wifi size={18} />
          {connected ? "Bağlantıyı yönet" : "Ev sunucuna bağlan"}
        </button>
      </header>
      <section className="integration-flow">
        <span>
          <Radio size={25} />
          Zigbee · Wi-Fi · Matter
        </span>
        <ArrowRight size={20} />
        <span>
          <PlugZap size={25} />
          Home Assistant
        </span>
        <ArrowRight size={20} />
        <span>
          <CheckCircle2 size={25} />
          evim
        </span>
      </section>
      {onPair && pending.size > 0 && (
        <section className="feature-panel pairing-list">
          <div className="panel-heading">
            <div>
              <h2>Eşleştirme bekleyenler</h2>
              <p>Kontroller kapalı. Hazır olduğunda her cihazı kendi Home Assistant varlığına bağla.</p>
            </div>
          </div>
          <ul>
            {[...pending].flatMap(([domain, records]) => records.map((record) => {
              const kind = domain === "light" ? "lights" : "devices";
              const Glyph = { light: Lightbulb, fan: Wind, humidifier: Droplets }[domain] || Radio;
              return (
                <li key={kind + record.id}>
                  <span className="record-icon"><Glyph size={19} /></span>
                  <div>
                    <strong>{record.name}</strong>
                    <small>{domain === "light" ? "Lamba" : DEVICE_TYPES[domain]} · {record.protocol}</small>
                  </div>
                  <button className="secondary-button"
                    aria-label={record.name + " eşleştir"}
                    onClick={() => onPair(kind, record)}>
                    Eşleştir
                  </button>
                </li>
              );
            }))}
          </ul>
        </section>
      )}
      <div className="feature-banner">
        <PlugZap size={22} />
        <div>
          <strong>
            Önce cihazı Home Assistant’a ekle, sonra buraya getir.
          </strong>
          <p>
            Aşağıdaki rehberden markanı bul. İçe aktarmak veya eşleştirmek
            cihaza komut göndermez. Üretici hesabınla giriş istenirse işlemi
            Home Assistant’ta veya üreticinin ekranında tamamla.
          </p>
        </div>
        {link && (
          <a href={link} target="_blank" rel="noreferrer">
            Entegrasyonları aç
            <ExternalLink size={16} />
          </a>
        )}
      </div>
      <section className="feature-panel">
        <div className="panel-heading">
          <div>
            <h2>Bulunan cihazlar</h2>
            <p>
              {connected
                ? all.length +
                  " desteklenen varlık · " +
                  all.filter((c) => c.bound).length +
                  " tanesi evim’de"
                : "Güvenli bağlantı kurulduğunda evindeki cihazlar burada görünür."}
            </p>
          </div>
          <button
            className="secondary-button"
            disabled={!connected || busy}
            onClick={onRefresh}
          >
            <RefreshCw size={16} />
            {busy ? "Taranıyor…" : "Yenile"}
          </button>
        </div>
        {!connected ? (
          <div className="feature-empty">
            <Wifi size={36} />
            <h3>Ev sunucunu bağlamaya hazırız.</h3>
            <p>
              Vercel sitesi için erişilebilir HTTPS Home Assistant adresi
              gerekir. Yerel HTTP adresi doğrudan bağlanamaz.
            </p>
            <button className="primary-button" onClick={onConnect}>
              Bağlantıyı kur
            </button>
            <button className="text-button" onClick={onAdd}>
              Şimdilik elle cihaz ekle
            </button>
          </div>
        ) : (
          <>
            <div className="device-filter">
              <label className="search-box">
                <Search size={17} />
                <input
                  aria-label="Keşfedilen cihazlarda ara"
                  placeholder="Ad, marka, model veya oda ara…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                aria-label="Keşif türü"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              >
                <option value="">Bütün türler</option>
                {Object.entries({ ...DEVICE_TYPES, light: "Lamba" }).map(
                  ([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ),
                )}
              </select>
              <button
                className="text-button"
                onClick={() =>
                  setSelected([
                    ...new Set([
                      ...selected,
                      ...list
                        .slice(0, 300)
                        .filter((e) => !e.bound && !e.disabled)
                        .map((e) => e.id),
                    ]),
                  ])
                }
              >
                Görünenleri seç
              </button>
              <button className="text-button" onClick={() => setSelected([])}>
                Seçimi temizle
              </button>
            </div>
            {metadata.warnings?.length > 0 && (
              <p className="small-note">
                Bazı sunucu kayıtları okunamadı. Cihazlar listelenebilir; oda ve
                üretici bilgisi eksik olabilir.
              </p>
            )}
            {onPair && pending.size > 0 && (
              <p className="small-note">
                Bekleyen bir kaydın varsa kutuyu boş bırak, kaydı seçip
                Eşleştir’e dokun. Kutuyu işaretleyerek yeni kayıt ekleyebilirsin.
              </p>
            )}
            <div className="discovery-list">
              {list.slice(0, 300).map((c) => {
                const locked = c.bound || c.disabled;
                const checked = selected.includes(c.id);
                const options = onPair && !locked && pending.get(c.domain);
                return (
                  <React.Fragment key={c.id}>
                    <label
                      className={c.bound ? "imported" : ""}
                      style={options ? { borderBottom: 0, paddingBottom: 8 } : undefined}
                    >
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={c.bound || (checked && !c.disabled)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, c.id]
                              : selected.filter((id) => id !== c.id),
                          )
                        }
                      />
                      <span>
                        <strong>{c.name}</strong>
                        <small>
                          {c.domain === "light" ? "Lamba" : DEVICE_TYPES[c.domain]}
                          {c.area ? " · " + c.area : ""}
                          {c.manufacturer ? " · " + c.manufacturer : ""}
                          {c.model ? " · " + c.model : ""}
                        </small>
                        <code>{c.id}</code>
                      </span>
                      <span className="status-pill">
                        {c.bound ? "Ekli" : c.disabled ? "Devre dışı" : "Yeni"}
                      </span>
                    </label>
                    {options && (
                      <PairExisting
                        candidate={c}
                        records={options}
                        disabled={busy || checked}
                        onPair={onPair}
                      />
                    )}
                  </React.Fragment>
                );
              })}
              {!list.length && (
                <p className="empty-inline">
                  Bu aramaya uygun cihaz bulunamadı.
                </p>
              )}
            </div>
            {list.length > 300 && (
              <p className="small-note">
                İlk 300 sonuç gösteriliyor. Arama ile listeyi daralt.
              </p>
            )}
            <div className="import-toolbar">
              <label>
                <input
                  type="checkbox"
                  checked={useAreas}
                  onChange={(e) => setUseAreas(e.target.checked)}
                />
                Home Assistant odalarını kullan / oluştur
              </label>
              <select
                aria-label="Keşfedilen cihazların varsayılan odası"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
              >
                <option value="">Odasız cihazlar: atanmamış</option>
                {state.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                className="primary-button"
                disabled={busy || !chosen.length}
                onClick={() => {
                  try {
                    onImport(chosen, { roomId, useAreas });
                    setSelected([]);
                    setError("");
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                <Plus size={17} />
                {chosen.length} cihazı ekle
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </section>
      <section className="feature-panel integration-energy">
        <Zap size={30} />
        <div>
          <h2>Önceliğin enerji mi?</h2>
          <p>
            Enerji ölçen priz veya sayacın kWh ve W sensörlerini seç. Tüketim,
            birim fiyat ve cihaz karşılaştırması hazır.
          </p>
        </div>
        <button className="primary-button" onClick={onEnergy}>
          Enerji merkezini aç
          <ArrowRight size={16} />
        </button>
      </section>
      <div className="panel-heading">
        <div>
          <h2>Bağlantı rehberleri</h2>
          <p>
            Tam modelinin desteklendiğini resmi entegrasyon sayfasından kontrol
            et.
          </p>
        </div>
        <a
          className="text-button"
          href="https://www.home-assistant.io/integrations/"
          target="_blank"
          rel="noreferrer"
        >
          Bütün entegrasyonlar
          <ExternalLink size={16} />
        </a>
      </div>
      <div className="integration-catalog">
        {CATALOG.map(([id, name, subtitle, desc, url]) => (
          <article className="feature-panel" key={id}>
            <span className="integration-monogram">{name.slice(0, 1)}</span>
            <h3>{name}</h3>
            <strong>{subtitle}</strong>
            <p>{desc}</p>
            <a href={url} target="_blank" rel="noreferrer">
              Kurulum rehberi
              <ExternalLink size={15} />
            </a>
          </article>
        ))}
      </div>
    </>
  );
}
