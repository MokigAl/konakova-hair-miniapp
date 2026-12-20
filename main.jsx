import React, {useEffect, useRef, useState} from "react";
import {createRoot} from "react-dom/client";
import "./style.css";

const api = import.meta.env.VITE_API_URL || "";
const tg = window.Telegram?.WebApp;
tg?.ready?.(); tg?.expand?.();

const seedServices = [];
const emptyService={title:"",description:"",price_label:"",duration_label:""};
const emptyPost={kind:"NEWS",title:"",body:"",published:true};
const emptyTier={name:"",discount_percent:0,visits_required:0};
const statusNames={new:"НОВАЯ",reviewing:"В РАБОТЕ",accepted:"ПРИНЯТА",rejected:"ОТКЛОНЕНА",completed:"ЗАВЕРШЕНА",cancelled:"ОТМЕНЕНА"};
const dateKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const monthLabel=d=>d.toLocaleDateString("ru-RU",{month:"long",year:"numeric"});
function StoryThumb({st}){return st.media_type==="video"?<video src={st.media_url+"#t=0.1"} muted playsInline preload="metadata"/>:<img src={st.media_url} alt="" draggable={false}/>}
function groupStories(list){
 const out=[],done=new Set();
 list.forEach(st=>{
  if(!st.folder){out.push({type:"story",story:st});return}
  if(done.has(st.folder))return;done.add(st.folder);
  out.push({type:"folder",name:st.folder,items:list.filter(x=>x.folder===st.folder).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at))});
 });
 return out;
}
function App(){
 const [tab,setTab]=useState("home");
 const [services,setServices]=useState(seedServices),[posts,setPosts]=useState([]);
 const [profile,setProfile]=useState(null),[loyalty,setLoyalty]=useState({name:"NEW",discount:0,visits:0});
 const [requests,setRequests]=useState([]),[myRequests,setMyRequests]=useState([]);
 const [tiers,setTiers]=useState([]),[adminPosts,setAdminPosts]=useState([]),[stories,setStories]=useState([]),[adminStories,setAdminStories]=useState([]),[members,setMembers]=useState([]);
 const [admin,setAdmin]=useState(false),[adminTab,setAdminTab]=useState("requests");
 const [busyDates,setBusyDates]=useState([]),[calendarMonth,setCalendarMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [availabilityBlocks,setAvailabilityBlocks]=useState([]),[scheduleDrafts,setScheduleDrafts]=useState({});
 const [busyDraft,setBusyDraft]=useState({city:"Москва",date:dateKey(new Date()),endDate:dateKey(new Date()),allDay:true,startTime:"10:00",endTime:"20:00",note:""});
 const [busy,setBusy]=useState(false),[toast,setToast]=useState("");const [editingRequestId,setEditingRequestId]=useState(null);
 const [photoLinks,setPhotoLinks]=useState({});
 const [draftService,setDraftService]=useState(emptyService),[draftPost,setDraftPost]=useState(emptyPost),[draftTier,setDraftTier]=useState(emptyTier),[storyTitle,setStoryTitle]=useState(""),[storyFile,setStoryFile]=useState(null),[storyBody,setStoryBody]=useState(""),[storyDuration,setStoryDuration]=useState("7"),[storyActionLabel,setStoryActionLabel]=useState(""),[storyActionUrl,setStoryActionUrl]=useState("");
 const [form,setForm]=useState({name:"",phone:"",city:"Москва",preferredDate:"",service:"",history:"",henna:"Не помню",toners:"Нет",procedures:"",darkened:"Не помню",condition:"Нормальное",desired:"",contactTime:"",comment:"",consent:false});
 const [photos,setPhotos]=useState([]),[referencePhotos,setReferencePhotos]=useState([]);
 const [servicePhotoFiles,setServicePhotoFiles]=useState({});
 const [activeStoryIndex,setActiveStoryIndex]=useState(null),[storyProgress,setStoryProgress]=useState(0),[viewedStories,setViewedStories]=useState([]);
 const touchStart=useRef(null),touchMoved=useRef(false);
 const [readyId,setReadyId]=useState(null),[storyHold,setStoryHold]=useState(false),[storyDrag,setStoryDrag]=useState(0),[queue,setQueue]=useState([]),[storyFolder,setStoryFolder]=useState("");
 const elapsed=useRef(0),gesture=useRef(null),videoEl=useRef(null);
 const user=tg?.initDataUnsafe?.user;
 const headers={"x-telegram-init-data":tg?.initData||""};
 const flash=(s)=>{setToast(s);setTimeout(()=>setToast(""),3000)};
 async function jsonFetch(path,options={}){
  const r=await fetch(api+path,{...options,headers:{...headers,...(options.headers||{})}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||"Ошибка запроса");
  return d;
 }
 async function load(){
  try{
   const d=await jsonFetch("/api/public");
   setServices(d.services||[]);setPosts(d.posts||[]);setStories(d.stories||[]);
   if(!tg){return;}
   if(!tg.initData){return;}
   if(!user){return;}
   try{
    const m=await jsonFetch("/api/me");
    setProfile(m.profile);setLoyalty(m.loyalty||{name:"NEW",discount:0,visits:0});setAdmin(!!m.admin);
    
    if(m.admin){setTab("admin");await refreshAdmin();}
    const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);const seen=await jsonFetch("/api/my-story-views").catch(()=>[]);setViewedStories(seen);
   }catch(e){}
  }catch(e){}
 }
 useEffect(()=>{load()},[]);
 function markStorySeen(story){
  if(!story)return;
  setViewedStories(prev=>prev.includes(story.id)?prev:[...prev,story.id]);
  jsonFetch("/api/stories/"+story.id+"/view",{method:"POST"}).catch(()=>{});
 }
 function resetStoryClock(){elapsed.current=0;setStoryProgress(0);}
 function openGroup(list,start){resetStoryClock();setQueue(list);setActiveStoryIndex(start||0);}
 function openSingle(st){const singles=stories.filter(x=>!x.folder);openGroup(singles,Math.max(0,singles.findIndex(x=>x.id===st.id)))}
 function openFolder(item){const first=item.items.findIndex(x=>!viewedStories.includes(x.id));openGroup(item.items,first<0?0:first)}
 function nextStory(){resetStoryClock();setActiveStoryIndex(i=>i===null?null:i<queue.length-1?i+1:null);}
 function previousStory(){resetStoryClock();setActiveStoryIndex(i=>i===null?null:Math.max(0,i-1));}
 function closeStory(){gesture.current=null;setStoryHold(false);setStoryDrag(0);setActiveStoryIndex(null);}
 const activeStory=activeStoryIndex===null?null:queue[activeStoryIndex];
 const storyReady=!!activeStory&&readyId===activeStory.id;
 useEffect(()=>{
  if(activeStoryIndex===null||!activeStory)return;
  markStorySeen(activeStory);
  const upcoming=queue[activeStoryIndex+1];
  if(upcoming&&upcoming.media_type!=="video"){const img=new Image();img.src=upcoming.media_url}
 },[activeStoryIndex]);
 useEffect(()=>{
  if(activeStoryIndex===null||!activeStory||activeStory.media_type==="video"||!storyReady||storyHold)return;
  let last=Date.now();
  const timer=setInterval(()=>{
   const now=Date.now();elapsed.current+=now-last;last=now;
   const value=Math.min(100,elapsed.current/6500*100);
   setStoryProgress(value);
   if(value>=100){clearInterval(timer);nextStory();}
  },40);
  return ()=>clearInterval(timer);
 },[activeStoryIndex,storyReady,storyHold]);
 useEffect(()=>{
  const v=videoEl.current;if(!v)return;
  if(storyHold)v.pause();else{const r=v.play?.();if(r&&r.catch)r.catch(()=>{})}
 },[storyHold,activeStoryIndex]);
 useEffect(()=>{
  if(activeStoryIndex===null)return;
  const onKey=e=>{if(e.key==="Escape")closeStory();else if(e.key==="ArrowRight")nextStory();else if(e.key==="ArrowLeft")previousStory()};
  window.addEventListener("keydown",onKey);
  tg?.disableVerticalSwipes?.();
  const wasFull=!!tg?.isFullscreen;
  if(!wasFull){try{tg?.requestFullscreen?.()}catch(_){}}
  return ()=>{window.removeEventListener("keydown",onKey);tg?.enableVerticalSwipes?.();if(!wasFull){try{tg?.exitFullscreen?.()}catch(_){}}};
 },[activeStoryIndex===null]);
 function storyDown(e){
  if(e.target.closest("button,a"))return;
  gesture.current={x:e.clientX,y:e.clientY,t:Date.now(),mode:"",dx:0,dy:0};
  setStoryHold(true);
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch(_){}
 }
 function storyMove(e){
  const g=gesture.current;if(!g)return;
  g.dx=e.clientX-g.x;g.dy=e.clientY-g.y;
  if(!g.mode){
   if(Math.abs(g.dy)>10&&Math.abs(g.dy)>Math.abs(g.dx)&&g.dy>0)g.mode="v";
   else if(Math.abs(g.dx)>10&&Math.abs(g.dx)>Math.abs(g.dy))g.mode="h";
  }
  if(g.mode==="v")setStoryDrag(Math.max(0,g.dy));
 }
 function storyUp(e){
  const g=gesture.current;if(!g)return;
  gesture.current=null;setStoryHold(false);setStoryDrag(0);
  if(g.mode==="v"){if(g.dy>110)closeStory();return}
  if(g.mode==="h"){if(g.dx<-60)nextStory();else if(g.dx>60)previousStory();return}
  if(Date.now()-g.t<280){const rect=e.currentTarget.getBoundingClientRect();if(e.clientX<rect.left+rect.width*.32)previousStory();else nextStory()}
 }
 function storyCancel(){gesture.current=null;setStoryHold(false);setStoryDrag(0)}
 async function shareStory(story){
  const url=story.action_url;if(!url)return;
  setStoryHold(true);
  try{
   if(navigator.share)await navigator.share({title:story.title||"KONAKOVA HAIR",url});
   else{await navigator.clipboard.writeText(url);flash("Ссылка скопирована")}
  }catch(err){
   if(err?.name!=="AbortError"){try{await navigator.clipboard.writeText(url);flash("Ссылка скопирована")}catch(_){flash("Не удалось поделиться")}}
  }
  setStoryHold(false);
 }
 function storyAge(iso){if(!iso)return"";const m=Math.max(0,(Date.now()-new Date(iso).getTime())/60000);if(m<60)return"ТОЛЬКО ЧТО";if(m<1440)return Math.floor(m/60)+" Ч НАЗАД";return Math.floor(m/1440)+" Д НАЗАД"}
 function openStoryLink(e,url){e.stopPropagation();if(tg?.openTelegramLink&&/^https:\/\/t\.me\//i.test(url)){e.preventDefault();tg.openTelegramLink(url)}}
 async function refreshAdmin(){
  try{
   const [r,s,t,p,st,mem,blocks]=await Promise.all([
    jsonFetch("/api/admin/requests"),jsonFetch("/api/admin/services"),
    jsonFetch("/api/admin/loyalty-tiers"),jsonFetch("/api/admin/posts"),jsonFetch("/api/admin/stories"),jsonFetch("/api/admin/loyalty-members"),jsonFetch("/api/admin/availability")
   ]);
   setRequests(r);setServices(s);setTiers(t);setAdminPosts(p);setAdminStories(st);setMembers(mem);setAvailabilityBlocks(blocks||[]);
  }catch(e){flash(e.message)}
 }
 async function saveAdmin(path,method,payload){
  try{await jsonFetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});await refreshAdmin();const publicData=await jsonFetch("/api/public");setStories(publicData.stories||[]);flash("Сохранено");return true}
  catch(e){flash(e.message);return false}
 }
 function editRequest(x){
  setEditingRequestId(x.id);
  setForm({name:x.name||"",phone:x.phone||"",telegramUsername:x.telegram_username||"",city:x.city||"Москва",preferredDate:x.preferred_date||"",service:x.service||"",history:x.history||"",henna:x.henna||"Не помню",toners:x.toners||"Нет",procedures:x.procedures||"",darkened:x.darkened||"Не помню",condition:x.hair_condition||"Не могу оценить",desired:x.desired_result||"",contactTime:x.contact_time||"",comment:x.comment||"",consent:true});
  setPhotos([]);setReferencePhotos([]);setTab("booking");
 }
 async function cancelRequest(id){
  if(!window.confirm("Отменить заявку? Это действие нельзя будет отменить."))return;
  try{await jsonFetch("/api/my-requests/"+id+"/cancel",{method:"POST"});const history=await jsonFetch("/api/my-requests");setMyRequests(history);flash("Заявка отменена");}
  catch(e){flash(e.message);const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history)}
 }

 useEffect(()=>{if(!form.city)return;const from=dateKey(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1));const to=dateKey(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0));jsonFetch(`/api/availability?city=${encodeURIComponent(form.city)}&from=${from}&to=${to}`).then(d=>setBusyDates(d.busyDates||[])).catch(()=>setBusyDates([]));},[form.city,calendarMonth]);
 const calendarYear=calendarMonth.getFullYear(),calendarMonthIndex=calendarMonth.getMonth(),monthDays=new Date(calendarYear,calendarMonthIndex+1,0).getDate(),calendarOffset=(new Date(calendarYear,calendarMonthIndex,1).getDay()+6)%7;
 const calendarCells=[...Array(calendarOffset).fill(null),...Array.from({length:monthDays},(_,i)=>new Date(calendarYear,calendarMonthIndex,i+1))];
 async function scheduleRequest(id){const d=scheduleDrafts[id]||{};if(!d.city||!d.date||!d.time)return flash("Укажи город, дату и время");try{await jsonFetch(`/api/admin/requests/${id}/schedule`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)});await refreshAdmin();flash("Запись подтверждена, клиент получил сообщение");}catch(e){flash(e.message)}}
 async function addBusyBlock(e){e.preventDefault();try{await jsonFetch("/api/admin/availability",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(busyDraft)});await refreshAdmin();flash("Занятое время добавлено");}catch(e){flash(e.message)}}
 async function removeBusyBlock(id){try{await jsonFetch("/api/admin/availability/"+id,{method:"DELETE"});await refreshAdmin();flash("Блокировка удалена")}catch(e){flash(e.message)}}
 async function submit(e){
  e.preventDefault();
  if(!editingRequestId&&!form.consent){flash("Нужно согласие на обработку данных");return}
  if(!form.name.trim()||!form.phone.trim()){flash("Заполни имя и телефон");return}if(!form.city||!form.preferredDate){flash("Выбери город и желаемую дату");return}
  if([...photos,...referencePhotos].some(f=>f.size>8*1024*1024)){flash("Каждое фото должно быть до 8 МБ");return}
  setBusy(true);
  try{
   const payload={...form,telegramUsername:form.telegramUsername||user?.username||"",service:form.service||"Не выбрано — нужна консультация"};
   if(editingRequestId){
    await jsonFetch("/api/my-requests/"+editingRequestId,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    flash("Заявка обновлена");setEditingRequestId(null);
   }else{
    const fd=new FormData();photos.forEach(f=>fd.append("photos",f));referencePhotos.forEach(f=>fd.append("referencePhotos",f));fd.set("payload",JSON.stringify(payload));
    const r=await fetch(api+"/api/requests",{method:"POST",headers,body:fd});const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(d.error||"Не удалось отправить");
    flash("Заявка отправлена мастеру");
   }
   setForm({name:"",phone:"",telegramUsername:"",city:"Москва",preferredDate:"",service:"",history:"",henna:"Не помню",toners:"Нет",procedures:"",darkened:"Не помню",condition:"Нормальное",desired:"",contactTime:"",comment:"",consent:false});setPhotos([]);setReferencePhotos([]);setTab("profile");
   const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);
  }catch(e){flash(e.message+" · Проверь подключение сервера")}
  finally{setBusy(false)}
 }
 async function changeStatus(id,status){await saveAdmin("/api/admin/requests/"+id,"PATCH",{status})}
 async function showPhotos(id){
  try{const p=await jsonFetch(`/api/admin/requests/${id}/photos`);setPhotoLinks(x=>({...x,[id]:p}))}
  catch(e){flash(e.message)}
 }
 async function addService(e){e.preventDefault();if(await saveAdmin("/api/admin/services","POST",draftService))setDraftService(emptyService)}
 async function addPost(e){e.preventDefault();if(await saveAdmin("/api/admin/posts","POST",draftPost))setDraftPost(emptyPost)}
 async function addTier(e){e.preventDefault();if(await saveAdmin("/api/admin/loyalty-tiers","POST",draftTier))setDraftTier(emptyTier)}
 const nav=[["home","Главная"],["services","Услуги"],["booking","Запись"],["loyalty","Карта"],["profile","Профиль"]];
 return <div className="app">
  <header><div className="brand">KONAKOVA<br/>HAIR</div></header>
  {tab==="home"&&<main><section className="home-stories"><div className="section-head"><span>ИСТОРИИ</span><span>{stories.length?String(stories.length).padStart(2,"0"):""}</span></div>{stories.length?<div className="stories-row">{groupStories(stories).map(item=>item.type==="folder"?(()=>{const n=item.items.length,cover=item.items[n-1],others=item.items.slice(0,-1).slice(-2),unseen=item.items.some(x=>!viewedStories.includes(x.id));return <button className={"folder-card "+(unseen?"unseen":"seen")} key={"f-"+item.name} onClick={()=>openFolder(item)} aria-label={"Папка: "+item.name}><span className="folder-back"/>{others.map((o,k)=><span className={"folder-sheet s"+(k+1)} key={o.id}><StoryThumb st={o}/></span>)}<span className="folder-front"><StoryThumb st={cover}/><b className="folder-count">{String(n).padStart(2,"0")}</b><small>{item.name}</small></span></button>})():(()=>{const st=item.story;return <button className={"story-bubble "+(viewedStories.includes(st.id)?"seen":"unseen")} key={st.id} onClick={()=>openSingle(st)}><span><StoryThumb st={st}/>{st.media_type==="video"&&<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 18 12l-9 5.5z"/></svg>}</span><small>{st.title||"KONAKOVA HAIR"}</small></button>})())}</div>:<div className="empty stories-empty">НОВЫЕ ИСТОРИИ СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}</section><div className="hero"><div className="eyebrow">KONAKOVA HAIR / COLOR EXPERT</div><h1>ЦВЕТ —<br/><em>ЭТО ИСКУССТВО.</em></h1><p>Персональная работа с цветом и качеством волос. Каждая история начинается с консультации.</p><button className="black" onClick={()=>setTab("booking")}>ОСТАВИТЬ ЗАЯВКУ <span aria-hidden="true"><svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></span></button><div className="hero-num">COLOR EXPERT</div></div><section className="about-intro"><div className="about-topline"><span className="about-kicker">ЗНАКОМСТВО С МАСТЕРОМ</span><span className="about-index">01 / MASTER</span></div><div className="about-brand">QWEENBLOND <span>SARANSK</span></div><div className="about-master-heading"><div className="about-monogram" aria-hidden="true">НК</div><div><small>КОЛОРИСТ · САРАНСК</small><h2>Наталья<br/><em>Конакова.</em></h2></div></div><p className="about-lead">Цвет, который подходит именно вам.</p><p>Я Наталья Конакова — колорист из Саранска. Более 13 лет работаю в бьюти-сфере и помогаю находить свой идеальный оттенок.</p><p>В работе для меня важны индивидуальный подход, бережное отношение к волосам и красивый результат, который хочется носить.</p><div className="about-facts"><div><strong>13<span>+</span></strong><small>ЛЕТ В БЬЮТИ-СФЕРЕ</small></div><div><strong>01</strong><small>ИНДИВИДУАЛЬНЫЙ ПОДХОД</small></div><div><strong>Q.</strong><small>QWEENBLOND SARANSK</small></div></div><div className="about-signature">НАТАЛЬЯ КОНАКОВА <span>·</span> COLOR EXPERT</div></section><section><div className="section-head"><span>02 / SERVICES</span><span>ПОПУЛЯРНЫЕ</span></div>{services.length?<><div className="service-list">{services.slice().sort((a,b)=>(b.booking_count||0)-(a.booking_count||0)).slice(0,3).map((s,i)=><div className="service-row" key={s.id}><b>0{i+1}</b><div><strong>{s.title}</strong><small>{s.duration||s.duration_label}</small></div><span>{s.price||s.price_label}</span></div>)}</div><button className="line" onClick={()=>setTab("services")}>ВСЕ УСЛУГИ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button></>:<div className="empty">ПОКА НЕТ АКТУАЛЬНЫХ УСЛУГ<br/>МОЖНО ОСТАВИТЬ ЗАЯВКУ НА КОНСУЛЬТАЦИЮ</div>}</section><section><div className="section-head"><span>АКТУАЛЬНОЕ</span><span>NEWS & EVENTS</span></div>{posts.length?posts.map(p=><article className="post" key={p.id}><small>{p.kind||"НОВОСТИ"}</small><h2>{p.title}</h2><p>{p.body}</p></article>):<div className="empty">НОВОСТИ И СПЕЦИАЛЬНЫЕ ПРЕДЛОЖЕНИЯ<br/>СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}</section></main>}
  {tab==="services"&&<main><div className="page-title"><small>02 / MENU</small><h1>УСЛУГИ<span>.</span></h1></div>{services.length?services.filter(s=>s.active!==false).map((s,i)=><article className="service-card" key={s.id}><div className="section-head"><span>0{i+1}</span><span>{s.duration||s.duration_label}</span></div>{s.photo_urls?.length>0&&<div className="service-gallery">{s.photo_urls.map((u,j)=><img key={u} src={u} alt={s.title+" "+(j+1)}/>)}</div>}<h2>{s.title}</h2><p>{s.description}</p><strong>{s.price||s.price_label}</strong><p className="service-popularity">ЗАЯВОК: {s.booking_count||0}</p><button className="line" onClick={()=>{setForm({...form,service:s.title});setTab("booking")}}>ВЫБРАТЬ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button></article>):<div className="empty">СЕЙЧАС НЕТ АКТУАЛЬНЫХ УСЛУГ</div>}</main>}
  {tab==="booking"&&<main><div className="page-title"><small>03 / CONSULTATION</small><h1>{editingRequestId?"ИЗМЕНЕНИЕ":"ЗАПИСЬ"}<span>.</span></h1><p>{editingRequestId?"Изменить заявку можно только до начала её обработки мастером.":"Заполни анкету максимально подробно — это поможет оценить историю волос до консультации."}</p></div><form onSubmit={submit} className="booking">
   <label>ИМЯ *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Как к тебе обращаться"/></label>
   <div className="two contact-fields"><label>ТЕЛЕФОН *<input required type="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+7 ___ ___-__-__"/></label><label>TELEGRAM USERNAME<input value={form.telegramUsername||user?.username||""} onChange={e=>setForm({...form,telegramUsername:e.target.value})} placeholder="@username"/></label></div>
   <div className="two booking-location"><label>ГОРОД ЗАПИСИ<select value={form.city} onChange={e=>{setForm({...form,city:e.target.value,preferredDate:""});setBusyDates([])}}><option>Москва</option><option>Саранск</option></select></label><div className="calendar-selected"><small>ВЫБРАННАЯ ДАТА</small><strong>{form.preferredDate?new Date(form.preferredDate+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}):"Не выбрана"}</strong></div></div>
   <section className="booking-calendar"><div className="calendar-head"><button type="button" onClick={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex-1,1))} aria-label="Предыдущий месяц">‹</button><strong>{monthLabel(calendarMonth)}</strong><button type="button" onClick={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex+1,1))} aria-label="Следующий месяц">›</button></div><div className="calendar-grid calendar-weekdays">{["ПН","ВТ","СР","ЧТ","ПТ","СБ","ВС"].map(x=><span key={x}>{x}</span>)}</div><div className="calendar-grid">{calendarCells.map((d,i)=>{if(!d)return <span key={"empty"+i}/>;const key=dateKey(d),disabled=d<new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate())||busyDates.includes(key);return <button type="button" key={key} disabled={disabled} className={form.preferredDate===key?"selected":""} onClick={()=>setForm({...form,preferredDate:key})}>{d.getDate()}</button>})}</div><small className="hint">Показываем только свободные даты. Время мастер согласует с тобой отдельно в Telegram.</small></section>
   <label>ЖЕЛАЕМАЯ УСЛУГА<select value={form.service} onChange={e=>setForm({...form,service:e.target.value})}><option value="">Пока не выбрана / консультация</option>{services.filter(s=>s.active!==false).map(s=><option key={s.id}>{s.title}</option>)}</select></label>
   <label>ИСТОРИЯ ВОЛОС ЗА ПОСЛЕДНИЕ 2–3 ГОДА *<textarea required value={form.history} onChange={e=>setForm({...form,history:e.target.value})} placeholder="Окрашивания, осветления, домашние эксперименты…"/></label>
   <div className="two"><label>ХНА?<select value={form.henna} onChange={e=>setForm({...form,henna:e.target.value})}><option>Нет</option><option>Да</option><option>Не помню</option></select></label><label>ТОНИРУЮЩИЕ СРЕДСТВА?<select value={form.toners} onChange={e=>setForm({...form,toners:e.target.value})}><option>Нет</option><option>Да</option><option>Не помню</option></select></label></div>
   <label>КЕРАТИН / БОТОКС / НАНОПЛАСТИКА И ДРУГОЕ<textarea value={form.procedures} onChange={e=>setForm({...form,procedures:e.target.value})} placeholder="Что делали и когда?"/></label>
   <label>БЛОНД ЗАТЕМНЯЛИ ИЛИ ПЕРЕКРАШИВАЛИ?<select value={form.darkened} onChange={e=>setForm({...form,darkened:e.target.value})}><option>Не помню</option><option>Нет</option><option>Да</option><option>Частично</option></select></label>
   <label>СОСТОЯНИЕ ВОЛОС<select value={form.condition} onChange={e=>setForm({...form,condition:e.target.value})}>{["Хорошее","Сухие","Пористые","Повреждённые / ломкие","Путаются","Не могу оценить"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>ЖЕЛАЕМЫЙ РЕЗУЛЬТАТ *<div className="desired-field-row"><textarea required value={form.desired} onChange={e=>setForm({...form,desired:e.target.value})} placeholder="Опиши результат или оттенок"/><label className="reference-picker">ДОБАВИТЬ РЕФЕРЕНС<input type="file" accept="image/*" multiple onChange={e=>setReferencePhotos(Array.from(e.target.files||[]).slice(0,5))}/></label></div><small className="hint">Можно прикрепить до 5 фото-референсов.</small></label>
   <label>ФОТО ТЕКУЩИХ ВОЛОС<input type="file" accept="image/*" multiple onChange={e=>setPhotos(Array.from(e.target.files||[]).slice(0,5))}/><small className="hint">До 5 фото, максимум 8 МБ каждое.</small></label>
   {photos.length>0&&<div className="file-note">Фото текущих волос: {photos.length}</div>}
   {referencePhotos.length>0&&<div className="file-note">Фото-референсы: {referencePhotos.length}</div>}
   <label>УДОБНОЕ ВРЕМЯ ДЛЯ СВЯЗИ<input value={form.contactTime} onChange={e=>setForm({...form,contactTime:e.target.value})} placeholder="Например, после 18:00"/></label>
   <label>ДОПОЛНИТЕЛЬНО<textarea value={form.comment} onChange={e=>setForm({...form,comment:e.target.value})}/></label>
   <label className="consent"><input type="checkbox" checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> Я согласен(на) на обработку персональных данных для рассмотрения заявки.</label>
   <button className="black full" disabled={busy}>{busy?"СОХРАНЯЕМ…":<>{editingRequestId?"СОХРАНИТЬ ИЗМЕНЕНИЯ":"ОТПРАВИТЬ ЗАЯВКУ"} <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></>}</button>
  </form></main>}
  {tab==="loyalty"&&<main><div className="page-title"><small>04 / PRIVILEGE</small><h1>LOYALTY<span>.</span></h1><p>Твоя персональная карта привилегий.</p></div><div className="loyalty-card"><small>KONAKOVA HAIR / MEMBER CARD</small><div className="tier">{loyalty.name||"NEW"}</div><div className="discount">{loyalty.discount||0}<sup>%</sup></div><div className="loyalty-foot"><span>ТВОЯ СКИДКА</span><span>ВИЗИТОВ: {loyalty.visits||0}</span></div><div className="loyalty-id">ID КАРТЫ · {loyalty.card_number||user?.id||"—"}</div></div><p className="muted">Карта персональная и привязана к твоему Telegram ID: {user?.id||"—"}.</p></main>}
  {tab==="profile"&&<main><div className="page-title"><small>05 / ACCOUNT</small><h1>ПРОФИЛЬ<span>.</span></h1></div><div className="profilebox"><div className="avatar">{(user?.first_name||"Г").slice(0,1).toUpperCase()}</div><h2>{user?.first_name||profile?.name||"Гость"} {user?.last_name||""}</h2><p>{(user?.username||profile?.telegram_username)?("@"+(user?.username||profile?.telegram_username)):"Telegram username не указан"}</p><div className="section-head"><span>СТАТУС</span><b>{loyalty.name||"NEW"} · {loyalty.discount||0}%</b></div><div className="profile-actions"><button className="line" onClick={()=>setTab("loyalty")}>МОЯ КАРТА ЛОЯЛЬНОСТИ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button><a className="contact-link" href="https://t.me/konakova_hair" target="_blank" rel="noreferrer">СВЯЗАТЬСЯ С МАСТЕРОМ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a></div></div>
   {admin&&<button className="black full" onClick={()=>{setTab("admin");refreshAdmin()}}>АДМИН-ПАНЕЛЬ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button>}
   </main>}
  {tab==="admin"&&admin&&<main><div className="page-title admin-page-title"><small>PRIVATE / MASTER ONLY</small><h1>УПРАВЛЕНИЕ<span>.</span></h1><button type="button" className="client-view-switch" onClick={()=>setTab("home")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg><span>ПЕРЕЙТИ НА САЙТ ДЛЯ КЛИЕНТОВ</span><svg className="switch-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><section className="admin-overview"><div className="admin-welcome"><div><small>ПАНЕЛЬ МАСТЕРА</small><h2>Рабочее пространство</h2><p>Заявки, расписание и управление салоном — в одном месте.</p></div><button type="button" className="admin-refresh" onClick={refreshAdmin} aria-label="Обновить данные"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/></svg></button></div><div className="admin-stats"><button type="button" onClick={()=>setAdminTab("requests")} className={adminTab==="requests"?"stat-active":""}><strong>{requests.filter(x=>x.status==="new"||x.status==="reviewing").length}</strong><span>Новые заявки</span></button><button type="button" onClick={()=>setAdminTab("bookings")} className={adminTab==="bookings"?"stat-active":""}><strong>{requests.filter(x=>x.scheduled_at||x.status==="accepted").length}</strong><span>Записи</span></button><button type="button" onClick={()=>setAdminTab("calendar")} className={adminTab==="calendar"?"stat-active":""}><strong>{availabilityBlocks.length}</strong><span>Блокировки</span></button></div></section><div className="admin-section-caption"><span>УПРАВЛЕНИЕ</span><small>ВЫБЕРИ РАЗДЕЛ</small></div><div className="admin-tabs">{[["requests","Заявки","Новые обращения"],["bookings","Записи","Клиенты и время"],["calendar","Календарь","Свободные даты"],["services","Услуги","Прайс и фото"],["posts","Публикации","Новости и акции"],["stories","Сторис","Фото и видео"],["loyalty","Карты","Клиенты и уровни"]].map(([id,label,desc],i)=><button type="button" key={id} className={adminTab===id?"chosen":""} onClick={()=>setAdminTab(id)}><span className="admin-tab-number">0{i+1}</span><span className="admin-tab-copy"><b>{label}</b><small>{desc}</small></span><span className="admin-tab-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M7 6h11v11"/></svg></span></button>)}</div><div className="admin-current-section"><span>{({requests:"ВХОДЯЩИЕ ЗАЯВКИ",bookings:"ЗАПИСИ КЛИЕНТОВ",calendar:"РАСПИСАНИЕ И ЗАНЯТОЕ ВРЕМЯ",services:"УСЛУГИ И ПРАЙС",posts:"ПУБЛИКАЦИИ",stories:"ИСТОРИИ",loyalty:"КАРТЫ ЛОЯЛЬНОСТИ"})[adminTab]}</span><small>{adminTab==="requests"?requests.length+" ВСЕГО":adminTab==="bookings"?requests.filter(x=>x.scheduled_at||x.status==="accepted"||x.status==="completed").length+" ВСЕГО":""}</small></div>
   {adminTab==="requests"&&(requests.length?requests.map(r=><article className="admin-request" key={r.id}><div className="section-head"><b>{r.name}</b><span>{statusNames[r.status]||r.status}</span></div><p>{r.service}</p><p>{r.phone} · {r.telegram_username?"@"+r.telegram_username:"Telegram username не указан"}</p><details className="request-details"><summary>Подробности заявки <span>История волос, пожелания и даты</span></summary><p className="muted">Telegram ID: {r.telegram_id} · Создана: {r.created_at?new Date(r.created_at).toLocaleString("ru-RU"):"—"} · № {r.id}</p><p className="muted">История волос: {r.history||"—"}</p><p className="muted">Желаемый результат: {r.desired_result||"—"}</p><p className="muted">Хна: {r.henna||"—"} · Тонирующие: {r.toners||"—"} · Процедуры: {r.procedures||"—"}</p><p className="muted">Затемнение: {r.darkened||"—"} · Состояние: {r.hair_condition||"—"}</p><p className="muted">Город: {r.city||"—"} · Желаемая дата клиента: {r.preferred_date?new Date(r.preferred_date+"T12:00:00").toLocaleDateString("ru-RU"):"—"}</p>{r.scheduled_at&&<p className="muted">Подтверждённая запись: {new Date(r.scheduled_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"})} МСК</p>}<p className="muted">Удобное время для связи: {r.contact_time||"не указано"}</p>{r.comment&&<p className="muted">Комментарий: {r.comment}</p>}</details><button className="line" onClick={()=>showPhotos(r.id)}>ПОКАЗАТЬ ФОТО ({(r.photo_paths?.length||0)+(r.reference_photo_paths?.length||0)})</button>{(photoLinks[r.id]||[]).map((p,i)=><a className="photo-preview" key={p.path} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={p.kind==="reference"?"Референс":"Фото волос"}/><small>{p.kind==="reference"?"РЕФЕРЕНС":"ФОТО ВОЛОС"} {i+1}</small></a>)}<div className="actions request-admin-actions">{["new","reviewing","accepted","rejected","completed"].map(s=><button className={s==="accepted"?"request-action-primary":s==="rejected"?"request-action-danger":""} key={s} onClick={()=>changeStatus(r.id,s)}>{statusNames[s]}</button>)}</div>{r.status==="accepted"&&<div className="schedule-box"><small>НАЗНАЧИТЬ ВРЕМЯ ЗАПИСИ</small><div className="two"><label>ГОРОД<select value={(scheduleDrafts[r.id]||{}).city||r.city||"Москва"} onChange={e=>setScheduleDrafts(x=>({...x,[r.id]:{...(x[r.id]||{}),city:e.target.value}}))}><option>Москва</option><option>Саранск</option></select></label><label>ДАТА<input type="date" value={(scheduleDrafts[r.id]||{}).date||r.preferred_date||""} onChange={e=>setScheduleDrafts(x=>({...x,[r.id]:{...(x[r.id]||{}),date:e.target.value}}))}/></label></div><div className="two"><label>НАЧАЛО<input type="time" value={(scheduleDrafts[r.id]||{}).time||""} onChange={e=>setScheduleDrafts(x=>({...x,[r.id]:{...(x[r.id]||{}),time:e.target.value}}))}/></label><label>ОКОНЧАНИЕ<input type="time" value={(scheduleDrafts[r.id]||{}).endTime||""} onChange={e=>setScheduleDrafts(x=>({...x,[r.id]:{...(x[r.id]||{}),endTime:e.target.value}}))}/></label></div><button className="request-action-primary" onClick={()=>scheduleRequest(r.id)}>ПОДТВЕРДИТЬ ЗАПИСЬ</button></div>}</article>):<div className="empty">ЗАЯВОК НЕТ</div>)}
   {adminTab==="bookings"&&<section className="admin-bookings"><div className="section-head"><span>ЗАПИСИ КЛИЕНТОВ</span><span>{requests.filter(r=>r.scheduled_at||r.status==="accepted"||r.status==="completed").length}</span></div>{requests.filter(r=>r.scheduled_at||r.status==="accepted"||r.status==="completed").length?requests.filter(r=>r.scheduled_at||r.status==="accepted"||r.status==="completed").map(r=><article className="history-card" key={r.id}><div className="section-head"><b>{r.name}</b><span>{statusNames[r.status]||r.status}</span></div><p>{r.service||"Услуга не указана"}</p><p className="muted">{r.city||"—"} · {r.scheduled_at?new Date(r.scheduled_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"})+" МСК": "Дата и время ещё не назначены"}</p><p className="muted">{r.phone} · {r.telegram_username?"@"+r.telegram_username:"Telegram не указан"}</p><p className="muted">Желаемый результат: {r.desired_result||"—"}</p></article>):<div className="empty">ПОДТВЕРЖДЁННЫХ ЗАПИСЕЙ ПОКА НЕТ</div>}</section>
}
   {adminTab==="calendar"&&<section className="admin-calendar"><div className="section-head"><span>ЗАНЯТОЕ ВРЕМЯ</span><span>{availabilityBlocks.length}</span></div><form className="admin-form" onSubmit={addBusyBlock}><h2>ДОБАВИТЬ БЛОКИРОВКУ</h2><label>ГОРОД<select value={busyDraft.city} onChange={e=>setBusyDraft(x=>({...x,city:e.target.value}))}><option>Москва</option><option>Саранск</option></select></label><label>ДАТА<input type="date" required value={busyDraft.date} onChange={e=>setBusyDraft(x=>({...x,date:e.target.value,endDate:e.target.value}))}/></label><label className="consent"><input type="checkbox" checked={busyDraft.allDay} onChange={e=>setBusyDraft(x=>({...x,allDay:e.target.checked}))}/> Занят весь день</label>{busyDraft.allDay?<label>ПОСЛЕДНИЙ ДЕНЬ (ВКЛЮЧИТЕЛЬНО)<input type="date" min={busyDraft.date} value={busyDraft.endDate} onChange={e=>setBusyDraft(x=>({...x,endDate:e.target.value}))}/></label>:<div className="two"><label>С<input type="time" value={busyDraft.startTime} onChange={e=>setBusyDraft(x=>({...x,startTime:e.target.value}))}/></label><label>ДО<input type="time" value={busyDraft.endTime} onChange={e=>setBusyDraft(x=>({...x,endTime:e.target.value}))}/></label></div>}<input placeholder="Комментарий (необязательно)" value={busyDraft.note} onChange={e=>setBusyDraft(x=>({...x,note:e.target.value}))}/><button className="black full">СОХРАНИТЬ ЗАНЯТОЕ ВРЕМЯ</button></form>{availabilityBlocks.length?availabilityBlocks.map(b=><article className="availability-item" key={b.id}><div><b>{b.city}</b><p>{new Date(b.start_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"medium",...(b.all_day?{}:{timeStyle:"short"})})}{b.all_day?" · весь день":""}</p>{b.note&&<small>{b.note}</small>}</div><button onClick={()=>removeBusyBlock(b.id)}>УДАЛИТЬ</button></article>):<div className="empty">БЛОКИРОВОК ПОКА НЕТ</div>}</section>}
   {adminTab==="services"&&<><form className="admin-form" onSubmit={addService}><h2>НОВАЯ УСЛУГА</h2><input placeholder="Название" value={draftService.title} onChange={e=>setDraftService({...draftService,title:e.target.value})} required/><textarea placeholder="Описание" value={draftService.description} onChange={e=>setDraftService({...draftService,description:e.target.value})}/><input placeholder="Цена, например от 8 000 ₽" value={draftService.price_label} onChange={e=>setDraftService({...draftService,price_label:e.target.value})}/><input placeholder="Длительность" value={draftService.duration_label} onChange={e=>setDraftService({...draftService,duration_label:e.target.value})}/><button className="black">ДОБАВИТЬ УСЛУГУ</button></form>{services.map(s=><article className="admin-request" key={s.id}><b>{s.title}</b><p>{s.price||s.price_label} · {s.duration||s.duration_label}</p>{s.photo_urls?.length>0&&<div className="service-gallery">{s.photo_urls.map(u=><img key={u} src={u} alt={s.title}/>)}</div>}<label className="upload-label">ДОБАВИТЬ ФОТО (МОЖНО НЕСКОЛЬКО)<input type="file" accept="image/*" multiple onChange={e=>setServicePhotoFiles(x=>({...x,[s.id]:Array.from(e.target.files||[])}))}/></label><button className="line" type="button" onClick={async()=>{const files=servicePhotoFiles[s.id]||[];if(!files.length)return flash("Выбери фото");const fd=new FormData();files.forEach(f=>fd.append("photos",f));try{const r=await fetch(api+"/api/admin/services/"+s.id+"/photos",{method:"POST",headers,body:fd});const d=await r.json();if(!r.ok)throw Error(d.error||"Ошибка загрузки");setServicePhotoFiles(x=>({...x,[s.id]:[]}));await refreshAdmin();flash("Фотографии добавлены")}catch(e){flash(e.message)}}}>ЗАГРУЗИТЬ ФОТО</button><div className="actions"><button onClick={()=>{const title=window.prompt("Название",s.title);if(title===null)return;const description=window.prompt("Описание",s.description||"");if(description===null)return;const price_label=window.prompt("Цена",s.price_label||s.price||"");if(price_label===null)return;const duration_label=window.prompt("Длительность",s.duration_label||s.duration||"");if(duration_label!==null)saveAdmin("/api/admin/services/"+s.id,"PATCH",{title,description,price_label,duration_label})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/services/"+s.id,"PATCH",{active:!s.active})}>{s.active===false?"ПОКАЗАТЬ":"СКРЫТЬ"}</button></div></article>)}</>}
   {adminTab==="stories"&&<><form className="admin-form" onSubmit={async e=>{e.preventDefault();if(!storyFile)return flash("Выбери фото или видео");const fd=new FormData();fd.append("title",storyTitle);fd.append("body",storyBody);fd.append("action_label",storyActionLabel);fd.append("action_url",storyActionUrl);fd.append("folder",storyFolder);fd.append("expires_in_days",storyDuration);fd.append("media",storyFile);try{const r=await fetch(api+"/api/admin/stories",{method:"POST",headers,body:fd});const d=await r.json();if(!r.ok)throw Error(d.error||"Не удалось загрузить");setStoryTitle("");setStoryBody("");setStoryActionLabel("");setStoryActionUrl("");setStoryFile(null);setStoryFolder("");setStoryDuration("7");e.target.reset();await refreshAdmin();const pub=await jsonFetch("/api/public");setStories(pub.stories||[]);flash("История опубликована")}catch(e){flash(e.message)}}}><h2>НОВАЯ ИСТОРИЯ</h2><input placeholder="Заголовок" value={storyTitle} onChange={e=>setStoryTitle(e.target.value)}/><textarea placeholder="Текст поверх фото или видео" value={storyBody} onChange={e=>setStoryBody(e.target.value)}/><input placeholder="Текст кнопки, например Смотреть" value={storyActionLabel} onChange={e=>setStoryActionLabel(e.target.value)}/><input type="url" placeholder="Ссылка кнопки (https://...)" value={storyActionUrl} onChange={e=>setStoryActionUrl(e.target.value)}/><label>СКОЛЬКО ИСТОРИЯ БУДЕТ НА САЙТЕ<select value={storyDuration} onChange={e=>setStoryDuration(e.target.value)}><option value="1">1 день</option><option value="2">2 дня</option><option value="3">3 дня</option><option value="7">Неделю</option></select></label><input list="story-folders" placeholder="Папка (необязательно), например Уход" maxLength={60} value={storyFolder} onChange={e=>setStoryFolder(e.target.value)}/><datalist id="story-folders">{[...new Set(adminStories.map(x=>x.folder).filter(Boolean))].map(f=><option key={f} value={f}/>)}</datalist><label className="upload-label">ФОТО ИЛИ ВИДЕО<input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" onChange={e=>setStoryFile(e.target.files?.[0]||null)} required/></label><small className="hint">Вертикальное фото или видео 9:16. До 20 МБ.</small><button className="black">ОПУБЛИКОВАТЬ ИСТОРИЮ</button></form>{adminStories.map(st=><article className="admin-request" key={st.id}><b>{st.title||"История"}</b><p>{st.media_type==="video"?"Видео":"Фото"} · {new Date(st.created_at).toLocaleString("ru-RU")} · до {st.expires_at?new Date(st.expires_at).toLocaleString("ru-RU"):"не задано"}{st.folder?" · ПАПКА: "+st.folder:""}</p><div className="actions"><button onClick={()=>{const folder=window.prompt("Название папки (пусто — убрать из папки)",st.folder||"");if(folder===null)return;saveAdmin("/api/admin/stories/"+st.id,"PATCH",{folder:folder.trim()})}}>{st.folder?"ИЗМЕНИТЬ ПАПКУ":"В ПАПКУ"}</button><button onClick={()=>saveAdmin("/api/admin/stories/"+st.id,"DELETE",{})}>УДАЛИТЬ</button></div></article>)}</>}{adminTab==="posts"&&<><form className="admin-form" onSubmit={addPost}><h2>НОВАЯ ПУБЛИКАЦИЯ</h2><select value={draftPost.kind} onChange={e=>setDraftPost({...draftPost,kind:e.target.value})}><option value="NEWS">НОВОСТЬ</option><option value="PROMO">АКЦИЯ</option><option value="EVENT">СОБЫТИЕ</option><option value="GIVEAWAY">РОЗЫГРЫШ</option></select><input placeholder="Заголовок" value={draftPost.title} onChange={e=>setDraftPost({...draftPost,title:e.target.value})} required/><textarea placeholder="Текст публикации" value={draftPost.body} onChange={e=>setDraftPost({...draftPost,body:e.target.value})} required/><label className="consent"><input type="checkbox" checked={draftPost.published} onChange={e=>setDraftPost({...draftPost,published:e.target.checked})}/> Опубликовать сразу</label><button className="black">СОХРАНИТЬ ПУБЛИКАЦИЮ</button></form>{adminPosts.map(p=><article className="admin-request" key={p.id}><small>{p.kind} · {p.published?"ОПУБЛИКОВАНО":"ЧЕРНОВИК"}</small><b>{p.title}</b><p>{p.body}</p><div className="actions"><button onClick={()=>{const title=window.prompt("Заголовок",p.title);if(title===null)return;const body=window.prompt("Текст",p.body);if(body!==null)saveAdmin("/api/admin/posts/"+p.id,"PATCH",{title,body})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/posts/"+p.id,"PATCH",{published:!p.published})}>{p.published?"СНЯТЬ":"ОПУБЛИКОВАТЬ"}</button><button onClick={()=>{if(window.confirm("Удалить публикацию?"))saveAdmin("/api/admin/posts/"+p.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
   {adminTab==="loyalty"&&<><h2>КАРТЫ КЛИЕНТОВ</h2>{members.map(mem=><article className="admin-request" key={mem.telegram_id}><div className="section-head"><b>{mem.name||"Клиент"}</b><span>{mem.telegram_id}</span></div><p>Карта: {mem.card_number} · {mem.tier_name||"NEW"} · {mem.discount_percent||0}%</p><p>Посещений: {mem.visits||0}</p><button className="line" onClick={()=>{const visits=window.prompt("Новое количество посещений",String(mem.visits||0));if(visits!==null)saveAdmin("/api/admin/loyalty-members/"+mem.telegram_id,"PATCH",{visits:Number(visits)})}}>ИЗМЕНИТЬ ПОСЕЩЕНИЯ</button></article>)}<form className="admin-form" onSubmit={addTier}><h2>НОВЫЙ УРОВЕНЬ</h2><input placeholder="Название уровня" value={draftTier.name} onChange={e=>setDraftTier({...draftTier,name:e.target.value.toUpperCase()})} required/><input type="number" min="0" max="100" placeholder="Скидка, %" value={draftTier.discount_percent} onChange={e=>setDraftTier({...draftTier,discount_percent:Number(e.target.value)})}/><input type="number" min="0" placeholder="Визитов для уровня" value={draftTier.visits_required} onChange={e=>setDraftTier({...draftTier,visits_required:Number(e.target.value)})}/><button className="black">ДОБАВИТЬ УРОВЕНЬ</button></form>{tiers.map(t=><article className="admin-request" key={t.id}><b>{t.name}</b><p>{t.discount_percent}% · от {t.visits_required} визитов</p><div className="actions"><button onClick={()=>{const name=window.prompt("Название уровня",t.name);if(name===null)return;const discount_percent=window.prompt("Скидка в %",String(t.discount_percent));if(discount_percent===null)return;const visits_required=window.prompt("Визитов для уровня",String(t.visits_required));if(visits_required!==null)saveAdmin("/api/admin/loyalty-tiers/"+t.id,"PATCH",{name,discount_percent:Number(discount_percent),visits_required:Number(visits_required)})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>{if(window.confirm("Удалить уровень?"))saveAdmin("/api/admin/loyalty-tiers/"+t.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
  </main>}
  {activeStory&&<div className="story-viewer" style={storyDrag?{background:`rgba(8,8,8,${Math.max(0,1-storyDrag/420)})`}:undefined} onPointerDown={storyDown} onPointerMove={storyMove} onPointerUp={storyUp} onPointerCancel={storyCancel}><div className={"story-frame"+(storyHold?" held":"")+(activeStory.action_label&&activeStory.action_url?" has-action":"")} style={storyDrag?{transform:`translateY(${storyDrag}px) scale(${1-storyDrag/1800})`,borderRadius:Math.min(24,storyDrag/6),transition:"none"}:undefined}><div className="story-progress">{queue.map((st,i)=><span key={st.id}><i style={{width:i<activeStoryIndex?"100%":i===activeStoryIndex?storyProgress+"%":"0%"}}/></span>)}</div>{activeStory.created_at&&<div className="story-head"><small>{storyAge(activeStory.created_at)}</small></div>}<button className="story-close" aria-label="Закрыть истории" onClick={closeStory}><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button>{activeStory.media_type==="video"?<video ref={videoEl} className="story-media" key={activeStory.id} src={activeStory.media_url} autoPlay playsInline onTimeUpdate={e=>{if(e.currentTarget.duration)setStoryProgress(e.currentTarget.currentTime/e.currentTarget.duration*100)}} onEnded={nextStory}/>:<img className="story-media" key={activeStory.id} src={activeStory.media_url} alt={activeStory.title||"История KONAKOVA HAIR"} draggable={false} onLoad={()=>setReadyId(activeStory.id)} onError={()=>setReadyId(activeStory.id)} ref={el=>{if(el&&el.complete&&el.naturalWidth)setReadyId(activeStory.id)}}/>}<div className="story-shade"/><div className="story-copy">{activeStory.title&&<h2>{activeStory.title}</h2>}{activeStory.body&&<p>{activeStory.body}</p>}</div>{activeStory.action_label&&activeStory.action_url&&<a className="story-action" href={activeStory.action_url} target="_blank" rel="noreferrer" onClick={e=>openStoryLink(e,activeStory.action_url)}>{activeStory.action_label}<svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>}</div></div>}{tab!=="admin"&&<nav className="bottom-dock" aria-label="Главная навигация">{nav.map(([id,label])=><button key={id} type="button" className={tab===id?"dock-item active":"dock-item"} aria-current={tab===id?"page":undefined} onClick={()=>setTab(id)}><span className="dock-icon" aria-hidden="true">{id==="home"?<svg viewBox="0 0 24 24"><path d="m3.5 10 8.5-7 8.5 7v10a1 1 0 0 1-1 1h-5.5v-6h-4v6H4.5a1 1 0 0 1-1-1z"/></svg>:id==="services"?<svg viewBox="0 0 24 24"><path d="M4 6.5h16M4 12h16M4 17.5h16"/><path d="M7 4v5M17 10v4M10 15v5"/></svg>:id==="booking"?<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 13h3M8 16.5h3M14 13h2"/></svg>:id==="loyalty"?<svg viewBox="0 0 24 24"><rect x="2.75" y="5" width="18.5" height="14" rx="2.4"/><path d="M3 9.5h18M6.5 14h4.2"/><rect x="15.2" y="12.2" width="3.1" height="2.5" rx=".45"/></svg>:<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-3.5 3-5.5 7-5.5s6.5 2 7 5.5"/></svg>}</span><span className="dock-label">{label}</span></button>)}</nav>}
  {toast&&<div className="toast">{toast}</div>}
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);
