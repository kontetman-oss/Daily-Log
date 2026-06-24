// ─── Constants ────────────────────────────────────────────────────────────────
const STORAGE_KEY = "energy-log-entries-v2";
const ENERGY_LABELS = ["Dead","Exhausted","Very Low","Low","Below Avg","Okay","Decent","Good","Great","Very High","Peak"];
const STRESS_LABELS = ["Zero","Barely","Very Low","Low","Mild","Moderate","Notable","High","Very High","Intense","Wired"];
const SLEEP_LABELS  = ["Terrible","Very Bad","Bad","Poor","Below Avg","Okay","Decent","Good","Great","Excellent","Perfect"];
const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// ─── State ────────────────────────────────────────────────────────────────────
let state = {
  view: "log",           // "log" | "calendar" | "graph"
  entries: [],
  editingDate: null,
  calSelectedDate: null,
  graphSelectedDate: null,
  activeLines: { energy: true, stress: true, sleep: true },
  calMonth: { year: new Date().getFullYear(), month: new Date().getMonth() },
};

function today() { return new Date().toISOString().slice(0, 10); }

function getEntries() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}
function upsertEntry(entry) {
  const entries = getEntries().filter(e => e.date !== entry.date).concat(entry);
  saveEntries(entries);
  state.entries = entries;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function calcDuration(bedtime, wakeTime) {
  if (!bedtime || !wakeTime) return "—";
  const [bh, bm] = bedtime.split(":").map(Number);
  const [wh, wm] = wakeTime.split(":").map(Number);
  let mins = (wh * 60 + wm) - (bh * 60 + bm);
  if (mins < 0) mins += 24 * 60;
  return `${Math.floor(mins/60)}h${mins%60 > 0 ? `${mins%60}m` : ""}`;
}
function getDayEmoji(entry) {
  if (!entry) return null;
  const avg = ((entry.energy ?? 5) + (10 - (entry.stress ?? 5)) + (entry.sleepQuality ?? 5)) / 3;
  if (avg >= 7.5) return "🌟";
  if (avg >= 5.5) return "🙂";
  if (avg >= 3.5) return "😮‍💨";
  return "💀";
}
function fmtDate(dateStr) {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("id-ID", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
}

// ─── HTML helpers ─────────────────────────────────────────────────────────────
const h = (tag, attrs={}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v);
  }
  for (const child of children.flat()) {
    if (child == null) continue;
    el.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return el;
};
const div  = (a,...c) => h("div",a,...c);
const span = (a,...c) => h("span",a,...c);
const btn  = (a,...c) => h("button",{type:"button",...a},...c);

// ─── Components ───────────────────────────────────────────────────────────────
function Slider({ label, value, onChange, labels, color, id }) {
  const valLabel = span({ style:{ fontSize:13, fontWeight:700, color } }, `${value} — ${labels[value]}`);
  const tick = span({ style:{ fontSize:13, color:"#9ca3af" } }, label);
  const header = div({ style:{ display:"flex", justifyContent:"space-between", marginBottom:"8px" } }, tick, valLabel);

  const input = h("input", { type:"range", min:0, max:10, value, id,
    style:{ width:"100%", accentColor:color, cursor:"pointer", height:"4px" },
    onInput: e => { onChange(+e.target.value); valLabel.textContent = `${e.target.value} — ${labels[+e.target.value]}`; }
  });

  const ticks = div({ style:{ display:"flex", justifyContent:"space-between", marginTop:"5px" } },
    ...[0,2,4,6,8,10].map(v => span({ style:{ fontSize:10, color: v===value ? color : "#374151" } }, String(v)))
  );

  return div({ style:{ marginBottom:"22px" } }, header, input, ticks);
}

function SleepBlock({ bedtime, wakeTime, sleepQuality, onChange }) {
  const durEl = span({ style:{ fontSize:15, fontWeight:700, color:"#38bdf8", textAlign:"center" } }, calcDuration(bedtime, wakeTime));
  const timeStyle = { width:"100%", background:"#0f0f1a", border:"1px solid #2d2d3a", borderRadius:"8px", color:"#38bdf8", fontFamily:"Inter,sans-serif", fontSize:"16px", fontWeight:"700", padding:"8px 10px", outline:"none", colorScheme:"dark" };

  const bedEl = h("input",{ type:"time", value:bedtime, style:timeStyle,
    onInput: e => { onChange("bedtime", e.target.value); durEl.textContent = calcDuration(e.target.value, wakeEl.value); }
  });
  const wakeEl = h("input",{ type:"time", value:wakeTime, style:timeStyle,
    onInput: e => { onChange("wakeTime", e.target.value); durEl.textContent = calcDuration(bedEl.value, e.target.value); }
  });

  const sqSlider = Slider({ label:"Sleep quality", value:sleepQuality, onChange: v => onChange("sleepQuality", v), labels:SLEEP_LABELS, color:"#38bdf8", id:"sq" });

  return div({ style:{ background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"12px", padding:"16px", marginBottom:"22px" } },
    div({ style:{ fontSize:13, color:"#9ca3af", fontWeight:600, marginBottom:"14px" } }, "🌙 Sleep"),
    div({ style:{ display:"flex", gap:"12px", marginBottom:"16px" } },
      div({ style:{ flex:1 } }, div({ style:{ fontSize:11, color:"#6b7280", marginBottom:"6px" } }, "Tidur"), bedEl),
      div({ style:{ flex:1 } }, div({ style:{ fontSize:11, color:"#6b7280", marginBottom:"6px" } }, "Bangun"), wakeEl),
      div({ style:{ display:"flex", flexDirection:"column", justifyContent:"flex-end", paddingBottom:"8px" } },
        div({ style:{ fontSize:11, color:"#6b7280", textAlign:"center" } }, "Durasi"),
        durEl
      )
    ),
    sqSlider
  );
}

function LogForm({ targetDate, initialData, onSave, onCancel, isRetro }) {
  let vals = {
    energy: initialData?.energy ?? 5,
    stress: initialData?.stress ?? 5,
    sleepQuality: initialData?.sleepQuality ?? 5,
    bedtime: initialData?.bedtime ?? "23:00",
    wakeTime: initialData?.wakeTime ?? "06:00",
    note: initialData?.note ?? "",
  };

  const summaryEls = {};
  const updateSummary = (key, v) => { if (summaryEls[key]) summaryEls[key].textContent = v; };

  const sleep = SleepBlock({ ...vals, onChange:(k,v) => { vals[k]=v; if(k==="sleepQuality") updateSummary("sleepQuality",v); } });
  const energySlider = Slider({ label:"Energy level", value:vals.energy, onChange:v=>{ vals.energy=v; updateSummary("energy",v); }, labels:ENERGY_LABELS, color:"#a78bfa", id:"energy" });
  const stressSlider = Slider({ label:"Stress / cortisol", value:vals.stress, onChange:v=>{ vals.stress=v; updateSummary("stress",v); }, labels:STRESS_LABELS, color:"#f87171", id:"stress" });

  const noteEl = h("textarea", {
    placeholder:"Hari ini gimana? Kejadian apa yang berasa paling berat atau paling bikin senang...",
    style:{ width:"100%", background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"10px", color:"#d1d5db", fontFamily:"Inter,sans-serif", fontSize:"13px", lineHeight:"1.6", padding:"12px", resize:"vertical", minHeight:"90px", outline:"none" },
    onInput: e => { vals.note = e.target.value; }
  }, vals.note);

  const summaryRow = div({ style:{ display:"flex", gap:"8px", marginBottom:"20px" } },
    ...["energy","stress","sleepQuality"].map((key, i) => {
      const colors = ["#a78bfa","#f87171","#38bdf8"];
      const lbls   = ["Energy","Stress","Sleep Q"];
      const numEl  = span({ style:{ fontSize:22, fontWeight:700, color:colors[i], fontFamily:"Inter,sans-serif" } }, String(vals[key]));
      summaryEls[key] = numEl;
      return div({ style:{ flex:1, background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"10px", padding:"10px 0", textAlign:"center" } },
        div({ style:{ fontSize:10, color:"#6b7280" } }, lbls[i]), numEl
      );
    })
  );

  const saveBtn = btn({ style:{ width:"100%", padding:"14px 0", background:"#4f46e5", border:"none", borderRadius:"10px", color:"#fff", fontFamily:"Inter,sans-serif", fontSize:"14px", fontWeight:"600", cursor:"pointer" },
    onClick: () => {
      onSave({ date:targetDate, ...vals, savedAt:new Date().toISOString() });
      saveBtn.textContent = "Saved ✓";
      saveBtn.style.background = "#16a34a";
      setTimeout(()=>{ saveBtn.textContent = initialData?"Update":isRetro?"Save retro log":"Save tonight's log"; saveBtn.style.background="#4f46e5"; }, 2000);
    }
  }, initialData?"Update":isRetro?"Save retro log":"Save tonight's log");

  const wrap = div({});
  if (isRetro) {
    const retroBanner = div({ style:{ background:"#1a1a2e", border:"1px solid #4f46e5", borderRadius:"10px", padding:"10px 14px", marginBottom:"20px", display:"flex", alignItems:"center", justifyContent:"space-between" } },
      div({},
        div({ style:{ fontSize:11, color:"#818cf8", fontWeight:600 } }, "Retro log"),
        div({ style:{ fontSize:12, color:"#d1d5db" } }, fmtDate(targetDate))
      ),
      onCancel ? btn({ style:{ background:"none", border:"none", color:"#6b7280", cursor:"pointer", fontSize:"18px", padding:"4px" }, onClick:onCancel }, "×") : null
    );
    wrap.append(retroBanner);
  }
  wrap.append(sleep, energySlider, stressSlider,
    div({ style:{ marginBottom:"20px" } },
      div({ style:{ fontSize:13, color:"#9ca3af", marginBottom:"8px" } }, "Notes (optional)"),
      noteEl
    ),
    summaryRow,
    saveBtn
  );
  return wrap;
}

function EntryDetail({ entry, onClose, onEdit }) {
  const dur = calcDuration(entry.bedtime, entry.wakeTime);
  const items = [
    { label:"Energy", value:entry.energy, color:"#a78bfa", sub:ENERGY_LABELS[entry.energy] },
    { label:"Stress",  value:entry.stress,  color:"#f87171", sub:STRESS_LABELS[entry.stress] },
    { label:"Sleep Q", value:entry.sleepQuality, color:"#38bdf8", sub:SLEEP_LABELS[entry.sleepQuality] },
    dur!=="—" ? { label:"Duration", value:dur, color:"#38bdf8", sub:`${entry.bedtime} → ${entry.wakeTime}`, isStr:true } : null,
  ].filter(Boolean);

  return div({ style:{ background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"12px", padding:"20px", marginTop:"10px", position:"relative" } },
    btn({ style:{ position:"absolute", top:"12px", right:"12px", background:"none", border:"none", color:"#6b7280", cursor:"pointer", fontSize:"18px", padding:"4px" }, onClick:onClose }, "×"),
    div({ style:{ fontSize:12, color:"#6b7280", marginBottom:"12px" } }, fmtDate(entry.date)),
    div({ style:{ display:"flex", gap:"8px", marginBottom:"14px", flexWrap:"wrap" } },
      ...items.map(item =>
        div({ style:{ background:"#0f0f1a", borderRadius:"8px", padding:"8px 12px", minWidth:"60px" } },
          div({ style:{ fontSize:10, color:"#6b7280", marginBottom:"2px" } }, item.label),
          div({ style:{ fontSize:item.isStr?"15px":"20px", fontWeight:700, color:item.color } }, String(item.value)),
          div({ style:{ fontSize:10, color:"#6b7280" } }, item.sub)
        )
      )
    ),
    entry.note
      ? div({ style:{ fontSize:13, color:"#d1d5db", lineHeight:"1.6", background:"#0f0f1a", borderRadius:"8px", padding:"12px", marginBottom:"12px" } }, entry.note)
      : div({ style:{ fontSize:12, color:"#374151", fontStyle:"italic", marginBottom:"12px" } }, "No notes for this day."),
    onEdit ? btn({ style:{ width:"100%", padding:"10px 0", background:"transparent", border:"1px solid #2d2d3a", borderRadius:"8px", color:"#9ca3af", fontFamily:"Inter,sans-serif", fontSize:"13px", cursor:"pointer" }, onClick:()=>onEdit(entry.date) }, "Edit this entry") : null
  );
}

function CalendarView({ entries, onSelectDate, selectedDate, calMonth, onMonthChange }) {
  const { year, month } = calMonth;
  const entryMap = {};
  entries.forEach(e => { entryMap[e.date] = e; });
  const now = new Date();
  const todayStr = today();
  const isCurrentMonth = year===now.getFullYear() && month===now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();

  const grid = div({ style:{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:"3px" } });

  for (let i=0; i<firstDay; i++) grid.append(div({}));
  for (let d=1; d<=daysInMonth; d++) {
    const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const entry = entryMap[dateStr];
    const emoji = getDayEmoji(entry);
    const isToday = dateStr===todayStr;
    const isFuture = dateStr>todayStr;
    const isSel = dateStr===selectedDate;

    const cell = div({
      style:{
        aspectRatio:"1", borderRadius:"8px",
        background: isSel?"#2d2657":isToday?"#1e1b2e":"transparent",
        border: isSel?"1.5px solid #a78bfa":isToday?"1.5px solid #4f46e5":"1.5px solid transparent",
        display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
        cursor: isFuture?"default":"pointer", opacity: isFuture?"0.2":"1",
      },
      onClick: isFuture ? null : ()=>onSelectDate(dateStr)
    });

    if (emoji) {
      cell.append(
        span({ style:{ fontSize:"14px", lineHeight:"1" } }, emoji),
        span({ style:{ fontSize:"9px", color:isSel?"#c4b5fd":isToday?"#a78bfa":"#6b7280", marginTop:"2px" } }, String(d))
      );
    } else {
      cell.append(span({ style:{ fontSize:"12px", color:isSel?"#c4b5fd":isToday?"#a78bfa":"#6b7280", fontWeight:isToday||isSel?"700":"400" } }, String(d)));
    }
    grid.append(cell);
  }

  const legend = div({ style:{ display:"flex", gap:"12px", marginTop:"14px", justifyContent:"center" } },
    ...[ ["🌟","Great"],["🙂","Okay"],["😮‍💨","Low"],["💀","Rough"] ].map(([e,l]) =>
      div({ style:{ display:"flex", alignItems:"center", gap:"4px" } },
        span({ style:{ fontSize:"12px" } }, e),
        span({ style:{ fontSize:"10px", color:"#6b7280" } }, l)
      )
    )
  );

  return div({ style:{ background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"12px", padding:"16px", marginBottom:"10px" } },
    // Month nav
    div({ style:{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"14px" } },
      btn({ style:{ background:"none", border:"none", color:"#9ca3af", fontSize:"20px", cursor:"pointer", padding:"0 8px", lineHeight:"1" }, onClick:()=>onMonthChange(-1) }, "‹"),
      div({ style:{ fontSize:14, fontWeight:700, color:"#f9fafb" } }, `${MONTHS[month]} ${year}`),
      btn({ style:{ background:"none", border:"none", color:isCurrentMonth?"#2d2d3a":"#9ca3af", fontSize:"20px", cursor:isCurrentMonth?"default":"pointer", padding:"0 8px", lineHeight:"1" }, onClick:isCurrentMonth?null:()=>onMonthChange(1) }, "›")
    ),
    // Day headers
    div({ style:{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", marginBottom:"4px" } },
      ...DAYS.map(d => div({ style:{ textAlign:"center", fontSize:"10px", color:"#4b5563", paddingBottom:"4px" } }, d))
    ),
    grid,
    legend
  );
}

function GraphView({ entries, selectedDate, onSelectEntry, activeLines }) {
  const gH=140, gW=290, pX=18, pY=8;
  const toY = v => pY + ((10-v)/10)*(gH-pY*2);
  const recent = [...entries].sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("width","100%");
  svg.setAttribute("viewBox",`0 0 ${gW} ${gH+20}`);
  svg.style.overflow = "visible";

  const ns = "http://www.w3.org/2000/svg";
  const el = (tag, attrs={}) => {
    const e = document.createElementNS(ns,tag);
    for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    return e;
  };

  [0,2,4,6,8,10].forEach(v => {
    const y = toY(v);
    const line = el("line",{ x1:pX, x2:gW-pX, y1:y, y2:y, stroke:"#1f1f2e", "stroke-width":1 });
    const txt = el("text",{ x:0, y:y+3, "font-size":7, fill:"#374151", "font-family":"Inter,sans-serif" });
    txt.textContent = v;
    svg.append(line, txt);
  });

  if (recent.length < 2) {
    const msg = el("text",{ x:gW/2, y:gH/2, "text-anchor":"middle", "font-size":12, fill:"#4b5563", "font-family":"Inter,sans-serif" });
    msg.textContent = "Log a few days to see your trend";
    svg.append(msg);
  } else {
    const pts = recent.map((e,i) => ({
      x: pX+(i/Math.max(recent.length-1,1))*(gW-pX*2),
      yE: toY(e.energy??5), yS: toY(e.stress??5), ySl: toY(e.sleepQuality??5),
      entry: e,
    }));

    const linesCfg = [
      { key:"yE",  color:"#a78bfa", show:activeLines.energy },
      { key:"yS",  color:"#f87171", show:activeLines.stress },
      { key:"ySl", color:"#38bdf8", show:activeLines.sleep },
    ];

    linesCfg.filter(l=>l.show).forEach(l => {
      const d = pts.map((p,i)=>`${i===0?"M":"L"} ${p.x} ${p[l.key]}`).join(" ");
      const path = el("path",{ d, stroke:l.color, "stroke-width":2, fill:"none", "stroke-linejoin":"round" });
      svg.append(path);
    });

    pts.forEach((p,i) => {
      linesCfg.filter(l=>l.show).forEach(l => {
        const isSel = selectedDate===p.entry.date;
        const c = el("circle",{ cx:p.x, cy:p[l.key], r:isSel?6:4, fill:isSel?l.color:"#1e1b2e", stroke:l.color, "stroke-width":2, style:"cursor:pointer" });
        c.addEventListener("click",()=>onSelectEntry(p.entry.date));
        svg.append(c);
      });
      if (i===0||i===recent.length-1||i%Math.max(1,Math.floor(recent.length/4))===0) {
        const t = el("text",{ x:p.x, y:gH+16, "text-anchor":"middle", "font-size":8, fill:"#4b5563", "font-family":"Inter,sans-serif" });
        t.textContent = p.entry.date.slice(5);
        svg.append(t);
      }
    });
  }
  return svg;
}

// ─── Main render ──────────────────────────────────────────────────────────────
function render() {
  const root = document.getElementById("root");
  root.innerHTML = "";
  const entries = state.entries;
  const todayStr = today();
  const todayEntry = entries.find(e=>e.date===todayStr);
  const now = new Date();

  const wrap = div({ style:{ background:"#0f0f1a", minHeight:"100vh", color:"#f9fafb", fontFamily:"Inter,sans-serif", maxWidth:"380px", margin:"0 auto", padding:"24px 20px 72px" } });

  // Header
  wrap.append(
    div({ style:{ marginBottom:"24px" } },
      div({ style:{ fontSize:11, color:"#6b7280", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:"4px" } },
        now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"})
      ),
      h("h1",{ style:{ fontSize:"22px", fontWeight:"700", margin:"0", color:"#f9fafb", letterSpacing:"-0.02em" } }, "Daily Log")
    )
  );

  // Tabs
  const tabBar = div({ style:{ display:"flex", background:"#16162a", borderRadius:"10px", padding:"3px", marginBottom:"24px", gap:"3px" } });
  [["log","Tonight"],["calendar","Calendar"],["graph","Trend"]].forEach(([v,label])=>{
    const active = state.view===v;
    const t = btn({
      style:{ flex:"1", padding:"8px 0", borderRadius:"8px", border:"none", cursor:"pointer", fontFamily:"Inter,sans-serif", fontSize:"12px", fontWeight:"600",
        background:active?"#1e1b2e":"transparent", color:active?"#a78bfa":"#6b7280" },
      onClick:()=>{ state.view=v; state.editingDate=null; state.calSelectedDate=null; state.graphSelectedDate=null; render(); }
    }, label);
    tabBar.append(t);
  });
  wrap.append(tabBar);

  // ── Tonight ──
  if (state.view==="log") {
    if (state.editingDate && state.editingDate!==todayStr) {
      const form = LogForm({
        targetDate: state.editingDate,
        initialData: entries.find(e=>e.date===state.editingDate),
        onSave: entry => { upsertEntry(entry); },
        onCancel: ()=>{ state.editingDate=null; render(); },
        isRetro: true,
      });
      wrap.append(form);
    } else {
      if (todayEntry) {
        wrap.append(div({ style:{ background:"#1a1a2e", border:"1px solid #2d2d3a", borderRadius:"10px", padding:"10px 14px", marginBottom:"20px", display:"flex", alignItems:"center", gap:"10px" } },
          span({},  "✓"),
          div({},
            div({ style:{ fontSize:12, color:"#a78bfa", fontWeight:600 } }, "Already logged today"),
            div({ style:{ fontSize:11, color:"#6b7280" } }, "Tap save again to update")
          )
        ));
      }
      wrap.append(LogForm({ targetDate:todayStr, initialData:todayEntry, onSave:entry=>{ upsertEntry(entry); }, isRetro:false }));
    }
  }

  // ── Calendar ──
  if (state.view==="calendar") {
    const cal = CalendarView({
      entries,
      selectedDate: state.calSelectedDate,
      calMonth: state.calMonth,
      onSelectDate: date => { state.calSelectedDate = date===state.calSelectedDate?null:date; render(); },
      onMonthChange: dir => {
        let { year, month } = state.calMonth;
        month += dir;
        if (month < 0) { month=11; year--; }
        if (month > 11) { month=0; year++; }
        state.calMonth = { year, month };
        render();
      }
    });
    wrap.append(cal);

    if (state.calSelectedDate) {
      const selEntry = entries.find(e=>e.date===state.calSelectedDate);
      if (selEntry) {
        wrap.append(EntryDetail({ entry:selEntry, onClose:()=>{ state.calSelectedDate=null; render(); }, onEdit:date=>{ state.editingDate=date; state.calSelectedDate=null; state.view="log"; render(); } }));
      } else {
        wrap.append(div({ style:{ background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"12px", padding:"20px", marginTop:"10px" } },
          div({ style:{ fontSize:12, color:"#6b7280", marginBottom:"6px" } }, fmtDate(state.calSelectedDate)),
          div({ style:{ fontSize:13, color:"#4b5563", fontStyle:"italic", marginBottom:"16px" } }, "Belum ada log untuk hari ini."),
          btn({ style:{ width:"100%", padding:"12px 0", background:"#4f46e5", border:"none", borderRadius:"10px", color:"#fff", fontFamily:"Inter,sans-serif", fontSize:"13px", fontWeight:"600", cursor:"pointer" },
            onClick:()=>{ state.editingDate=state.calSelectedDate; state.calSelectedDate=null; state.view="log"; render(); }
          }, "Log hari ini")
        ));
      }
    }
  }

  // ── Trend ──
  if (state.view==="graph") {
    // Toggle buttons
    const toggleRow = div({ style:{ display:"flex", gap:"8px", marginBottom:"12px" } });
    [{key:"energy",color:"#a78bfa",label:"Energy"},{key:"stress",color:"#f87171",label:"Stress"},{key:"sleep",color:"#38bdf8",label:"Sleep"}].forEach(({key,color,label})=>{
      const on = state.activeLines[key];
      const b = btn({
        style:{ flex:1, padding:"7px 0", borderRadius:"8px", border:`1.5px solid ${on?color:"#2d2d3a"}`, background:on?color+"18":"transparent", color:on?color:"#4b5563", fontFamily:"Inter,sans-serif", fontSize:"12px", fontWeight:"600", cursor:"pointer" },
        onClick:()=>{ state.activeLines[key]=!state.activeLines[key]; render(); }
      }, label);
      toggleRow.append(b);
    });
    wrap.append(toggleRow);

    const graphBox = div({ style:{ background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"12px", padding:"16px", marginBottom:"10px" } },
      div({ style:{ fontSize:12, color:"#6b7280", marginBottom:"14px" } }, `Last ${Math.min(entries.length,14)} days · Tap a dot for details`),
      GraphView({ entries, selectedDate:state.graphSelectedDate, activeLines:state.activeLines,
        onSelectEntry: date=>{ state.graphSelectedDate=date===state.graphSelectedDate?null:date; render(); }
      })
    );
    wrap.append(graphBox);

    if (entries.length > 0) {
      const statsRow = div({ style:{ display:"flex", gap:"8px", marginBottom:"10px" } });
      [
        { label:"Avg energy", val:(entries.reduce((s,e)=>s+(e.energy??0),0)/entries.length).toFixed(1), color:"#a78bfa" },
        { label:"Avg stress",  val:(entries.reduce((s,e)=>s+(e.stress??0),0)/entries.length).toFixed(1),  color:"#f87171" },
        { label:"Avg sleep",   val:(entries.reduce((s,e)=>s+(e.sleepQuality??0),0)/entries.length).toFixed(1),   color:"#38bdf8" },
        { label:"Days logged", val:entries.length, color:"#f9fafb" },
      ].forEach(item=>{
        statsRow.append(div({ style:{ flex:1, background:"#16162a", border:"1px solid #2d2d3a", borderRadius:"10px", padding:"10px 6px", textAlign:"center" } },
          div({ style:{ fontSize:9, color:"#6b7280", marginBottom:"3px" } }, item.label),
          div({ style:{ fontSize:16, fontWeight:700, color:item.color } }, String(item.val))
        ));
      });
      wrap.append(statsRow);
    }

    if (state.graphSelectedDate) {
      const selEntry = entries.find(e=>e.date===state.graphSelectedDate);
      if (selEntry) {
        wrap.append(EntryDetail({ entry:selEntry, onClose:()=>{ state.graphSelectedDate=null; render(); }, onEdit:date=>{ state.editingDate=date; state.graphSelectedDate=null; state.view="log"; render(); } }));
      }
    }
  }

  root.append(wrap);
}

// ─── Init ─────────────────────────────────────────────────────────────────────
state.entries = getEntries();
render();
