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
function App(){
 const [tab,setTab]=useState("home");
 const [services,setServices]=useState(seedServices),[posts,setPosts]=useState([]);
 const [profile,setProfile]=useState(null),[loyalty,setLoyalty]=useState({name:"NEW",discount:0,visits:0});
 const [requests,setRequests]=useState([]),[myRequests,setMyRequests]=useState([]);
 const [tiers,setTiers]=useState([]),[adminPosts,setAdminPosts]=useState([]),[stories,setStories]=useState([]),[adminStories,setAdminStories]=useState([]),[members,setMembers]=useState([]);
 const [admin,setAdmin]=useState(false),[adminTab,setAdminTab]=useState("requests");
 const [busy,setBusy]=useState(false),[toast,setToast]=useState("");const [editingRequestId,setEditingRequestId]=useState(null);
 const [photoLinks,setPhotoLinks]=useState({});
 const [draftService,setDraftService]=useState(emptyService),[draftPost,setDraftPost]=useState(emptyPost),[draftTier,setDraftTier]=useState(emptyTier),[storyTitle,setStoryTitle]=useState(""),[storyFile,setStoryFile]=useState(null),[storyBody,setStoryBody]=useState(""),[storyActionLabel,setStoryActionLabel]=useState(""),[storyActionUrl,setStoryActionUrl]=useState("");
 const [form,setForm]=useState({name:"",phone:"",service:"",history:"",henna:"Не помню",toners:"Нет",procedures:"",darkened:"Не помню",condition:"Нормальное",desired:"",contactTime:"",comment:"",consent:false});
 const [photos,setPhotos]=useState([]),[referencePhotos,setReferencePhotos]=useState([]);
 const [servicePhotoFiles,setServicePhotoFiles]=useState({});
 const [activeStoryIndex,setActiveStoryIndex]=useState(null),[storyProgress,setStoryProgress]=useState(0),[viewedStories,setViewedStories]=useState([]);
 const touchStart=useRef(null),touchMoved=useRef(false);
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
 function openStory(index){setStoryProgress(0);setActiveStoryIndex(index);}
 function nextStory(){setStoryProgress(0);setActiveStoryIndex(i=>i===null?null:i<stories.length-1?i+1:null);}
 function previousStory(){setStoryProgress(0);setActiveStoryIndex(i=>i===null?null:Math.max(0,i-1));}
 const activeStory=activeStoryIndex===null?null:stories[activeStoryIndex];
 useEffect(()=>{
  if(activeStoryIndex===null||!activeStory)return;
  markStorySeen(activeStory);
  if(activeStory.media_type==="video")return;
  const started=Date.now(),duration=6500;
  const timer=setInterval(()=>{
   const value=Math.min(100,(Date.now()-started)/duration*100);
   setStoryProgress(value);
   if(value>=100){clearInterval(timer);nextStory();}
  },40);
  return ()=>clearInterval(timer);
 },[activeStoryIndex]);
 async function refreshAdmin(){
  try{
   const [r,s,t,p,st,mem]=await Promise.all([
    jsonFetch("/api/admin/requests"),jsonFetch("/api/admin/services"),
    jsonFetch("/api/admin/loyalty-tiers"),jsonFetch("/api/admin/posts"),jsonFetch("/api/admin/stories"),jsonFetch("/api/admin/loyalty-members")
   ]);
   setRequests(r);setServices(s);setTiers(t);setAdminPosts(p);setAdminStories(st);setMembers(mem);
  }catch(e){flash(e.message)}
 }
 async function saveAdmin(path,method,payload){
  try{await jsonFetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});await refreshAdmin();const publicData=await jsonFetch("/api/public");setStories(publicData.stories||[]);flash("Сохранено");return true}
  catch(e){flash(e.message);return false}
 }
 function editRequest(x){
  setEditingRequestId(x.id);
  setForm({name:x.name||"",phone:x.phone||"",telegramUsername:x.telegram_username||"",service:x.service||"",history:x.history||"",henna:x.henna||"Не помню",toners:x.toners||"Нет",procedures:x.procedures||"",darkened:x.darkened||"Не помню",condition:x.hair_condition||"Не могу оценить",desired:x.desired_result||"",contactTime:x.contact_time||"",comment:x.comment||"",consent:true});
  setPhotos([]);setReferencePhotos([]);setTab("booking");
 }
 async function cancelRequest(id){
  if(!window.confirm("Отменить заявку? Это действие нельзя будет отменить."))return;
  try{await jsonFetch("/api/my-requests/"+id+"/cancel",{method:"POST"});const history=await jsonFetch("/api/my-requests");setMyRequests(history);flash("Заявка отменена");}
  catch(e){flash(e.message);const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history)}
 }
 async function submit(e){
  e.preventDefault();
  if(!editingRequestId&&!form.consent){flash("Нужно согласие на обработку данных");return}
  if(!form.name.trim()||!form.phone.trim()){flash("Заполни имя и телефон");return}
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
   setForm({name:"",phone:"",telegramUsername:"",service:"",history:"",henna:"Не помню",toners:"Нет",procedures:"",darkened:"Не помню",condition:"Нормальное",desired:"",contactTime:"",comment:"",consent:false});setPhotos([]);setReferencePhotos([]);setTab("profile");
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
  {tab==="home"&&<main><section className="home-stories"><div className="section-head"><span>ИСТОРИИ</span><span>{stories.length?String(stories.length).padStart(2,"0"):""}</span></div>{stories.length?<div className="stories-row">{stories.map((st,i)=><button className={"story-bubble "+(viewedStories.includes(st.id)?"seen":"unseen")} key={st.id} onClick={()=>openStory(i)}><span>{st.media_type==="video"?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 18 12l-9 5.5z"/></svg>:<img src={st.media_url} alt=""/>}</span><small>{st.title||"KONAKOVA HAIR"}</small></button>)}</div>:<div className="empty stories-empty">НОВЫЕ ИСТОРИИ СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}</section><div className="hero"><div className="eyebrow">KONAKOVA HAIR / COLOR EXPERT</div><h1>ЦВЕТ —<br/><em>ЭТО ИСКУССТВО.</em></h1><p>Персональная работа с цветом и качеством волос. Каждая история начинается с консультации.</p><button className="black" onClick={()=>setTab("booking")}>ОСТАВИТЬ ЗАЯВКУ <span aria-hidden="true"><svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></span></button><div className="hero-num">COLOR EXPERT</div></div>
   <section><div className="section-head"><span>АКТУАЛЬНОЕ</span><span>NEWS & EVENTS</span></div>{posts.length?posts.map(p=><article className="post" key={p.id}><small>{p.kind||"НОВОСТИ"}</small><h2>{p.title}</h2><p>{p.body}</p></article>):<div className="empty">НОВОСТИ И СПЕЦИАЛЬНЫЕ ПРЕДЛОЖЕНИЯ<br/>СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}</section>
   <section><div className="section-head"><span>02 / SERVICES</span><span>ПОПУЛЯРНЫЕ</span></div>{services.length?<><div className="service-list">{services.slice().sort((a,b)=>(b.booking_count||0)-(a.booking_count||0)).slice(0,3).map((s,i)=><div className="service-row" key={s.id}><b>0{i+1}</b><div><strong>{s.title}</strong><small>{s.duration||s.duration_label}</small></div><span>{s.price||s.price_label}</span></div>)}</div><button className="line" onClick={()=>setTab("services")}>ВСЕ УСЛУГИ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button></>:<div className="empty">ПОКА НЕТ АКТУАЛЬНЫХ УСЛУГ<br/>МОЖНО ОСТАВИТЬ ЗАЯВКУ НА КОНСУЛЬТАЦИЮ</div>}</section>
  </main>}
  {tab==="services"&&<main><div className="page-title"><small>02 / MENU</small><h1>УСЛУГИ<span>.</span></h1></div>{services.length?services.filter(s=>s.active!==false).map((s,i)=><article className="service-card" key={s.id}><div className="section-head"><span>0{i+1}</span><span>{s.duration||s.duration_label}</span></div>{s.photo_urls?.length>0&&<div className="service-gallery">{s.photo_urls.map((u,j)=><img key={u} src={u} alt={s.title+" "+(j+1)}/>)}</div>}<h2>{s.title}</h2><p>{s.description}</p><strong>{s.price||s.price_label}</strong><p className="service-popularity">ЗАЯВОК: {s.booking_count||0}</p><button className="line" onClick={()=>{setForm({...form,service:s.title});setTab("booking")}}>ВЫБРАТЬ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button></article>):<div className="empty">СЕЙЧАС НЕТ АКТУАЛЬНЫХ УСЛУГ</div>}</main>}
  {tab==="booking"&&<main><div className="page-title"><small>03 / CONSULTATION</small><h1>{editingRequestId?"ИЗМЕНЕНИЕ":"ЗАПИСЬ"}<span>.</span></h1><p>{editingRequestId?"Изменить заявку можно только до начала её обработки мастером.":"Заполни анкету максимально подробно — это поможет оценить историю волос до консультации."}</p></div><form onSubmit={submit} className="booking">
   <label>ИМЯ *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Как к тебе обращаться"/></label>
   <div className="two contact-fields"><label>ТЕЛЕФОН *<input required type="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+7 ___ ___-__-__"/></label><label>TELEGRAM USERNAME<input value={form.telegramUsername||user?.username||""} onChange={e=>setForm({...form,telegramUsername:e.target.value})} placeholder="@username"/></label></div>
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
   <div className="section-head"><span>МОИ ЗАЯВКИ</span><span>{myRequests.length}</span></div>
   {myRequests.length?myRequests.map(x=><article className="history-card" key={x.id}><div className="section-head"><b>{x.service}</b><span>{statusNames[x.status]||x.status}</span></div><p>{x.desired_result||"—"}</p><p className="muted">Телефон: {x.phone} · Telegram: {x.telegram_username?"@"+x.telegram_username:"—"}</p><p className="muted">История: {x.history||"—"}</p><p className="muted">Хна: {x.henna||"—"} · Тонирующие: {x.toners||"—"} · Процедуры: {x.procedures||"—"}</p><p className="muted">Затемнение: {x.darkened||"—"} · Состояние: {x.hair_condition||"—"}</p><p className="muted">Связь: {x.contact_time||"не указано"} · Комментарий: {x.comment||"—"}</p>{x.photos?.length>0&&<div className="request-photos">{x.photos.map((p,i)=><a key={p.path} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={p.label}/><small>{p.label}</small></a>)}</div>}<small>{x.created_at?new Date(x.created_at).toLocaleString("ru-RU"):""} · № {x.id}</small>{x.status==="new"&&<div className="actions request-actions"><button onClick={()=>editRequest(x)}>ИЗМЕНИТЬ</button><button onClick={()=>cancelRequest(x.id)}>ОТМЕНИТЬ</button></div>}</article>):<div className="empty">{user?"ЗАЯВОК ПОКА НЕТ":"ОТКРОЙ MINI APP ЧЕРЕЗ TELEGRAM, ЧТОБЫ УВИДЕТЬ ИСТОРИЮ"}</div>}
  </main>}
  {tab==="admin"&&admin&&<main><div className="page-title"><small>PRIVATE / MASTER ONLY</small><h1>УПРАВЛЕНИЕ<span>.</span></h1></div><div className="admin-tabs">{[["requests","ЗАЯВКИ"],["services","УСЛУГИ"],["posts","ПУБЛИКАЦИИ"],["stories","СТОРИС"],["loyalty","КАРТЫ"]].map(([id,label])=><button key={id} className={adminTab===id?"chosen":""} onClick={()=>setAdminTab(id)}>{label}</button>)}</div>
   {adminTab==="requests"&&(requests.length?requests.map(r=><article className="admin-request" key={r.id}><div className="section-head"><b>{r.name}</b><span>{statusNames[r.status]||r.status}</span></div><p>{r.service}</p><p>{r.phone} · {r.telegram_username?"@"+r.telegram_username:"Telegram username не указан"}</p><p className="muted">Telegram ID: {r.telegram_id} · Создана: {r.created_at?new Date(r.created_at).toLocaleString("ru-RU"):"—"} · № {r.id}</p><p className="muted">История волос: {r.history||"—"}</p><p className="muted">Желаемый результат: {r.desired_result||"—"}</p><p className="muted">Хна: {r.henna||"—"} · Тонирующие: {r.toners||"—"} · Процедуры: {r.procedures||"—"}</p><p className="muted">Затемнение: {r.darkened||"—"} · Состояние: {r.hair_condition||"—"}</p><p className="muted">Удобное время: {r.contact_time||"не указано"}</p>{r.comment&&<p className="muted">Комментарий: {r.comment}</p>}<button className="line" onClick={()=>showPhotos(r.id)}>ПОКАЗАТЬ ФОТО ({(r.photo_paths?.length||0)+(r.reference_photo_paths?.length||0)})</button>{(photoLinks[r.id]||[]).map((p,i)=><a className="photo-preview" key={p.path} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={p.kind==="reference"?"Референс":"Фото волос"}/><small>{p.kind==="reference"?"РЕФЕРЕНС":"ФОТО ВОЛОС"} {i+1}</small></a>)}<div className="actions">{["new","reviewing","accepted","rejected","completed"].map(s=><button key={s} onClick={()=>changeStatus(r.id,s)}>{statusNames[s]}</button>)}</div></article>):<div className="empty">ЗАЯВОК НЕТ</div>)}
   {adminTab==="services"&&<><form className="admin-form" onSubmit={addService}><h2>НОВАЯ УСЛУГА</h2><input placeholder="Название" value={draftService.title} onChange={e=>setDraftService({...draftService,title:e.target.value})} required/><textarea placeholder="Описание" value={draftService.description} onChange={e=>setDraftService({...draftService,description:e.target.value})}/><input placeholder="Цена, например от 8 000 ₽" value={draftService.price_label} onChange={e=>setDraftService({...draftService,price_label:e.target.value})}/><input placeholder="Длительность" value={draftService.duration_label} onChange={e=>setDraftService({...draftService,duration_label:e.target.value})}/><button className="black">ДОБАВИТЬ УСЛУГУ</button></form>{services.map(s=><article className="admin-request" key={s.id}><b>{s.title}</b><p>{s.price||s.price_label} · {s.duration||s.duration_label}</p>{s.photo_urls?.length>0&&<div className="service-gallery">{s.photo_urls.map(u=><img key={u} src={u} alt={s.title}/>)}</div>}<label className="upload-label">ДОБАВИТЬ ФОТО (МОЖНО НЕСКОЛЬКО)<input type="file" accept="image/*" multiple onChange={e=>setServicePhotoFiles(x=>({...x,[s.id]:Array.from(e.target.files||[])}))}/></label><button className="line" type="button" onClick={async()=>{const files=servicePhotoFiles[s.id]||[];if(!files.length)return flash("Выбери фото");const fd=new FormData();files.forEach(f=>fd.append("photos",f));try{const r=await fetch(api+"/api/admin/services/"+s.id+"/photos",{method:"POST",headers,body:fd});const d=await r.json();if(!r.ok)throw Error(d.error||"Ошибка загрузки");setServicePhotoFiles(x=>({...x,[s.id]:[]}));await refreshAdmin();flash("Фотографии добавлены")}catch(e){flash(e.message)}}}>ЗАГРУЗИТЬ ФОТО</button><div className="actions"><button onClick={()=>{const title=window.prompt("Название",s.title);if(title===null)return;const description=window.prompt("Описание",s.description||"");if(description===null)return;const price_label=window.prompt("Цена",s.price_label||s.price||"");if(price_label===null)return;const duration_label=window.prompt("Длительность",s.duration_label||s.duration||"");if(duration_label!==null)saveAdmin("/api/admin/services/"+s.id,"PATCH",{title,description,price_label,duration_label})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/services/"+s.id,"PATCH",{active:!s.active})}>{s.active===false?"ПОКАЗАТЬ":"СКРЫТЬ"}</button></div></article>)}</>}
   {adminTab==="stories"&&<><form className="admin-form" onSubmit={async e=>{e.preventDefault();if(!storyFile)return flash("Выбери фото или видео");const fd=new FormData();fd.append("title",storyTitle);fd.append("body",storyBody);fd.append("action_label",storyActionLabel);fd.append("action_url",storyActionUrl);fd.append("media",storyFile);try{const r=await fetch(api+"/api/admin/stories",{method:"POST",headers,body:fd});const d=await r.json();if(!r.ok)throw Error(d.error||"Не удалось загрузить");setStoryTitle("");setStoryBody("");setStoryActionLabel("");setStoryActionUrl("");setStoryFile(null);e.target.reset();await refreshAdmin();const pub=await jsonFetch("/api/public");setStories(pub.stories||[]);flash("История опубликована")}catch(e){flash(e.message)}}}><h2>НОВАЯ ИСТОРИЯ</h2><input placeholder="Заголовок" value={storyTitle} onChange={e=>setStoryTitle(e.target.value)}/><textarea placeholder="Текст поверх фото или видео" value={storyBody} onChange={e=>setStoryBody(e.target.value)}/><input placeholder="Текст кнопки, например Смотреть" value={storyActionLabel} onChange={e=>setStoryActionLabel(e.target.value)}/><input type="url" placeholder="Ссылка кнопки (https://...)" value={storyActionUrl} onChange={e=>setStoryActionUrl(e.target.value)}/><label className="upload-label">ФОТО ИЛИ ВИДЕО<input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" onChange={e=>setStoryFile(e.target.files?.[0]||null)} required/></label><small className="hint">Вертикальное фото или видео 9:16. До 20 МБ.</small><button className="black">ОПУБЛИКОВАТЬ ИСТОРИЮ</button></form>{adminStories.map(st=><article className="admin-request" key={st.id}><b>{st.title||"История"}</b><p>{st.media_type==="video"?"Видео":"Фото"} · {new Date(st.created_at).toLocaleString("ru-RU")}</p><div className="actions"><button onClick={()=>saveAdmin("/api/admin/stories/"+st.id,"DELETE",{})}>УДАЛИТЬ</button></div></article>)}</>}{adminTab==="posts"&&<><form className="admin-form" onSubmit={addPost}><h2>НОВАЯ ПУБЛИКАЦИЯ</h2><select value={draftPost.kind} onChange={e=>setDraftPost({...draftPost,kind:e.target.value})}><option value="NEWS">НОВОСТЬ</option><option value="PROMO">АКЦИЯ</option><option value="EVENT">СОБЫТИЕ</option><option value="GIVEAWAY">РОЗЫГРЫШ</option></select><input placeholder="Заголовок" value={draftPost.title} onChange={e=>setDraftPost({...draftPost,title:e.target.value})} required/><textarea placeholder="Текст публикации" value={draftPost.body} onChange={e=>setDraftPost({...draftPost,body:e.target.value})} required/><label className="consent"><input type="checkbox" checked={draftPost.published} onChange={e=>setDraftPost({...draftPost,published:e.target.checked})}/> Опубликовать сразу</label><button className="black">СОХРАНИТЬ ПУБЛИКАЦИЮ</button></form>{adminPosts.map(p=><article className="admin-request" key={p.id}><small>{p.kind} · {p.published?"ОПУБЛИКОВАНО":"ЧЕРНОВИК"}</small><b>{p.title}</b><p>{p.body}</p><div className="actions"><button onClick={()=>{const title=window.prompt("Заголовок",p.title);if(title===null)return;const body=window.prompt("Текст",p.body);if(body!==null)saveAdmin("/api/admin/posts/"+p.id,"PATCH",{title,body})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/posts/"+p.id,"PATCH",{published:!p.published})}>{p.published?"СНЯТЬ":"ОПУБЛИКОВАТЬ"}</button><button onClick={()=>{if(window.confirm("Удалить публикацию?"))saveAdmin("/api/admin/posts/"+p.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
   {adminTab==="loyalty"&&<><h2>КАРТЫ КЛИЕНТОВ</h2>{members.map(mem=><article className="admin-request" key={mem.telegram_id}><div className="section-head"><b>{mem.name||"Клиент"}</b><span>{mem.telegram_id}</span></div><p>Карта: {mem.card_number} · {mem.tier_name||"NEW"} · {mem.discount_percent||0}%</p><p>Посещений: {mem.visits||0}</p><button className="line" onClick={()=>{const visits=window.prompt("Новое количество посещений",String(mem.visits||0));if(visits!==null)saveAdmin("/api/admin/loyalty-members/"+mem.telegram_id,"PATCH",{visits:Number(visits)})}}>ИЗМЕНИТЬ ПОСЕЩЕНИЯ</button></article>)}<form className="admin-form" onSubmit={addTier}><h2>НОВЫЙ УРОВЕНЬ</h2><input placeholder="Название уровня" value={draftTier.name} onChange={e=>setDraftTier({...draftTier,name:e.target.value.toUpperCase()})} required/><input type="number" min="0" max="100" placeholder="Скидка, %" value={draftTier.discount_percent} onChange={e=>setDraftTier({...draftTier,discount_percent:Number(e.target.value)})}/><input type="number" min="0" placeholder="Визитов для уровня" value={draftTier.visits_required} onChange={e=>setDraftTier({...draftTier,visits_required:Number(e.target.value)})}/><button className="black">ДОБАВИТЬ УРОВЕНЬ</button></form>{tiers.map(t=><article className="admin-request" key={t.id}><b>{t.name}</b><p>{t.discount_percent}% · от {t.visits_required} визитов</p><div className="actions"><button onClick={()=>{const name=window.prompt("Название уровня",t.name);if(name===null)return;const discount_percent=window.prompt("Скидка в %",String(t.discount_percent));if(discount_percent===null)return;const visits_required=window.prompt("Визитов для уровня",String(t.visits_required));if(visits_required!==null)saveAdmin("/api/admin/loyalty-tiers/"+t.id,"PATCH",{name,discount_percent:Number(discount_percent),visits_required:Number(visits_required)})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>{if(window.confirm("Удалить уровень?"))saveAdmin("/api/admin/loyalty-tiers/"+t.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
  </main>}
  {activeStory&&<div className="story-viewer" onTouchStart={e=>{const t=e.touches[0];touchMoved.current=false;touchStart.current={x:t.clientX,y:t.clientY}}} onTouchEnd={e=>{if(!touchStart.current)return;const t=e.changedTouches[0],dx=t.clientX-touchStart.current.x,dy=t.clientY-touchStart.current.y;touchStart.current=null;if(Math.abs(dy)>55||Math.abs(dx)>55)touchMoved.current=true;if(Math.abs(dy)>70&&Math.abs(dy)>Math.abs(dx)){if(dy>0)setActiveStoryIndex(null);return}if(Math.abs(dx)>55){dx<0?nextStory():previousStory()}}} onClick={e=>{if(touchMoved.current){touchMoved.current=false;return}if(e.target.closest("button,a,video"))return;const rect=e.currentTarget.getBoundingClientRect();e.clientX<rect.left+rect.width*.32?previousStory():nextStory()}}><div className="story-frame"><div className="story-progress">{stories.map((st,i)=><span key={st.id}><i style={{width:i<activeStoryIndex?"100%":i===activeStoryIndex?storyProgress+"%":"0%"}}/></span>)}</div><button className="story-close" aria-label="Закрыть истории" onClick={()=>setActiveStoryIndex(null)}><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button>{activeStory.media_type==="video"?<video key={activeStory.id} src={activeStory.media_url} autoPlay playsInline onTimeUpdate={e=>{if(e.currentTarget.duration)setStoryProgress(e.currentTarget.currentTime/e.currentTarget.duration*100)}} onEnded={nextStory}/>:<img className="story-media" src={activeStory.media_url} alt={activeStory.title||"История KONAKOVA HAIR"}/>}<div className="story-shade"/><div className="story-copy">{activeStory.title&&<h2>{activeStory.title}</h2>}{activeStory.body&&<p>{activeStory.body}</p>}</div>{activeStory.action_label&&activeStory.action_url&&<a className="story-action" href={activeStory.action_url} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>{activeStory.action_label}<svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>}<button className="story-hit story-hit-left" aria-label="Предыдущая история" onClick={previousStory}/><button className="story-hit story-hit-right" aria-label="Следующая история" onClick={nextStory}/></div></div>}<nav>{nav.map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {toast&&<div className="toast">{toast}</div>}
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);
