import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import "./style.css";

const api = import.meta.env.VITE_API_URL || "";
const tg = window.Telegram?.WebApp;
tg?.ready?.(); tg?.expand?.();

const seedServices = [
 {id:"s1",title:"Сложное окрашивание",description:"Индивидуальная техника и подбор оттенка.",price:"от 12 000 ₽",duration:"4–6 часов"},
 {id:"s2",title:"Выход из тёмного",description:"Поэтапная работа с историей волос и тест-прядью.",price:"от 15 000 ₽",duration:"5–8 часов"},
 {id:"s3",title:"Тонирование",description:"Обновление оттенка и блеска.",price:"от 5 000 ₽",duration:"2–3 часа"},
 {id:"s4",title:"Уход для волос",description:"Восстановление и поддержка качества волос.",price:"от 4 000 ₽",duration:"1–2 часа"}
];
const emptyService={title:"",description:"",price_label:"",duration_label:""};
const emptyPost={kind:"NEWS",title:"",body:"",published:true};
const emptyTier={name:"",discount_percent:0,visits_required:0};
const statusNames={new:"НОВАЯ",reviewing:"В РАБОТЕ",accepted:"ПРИНЯТА",rejected:"ОТКЛОНЕНА",completed:"ЗАВЕРШЕНА"};
function App(){
 const [tab,setTab]=useState("home");
 const [services,setServices]=useState(seedServices),[posts,setPosts]=useState([]);
 const [profile,setProfile]=useState(null),[loyalty,setLoyalty]=useState({name:"NEW",discount:0,visits:0});
 const [requests,setRequests]=useState([]),[myRequests,setMyRequests]=useState([]);
 const [tiers,setTiers]=useState([]),[adminPosts,setAdminPosts]=useState([]);
 const [admin,setAdmin]=useState(false),[adminTab,setAdminTab]=useState("requests");
 const [busy,setBusy]=useState(false),[toast,setToast]=useState("");
 const [authDebug,setAuthDebug]=useState("Проверяем подключение Telegram…");
 const [photoLinks,setPhotoLinks]=useState({});
 const [draftService,setDraftService]=useState(emptyService),[draftPost,setDraftPost]=useState(emptyPost),[draftTier,setDraftTier]=useState(emptyTier);
 const [form,setForm]=useState({name:"",phone:"",service:"",history:"",henna:"Не помню",toners:"Нет",procedures:"",darkened:"Не помню",condition:"Нормальное",desired:"",contactTime:"",comment:"",consent:false});
 const [photos,setPhotos]=useState([]);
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
   setServices(d.services?.length?d.services:seedServices);setPosts(d.posts||[]);
   if(!tg){setAuthDebug("Telegram WebApp не обнаружен. Открой приложение кнопкой из бота.");return;}
   if(!tg.initData){setAuthDebug("Telegram не передал данные авторизации. Закрой Mini App и открой заново через /start.");return;}
   if(!user){setAuthDebug("Telegram передал initData, но профиль пользователя не найден.");return;}
   try{
    const m=await jsonFetch("/api/me");
    setProfile(m.profile);setLoyalty(m.loyalty||{name:"NEW",discount:0,visits:0});setAdmin(!!m.admin);
    setAuthDebug(m.admin?"Авторизация подтверждена · права администратора активны.":`Telegram ID: ${user.id} · авторизация есть, но этот ID не включён в ADMIN_TELEGRAM_IDS.`);
    if(m.admin){setTab("admin");await refreshAdmin();}
    const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);
   }catch(e){setAuthDebug(`Telegram ID: ${user.id} · ошибка /api/me: ${e.message}`);}
  }catch(e){setAuthDebug("Ошибка загрузки сайта: "+e.message);}
 }
 useEffect(()=>{load()},[]);
 async function refreshAdmin(){
  try{
   const [r,s,t,p]=await Promise.all([
    jsonFetch("/api/admin/requests"),jsonFetch("/api/admin/services"),
    jsonFetch("/api/admin/loyalty-tiers"),jsonFetch("/api/admin/posts")
   ]);
   setRequests(r);setServices(s);setTiers(t);setAdminPosts(p);
  }catch(e){flash(e.message)}
 }
 async function saveAdmin(path,method,payload){
  try{await jsonFetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});await refreshAdmin();flash("Сохранено");return true}
  catch(e){flash(e.message);return false}
 }
 async function submit(e){
  e.preventDefault();
  if(!form.consent){flash("Нужно согласие на обработку данных");return}
  if(!form.name.trim()||!form.phone.trim()||!form.service){flash("Заполни имя, телефон и услугу");return}
  if(photos.some(f=>f.size>8*1024*1024)){flash("Каждое фото должно быть до 8 МБ");return}
  setBusy(true);
  try{
   const fd=new FormData();fd.append("payload",JSON.stringify(form));photos.forEach(f=>fd.append("photos",f));
   const r=await fetch(api+"/api/requests",{method:"POST",headers,body:fd});const d=await r.json().catch(()=>({}));
   if(!r.ok)throw Error(d.error||"Не удалось отправить");
   flash("Заявка отправлена мастеру");setForm({...form,history:"",desired:"",comment:"",consent:false});setPhotos([]);setTab("profile");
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
  <header><div className="brand">PERSONAL<br/>COLORIST<span>®</span></div><div className="topline">PRIVATE HAIR STUDIO <i>•</i> RUSSIA</div></header>
  {authDebug&&<div className="empty" style={{margin:"12px 20px",padding:"12px",fontSize:"11px",lineHeight:1.5}}>{authDebug}</div>}
  {tab==="home"&&<main><div className="hero"><div className="eyebrow">PERSONAL APPROACH / 01</div><h1>ЦВЕТ —<br/><em>ЭТО ИСКУССТВО.</em></h1><p>Персональная работа с цветом и качеством волос. Каждая история начинается с консультации.</p><button className="black" onClick={()=>setTab("booking")}>ОСТАВИТЬ ЗАЯВКУ ↗</button><div className="hero-num">EST. 2026&nbsp;&nbsp; / &nbsp;&nbsp;COLOR EXPERT</div></div>
   <section><div className="section-head"><span>01 / АКТУАЛЬНОЕ</span><span>NEWS & EVENTS</span></div>{posts.length?posts.map(p=><article className="post" key={p.id}><small>{p.kind||"НОВОСТИ"}</small><h2>{p.title}</h2><p>{p.body}</p></article>):<div className="empty">НОВОСТИ И СПЕЦИАЛЬНЫЕ ПРЕДЛОЖЕНИЯ<br/>СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}</section>
   <section><div className="section-head"><span>02 / SERVICES</span><span>ИЗБРАННОЕ</span></div><div className="service-list">{services.slice(0,3).map((s,i)=><div className="service-row" key={s.id}><b>0{i+1}</b><div><strong>{s.title}</strong><small>{s.duration||s.duration_label}</small></div><span>{s.price||s.price_label}</span></div>)}</div><button className="line" onClick={()=>setTab("services")}>ВСЕ УСЛУГИ ↗</button></section>
  </main>}
  {tab==="services"&&<main><div className="page-title"><small>02 / MENU</small><h1>УСЛУГИ<span>.</span></h1><p>Стоимость и продолжительность уточняются после оценки исходной базы.</p></div>{services.map((s,i)=><article className="service-card" key={s.id}><div className="section-head"><span>0{i+1}</span><span>{s.duration||s.duration_label}</span></div><h2>{s.title}</h2><p>{s.description}</p><strong>{s.price||s.price_label}</strong><button className="line" onClick={()=>{setForm({...form,service:s.title});setTab("booking")}}>ВЫБРАТЬ ↗</button></article>)}</main>}
  {tab==="booking"&&<main><div className="page-title"><small>03 / CONSULTATION</small><h1>ЗАПИСЬ<span>.</span></h1><p>Заполни анкету максимально подробно — это поможет оценить историю волос до консультации.</p></div><form onSubmit={submit} className="booking">
   <label>ИМЯ *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Как к тебе обращаться"/></label>
   <label>ТЕЛЕФОН *<input required type="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+7 ___ ___-__-__"/></label>
   <label>ЖЕЛАЕМАЯ УСЛУГА *<select required value={form.service} onChange={e=>setForm({...form,service:e.target.value})}><option value="">Выбрать услугу</option>{services.map(s=><option key={s.id}>{s.title}</option>)}</select></label>
   <label>ИСТОРИЯ ВОЛОС ЗА ПОСЛЕДНИЕ 2–3 ГОДА *<textarea required value={form.history} onChange={e=>setForm({...form,history:e.target.value})} placeholder="Окрашивания, осветления, домашние эксперименты…"/></label>
   <div className="two"><label>ХНА?<select value={form.henna} onChange={e=>setForm({...form,henna:e.target.value})}><option>Нет</option><option>Да</option><option>Не помню</option></select></label><label>ТОНИРУЮЩИЕ СРЕДСТВА?<select value={form.toners} onChange={e=>setForm({...form,toners:e.target.value})}><option>Нет</option><option>Да</option><option>Не помню</option></select></label></div>
   <label>КЕРАТИН / БОТОКС / НАНОПЛАСТИКА И ДРУГОЕ<textarea value={form.procedures} onChange={e=>setForm({...form,procedures:e.target.value})} placeholder="Что делали и когда?"/></label>
   <label>БЛОНД ЗАТЕМНЯЛИ ИЛИ ПЕРЕКРАШИВАЛИ?<select value={form.darkened} onChange={e=>setForm({...form,darkened:e.target.value})}><option>Не помню</option><option>Нет</option><option>Да</option><option>Частично</option></select></label>
   <label>СОСТОЯНИЕ ВОЛОС<select value={form.condition} onChange={e=>setForm({...form,condition:e.target.value})}>{["Хорошее","Сухие","Пористые","Повреждённые / ломкие","Путаются","Не могу оценить"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>ЖЕЛАЕМЫЙ РЕЗУЛЬТАТ *<textarea required value={form.desired} onChange={e=>setForm({...form,desired:e.target.value})} placeholder="Опиши результат или оттенок"/></label>
   <label>ФОТО ТЕКУЩИХ ВОЛОС И РЕФЕРЕНСЫ<input type="file" accept="image/*" multiple onChange={e=>setPhotos(Array.from(e.target.files||[]).slice(0,5))}/><small className="hint">До 5 фотографий, максимум 8 МБ каждая.</small></label>
   {photos.length>0&&<div className="file-note">Выбрано фотографий: {photos.length}</div>}
   <label>УДОБНОЕ ВРЕМЯ ДЛЯ СВЯЗИ<input value={form.contactTime} onChange={e=>setForm({...form,contactTime:e.target.value})} placeholder="Например, после 18:00"/></label>
   <label>ДОПОЛНИТЕЛЬНО<textarea value={form.comment} onChange={e=>setForm({...form,comment:e.target.value})}/></label>
   <label className="consent"><input type="checkbox" checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> Я согласен(на) на обработку персональных данных для рассмотрения заявки.</label>
   <button className="black full" disabled={busy}>{busy?"ОТПРАВЛЯЕМ…":"ОТПРАВИТЬ ЗАЯВКУ ↗"}</button>
  </form></main>}
  {tab==="loyalty"&&<main><div className="page-title"><small>04 / PRIVILEGE</small><h1>LOYALTY<span>.</span></h1><p>Твоя персональная карта привилегий.</p></div><div className="loyalty-card"><small>PERSONAL COLORIST / MEMBER CARD</small><div className="tier">{loyalty.name||"NEW"}</div><div className="discount">{loyalty.discount||0}<sup>%</sup></div><div className="loyalty-foot"><span>ТВОЯ СКИДКА</span><span>ВИЗИТОВ: {loyalty.visits||0}</span></div></div><p className="muted">Условия перехода между уровнями уточняй у мастера. Карта привязывается к Telegram-профилю после авторизации.</p></main>}
  {tab==="profile"&&<main><div className="page-title"><small>05 / ACCOUNT</small><h1>ПРОФИЛЬ<span>.</span></h1></div><div className="profilebox"><div className="avatar">{(user?.first_name||"Г").slice(0,1).toUpperCase()}</div><h2>{user?.first_name||profile?.name||"Гость"} {user?.last_name||""}</h2><p>@{user?.username||"telegram_user"}</p><div className="section-head"><span>СТАТУС</span><b>{loyalty.name||"NEW"} · {loyalty.discount||0}%</b></div></div>
   {admin&&<button className="black full" onClick={()=>{setTab("admin");refreshAdmin()}}>АДМИН-ПАНЕЛЬ ↗</button>}
   <div className="section-head"><span>МОИ ЗАЯВКИ</span><span>{myRequests.length}</span></div>
   {myRequests.length?myRequests.map(x=><article className="history-card" key={x.id}><div className="section-head"><b>{x.service}</b><span>{statusNames[x.status]||x.status}</span></div><p>{x.desired_result||"—"}</p><small>{x.created_at?new Date(x.created_at).toLocaleString("ru-RU"):""}</small></article>):<div className="empty">{user?"ЗАЯВОК ПОКА НЕТ":"ОТКРОЙ MINI APP ЧЕРЕЗ TELEGRAM, ЧТОБЫ УВИДЕТЬ ИСТОРИЮ"}</div>}
  </main>}
  {tab==="admin"&&admin&&<main><div className="page-title"><small>PRIVATE / MASTER ONLY</small><h1>УПРАВЛЕНИЕ<span>.</span></h1></div><div className="admin-tabs">{[["requests","ЗАЯВКИ"],["services","УСЛУГИ"],["posts","ПУБЛИКАЦИИ"],["loyalty","ЛОЯЛЬНОСТЬ"]].map(([id,label])=><button key={id} className={adminTab===id?"chosen":""} onClick={()=>setAdminTab(id)}>{label}</button>)}</div>
   {adminTab==="requests"&&(requests.length?requests.map(r=><article className="admin-request" key={r.id}><div className="section-head"><b>{r.name}</b><span>{statusNames[r.status]||r.status}</span></div><p>{r.service}</p><p>{r.phone} · @{r.telegram_username||"—"}</p><p className="muted">История: {r.history}</p><p className="muted">Желаемый результат: {r.desired_result}</p><p className="muted">Хна: {r.henna} · Тонирующие: {r.toners} · Процедуры: {r.procedures}</p><p className="muted">Состояние: {r.hair_condition} · Связь: {r.contact_time||"не указано"}</p>{r.comment&&<p>{r.comment}</p>}<button className="line" onClick={()=>showPhotos(r.id)}>ПОКАЗАТЬ ФОТО ({r.photo_paths?.length||0})</button>{(photoLinks[r.id]||[]).map((p,i)=><a className="photo-link" key={p.path} href={p.url} target="_blank" rel="noreferrer">ОТКРЫТЬ ФОТО {i+1} ↗</a>)}<div className="actions">{["new","reviewing","accepted","rejected","completed"].map(s=><button key={s} onClick={()=>changeStatus(r.id,s)}>{statusNames[s]}</button>)}</div></article>):<div className="empty">ЗАЯВОК НЕТ</div>)}
   {adminTab==="services"&&<><form className="admin-form" onSubmit={addService}><h2>НОВАЯ УСЛУГА</h2><input placeholder="Название" value={draftService.title} onChange={e=>setDraftService({...draftService,title:e.target.value})} required/><textarea placeholder="Описание" value={draftService.description} onChange={e=>setDraftService({...draftService,description:e.target.value})}/><input placeholder="Цена, например от 8 000 ₽" value={draftService.price_label} onChange={e=>setDraftService({...draftService,price_label:e.target.value})}/><input placeholder="Длительность" value={draftService.duration_label} onChange={e=>setDraftService({...draftService,duration_label:e.target.value})}/><button className="black">ДОБАВИТЬ УСЛУГУ</button></form>{services.map(s=><article className="admin-request" key={s.id}><b>{s.title}</b><p>{s.price||s.price_label} · {s.duration||s.duration_label}</p><div className="actions"><button onClick={()=>{const title=window.prompt("Название",s.title);if(title===null)return;const description=window.prompt("Описание",s.description||"");if(description===null)return;const price_label=window.prompt("Цена",s.price_label||s.price||"");if(price_label===null)return;const duration_label=window.prompt("Длительность",s.duration_label||s.duration||"");if(duration_label!==null)saveAdmin("/api/admin/services/"+s.id,"PATCH",{title,description,price_label,duration_label})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/services/"+s.id,"PATCH",{active:!s.active})}>{s.active===false?"ПОКАЗАТЬ":"СКРЫТЬ"}</button></div></article>)}</>}
   {adminTab==="posts"&&<><form className="admin-form" onSubmit={addPost}><h2>НОВАЯ ПУБЛИКАЦИЯ</h2><select value={draftPost.kind} onChange={e=>setDraftPost({...draftPost,kind:e.target.value})}><option value="NEWS">НОВОСТЬ</option><option value="PROMO">АКЦИЯ</option><option value="EVENT">СОБЫТИЕ</option><option value="GIVEAWAY">РОЗЫГРЫШ</option></select><input placeholder="Заголовок" value={draftPost.title} onChange={e=>setDraftPost({...draftPost,title:e.target.value})} required/><textarea placeholder="Текст публикации" value={draftPost.body} onChange={e=>setDraftPost({...draftPost,body:e.target.value})} required/><label className="consent"><input type="checkbox" checked={draftPost.published} onChange={e=>setDraftPost({...draftPost,published:e.target.checked})}/> Опубликовать сразу</label><button className="black">СОХРАНИТЬ ПУБЛИКАЦИЮ</button></form>{adminPosts.map(p=><article className="admin-request" key={p.id}><small>{p.kind} · {p.published?"ОПУБЛИКОВАНО":"ЧЕРНОВИК"}</small><b>{p.title}</b><p>{p.body}</p><div className="actions"><button onClick={()=>{const title=window.prompt("Заголовок",p.title);if(title===null)return;const body=window.prompt("Текст",p.body);if(body!==null)saveAdmin("/api/admin/posts/"+p.id,"PATCH",{title,body})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>saveAdmin("/api/admin/posts/"+p.id,"PATCH",{published:!p.published})}>{p.published?"СНЯТЬ":"ОПУБЛИКОВАТЬ"}</button><button onClick={()=>{if(window.confirm("Удалить публикацию?"))saveAdmin("/api/admin/posts/"+p.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
   {adminTab==="loyalty"&&<><form className="admin-form" onSubmit={addTier}><h2>НОВЫЙ УРОВЕНЬ</h2><input placeholder="Название уровня" value={draftTier.name} onChange={e=>setDraftTier({...draftTier,name:e.target.value.toUpperCase()})} required/><input type="number" min="0" max="100" placeholder="Скидка, %" value={draftTier.discount_percent} onChange={e=>setDraftTier({...draftTier,discount_percent:Number(e.target.value)})}/><input type="number" min="0" placeholder="Визитов для уровня" value={draftTier.visits_required} onChange={e=>setDraftTier({...draftTier,visits_required:Number(e.target.value)})}/><button className="black">ДОБАВИТЬ УРОВЕНЬ</button></form>{tiers.map(t=><article className="admin-request" key={t.id}><b>{t.name}</b><p>{t.discount_percent}% · от {t.visits_required} визитов</p><div className="actions"><button onClick={()=>{const name=window.prompt("Название уровня",t.name);if(name===null)return;const discount_percent=window.prompt("Скидка в %",String(t.discount_percent));if(discount_percent===null)return;const visits_required=window.prompt("Визитов для уровня",String(t.visits_required));if(visits_required!==null)saveAdmin("/api/admin/loyalty-tiers/"+t.id,"PATCH",{name,discount_percent:Number(discount_percent),visits_required:Number(visits_required)})}}>РЕДАКТИРОВАТЬ</button><button onClick={()=>{if(window.confirm("Удалить уровень?"))saveAdmin("/api/admin/loyalty-tiers/"+t.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>)}</>}
  </main>}
  <nav>{nav.map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {toast&&<div className="toast">{toast}</div>}
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);
