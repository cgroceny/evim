// Local-only test of paired and unpaired layouts. No network or device commands.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { initialState, template, saveRecord } from "../src/model.js";
import { deviceCommand } from "../src/devices.js";
import { lightView, lightCommand } from "../src/lights.js";
import { LightCard } from "../src/components.jsx";
import DevicePanel from "../src/DevicePanel.jsx";
import Editor from "../src/Editor.jsx";
import IntegrationsPage from "../src/IntegrationsPage.jsx";
import "../src/styles.css";
import "../src/crud.css";
import "../src/features.css";
import "../src/dark.css";
import "../src/dark-tweaks.css";

const data = initialState();
data.devices = ["fan","humidifier"].map((type,i)=>({
  ...template("devices"), type, name: i ? "Xiaomi Humidifier Pro" : "Xiaomi Smart Air Purifier Elite",
  enabled:false, sensorClass:"generic",
}));
data.rooms.forEach(r=>r.sensorId="");
data.lights = [1,2,3].map(i=>({...template("lights"),name:"Tapo Lamba "+i,enabled:false}));
data.scenes = [];
const entities = {};
function add(id, state, attributes) {
  entities[id] = {entity_id:id,state,attributes};
}
add("fan.elite","on",{supported_features:57,percentage:35,preset_modes:["auto","sleep"],preset_mode:"auto"});
add("sensor.pm25","8",{friendly_name:"PM2.5",device_class:"pm25",unit_of_measurement:"µg/m³"});
add("humidifier.pro","off",{supported_features:1,available_modes:["auto","sleep"],mode:"sleep",
  min_humidity:30,max_humidity:70,target_humidity_step:5,humidity:50,current_humidity:45});
for (const i of [1,2,3]) add("light.tapo_"+i,"on",{friendly_name:"Tapo "+i,brightness:160,
  supported_color_modes: i===3 ? ["onoff"] : ["color_temp","hs"],max_color_temp_kelvin:9000});
const registry = ["fan.elite","sensor.pm25"].map(entity_id=>({entity_id,device_id:"test"}));
function Fixture(){
  const [state,setState] = useState(data), [edit,setEdit] = useState(null);
  const [page,setPage] = useState("list"), [message,setMessage] = useState("");
  const pair=(kind,record,entityId="")=>setEdit({kind,record:{...record,entityId}});
  const report=fn=>{try {setMessage(JSON.stringify(fn()));}catch(e){setMessage(e.message);}};
  return <main style={{padding:14,maxWidth:1024,margin:"auto"}}>
    <div className="button-row">
      <button onClick={()=>setPage("list")}>Keşif</button>
      <button onClick={()=>setPage("cards")}>Kartlar</button>
      <button onClick={()=>document.documentElement.dataset.scheme="dark"}>Koyu</button>
    </div>
    <p role="status" style={{overflowWrap:"anywhere"}}>{message || "Yerel test"}</p>
    {page==="list" ? <IntegrationsPage state={state} connected metadata={{entities:registry}}
      entities={entities} onPair={pair} hassUrl="https://example.invalid" /> : <>
      <DevicePanel state={state} live registry={registry} entities={entities} onPair={pair}
        actions={()=>null} onDiscover={()=>setPage("list")} onCompanion={()=>{}}
        onCommand={(d,a)=>report(()=>deviceCommand(d,a,entities[d.entityId]))} />
      <div className="light-grid">{state.lights.map(l=><LightCard key={l.id}
        light={lightView(l,entities[l.entityId],true)} onPair={()=>pair("lights",l)}
        onChange={(id,patch)=>report(()=>lightCommand(l,{targetId:id,patch},entities[l.entityId]))} />)}</div>
    </>}
    {edit && <Editor {...edit} pairing state={state} entities={entities} onClose={()=>setEdit(null)}
      onSave={record=>{setState(saveRecord(state,edit.kind,record));setEdit(null);setPage("cards");}} />}
  </main>;
}
createRoot(document.getElementById("root")).render(<Fixture />);
