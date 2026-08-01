"use client";

import {
  Archive, ArchiveRestore, Bell, Bold, Check, CheckSquare, ChevronDown,
  Code, Columns3, Command, Download, File, FileText, Grid2X2, Highlighter,
  Image as ImageIcon, Import, Italic, LayoutList, Link, List, ListOrdered, Menu,
  Moon, MoreHorizontal, PackageOpen, Palette, PanelLeftClose, PanelLeftOpen, Paperclip,
  PenLine, Pin, PinOff, Plus, Quote, Redo2, RotateCcw, Search, Settings, ShieldCheck,
  Sparkles, Strikethrough, Sun, Tag, Trash2, Underline, Undo2, Upload, X,
  MonitorDown, Smartphone,
} from "lucide-react";
import {
  type ChangeEvent, type DragEvent, type FormEvent,
  useCallback, useEffect, useMemo, useRef, useState,
} from "react";
import { notesDb } from "./db";
import { exportBackup, exportNotes, readFileAsDataUrl, readFileAsText } from "./files";
import type {
  ChecklistItem, LocalAttachment, MasterNotesBackup, NoteColor, NoteRecord,
  NoteType, SortMode, ThemePreference, ViewMode,
} from "./types";

type Route = "notes" | "pinned" | "reminders" | "archive" | "trash" | `label:${string}`;
type Toast = { message: string; undo?: () => void };
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type ImportMode = "merge" | "add" | "replace";

const COLORS: NoteColor[] = ["default","red","orange","yellow","green","blue","purple","pink","gray"];
const DEFAULT_LABELS = ["Work","Personal","Study","Ideas","Projects"];
const EMPTY_NOTE = (): NoteRecord => {
  const now=Date.now();
  return {id:crypto.randomUUID(),title:"",content:"",plainText:"",type:"text",color:"default",pinned:false,archived:false,labels:[],checklist:[],attachments:[],createdAt:now,updatedAt:now,order:now,history:[]};
};
const templates:{name:string;type:NoteType;title:string;content:string;checklist:string[]}[] = [
  {name:"Blank Note",type:"text",title:"",content:"",checklist:[]},
  {name:"To-Do List",type:"checklist",title:"To-Do List",content:"",checklist:["First task","Second task"]},
  {name:"Shopping List",type:"checklist",title:"Shopping List",content:"",checklist:["Item one","Item two"]},
  {name:"Meeting Notes",type:"text",title:"Meeting Notes",content:"<h2>Agenda</h2><p></p><h2>Decisions</h2><p></p><h2>Action items</h2>",checklist:[]},
  {name:"Project Plan",type:"mixed",title:"Project Plan",content:"<h2>Goal</h2><p></p><h2>Milestones</h2>",checklist:["Define scope","Create timeline"]},
  {name:"Study Notes",type:"text",title:"Study Notes",content:"<h2>Topic</h2><p></p><h2>Key ideas</h2><p></p><h2>Summary</h2>",checklist:[]},
  {name:"Daily Journal",type:"text",title:"Daily Journal",content:"<h2>Today</h2><p></p><h2>Grateful for</h2><p></p>",checklist:[]},
];

function stripHtml(html:string){
  if(typeof document==="undefined")return html.replace(/<[^>]*>/g," ");
  const node=document.createElement("div");node.innerHTML=html;return (node.textContent||"").trim();
}
function sanitizeHtml(html:string){
  const parser=new DOMParser(),doc=parser.parseFromString(html,"text/html");
  doc.querySelectorAll("script,style,iframe,object,embed").forEach(node=>node.remove());
  doc.body.querySelectorAll("*").forEach(node=>[...node.attributes].forEach(attribute=>{
    if(attribute.name.startsWith("on")||attribute.value.toLowerCase().startsWith("javascript:"))node.removeAttribute(attribute.name);
  }));
  return doc.body.innerHTML;
}
function dateLabel(timestamp:number){
  const value=new Date(timestamp),today=new Date();
  return value.toDateString()===today.toDateString()?value.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):value.toLocaleDateString([],{month:"short",day:"numeric"});
}
function sizeLabel(bytes:number){
  if(bytes<1024)return `${bytes} B`; if(bytes<1024**2)return `${(bytes/1024).toFixed(1)} KB`; return `${(bytes/1024**2).toFixed(1)} MB`;
}

export function MasterNotes(){
  const [notes,setNotes]=useState<NoteRecord[]>([]);
  const [labels,setLabels]=useState<string[]>(DEFAULT_LABELS);
  const [route,setRoute]=useState<Route>("notes");
  const [query,setQuery]=useState("");
  const [view,setView]=useState<ViewMode>("grid");
  const [sort,setSort]=useState<SortMode>("updated");
  const [theme,setTheme]=useState<ThemePreference>("system");
  const [sidebar,setSidebar]=useState(true);
  const [mobileNav,setMobileNav]=useState(false);
  const [editor,setEditor]=useState<NoteRecord|null>(null);
  const [saveStatus,setSaveStatus]=useState<"saving"|"saved"|"error">("saved");
  const [selected,setSelected]=useState<string[]>([]);
  const [typeFilter,setTypeFilter]=useState<"all"|NoteType>("all");
  const [colorFilter,setColorFilter]=useState<"all"|NoteColor>("all");
  const [dateFilter,setDateFilter]=useState<"all"|"today"|"week"|"month">("all");
  const [commandOpen,setCommandOpen]=useState(false);
  const [commandQuery,setCommandQuery]=useState("");
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [templatesOpen,setTemplatesOpen]=useState(false);
  const [importOpen,setImportOpen]=useState(false);
  const [importMode,setImportMode]=useState<ImportMode>("merge");
  const [historyOpen,setHistoryOpen]=useState(false);
  const [toast,setToast]=useState<Toast|null>(null);
  const [dbError,setDbError]=useState("");
  const [loaded,setLoaded]=useState(false);
  const [newLabel,setNewLabel]=useState("");
  const [installPrompt,setInstallPrompt]=useState<InstallEvent|null>(null);
  const [installOpen,setInstallOpen]=useState(false);
  const [installTarget,setInstallTarget]=useState<"desktop"|"mobile">("desktop");
  const [online,setOnline]=useState(()=>typeof navigator==="undefined"||navigator.onLine!==false);
  const editorRef=useRef<HTMLDivElement>(null);
  const dragId=useRef<string>("");
  const importRef=useRef<HTMLInputElement>(null);

  const notify=useCallback((message:string,undo?:()=>void)=>{
    setToast({message,undo});window.setTimeout(()=>setToast(null),5500);
  },[]);
  const handleDbError=useCallback((error:unknown)=>{
    const message=error instanceof Error?error.message:"Unable to save locally.";
    setDbError(message);setSaveStatus("error");
  },[]);

  useEffect(()=>{
    let active=true;
    Promise.all([
      notesDb.all(),notesDb.setting("labels",DEFAULT_LABELS),notesDb.setting<ViewMode>("view","grid"),
      notesDb.setting<SortMode>("sort","updated"),notesDb.setting<ThemePreference>("theme","system"),
      notesDb.setting("sidebar",true),
    ]).then(([storedNotes,storedLabels,storedView,storedSort,storedTheme,storedSidebar])=>{
      if(!active)return;
      setNotes(storedNotes);setLabels(storedLabels);setView(storedView);setSort(storedSort);setTheme(storedTheme);setSidebar(storedSidebar);setLoaded(true);
    }).catch(error=>{if(active){handleDbError(error);setLoaded(true)}});
    const updateOnline=()=>setOnline(navigator.onLine);
    const beforeInstall=(event:Event)=>{event.preventDefault();setInstallPrompt(event as InstallEvent)};
    addEventListener("online",updateOnline);addEventListener("offline",updateOnline);addEventListener("beforeinstallprompt",beforeInstall);
    if("serviceWorker" in navigator){
      if(process.env.NODE_ENV==="production")navigator.serviceWorker.register("/sw.js").catch(()=>{});
      else navigator.serviceWorker.getRegistrations().then(items=>items.forEach(item=>item.unregister())).catch(()=>{});
    }
    return()=>{active=false;removeEventListener("online",updateOnline);removeEventListener("offline",updateOnline);removeEventListener("beforeinstallprompt",beforeInstall)};
  },[handleDbError]);

  useEffect(()=>{
    const media=matchMedia("(prefers-color-scheme: dark)");
    const apply=()=>{const dark=theme==="dark"||(theme==="system"&&media.matches);document.documentElement.dataset.theme=dark?"dark":"light";document.documentElement.dataset.themePreference=theme;localStorage.setItem("mn-theme",theme)};
    apply();media.addEventListener("change",apply);notesDb.setSetting("theme",theme).catch(handleDbError);
    return()=>media.removeEventListener("change",apply);
  },[theme,handleDbError]);

  useEffect(()=>{
    if(!editor||!loaded)return;
    const timer=window.setTimeout(async()=>{
      try{
        setSaveStatus("saving");
        const previous=notes.find(note=>note.id===editor.id);
        const content=editorRef.current?sanitizeHtml(editorRef.current.innerHTML):editor.content;
        const plainText=stripHtml(content);
        const changed=previous&&(previous.title!==editor.title||previous.content!==content||JSON.stringify(previous.checklist)!==JSON.stringify(editor.checklist));
        const history=changed?[{id:crypto.randomUUID(),title:previous.title,content:previous.content,checklist:previous.checklist,savedAt:Date.now()},...editor.history].slice(0,20):editor.history;
        const updatedAt=Date.now();
        const saved={...editor,content,plainText,history,updatedAt,order:updatedAt};
        await notesDb.put(saved);
        setNotes(current=>[saved,...current.filter(note=>note.id!==saved.id)]);
        setEditor(current=>current?.id===saved.id?{...current,content,plainText,history,order:saved.order}:current);
        setSaveStatus("saved");setDbError("");
      }catch(error){handleDbError(error)}
    },650);
    return()=>clearTimeout(timer);
  },[editor?.title,editor?.color,editor?.pinned,editor?.archived,editor?.labels,editor?.checklist,editor?.attachments,editor?.drawing,editor?.reminder,editor?.type,editor?.updatedAt,loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{
    const onKey=(event:globalThis.KeyboardEvent)=>{
      const modifier=event.ctrlKey||event.metaKey;
      if(modifier&&event.key.toLowerCase()==="k"){event.preventDefault();setCommandOpen(true)}
      else if(modifier&&event.key.toLowerCase()==="n"){event.preventDefault();createNote()}
      else if(modifier&&event.key.toLowerCase()==="f"){event.preventDefault();document.getElementById("note-search")?.focus()}
      else if(event.key==="Escape"){setCommandOpen(false);setSettingsOpen(false);setTemplatesOpen(false);setImportOpen(false);setHistoryOpen(false)}
      else if(event.key==="Delete"&&selected.length){event.preventDefault();bulkTrash()}
    };
    addEventListener("keydown",onKey);return()=>removeEventListener("keydown",onKey);
  });

  useEffect(()=>{
    const timer=window.setInterval(()=>{
      const due=notes.filter(note=>note.reminder&&note.reminder<=Date.now()&&!note.deletedAt);
      if(due.length&&"Notification" in window&&Notification.permission==="granted")due.forEach(note=>new Notification(note.title||"Master Notes reminder",{body:note.plainText.slice(0,120),icon:"/icon-192.png"}));
      due.forEach(note=>mutate(note.id,{reminder:undefined},false));
    },30000);
    return()=>clearInterval(timer);
  });

  function persistPreference(key:string,value:unknown){notesDb.setSetting(key,value).catch(handleDbError)}
  function changeView(value:ViewMode){setView(value);persistPreference("view",value)}
  function changeSort(value:SortMode){setSort(value);persistPreference("sort",value)}
  function changeSidebar(value:boolean){setSidebar(value);persistPreference("sidebar",value)}

  function createNote(template=templates[0]){
    const base=EMPTY_NOTE(),note={...base,type:template.type,title:template.title,content:template.content,plainText:stripHtml(template.content),checklist:template.checklist.map(text=>({id:crypto.randomUUID(),text,completed:false}))};
    notesDb.put(note).then(()=>{setNotes(current=>[note,...current]);setEditor(note);setTemplatesOpen(false);setMobileNav(false)}).catch(handleDbError);
  }
  function openNote(note:NoteRecord){setEditor({...note});setHistoryOpen(false)}
  async function mutate(id:string,patch:Partial<NoteRecord>,show=true){
    const previous=notes.find(note=>note.id===id);if(!previous)return;
    const updated={...previous,...patch,updatedAt:Date.now()};
    setNotes(current=>current.map(note=>note.id===id?updated:note));
    try{await notesDb.put(updated);if(show)notify("Note updated locally",()=>mutate(id,previous,false))}catch(error){setNotes(current=>current.map(note=>note.id===id?previous:note));handleDbError(error)}
  }
  function moveToTrash(note:NoteRecord){
    const deletedAt=Date.now();mutate(note.id,{deletedAt},false);notify("Note moved to Trash",()=>mutate(note.id,{deletedAt:undefined},false));
  }
  function archiveNote(note:NoteRecord){
    mutate(note.id,{archived:!note.archived},false);notify(note.archived?"Note restored from archive":"Note archived",()=>mutate(note.id,{archived:note.archived},false));
  }
  function duplicateNote(note:NoteRecord){
    const copy={...structuredClone(note),id:crypto.randomUUID(),title:`${note.title||"Untitled"} — Copy`,pinned:false,createdAt:Date.now(),updatedAt:Date.now(),order:Date.now(),history:[]};
    notesDb.put(copy).then(()=>{setNotes(current=>[copy,...current]);notify("Note duplicated")}).catch(handleDbError);
  }
  async function permanentlyDelete(note:NoteRecord){
    if(!confirm(`Permanently delete “${note.title||"Untitled"}”? This cannot be undone.`))return;
    try{await notesDb.remove(note.id);setNotes(current=>current.filter(item=>item.id!==note.id));notify("Note permanently deleted")}catch(error){handleDbError(error)}
  }
  function toggleSelection(id:string){setSelected(current=>current.includes(id)?current.filter(item=>item!==id):[...current,id])}
  function bulkPatch(patch:Partial<NoteRecord>,message:string){
    selected.forEach(id=>mutate(id,patch,false));setSelected([]);notify(message);
  }
  function bulkTrash(){const timestamp=Date.now();bulkPatch({deletedAt:timestamp},"Notes moved to Trash")}

  const visibleNotes=useMemo(()=>{
    const now=Date.now(),week=7*86400000,month=30*86400000;
    const items=notes.filter(note=>{
      if(route==="trash")return !!note.deletedAt;
      if(note.deletedAt)return false;
      if(route==="archive")return note.archived;
      if(note.archived)return false;
      if(route==="pinned"&&!note.pinned)return false;
      if(route==="reminders"&&!note.reminder)return false;
      if(route.startsWith("label:")&&!note.labels.includes(route.slice(6)))return false;
      if(typeFilter!=="all"&&note.type!==typeFilter)return false;
      if(colorFilter!=="all"&&note.color!==colorFilter)return false;
      if(dateFilter==="today"&&now-note.updatedAt>86400000)return false;
      if(dateFilter==="week"&&now-note.updatedAt>week)return false;
      if(dateFilter==="month"&&now-note.updatedAt>month)return false;
      const haystack=`${note.title} ${note.plainText} ${note.labels.join(" ")} ${note.checklist.map(item=>item.text).join(" ")} ${note.attachments.map(item=>item.name).join(" ")}`.toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
    return items.sort((a,b)=>{
      if(sort==="created")return b.createdAt-a.createdAt;
      if(sort==="oldest")return a.createdAt-b.createdAt;
      if(sort==="alphabetical")return (a.title||"Untitled").localeCompare(b.title||"Untitled");
      if(sort==="pinned")return Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt;
      return b.order-a.order||b.updatedAt-a.updatedAt;
    });
  },[notes,route,query,typeFilter,colorFilter,dateFilter,sort]);
  const pinned=route==="notes"?visibleNotes.filter(note=>note.pinned):[];
  const unpinned=route==="notes"?visibleNotes.filter(note=>!note.pinned):visibleNotes;
  const storageBytes=useMemo(()=>new Blob([JSON.stringify(notes)]).size,[notes]);

  async function addFiles(files:FileList|File[]){
    if(!editor)return;
    const additions:LocalAttachment[]=[];
    for(const file of Array.from(files)){
      if(file.size>12*1024*1024){notify(`${file.name} is larger than the 12 MB local limit.`);continue}
      additions.push({id:crypto.randomUUID(),name:file.name,type:file.type||"application/octet-stream",size:file.size,dataUrl:await readFileAsDataUrl(file)});
    }
    setEditor(current=>current?{...current,attachments:[...current.attachments,...additions],type:current.type==="text"?"mixed":current.type}:current);
  }
  function onPaste(event:React.ClipboardEvent<HTMLDivElement>){
    const images=Array.from(event.clipboardData.files).filter(file=>file.type.startsWith("image/"));
    if(images.length)addFiles(images);
  }
  function updateChecklist(id:string,patch:Partial<ChecklistItem>){setEditor(current=>current?{...current,checklist:current.checklist.map(item=>item.id===id?{...item,...patch}:item),type:"checklist"}:current)}
  function addChecklist(){setEditor(current=>current?{...current,type:"checklist",checklist:[...current.checklist,{id:crypto.randomUUID(),text:"",completed:false}]}:current)}
  function format(command:string,value?:string){editorRef.current?.focus();document.execCommand(command,false,value)}

  async function doExport(format:"json"|"markdown"|"txt"|"html"|"csv"){exportNotes(selected.length?notes.filter(note=>selected.includes(note.id)):notes.filter(note=>!note.deletedAt),format);notify(`${format.toUpperCase()} export created`)}
  async function doBackup(){const settings=await notesDb.allSettings();exportBackup({format:"master-notes-backup",version:1,exportedAt:new Date().toISOString(),notes,labels,settings});notify("Complete backup exported")}
  async function importFile(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];if(!file)return;
    try{
      const parsed=JSON.parse(await readFileAsText(file)) as MasterNotesBackup|NoteRecord[];
      const incoming=Array.isArray(parsed)?parsed:parsed.format==="master-notes-backup"?parsed.notes:[];
      if(!Array.isArray(incoming))throw new Error("This is not a valid Master Notes backup.");
      const normalized=incoming.map(note=>({...note,id:importMode==="add"?crypto.randomUUID():note.id||crypto.randomUUID(),content:sanitizeHtml(note.content||""),plainText:stripHtml(note.content||""),history:Array.isArray(note.history)?note.history.slice(0,20):[],attachments:Array.isArray(note.attachments)?note.attachments:[],checklist:Array.isArray(note.checklist)?note.checklist:[],labels:Array.isArray(note.labels)?note.labels:[]}));
      if(importMode==="replace"){
        if(!confirm("Replace every local note with this backup? Export a backup first if needed."))return;
        await notesDb.replaceAll(normalized);setNotes(normalized);
      }else{
        const merged=importMode==="merge"?[...normalized,...notes.filter(existing=>!normalized.some(note=>note.id===existing.id))]:[...normalized,...notes];
        for(const note of normalized)await notesDb.put(note);setNotes(merged);
      }
      if(!Array.isArray(parsed)&&parsed.labels){setLabels(parsed.labels);await notesDb.setSetting("labels",parsed.labels)}
      setImportOpen(false);notify(`${normalized.length} notes imported`);
    }catch(error){handleDbError(error)}
    event.target.value="";
  }
  async function emptyTrash(){
    const trashed=notes.filter(note=>note.deletedAt);if(!trashed.length)return;
    if(!confirm(`Permanently delete ${trashed.length} notes from Trash?`))return;
    await Promise.all(trashed.map(note=>notesDb.remove(note.id)));setNotes(current=>current.filter(note=>!note.deletedAt));notify("Trash emptied");
  }
  async function deleteAll(){
    if(!confirm("Delete every local note? This action cannot be undone. Export a backup first."))return;
    await notesDb.clear();setNotes([]);setSettingsOpen(false);notify("All local notes deleted");
  }
  function addLabel(event:FormEvent){event.preventDefault();const value=newLabel.trim();if(!value||labels.includes(value))return;const next=[...labels,value];setLabels(next);setNewLabel("");persistPreference("labels",next)}
  function removeLabel(label:string){if(!confirm(`Delete label “${label}”? Notes will remain.`))return;const next=labels.filter(item=>item!==label);setLabels(next);persistPreference("labels",next);notes.filter(note=>note.labels.includes(label)).forEach(note=>mutate(note.id,{labels:note.labels.filter(item=>item!==label)},false))}
  function reorder(targetId:string){
    if(!dragId.current||dragId.current===targetId)return;
    const source=notes.find(note=>note.id===dragId.current),target=notes.find(note=>note.id===targetId);if(!source||!target)return;
    mutate(source.id,{order:target.order},false);mutate(target.id,{order:source.order},false);dragId.current="";
  }
  async function installApp(){
    if(installPrompt){
      await installPrompt.prompt();
      const choice=await installPrompt.userChoice;
      if(choice.outcome==="accepted"){setInstallPrompt(null);notify("Master Notes installed successfully.")}
      else notify("Installation was cancelled.");
    }else notify(installTarget==="mobile"?"Android: use Install app. iOS: Safari Share → Add to Home Screen.":"Use the Chrome or Edge menu and choose Install Master Notes.");
  }
  function openInstall(target:"desktop"|"mobile"=innerWidth<=900?"mobile":"desktop"){setInstallTarget(target);setInstallOpen(true)}
  async function enableNotifications(){
    if(!("Notification" in window)){notify("Notifications are not supported in this browser.");return}
    const permission=await Notification.requestPermission();notify(permission==="granted"?"Reminder notifications enabled":"Notification permission was not granted");
  }

  const navItems:{id:Route;label:string;icon:typeof FileText;count?:number}[]=[
    {id:"notes",label:"Notes",icon:FileText,count:notes.filter(n=>!n.deletedAt&&!n.archived).length},
    {id:"pinned",label:"Pinned",icon:Pin,count:notes.filter(n=>n.pinned&&!n.deletedAt&&!n.archived).length},
    {id:"reminders",label:"Reminders",icon:Bell,count:notes.filter(n=>n.reminder&&!n.deletedAt).length},
    {id:"archive",label:"Archive",icon:Archive,count:notes.filter(n=>n.archived&&!n.deletedAt).length},
    {id:"trash",label:"Trash",icon:Trash2,count:notes.filter(n=>n.deletedAt).length},
  ];
  const commandItems=[
    {label:"Create new note",icon:Plus,action:()=>createNote()},
    {label:"Create checklist",icon:CheckSquare,action:()=>createNote(templates[1])},
    {label:"Search notes",icon:Search,action:()=>document.getElementById("note-search")?.focus()},
    {label:"Toggle sidebar",icon:PanelLeftClose,action:()=>changeSidebar(!sidebar)},
    {label:"Toggle theme",icon:Moon,action:()=>setTheme(theme==="dark"?"light":"dark")},
    {label:"Export complete backup",icon:Download,action:doBackup},
    {label:"Import notes",icon:Import,action:()=>setImportOpen(true)},
    {label:"Open settings",icon:Settings,action:()=>setSettingsOpen(true)},
  ].filter(item=>item.label.toLowerCase().includes(commandQuery.toLowerCase()));
  const routeTitle=route.startsWith("label:")?route.slice(6):route[0].toUpperCase()+route.slice(1);

  return <main className={`notes-app ${sidebar?"sidebar-expanded":"sidebar-collapsed"}`}>
    <aside className={`sidebar ${sidebar?"expanded":"collapsed"} ${mobileNav?"mobile-open":""}`}>
      <div className="brand-row"><span className="brand-icon"><PenLine size={20}/></span>{sidebar&&<span><strong>Master Notes</strong><small>Your notes. Your device.</small></span>}<button onClick={()=>{if(matchMedia("(max-width: 900px)").matches)setMobileNav(false);else changeSidebar(!sidebar)}} aria-label={sidebar?"Collapse sidebar":"Expand sidebar"}>{sidebar?<PanelLeftClose/>:<PanelLeftOpen/>}</button></div>
      <div className="new-note-group"><button className="new-note" onClick={()=>createNote()}><Plus/>{sidebar&&<span>New Note</span>}</button>{sidebar&&<button className="template-toggle" onClick={()=>setTemplatesOpen(true)} aria-label="Choose note template"><ChevronDown/></button>}</div>
      <nav aria-label="Notes navigation">{navItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={route===item.id?"active":""} onClick={()=>{setRoute(item.id);setSelected([]);setMobileNav(false)}} title={!sidebar?item.label:undefined}><Icon/><span>{item.label}</span>{sidebar&&<em>{item.count}</em>}</button>})}</nav>
      {sidebar&&<section className="labels-nav"><div><span>LABELS</span><button onClick={()=>setSettingsOpen(true)} aria-label="Manage labels"><Plus/></button></div>{labels.map(label=><button key={label} className={route===`label:${label}`?"active":""} onClick={()=>setRoute(`label:${label}`)}><Tag/><span>{label}</span></button>)}</section>}
      <div className="sidebar-bottom"><button onClick={()=>setSettingsOpen(true)}><Settings/><span>Settings</span></button><div className="privacy-mini"><ShieldCheck/>{sidebar&&<span><strong>Stored locally</strong><small>{sizeLabel(storageBytes)} on this device</small></span>}</div></div>
    </aside>

    <header className="topbar">
      <button className="mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu/></button>
      <label className="search-box"><Search/><input id="note-search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search notes, labels, attachments…"/><kbd>Ctrl K</kbd>{query&&<button onClick={()=>setQuery("")} aria-label="Clear search"><X/></button>}</label>
      <span className={`connection ${online?"online":""}`}>{online?"Offline ready":"Working offline"}</span>
      <button className="top-icon install-shortcut" onClick={()=>openInstall()} aria-label="Install Master Notes"><Download/></button>
      <button className="top-icon" onClick={()=>setTheme(theme==="dark"?"light":theme==="light"?"system":"dark")} aria-label={`Theme: ${theme}`}>{theme==="light"?<Sun/>:<Moon/>}</button>
      <button className="top-icon" onClick={()=>setCommandOpen(true)} aria-label="Open command palette"><Command/></button>
      <button className="top-icon" onClick={()=>setSettingsOpen(true)} aria-label="Open settings"><Settings/></button>
    </header>

    <section className="content">
      <div className="content-head"><div><p>LOCAL-FIRST WORKSPACE</p><h1>{routeTitle}</h1><span>{visibleNotes.length} {visibleNotes.length===1?"note":"notes"}</span></div><div className="view-controls">
        <details className="filters"><summary><Columns3/> Filter</summary><div className="filter-popover"><label>Type<select value={typeFilter} onChange={e=>setTypeFilter(e.target.value as typeof typeFilter)}><option value="all">Any type</option><option value="text">Text</option><option value="checklist">Checklist</option><option value="drawing">Drawing</option><option value="image">Image</option><option value="mixed">Mixed</option></select></label><label>Color<select value={colorFilter} onChange={e=>setColorFilter(e.target.value as typeof colorFilter)}><option value="all">Any color</option>{COLORS.map(color=><option key={color}>{color}</option>)}</select></label><label>Date<select value={dateFilter} onChange={e=>setDateFilter(e.target.value as typeof dateFilter)}><option value="all">Any date</option><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option></select></label></div></details>
        <label className="sort-control">Sort<select value={sort} onChange={e=>changeSort(e.target.value as SortMode)}><option value="updated">Recently updated</option><option value="created">Recently created</option><option value="oldest">Oldest first</option><option value="alphabetical">Alphabetical</option><option value="pinned">Pinned first</option></select></label>
        <div className="segmented"><button className={view==="grid"?"active":""} onClick={()=>changeView("grid")} aria-label="Grid view"><Grid2X2/></button><button className={view==="list"?"active":""} onClick={()=>changeView("list")} aria-label="List view"><LayoutList/></button></div>
      </div></div>

      {selected.length>0&&<div className="bulk-bar"><strong>{selected.length} selected</strong><button onClick={()=>bulkPatch({pinned:true},"Notes pinned")}><Pin/>Pin</button><button onClick={()=>bulkPatch({archived:true},"Notes archived")}><Archive/>Archive</button><button onClick={bulkTrash}><Trash2/>Trash</button><button onClick={()=>setSelected([])}><X/>Cancel</button></div>}
      {dbError&&<div className="db-error" role="alert"><strong>Unable to save locally</strong><span>{dbError} Your recent changes may not have been stored.</span><button onClick={()=>setDbError("")}>Dismiss</button>{editor&&<button onClick={()=>exportNotes([editor],"json")}>Export current note</button>}</div>}
      {!loaded?<div className="loading-state"><span/><span/><span/></div>:!visibleNotes.length?<EmptyState route={route} query={query} onCreate={()=>createNote()}/>:<>
        {!!pinned.length&&<NoteSection title="Pinned" notes={pinned} view={view} selected={selected} onOpen={openNote} onSelect={toggleSelection} onPin={note=>mutate(note.id,{pinned:!note.pinned})} onArchive={archiveNote} onTrash={moveToTrash} onRestore={note=>mutate(note.id,{deletedAt:undefined})} onDelete={permanentlyDelete} onDuplicate={duplicateNote} dragId={dragId} onDrop={reorder}/>}
        <NoteSection title={pinned.length?"All notes":routeTitle} notes={unpinned} view={view} selected={selected} onOpen={openNote} onSelect={toggleSelection} onPin={note=>mutate(note.id,{pinned:!note.pinned})} onArchive={archiveNote} onTrash={moveToTrash} onRestore={note=>mutate(note.id,{deletedAt:undefined})} onDelete={permanentlyDelete} onDuplicate={duplicateNote} dragId={dragId} onDrop={reorder}/>
      </>}
      {route==="trash"&&visibleNotes.length>0&&<button className="empty-trash" onClick={emptyTrash}><Trash2/>Empty trash permanently</button>}
    </section>

    <button className="fab" onClick={()=>createNote()} aria-label="Create new note"><Plus/></button>
    <nav className="bottom-nav">{navItems.slice(0,4).map(item=>{const Icon=item.icon;return <button key={item.id} className={route===item.id?"active":""} onClick={()=>setRoute(item.id)}><Icon/><span>{item.label}</span></button>})}</nav>

    {editor&&<EditorModal note={editor} setNote={setEditor} editorRef={editorRef} saveStatus={saveStatus} labels={labels} onClose={()=>{setEditor(null);setHistoryOpen(false)}} onFormat={format} onPaste={onPaste} onAddFiles={addFiles} onChecklistAdd={addChecklist} onChecklistUpdate={updateChecklist} onHistory={()=>setHistoryOpen(true)} onArchive={()=>setEditor(current=>current?{...current,archived:!current.archived}:current)} onTrash={()=>{moveToTrash(editor);setEditor(null)}}/>}
    {historyOpen&&editor&&<Modal title="Note history" onClose={()=>setHistoryOpen(false)}><div className="history-panel">{editor.history.length?editor.history.map(version=><button key={version.id} onClick={()=>{setEditor({...editor,title:version.title,content:version.content,checklist:version.checklist});setHistoryOpen(false);requestAnimationFrame(()=>{if(editorRef.current)editorRef.current.innerHTML=version.content})}}><RotateCcw/><span><strong>{version.title||"Untitled"}</strong><small>{new Date(version.savedAt).toLocaleString()}</small></span></button>):<p>No previous versions yet.</p>}</div></Modal>}
    {templatesOpen&&<Modal title="Create from template" onClose={()=>setTemplatesOpen(false)}><div className="template-grid">{templates.map(template=><button key={template.name} onClick={()=>createNote(template)}><span>{template.type==="checklist"?<CheckSquare/>:<FileText/>}</span><strong>{template.name}</strong><small>{template.type}</small></button>)}</div></Modal>}
    {commandOpen&&<Modal title="Command palette" onClose={()=>setCommandOpen(false)} className="command-modal"><label className="command-search"><Search/><input autoFocus value={commandQuery} onChange={e=>setCommandQuery(e.target.value)} placeholder="Search commands…"/></label><div className="command-list">{commandItems.map(item=>{const Icon=item.icon;return <button key={item.label} onClick={()=>{item.action();setCommandOpen(false)}}><Icon/><span>{item.label}</span></button>})}</div><small className="command-hint">Use Ctrl+N for a new note · Ctrl+F to search · Esc to close</small></Modal>}
    {settingsOpen&&<Modal title="Settings" onClose={()=>setSettingsOpen(false)} className="settings-modal"><SettingsPanel theme={theme} setTheme={setTheme} view={view} changeView={changeView} sort={sort} changeSort={changeSort} labels={labels} newLabel={newLabel} setNewLabel={setNewLabel} addLabel={addLabel} removeLabel={removeLabel} storageBytes={storageBytes} notes={notes} doExport={doExport} doBackup={doBackup} openImport={()=>setImportOpen(true)} emptyTrash={emptyTrash} deleteAll={deleteAll} enableNotifications={enableNotifications} openInstall={()=>{setSettingsOpen(false);openInstall()}}/></Modal>}
    {installOpen&&<Modal title="Install Master Notes" onClose={()=>setInstallOpen(false)} className="install-modal"><div className="install-panel">
      <p>Install Master Notes as a standalone app. Your notes remain in this browser profile and the application shell works offline after installation.</p>
      <div className="install-options" role="tablist" aria-label="Installation device">
        <button role="tab" aria-selected={installTarget==="desktop"} className={installTarget==="desktop"?"active":""} onClick={()=>setInstallTarget("desktop")}><MonitorDown/><span><strong>Desktop app</strong><small>Windows · Linux</small></span></button>
        <button role="tab" aria-selected={installTarget==="mobile"} className={installTarget==="mobile"?"active":""} onClick={()=>setInstallTarget("mobile")}><Smartphone/><span><strong>Mobile app</strong><small>Android · iOS</small></span></button>
      </div>
      {installTarget==="desktop"?<div className="install-steps"><strong>Windows or Linux</strong><ol><li>Open the deployed site in Chrome or Microsoft Edge.</li><li>Select <b>Install now</b>, or use the browser menu and choose <b>Install Master Notes</b>.</li><li>Launch it from the Start menu, application launcher, or desktop shortcut.</li></ol></div>:<div className="install-steps"><strong>Android or iPhone / iPad</strong><ol><li><b>Android:</b> open in Chrome and choose Install app.</li><li><b>iOS:</b> open in Safari, tap Share, then Add to Home Screen.</li><li>Open Master Notes from the home screen.</li></ol></div>}
      <button className="primary-button install-primary" onClick={installApp}><Download/>{installPrompt?"Install now":"Show installation guidance"}</button>
      <small className="install-requirement">A deployed installation requires HTTPS. Localhost is allowed for development.</small>
    </div></Modal>}
    {importOpen&&<Modal title="Import or restore notes" onClose={()=>setImportOpen(false)}><div className="import-panel"><ShieldCheck/><p>Choose how imported notes should be added. Merge is safest and keeps existing notes.</p><label>Import mode<select value={importMode} onChange={e=>setImportMode(e.target.value as ImportMode)}><option value="merge">Merge with existing notes</option><option value="add">Add as new notes</option><option value="replace">Replace local data</option></select></label><input ref={importRef} type="file" accept=".notes,.json,application/json" onChange={importFile}/><button className="primary-button" onClick={()=>importRef.current?.click()}><Upload/>Choose backup file</button></div></Modal>}
    {toast&&<div className="toast" role="status"><Check/><span>{toast.message}</span>{toast.undo&&<button onClick={()=>{toast.undo?.();setToast(null)}}>Undo</button>}<button onClick={()=>setToast(null)} aria-label="Dismiss"><X/></button></div>}
  </main>;
}

function NoteSection(props:{title:string;notes:NoteRecord[];view:ViewMode;selected:string[];onOpen:(n:NoteRecord)=>void;onSelect:(id:string)=>void;onPin:(n:NoteRecord)=>void;onArchive:(n:NoteRecord)=>void;onTrash:(n:NoteRecord)=>void;onRestore:(n:NoteRecord)=>void;onDelete:(n:NoteRecord)=>void;onDuplicate:(n:NoteRecord)=>void;dragId:React.MutableRefObject<string>;onDrop:(id:string)=>void}){
  return <section className="note-section"><h2>{props.title}</h2><div className={`note-collection ${props.view}`}>{props.notes.map(note=><article key={note.id} className={`note-card color-${note.color} ${props.selected.includes(note.id)?"selected":""}`} draggable onDragStart={()=>props.dragId.current=note.id} onDragOver={e=>e.preventDefault()} onDrop={()=>props.onDrop(note.id)}>
    <div className="card-top"><button className="select-note" onClick={()=>props.onSelect(note.id)} aria-label={`Select ${note.title||"note"}`}><span className={props.selected.includes(note.id)?"checked":""}>{props.selected.includes(note.id)&&<Check/>}</span></button><button className="pin-button" onClick={()=>props.onPin(note)} aria-label={note.pinned?"Unpin note":"Pin note"}>{note.pinned?<PinOff/>:<Pin/>}</button></div>
    <button className="card-body" onClick={()=>props.onOpen(note)}><strong>{note.title||"Untitled note"}</strong>{note.plainText&&<p>{note.plainText}</p>}{note.checklist.length>0&&<div className="check-preview">{note.checklist.slice(0,4).map(item=><span key={item.id} className={item.completed?"done":""}>{item.completed?<CheckSquare/>:<span className="empty-check"/>}{item.text||"Empty item"}</span>)}<em>{note.checklist.filter(item=>item.completed).length} / {note.checklist.length} completed</em></div>}{note.drawing&&<img src={note.drawing} alt="Drawing preview"/>}{note.attachments.filter(item=>item.type.startsWith("image/")).slice(0,1).map(item=><img key={item.id} src={item.dataUrl} alt={item.name}/>)}</button>
    <div className="card-labels">{note.labels.map(label=><span key={label}>{label}</span>)}{note.reminder&&<span><Bell/>{new Date(note.reminder).toLocaleString()}</span>}</div>
    <footer><span>{dateLabel(note.updatedAt)}</span><div>{note.deletedAt?<><button onClick={()=>props.onRestore(note)} aria-label="Restore note"><ArchiveRestore/></button><button onClick={()=>props.onDelete(note)} aria-label="Delete permanently"><Trash2/></button></>:<><button onClick={()=>props.onArchive(note)} aria-label={note.archived?"Restore from archive":"Archive note"}>{note.archived?<ArchiveRestore/>:<Archive/>}</button><button onClick={()=>props.onTrash(note)} aria-label="Move to trash"><Trash2/></button><details><summary aria-label="More actions"><MoreHorizontal/></summary><div><button onClick={()=>props.onDuplicate(note)}>Duplicate note</button><button onClick={()=>props.onOpen(note)}>Edit note</button></div></details></>}</div></footer>
  </article>)}</div></section>;
}

function EditorModal(props:{note:NoteRecord;setNote:React.Dispatch<React.SetStateAction<NoteRecord|null>>;editorRef:React.RefObject<HTMLDivElement|null>;saveStatus:string;labels:string[];onClose:()=>void;onFormat:(c:string,v?:string)=>void;onPaste:(e:React.ClipboardEvent<HTMLDivElement>)=>void;onAddFiles:(f:FileList|File[])=>void;onChecklistAdd:()=>void;onChecklistUpdate:(id:string,p:Partial<ChecklistItem>)=>void;onHistory:()=>void;onArchive:()=>void;onTrash:()=>void}){
  const fileRef=useRef<HTMLInputElement>(null),imageRef=useRef<HTMLInputElement>(null);
  const set=(patch:Partial<NoteRecord>)=>props.setNote(current=>current?{...current,...patch}:current);
  return <div className="modal-backdrop editor-backdrop" onMouseDown={e=>e.target===e.currentTarget&&props.onClose()}><section className="editor-modal" role="dialog" aria-modal="true" aria-label="Note editor" onDrop={(e:DragEvent)=>{e.preventDefault();props.onAddFiles(e.dataTransfer.files)}} onDragOver={e=>e.preventDefault()}>
    <header><button onClick={props.onClose} aria-label="Close editor"><X/></button><span className={`save-status ${props.saveStatus}`}>{props.saveStatus==="saving"?"Saving…":props.saveStatus==="error"?"Unable to save":"✓ Saved locally"}</span><div><button onClick={()=>set({pinned:!props.note.pinned})} aria-label={props.note.pinned?"Unpin":"Pin"}>{props.note.pinned?<PinOff/>:<Pin/>}</button><button onClick={props.onHistory} aria-label="Note history"><RotateCcw/></button><button onClick={props.onArchive} aria-label="Archive"><Archive/></button><button onClick={props.onTrash} aria-label="Move to trash"><Trash2/></button></div></header>
    <input className="note-title" value={props.note.title} onChange={e=>set({title:e.target.value})} placeholder="Note title" aria-label="Note title"/>
    <div className="rich-toolbar" role="toolbar" aria-label="Text formatting">
      <button onClick={()=>props.onFormat("bold")} aria-label="Bold"><Bold/></button><button onClick={()=>props.onFormat("italic")} aria-label="Italic"><Italic/></button><button onClick={()=>props.onFormat("underline")} aria-label="Underline"><Underline/></button><button onClick={()=>props.onFormat("strikeThrough")} aria-label="Strikethrough"><Strikethrough/></button>
      <button onClick={()=>props.onFormat("formatBlock","h2")} aria-label="Heading"><FileText/></button><button onClick={()=>props.onFormat("insertUnorderedList")} aria-label="Bulleted list"><List/></button><button onClick={()=>props.onFormat("insertOrderedList")} aria-label="Numbered list"><ListOrdered/></button><button onClick={()=>props.onFormat("formatBlock","blockquote")} aria-label="Quote"><Quote/></button><button onClick={()=>props.onFormat("formatBlock","pre")} aria-label="Code block"><Code/></button>
      <button onClick={()=>{const url=prompt("Link URL");if(url)props.onFormat("createLink",url)}} aria-label="Add link"><Link/></button><button onClick={()=>props.onFormat("backColor","#fff3a6")} aria-label="Highlight"><Highlighter/></button><button onClick={()=>props.onFormat("undo")} aria-label="Undo"><Undo2/></button><button onClick={()=>props.onFormat("redo")} aria-label="Redo"><Redo2/></button><button onClick={()=>props.onFormat("removeFormat")} aria-label="Clear formatting"><X/></button>
    </div>
    <div ref={props.editorRef} className="rich-editor" contentEditable suppressContentEditableWarning onInput={()=>props.setNote(current=>current?{...current,updatedAt:Date.now()}:current)} onPaste={props.onPaste} dangerouslySetInnerHTML={{__html:props.note.content}} data-placeholder="Start writing…"/>
    {(props.note.type==="checklist"||props.note.checklist.length>0)&&<div className="checklist-editor">{props.note.checklist.map(item=><div key={item.id}><input type="checkbox" checked={item.completed} onChange={e=>props.onChecklistUpdate(item.id,{completed:e.target.checked})}/><input value={item.text} onChange={e=>props.onChecklistUpdate(item.id,{text:e.target.value})} placeholder="List item"/><button onClick={()=>set({checklist:props.note.checklist.filter(entry=>entry.id!==item.id)})} aria-label="Remove item"><X/></button></div>)}<button onClick={props.onChecklistAdd}><Plus/>Add item</button></div>}
    {props.note.drawing&&<div className="drawing-preview"><img src={props.note.drawing} alt="Note drawing"/><button onClick={()=>set({drawing:undefined})}><Trash2/>Remove drawing</button></div>}
    {props.note.attachments.length>0&&<div className="attachment-list">{props.note.attachments.map(item=><div key={item.id}>{item.type.startsWith("image/")?<img src={item.dataUrl} alt={item.name}/>:<File/>}<span><strong>{item.name}</strong><small>{sizeLabel(item.size)}</small></span><a href={item.dataUrl} download={item.name} aria-label={`Download ${item.name}`}><Download/></a><button onClick={()=>set({attachments:props.note.attachments.filter(entry=>entry.id!==item.id)})} aria-label={`Remove ${item.name}`}><X/></button></div>)}</div>}
    <footer className="editor-options">
      <div><button onClick={props.onChecklistAdd}><CheckSquare/><span>Checklist</span></button><button onClick={()=>imageRef.current?.click()}><ImageIcon/><span>Image</span></button><button onClick={()=>fileRef.current?.click()}><Paperclip/><span>Attach</span></button><DrawingPadButton value={props.note.drawing} onSave={drawing=>set({drawing,type:"drawing"})}/></div>
      <div className="color-picker"><Palette/>{COLORS.map(color=><button key={color} className={`swatch color-${color} ${props.note.color===color?"active":""}`} onClick={()=>set({color})} aria-label={`${color} note color`}/>)}</div>
      <div className="label-picker"><Tag/>{props.labels.map(label=><label key={label}><input type="checkbox" checked={props.note.labels.includes(label)} onChange={e=>set({labels:e.target.checked?[...props.note.labels,label]:props.note.labels.filter(item=>item!==label)})}/>{label}</label>)}</div>
      <label className="reminder-field"><Bell/><span>Reminder</span><input type="datetime-local" value={props.note.reminder?new Date(props.note.reminder-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):""} onChange={e=>set({reminder:e.target.value?new Date(e.target.value).getTime():undefined})}/></label>
      <input ref={imageRef} hidden type="file" accept="image/*" multiple onChange={e=>e.target.files&&props.onAddFiles(e.target.files)}/><input ref={fileRef} hidden type="file" multiple onChange={e=>e.target.files&&props.onAddFiles(e.target.files)}/>
    </footer>
  </section></div>;
}

function DrawingPadButton({onSave}:{value?:string;onSave:(value:string)=>void}){
  const [open,setOpen]=useState(false),canvasRef=useRef<HTMLCanvasElement>(null),drawing=useRef(false),last=useRef({x:0,y:0});
  useEffect(()=>{if(!open)return;const canvas=canvasRef.current;if(!canvas)return;const rect=canvas.getBoundingClientRect(),ratio=devicePixelRatio||1;canvas.width=rect.width*ratio;canvas.height=rect.height*ratio;const ctx=canvas.getContext("2d");ctx?.scale(ratio,ratio);if(ctx){ctx.fillStyle="#fff";ctx.fillRect(0,0,rect.width,rect.height)}},[open]);
  const point=(event:React.PointerEvent<HTMLCanvasElement>)=>{const rect=event.currentTarget.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top}};
  return <><button onClick={()=>setOpen(true)}><PenLine/><span>Drawing</span></button>{open&&<div className="drawing-dialog"><div><strong>Drawing</strong><button onClick={()=>setOpen(false)}><X/></button></div><canvas ref={canvasRef} onPointerDown={e=>{drawing.current=true;last.current=point(e);e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(!drawing.current)return;const next=point(e),ctx=e.currentTarget.getContext("2d");if(ctx){ctx.strokeStyle="#172033";ctx.lineWidth=3;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(last.current.x,last.current.y);ctx.lineTo(next.x,next.y);ctx.stroke()}last.current=next}} onPointerUp={()=>drawing.current=false}/><footer><button onClick={()=>{const canvas=canvasRef.current,ctx=canvas?.getContext("2d");if(canvas&&ctx){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height)}}}>Clear</button><button className="primary-button" onClick={()=>{if(canvasRef.current)onSave(canvasRef.current.toDataURL("image/png"));setOpen(false)}}>Save drawing</button></footer></div>}</>;
}

function EmptyState({route,query,onCreate}:{route:Route;query:string;onCreate:()=>void}){
  const content=query?["No matching notes","Try another search or clear the filters."]:route==="pinned"?["No pinned notes","Pin important notes to keep them here."]:route==="archive"?["Your archive is empty","Archived notes remain safely available."]:route==="trash"?["Trash is empty","Deleted notes will stay here until permanently removed."]:["No notes yet","Capture your first idea, task, or thought."];
  return <div className="empty-state"><span>{route==="archive"?<PackageOpen/>:route==="trash"?<Trash2/>:<Sparkles/>}</span><h2>{content[0]}</h2><p>{content[1]}</p>{route==="notes"&&!query&&<button onClick={onCreate}><Plus/>Create note</button>}</div>;
}

function Modal({title,onClose,className="",children}:{title:string;onClose:()=>void;className?:string;children:React.ReactNode}){
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button onClick={onClose} aria-label={`Close ${title}`}><X/></button></header>{children}</section></div>;
}

function SettingsPanel(props:{theme:ThemePreference;setTheme:(v:ThemePreference)=>void;view:ViewMode;changeView:(v:ViewMode)=>void;sort:SortMode;changeSort:(v:SortMode)=>void;labels:string[];newLabel:string;setNewLabel:(v:string)=>void;addLabel:(e:FormEvent)=>void;removeLabel:(v:string)=>void;storageBytes:number;notes:NoteRecord[];doExport:(f:"json"|"markdown"|"txt"|"html"|"csv")=>void;doBackup:()=>void;openImport:()=>void;emptyTrash:()=>void;deleteAll:()=>void;enableNotifications:()=>void;openInstall:()=>void}){
  return <div className="settings-sections"><section><h3>General</h3><label>Default view<select value={props.view} onChange={e=>props.changeView(e.target.value as ViewMode)}><option value="grid">Grid</option><option value="list">List</option></select></label><label>Default sort<select value={props.sort} onChange={e=>props.changeSort(e.target.value as SortMode)}><option value="updated">Recently updated</option><option value="created">Recently created</option><option value="oldest">Oldest first</option><option value="alphabetical">Alphabetical</option><option value="pinned">Pinned first</option></select></label></section>
  <section><h3>Appearance</h3><div className="theme-options">{(["light","dark","system"] as ThemePreference[]).map(value=><button key={value} className={props.theme===value?"active":""} onClick={()=>props.setTheme(value)}>{value==="light"?<Sun/>:value==="dark"?<Moon/>:<Settings/>}{value}</button>)}</div></section>
  <section><h3>Labels</h3><form className="label-form" onSubmit={props.addLabel}><input value={props.newLabel} onChange={e=>props.setNewLabel(e.target.value)} placeholder="New label"/><button><Plus/>Add</button></form><div className="manage-labels">{props.labels.map(label=><span key={label}><Tag/>{label}<button onClick={()=>props.removeLabel(label)} aria-label={`Delete ${label}`}><X/></button></span>)}</div></section>
  <section><h3>Notifications</h3><p>Reminders use browser notifications when supported and permitted.</p><button onClick={props.enableNotifications}><Bell/>Enable reminder notifications</button></section>
  <section><h3>Storage</h3><div className="storage-summary"><span><strong>Notes</strong><b>{props.notes.length}</b></span><span><strong>Local data</strong><b>{sizeLabel(props.storageBytes)}</b></span><span><strong>Attachments</strong><b>{sizeLabel(props.notes.flatMap(note=>note.attachments).reduce((sum,item)=>sum+item.size,0))}</b></span><span><strong>History versions</strong><b>{props.notes.reduce((sum,note)=>sum+note.history.length,0)}</b></span></div><div className="export-grid"><button onClick={props.doBackup}><Download/>Complete backup</button><button onClick={()=>props.doExport("json")}>JSON</button><button onClick={()=>props.doExport("markdown")}>Markdown</button><button onClick={()=>props.doExport("txt")}>TXT</button><button onClick={()=>props.doExport("html")}>HTML</button><button onClick={()=>props.doExport("csv")}>CSV</button><button onClick={props.openImport}><Import/>Import / restore</button></div><div className="danger-zone"><button onClick={props.emptyTrash}>Empty trash</button><button onClick={props.deleteAll}>Delete all notes</button></div></section>
  <section><h3>Privacy</h3><div className="privacy-card"><ShieldCheck/><p><strong>Your notes are stored locally on this device.</strong><span>Master Notes does not automatically upload your notes to a server. Browser extensions and anyone with access to this browser profile may still access local browser data.</span></p></div></section>
  <section><h3>Keyboard shortcuts</h3><dl><div><dt>New note</dt><dd>Ctrl + N</dd></div><div><dt>Command palette</dt><dd>Ctrl + K</dd></div><div><dt>Search</dt><dd>Ctrl + F</dd></div><div><dt>Close dialog</dt><dd>Esc</dd></div><div><dt>Delete selection</dt><dd>Delete</dd></div></dl></section>
  <section><h3>About</h3><p><strong>Master Notes 1.1</strong><br/>Your notes. Your device. Your data.</p><button onClick={props.openInstall}><Download/>Install Master Notes app</button></section></div>;
}
