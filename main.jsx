import React, {useEffect, useRef, useState} from "react";
import {confirmationNames, dateKey, filterClientRequests, formatMoney, getClientRequestCounts, monthLabel, moscowDateKey, moscowToday, statusNames} from "./src/lib/domain.js";
import {createRoot} from "react-dom/client";
import ClientProfile from "./src/features/profile/ClientProfile.jsx";
import HomePage from "./src/features/home/HomePage.jsx";
import ServicesPage from "./src/features/services/ServicesPage.jsx";
import LoyaltyPage from "./src/features/loyalty/LoyaltyPage.jsx";
import BookingPage from "./src/features/booking/BookingPage.jsx";
import AdminPage from "./src/features/admin/AdminPage.jsx";
import {createApiClient} from "./src/lib/api-client.js";
import "./style.css";
import "./design-system.css";

const api = import.meta.env.VITE_API_URL || "";
const tg = window.Telegram?.WebApp;
tg?.ready?.(); tg?.expand?.();

const seedServices = [];
const emptyService={title:"",description:"",price_label:"",price_mode:"from",price_value:"",duration_label:"",base_price:"",discount_percent:0,promo_label:"",promo_start_at:"",promo_end_at:"",is_free:false};
function servicePrice(s){if(s.is_free)return "БЕСПЛАТНО";const active=Number(s.discount_percent)>0&&(!s.promo_start_at||s.promo_start_at<=dateKey(new Date()))&&(!s.promo_end_at||s.promo_end_at>=dateKey(new Date()));if(active&&Number(s.base_price)>0){const value=Math.round(Number(s.base_price)*(1-Number(s.discount_percent)/100));return <span className="service-price-promo"><del>{Number(s.base_price).toLocaleString("ru-RU")} ₽</del><b>{value.toLocaleString("ru-RU")} ₽</b>{s.promo_label&&<small>{s.promo_label}</small>}</span>}return s.price||s.price_label||"По запросу";}
const emptyPost={kind:"NEWS",title:"",body:"",published:true};
const broadcastTemplates=[
 {id:"promo",label:"Новая акция",title:"Для вас новая акция",message:"В KONAKOVA HAIR действует новая акция. Подробности и условия можно уточнить у мастера. Буду рада видеть вас!",buttonLabel:"Оставить заявку",buttonTarget:"booking"},
 {id:"service",label:"Новая услуга",title:"Новая услуга в KONAKOVA HAIR",message:"В меню услуг появилась новинка! Посмотрите описание и выберите подходящий вариант.",buttonLabel:"Посмотреть услуги",buttonTarget:"home"},
 {id:"slot",label:"Освободилось время",title:"Появилось свободное время",message:"Появилось свободное время для записи. Если вы хотели записаться, сейчас отличный момент.",buttonLabel:"Выбрать время",buttonTarget:"booking"},
];
const emptyTier={name:"",discount_percent:0,visits_required:0};



function App(){
 const [tab,setTab]=useState("home");
 const [services,setServices]=useState(seedServices),[posts,setPosts]=useState([]);
 const [profile,setProfile]=useState(null),[loyalty,setLoyalty]=useState({name:"NEW",discount:0,visits:0}),[loyaltyActivated,setLoyaltyActivated]=useState(false),[loyaltyTiers,setLoyaltyTiers]=useState([]);
 const [requests,setRequests]=useState([]),[myRequests,setMyRequests]=useState([]);
 const [tiers,setTiers]=useState([]),[adminPosts,setAdminPosts]=useState([]),[stories,setStories]=useState([]),[adminStories,setAdminStories]=useState([]),[storyFolders,setStoryFolders]=useState([]),[members,setMembers]=useState([]);
 const [admin,setAdmin]=useState(false),[adminTab,setAdminTab]=useState("requests");
  const [adminGuideOpen,setAdminGuideOpen]=useState(false),[adminGuideStep,setAdminGuideStep]=useState(0);
  const [adminGuideAction,setAdminGuideAction]=useState(0),[adminGuideTargetFound,setAdminGuideTargetFound]=useState(true);
  const adminGuideSteps=[
    {tab:"requests",title:"Заявки: от нового обращения до ответа",actions:[
      {target:".admin-request-tools",text:"Это рабочее место для разбора обращений. Поиск помогает найти клиента, а фильтр — оставить только новые, активные или завершённые заявки.",task:"Введи в поиск часть имени тестового клиента, затем очисти поле. Переключи фильтр и сравни список. Не открывай действия изменения статуса."},
      {target:".admin-request",text:"В карточке заявки собрана информация, которую клиент отправил при обращении: контакты, выбранная услуга, пожелания и фотографии.",task:"В одной карточке последовательно проверь: имя и контакт → выбранную услугу → пожелания → вложения. После проверки вернись к списку."},
      {target:".request-admin-actions",text:"Кнопки внизу карточки меняют состояние настоящей заявки. «В работе» означает, что обращение разбирают; «Принята» — что запись согласована.",task:"Сопоставь каждую кнопку с её последствием. Перед нажатием любой такой кнопки в работе сначала проверь переписку и согласованное время."}
    ]},
    {tab:"bookings",title:"Записи: проверить день и клиента",actions:[
      {target:".booking-workspace-summary",text:"Сводка показывает состояние записей: что активно, что требует внимания и что уже завершено. Начинай проверку дня отсюда.",task:"Сравни число активных записей с количеством заявок в работе. Если цифры не совпадают, открой список и проверь статусы — не делай вывод только по сводке."},
      {target:".booking-workspace-tools",text:"Поиск и фильтры помогают быстро найти конкретную запись, не пролистывая весь список.",task:"Найди запись по имени или услуге, затем включи фильтр активных. Очисти поиск, чтобы не забыть о скрытых результатах."},
      {target:".admin-bookings .history-card",text:"Карточка записи — место, где сверяют дату, время, услугу, контакт и стоимость. Отмена и завершение меняют реальные данные.",task:"Сверь в карточке клиента, услугу, дату, время и сумму. Не отмечай визит завершённым, пока услуга и оплата фактически не подтверждены."}
    ]},
    {tab:"calendar",title:"Календарь: управлять доступным временем",actions:[
      {target:".admin-availability-month",text:"Сначала выбери месяц. Все даты и свободные интервалы ниже относятся именно к выбранному месяцу.",task:"Переключись на соседний месяц и вернись обратно. Убедись, что выбран именно тот месяц, который собираешься открыть для записи."},
      {target:".admin-availability-grid",text:"В календаре выбирают день, чтобы посмотреть или настроить доступное время. Перед добавлением интервала всегда сверяй его с уже существующими записями.",task:"Выбери дату без изменения интервалов. Сверь доступные часы с уже подтверждёнными записями и проверь, нет ли пересечений."},
      {target:".booking-access-top",text:"Здесь видно, открыта ли запись на выбранный месяц. Если месяц закрыт, клиент не сможет выбрать время на эти даты.",task:"Прочитай статус открытия записи и проверь, к какому месяцу он относится. Переключатель не трогай: он сразу влияет на возможность записи клиентов."},
      {target:".availability-template-panel",text:"Шаблон — это заготовка расписания, которую можно применить повторно. Перед применением нужно проверить даты и часы: шаблон может затронуть реальную доступность.",task:"Открой список шаблонов и сравни названия с их назначением. Перед применением шаблона в реальной работе всегда проверь даты и занятость."}
    ]},
    {tab:"analytics",title:"Статистика: понять, что происходит",actions:[
      {target:".analytics-range-switch",text:"Период задаёт, за какое время собраны показатели. Сравнивать цифры корректно только за одинаковые периоды.",task:"Выбери один период, запомни его границы и сравни с другим. Не сравнивай месячный итог с недельным."},
      {target:".analytics-overview-grid",text:"Сводные показатели дают общую картину: активность, обращения и результаты за выбранный период.",task:"Для каждого показателя найди подпись и период. Отделяй число заявок от числа подтверждённых и завершённых визитов."},
      {target:".analytics-service",text:"Блок по услугам помогает увидеть, какие услуги чаще выбирают клиенты. Это подсказка для планирования, а не готовое решение за мастера.",task:"Сравни услуги по количеству и выручке, если оба показателя показаны. Не считай популярность равной прибыльности."}
    ]},
    {tab:"finance",title:"Финансы: учитывать реальные оплаты",actions:[
      {target:".finance-period-switch",text:"Период показывает, за какие даты собраны финансовые данные. Для сравнения месяцев выбирай одинаковые промежутки.",task:"Поставь одинаковые даты начала и конца для сравниваемых периодов. Проверь, что итог не включает будущие или неподтверждённые оплаты."},
      {target:".finance-kpi-grid",text:"Здесь отображаются суммы, внесённые в учёт. Это не подключение к банку и не автоматическая проверка поступлений.",task:"Раздели выручку, количество операций и средний чек. Сверь подписи и период, прежде чем использовать цифры в отчёте."},
      {target:".finance-transaction",text:"Список операций помогает проверить, из каких записей складывается итог. Вносить нужно только фактически полученную оплату.",task:"Проверь дату, клиента, услугу и сумму одной операции. Исправляй запись только по подтверждённой оплате, не по плановой стоимости."}
    ]},
    {tab:"broadcasts",title:"Рассылка: подготовить сообщение без ошибки",actions:[
      {target:".broadcast-scenario-grid",text:"Сценарии — готовые заготовки для типичных сообщений. Выбор сценария заполняет редактор, но сам по себе ничего клиентам не отправляет.",task:"Выбери сценарий, который соответствует реальной цели сообщения. Убедись, что он подставил корректный текст, а не просто красивый шаблон."},
      {target:".broadcast-editor",text:"В редакторе задаются заголовок, текст и кнопка сообщения. Перед отправкой обязательно проверь цену, даты, условия и формулировки.",task:"Проверь внутреннее название, текст для клиента, подпись кнопки и её действие. Удали устаревшие даты и условия перед отправкой."},
      {target:".broadcast-preview-wrap",text:"Предпросмотр показывает, как сообщение будет выглядеть у клиента. Отправка затрагивает реальных людей, поэтому сначала проверяют текст и аудиторию.",task:"Прочитай сообщение как клиент: понятна ли цель, нет ли опечаток, верно ли работает ссылка. Отправку во время обучения не запускай."}
    ]},
    {tab:"services",title:"Услуги: поддерживать каталог в порядке",actions:[
      {target:".service-edit-form",text:"Форма услуги задаёт то, что увидит клиент: название, описание, цену, длительность и фотографии. Ошибки здесь попадут в публичный каталог.",task:"Проверь название, описание, цену и длительность. Убедись, что цена в форме совпадает с тем, что мастер реально сообщает клиентам."},
      {target:".service-free-toggle",text:"Переключатель бесплатной услуги меняет способ отображения цены. Для обычной платной услуги указывают корректную стоимость или формат «от».",task:"Проверь, что бесплатный статус включают только для действительно бесплатной услуги. Не переключай его на существующей услуге."},
      {target:".service-photo-picker",text:"Фотографии помогают клиенту понять результат услуги. Используй качественные изображения, которые можно публиковать и которые относятся именно к этой услуге.",task:"Посмотри, где отображается список выбранных фото и ограничение по количеству. Перед публикацией проверяй качество и соответствие услуги."}
    ]},
    {tab:"stories",title:"Сторис: обновлять актуальную информацию",actions:[
      {target:".story-edit-form",text:"В форме сторис задаются медиа, заголовок, текст и действие. Перед публикацией проверь, что ссылка ведёт туда, куда обещает подпись кнопки.",task:"Проверь связку: текст обещает действие, кнопка ведёт именно туда. Если ссылки нет, не оставляй подпись кнопки."},
      {target:".story-folder-manager",text:"Папки помогают группировать истории по темам. Названия должны быть короткими и понятными клиенту.",task:"Сравни названия папок с темами историй. Одна история должна лежать в подходящей теме, чтобы клиенту было легко найти нужное."}
    ]},
    {tab:"loyalty",title:"Карты клиентов: проверять уровни и скидки",actions:[
      {target:".tier-list-heading",text:"Список уровней показывает действующие условия программы лояльности. Клиенту должно быть легко понять, сколько посещений нужно и какая скидка будет доступна.",task:"Расположи уровни по числу визитов и проверь, что пороги идут по возрастанию, а скидки не уменьшаются случайно."},
      {target:".tier-members-divider",text:"В списке клиентов отображаются их уровни и посещения. Эти данные влияют на привилегии, поэтому исправлять их можно только после сверки с историей.",task:"Сверь число визитов с завершёнными записями. Не добавляй посещение вручную, если визит не состоялся."},
      {target:".tier-editor",text:"Редактор уровня задаёт порог посещений и размер скидки. Перед сохранением проверь, что новые условия не противоречат уже действующим.",task:"Проверь название, минимальное число визитов и процент скидки. Убедись, что новый уровень логично продолжает существующую программу."}
    ]},
    {tab:"reviews",title:"Отзывы: замечать, что улучшить",actions:[
      {target:".rating-summary",text:"Сводка показывает общую оценку и количество отзывов. Смотри на динамику и повторяющиеся темы, а не только на одну цифру.",task:"Сопоставь среднюю оценку с количеством отзывов: один новый отзыв может заметно изменить среднее при небольшой выборке."},
      {target:".admin-reviews .admin-request",text:"Читай отзыв полностью и отделяй конкретные замечания от эмоций. Не публикуй личные данные и не отвечай резко.",task:"Прочитай отзыв целиком, отметь конкретную проблему или похвалу. Не публикуй личные данные и не отвечай, пока не проверишь обстоятельства."}
    ]}
  ];
  // Обучение запускается только вручную кнопкой в шапке панели мастера.
  function closeAdminGuide(){setAdminGuideOpen(false)}
  function finishAdminGuide(){setAdminGuideOpen(false);try{localStorage.setItem("konakova_master_guide_v5","done")}catch(_){}}
  function startAdminGuide(){setAdminGuideOpen(true);setAdminTab(adminGuideSteps[adminGuideStep]?.tab||"requests");if(adminGuideSteps[adminGuideStep]?.tab==="broadcasts")loadBroadcastAudience()}
  useEffect(()=>{
    if(!adminGuideOpen)return;
    const action=adminGuideSteps[adminGuideStep]?.actions?.[adminGuideAction];
    let frame=0,settleTimer=0,target=null;
    const clearHighlight=()=>document.querySelectorAll(".admin-guide-highlighted").forEach(el=>el.classList.remove("admin-guide-highlighted"));
    const locate=()=>{
      clearHighlight();
      target=action?.target?document.querySelector(action.target):null;
      const found=!!target;
      setAdminGuideTargetFound(found);
      if(!target)return;
      target.classList.add("admin-guide-highlighted");
      target.scrollIntoView({behavior:"auto",block:"center",inline:"nearest"});
    };
    frame=requestAnimationFrame(()=>{
      locate();
      settleTimer=setTimeout(locate,180);
    });
    return ()=>{
      cancelAnimationFrame(frame);clearTimeout(settleTimer);
      clearHighlight();
    };
  },[adminGuideOpen,adminGuideStep,adminGuideAction,adminTab]);
  function nextAdminGuide(){const current=adminGuideSteps[adminGuideStep];if(adminGuideAction<current.actions.length-1){setAdminGuideAction(adminGuideAction+1);return}if(adminGuideStep>=adminGuideSteps.length-1){finishAdminGuide();return}const next=adminGuideStep+1;setAdminGuideStep(next);setAdminGuideAction(0);setAdminTab(adminGuideSteps[next].tab);if(adminGuideSteps[next].tab==="broadcasts")loadBroadcastAudience()}

 const [financeRange,setFinanceRange]=useState("month");
 const [broadcastDraft,setBroadcastDraft]=useState(broadcastTemplates[0]);const [broadcastAudience,setBroadcastAudience]=useState(0),[broadcastSending,setBroadcastSending]=useState(false),[broadcastResult,setBroadcastResult]=useState(null);
 const [financeFrom,setFinanceFrom]=useState(dateKey(new Date(new Date().getFullYear(),new Date().getMonth(),1)));const [financeTo,setFinanceTo]=useState(dateKey(new Date()));
 const [analyticsFrom,setAnalyticsFrom]=useState(dateKey(new Date(new Date().getFullYear(),new Date().getMonth(),1)));const [analyticsTo,setAnalyticsTo]=useState(dateKey(new Date()));
 const [analytics,setAnalytics]=useState(null),[finance,setFinance]=useState(null),[reviews,setReviews]=useState([]),[ratingDrafts,setRatingDrafts]=useState({});
 const [requestQuery,setRequestQuery]=useState(""),[requestFilter,setRequestFilter]=useState("active");const [bookingQuery,setBookingQuery]=useState(""),[bookingFilter,setBookingFilter]=useState("active");
 const [availableDates,setAvailableDates]=useState([]),[calendarMonth,setCalendarMonth]=useState(()=>{const d=moscowToday();return new Date(d.getFullYear(),d.getMonth(),1)});
 const [adminCalendarMonth,setAdminCalendarMonth]=useState(()=>{const d=moscowToday();return new Date(d.getFullYear(),d.getMonth(),1)}),[adminSelectedDate,setAdminSelectedDate]=useState(()=>moscowDateKey(new Date()));const [bookingMonthOpen,setBookingMonthOpen]=useState(false),[bookingMonthBusy,setBookingMonthBusy]=useState(false),[bookingMonthLoading,setBookingMonthLoading]=useState(true);
 const [adminSlots,setAdminSlots]=useState([]),[availableSlots,setAvailableSlots]=useState([]),[availabilityTemplates,setAvailabilityTemplates]=useState([]),[templateName,setTemplateName]=useState("");
 const [slotDraft,setSlotDraft]=useState({city:"Саранск",date:moscowDateKey(new Date()),startTime:"10:00",endTime:"14:00"});
 const [busy,setBusy]=useState(false),[toast,setToast]=useState("");const [editingRequestId,setEditingRequestId]=useState(null),[refreshingRequests,setRefreshingRequests]=useState(false);
 const [photoLinks,setPhotoLinks]=useState({}),[activePhoto,setActivePhoto]=useState(null);const [reviewPhotoFiles,setReviewPhotoFiles]=useState({}),[reviewPhotoPreviews,setReviewPhotoPreviews]=useState({});
 const [editingStoryId,setEditingStoryId]=useState(null),[storyEditDraft,setStoryEditDraft]=useState({title:"",body:"",action_label:"",action_url:"",folder:""}),[newStoryFolder,setNewStoryFolder]=useState("");
 const [editingServiceId,setEditingServiceId]=useState(null),[editingTierId,setEditingTierId]=useState(null),[editServiceDraft,setEditServiceDraft]=useState(emptyService);const [draftService,setDraftService]=useState(emptyService),[draftPost,setDraftPost]=useState(emptyPost),[draftTier,setDraftTier]=useState(emptyTier),[storyTitle,setStoryTitle]=useState(""),[storyFile,setStoryFile]=useState(null),[storyBody,setStoryBody]=useState(""),[storyDuration,setStoryDuration]=useState("7"),[storyActionLabel,setStoryActionLabel]=useState(""),[storyActionUrl,setStoryActionUrl]=useState("");
 const [requestView,setRequestView]=useState("active");
 const [bookingEnabled,setBookingEnabled]=useState(true),[bookingSettingsBusy,setBookingSettingsBusy]=useState(false);
 const [form,setForm]=useState({name:"",phone:"",telegramUsername:"",city:"Саранск",preferredDate:"",service:"",history:"",henna:"",toners:"",procedures:"",darkened:"",condition:"",desired:"",contactTime:"",selectedSlotId:"",comment:"",consent:false});
 const [step,setStep]=useState(0);
 useEffect(()=>{setStep(0)},[tab,editingRequestId]);

 const [photos,setPhotos]=useState([]),[referencePhotos,setReferencePhotos]=useState([]);
 const [servicePhotoFiles,setServicePhotoFiles]=useState({}),[draftServicePhotos,setDraftServicePhotos]=useState([]);
 const [activeStoryIndex,setActiveStoryIndex]=useState(null),[storyProgress,setStoryProgress]=useState(0),[viewedStories,setViewedStories]=useState([]);
 const touchStart=useRef(null),touchMoved=useRef(false);
 const [readyId,setReadyId]=useState(null),[storyHold,setStoryHold]=useState(false),[storyDrag,setStoryDrag]=useState(0),[queue,setQueue]=useState([]),[storyFolder,setStoryFolder]=useState("");
 const elapsed=useRef(0),gesture=useRef(null),videoEl=useRef(null);
 const user=tg?.initDataUnsafe?.user;
 const headers={"x-telegram-init-data":tg?.initData||""};
 const flash=(s)=>{setToast(s);setTimeout(()=>setToast(""),3000)};
 const jsonFetch=createApiClient({baseUrl:api,getHeaders:()=>headers});
 async function load(){
  try{
   const d=await jsonFetch("/api/public");
   setServices(d.services||[]);setPosts(d.posts||[]);setStories(d.stories||[]);setBookingEnabled(d.bookingEnabled!==false);
   if(!tg){return;}
   if(!tg.initData){return;}
   if(!user){return;}
   try{
    const m=await jsonFetch("/api/me");
    setProfile(m.profile);setLoyalty(m.loyalty||{name:"NEW",discount:0,visits:0});setLoyaltyActivated(!!m.loyalty?.activated);setLoyaltyTiers(m.loyaltyTiers||[]);setAdmin(!!m.admin);
    jsonFetch("/api/analytics/view",{method:"POST"}).catch(()=>{});
    const ownReviews=await jsonFetch("/api/my-reviews").catch(()=>[]);setReviews(ownReviews);
    
    if(m.admin){setTab("admin");await refreshAdmin();}
    const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);const seen=await jsonFetch("/api/my-story-views").catch(()=>[]);setViewedStories(seen);
   }catch(e){
    flash("Не удалось загрузить профиль. Попробуй открыть приложение заново.");
   }
  }catch(e){
   flash("Не удалось загрузить данные. Проверь подключение к интернету и обнови приложение.");
  }
 }
 useEffect(()=>{load()},[]);
 useEffect(()=>{const entry=new URLSearchParams(window.location.search).get("entry");if(entry==="booking")setTab("booking");else if(entry==="home")setTab("home");},[]);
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
 function closeStory(){gesture.current=null;setStoryHold(false);setActiveStoryIndex(null);}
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
  },100);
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
  /* Keep pointer movement off React state to avoid repainting the entire app on every touch event. */
 }
 function storyUp(e){
  const g=gesture.current;if(!g)return;
  gesture.current=null;setStoryHold(false);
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
 async function loadFinanceRange(from=financeFrom,to=financeTo){if(!from||!to||from>to)return flash("Укажи корректный период");try{const data=await jsonFetch("/api/admin/finance?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to));setFinance(data);setFinanceRange("custom")}catch(e){flash(e.message)}}
 async function loadBroadcastAudience(){try{const d=await jsonFetch("/api/admin/broadcasts/audience");setBroadcastAudience(Number(d.count)||0)}catch(e){flash(e.message)}}
 function chooseBroadcastTemplate(id){const next=broadcastTemplates.find(x=>x.id===id);if(next)setBroadcastDraft({...next});setBroadcastResult(null)}
 async function sendBroadcast(){if(!broadcastDraft.message.trim())return flash("Напиши текст сообщения");if(broadcastDraft.message.length>4000)return flash("Сообщение слишком длинное");if(!window.confirm("Отправить это сообщение всем доступным клиентам в Telegram? Отменить рассылку после начала нельзя."))return;setBroadcastSending(true);setBroadcastResult({status:"sending",sent:0,failed:0,total:broadcastAudience});try{const d=await jsonFetch("/api/admin/broadcasts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({broadcastKey:crypto.randomUUID(),title:broadcastDraft.title,message:broadcastDraft.message,buttonLabel:broadcastDraft.buttonLabel,buttonTarget:broadcastDraft.buttonTarget})});const key=d.broadcastKey;let current=d;while(current.status==="sending"){await new Promise(resolve=>setTimeout(resolve,1500));current=await jsonFetch("/api/admin/broadcasts/"+key);setBroadcastResult(current)}setBroadcastResult(current);flash(current.status==="completed"?"Рассылка завершена":"Рассылка завершена с ошибками");await loadBroadcastAudience()}catch(e){flash(e.message);setBroadcastResult({status:"failed",error:e.message})}finally{setBroadcastSending(false)}}
 async function loadAnalyticsRange(from=analyticsFrom,to=analyticsTo){if(!from||!to||from>to)return flash("Укажи корректный период");try{const data=await jsonFetch("/api/admin/analytics?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to));setAnalytics(data)}catch(e){flash(e.message)}}
 async function setAnalyticsPeriod(period){const end=new Date();const start=new Date(end);if(period==="day")start.setDate(end.getDate());else if(period==="week")start.setDate(end.getDate()-6);else if(period==="month")start.setDate(end.getDate()-29);else if(period==="year")start.setFullYear(end.getFullYear(),0,1);const from=dateKey(start),to=dateKey(end);setAnalyticsFrom(from);setAnalyticsTo(to);await loadAnalyticsRange(from,to)}
 async function toggleBookingAvailability(){
  if(bookingSettingsBusy)return;
  const next=!bookingEnabled;
  if(!next&&!window.confirm("Выключить приём новых заявок? Клиенты увидят сообщение «Запись временно недоступна». Уже принятые записи не изменятся."))return;
  setBookingSettingsBusy(true);
  try{
   const result=await jsonFetch("/api/admin/booking-settings",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({bookingEnabled:next})});
   setBookingEnabled(result.booking_enabled!==false);
   flash(next?"Приём заявок включён":"Новые заявки временно отключены");
  }catch(e){flash(e.message)}
  finally{setBookingSettingsBusy(false)}
 }
 async function refreshAdmin(){
  const jobs=[
   ["/api/admin/requests",setRequests,[],"заявки"],
   ["/api/admin/services",setServices,[],"услуги"],
   ["/api/admin/loyalty-tiers",setTiers,[],"уровни лояльности"],
   ["/api/admin/posts",setAdminPosts,[],"публикации"],
   ["/api/admin/stories",setAdminStories,[],"истории"],
   ["/api/admin/stories/folders",setStoryFolders,[],"папки историй"],
   ["/api/admin/loyalty-members",setMembers,[],"клиенты"],
   ["/api/admin/slots",setAdminSlots,[],"доступное время"],
   ["/api/admin/availability-templates",setAvailabilityTemplates,[],"шаблоны времени"],
   ["/api/admin/analytics",setAnalytics,null,"статистика"],
   ["/api/admin/finance",setFinance,null,"финансы"],
   ["/api/admin/reviews",setReviews,[],"отзывы"]
  ];
  const results=await Promise.allSettled(jobs.map(([url])=>jsonFetch(url)));
  try{const setting=await jsonFetch("/api/admin/booking-settings");setBookingEnabled(setting.booking_enabled!==false)}catch(e){flash("Не удалось загрузить настройку приёма заявок: "+e.message)}
  const failed=[];
  results.forEach((result,index)=>{
   const [url,setter,fallback,label]=jobs[index];
   if(result.status==="fulfilled")setter(result.value??fallback);
   else if(index===0||index===7||index===8||index===9)failed.push(label);
  });
  if(failed.length)flash("Не удалось загрузить: "+failed.join(", "));
 }
 async function createStoryFolder(e){e.preventDefault();const name=newStoryFolder.trim();if(!name)return flash("Введи название папки");try{await jsonFetch("/api/admin/stories/folders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name})});setNewStoryFolder("");await refreshAdmin();flash("Папка создана")}catch(e){flash(e.message)}}
 async function renameStoryFolder(folder){const name=window.prompt("Новое название папки",folder.name);if(name===null)return;if(!name.trim())return flash("Название папки не может быть пустым");try{await jsonFetch("/api/admin/story-folders/"+folder.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim()})});await refreshAdmin();flash("Папка переименована")}catch(e){flash(e.message)}}
 async function deleteStoryFolder(folder){if(!window.confirm("Удалить папку «"+folder.name+"»? Истории останутся на сайте, но станут без папки."))return;try{await jsonFetch("/api/admin/story-folders/"+folder.id,{method:"DELETE"});if(storyFolder===folder.name)setStoryFolder("");if(storyEditDraft.folder===folder.name)setStoryEditDraft(x=>({...x,folder:""}));await refreshAdmin();const pub=await jsonFetch("/api/public");setStories(pub.stories||[]);flash("Папка удалена")}catch(e){flash(e.message)}}
 async function saveAdmin(path,method,payload){
  try{await jsonFetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});await refreshAdmin();const publicData=await jsonFetch("/api/public");setStories(publicData.stories||[]);flash("Сохранено");return true}
  catch(e){flash(e.message);return false}
 }
 function editRequest(x){
  setEditingRequestId(x.id);
  setForm({name:x.name||"",phone:x.phone||"",telegramUsername:x.telegram_username||"",city:"Саранск",preferredDate:x.preferred_date||"",service:x.service||"",history:x.history||"",henna:x.henna||"Не помню",toners:x.toners||"Нет",procedures:x.procedures||"",darkened:x.darkened||"Не помню",condition:x.hair_condition||"Не могу оценить",desired:x.desired_result||"",contactTime:x.contact_time||"",comment:x.comment||"",consent:true});
  setPhotos([]);setReferencePhotos([]);setTab("booking");
 }
 async function refreshMyRequests(){
  if(refreshingRequests)return;
  setRefreshingRequests(true);
  try{
   const [history,me]=await Promise.all([jsonFetch("/api/my-requests"),jsonFetch("/api/me")]);
   setMyRequests(Array.isArray(history)?history:[]);
   if(me?.profile)setProfile(me.profile);
   if(me?.loyalty)setLoyalty(me.loyalty);
   flash("Данные обновлены");
  }catch(e){flash(e.message||"Не удалось обновить данные")}
  finally{setRefreshingRequests(false)}
 }
 async function cancelRequest(id){
  if(!window.confirm("Отменить заявку? Это действие нельзя будет отменить."))return;
  try{await jsonFetch("/api/my-requests/"+id+"/cancel",{method:"POST"});const history=await jsonFetch("/api/my-requests");setMyRequests(history);flash("Заявка отменена");}
  catch(e){flash(e.message);const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history)}
 }

 useEffect(()=>{if(!form.city)return;const from=dateKey(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1));const to=dateKey(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0));jsonFetch(`/api/availability?city=${encodeURIComponent(form.city)}&from=${from}&to=${to}`).then(d=>setAvailableDates(d.availableDates||[])).catch(()=>setAvailableDates([]));},[form.city,calendarMonth]);
 useEffect(()=>{if(!form.city||!form.preferredDate){setAvailableSlots([]);return}jsonFetch(`/api/slots?city=${encodeURIComponent(form.city)}&date=${form.preferredDate}`).then(d=>setAvailableSlots(d||[])).catch(()=>setAvailableSlots([]));},[form.city,form.preferredDate]);


 useEffect(()=>{if(!admin)return;const monthStart=dateKey(new Date(adminCalendarMonth.getFullYear(),adminCalendarMonth.getMonth(),1));let active=true;setBookingMonthLoading(true);jsonFetch(`/api/admin/booking-month?city=${encodeURIComponent(slotDraft.city)}&month=${monthStart}`).then(d=>{if(active)setBookingMonthOpen(!!d.is_open)}).catch(e=>{if(active){setBookingMonthOpen(false);flash(e.message)}}).finally(()=>{if(active)setBookingMonthLoading(false)});return()=>{active=false}},[admin,slotDraft.city,adminCalendarMonth]);
  async function toggleBookingMonth(){if(bookingMonthBusy||bookingMonthLoading)return;const monthStart=dateKey(new Date(adminCalendarMonth.getFullYear(),adminCalendarMonth.getMonth(),1)),next=!bookingMonthOpen;setBookingMonthBusy(true);try{const d=await jsonFetch("/api/admin/booking-month",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({city:slotDraft.city,month:monthStart,isOpen:next})});setBookingMonthOpen(!!d.is_open);flash(next?"Запись на месяц открыта":"Запись на месяц закрыта")}catch(e){flash(e.message)}finally{setBookingMonthBusy(false)}}
  async function addSlot(e){e.preventDefault();try{await jsonFetch("/api/admin/slots",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...slotDraft,date:adminSelectedDate})});await refreshAdmin();flash("Свободное время добавлено на выбранную дату");}catch(e){flash(e.message)}}
 async function removeSlot(id){if(!window.confirm("Удалить это свободное время?"))return;try{await jsonFetch("/api/admin/slots/"+id,{method:"DELETE"});await refreshAdmin();flash("Время удалено")}catch(e){flash(e.message)}}
 async function saveAvailabilityTemplate(){const intervals=adminSlots.filter(x=>x.city===slotDraft.city&&moscowDateKey(new Date(x.start_at))===adminSelectedDate&&x.status==="available").map(x=>({startTime:new Date(x.start_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit",hour12:false}),endTime:new Date(x.end_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit",hour12:false})}));if(!intervals.length)return flash("На выбранную дату нет свободных интервалов для шаблона");const name=templateName.trim();if(!name)return flash("Введи название шаблона");try{await jsonFetch("/api/admin/availability-templates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,city:slotDraft.city,intervals})});setTemplateName("");await refreshAdmin();flash("Шаблон сохранён")}catch(e){flash(e.message)}}
 async function applyAvailabilityTemplate(id){if(!window.confirm("Добавить все интервалы шаблона на выбранную дату? Уже занятые или пересекающиеся интервалы будут пропущены."))return;try{const d=await jsonFetch("/api/admin/availability-templates/"+id+"/apply",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date:adminSelectedDate})});await refreshAdmin();flash("Добавлено: "+d.added+" · пропущено: "+d.skipped)}catch(e){flash(e.message)}}
 async function deleteAvailabilityTemplate(id){if(!window.confirm("Удалить этот шаблон?"))return;try{await jsonFetch("/api/admin/availability-templates/"+id,{method:"DELETE"});await refreshAdmin();flash("Шаблон удалён")}catch(e){flash(e.message)}}
 async function submit(e){
  e.preventDefault();
  if(!editingRequestId&&!form.consent){flash("Нужно согласие на обработку данных");return}
  if(!form.name.trim()||!form.phone.trim()){flash("Заполни имя и телефон");return}if(!form.city||!form.preferredDate||(!editingRequestId&&!form.selectedSlotId)){flash("Выбери дату и свободное время");return}if(!form.service||!form.history.trim()||!form.henna||!form.toners||!form.procedures.trim()||!form.darkened||!form.condition||!form.desired.trim()||!form.contactTime.trim()){flash("Ответь на все обязательные вопросы анкеты");return}
  if(!editingRequestId&&photos.length===0){flash("Прикрепи хотя бы одно фото текущих волос");return}if([...photos,...referencePhotos].some(f=>f.size>8*1024*1024)){flash("Каждое фото должно быть до 8 МБ");return}
  setBusy(true);
  try{
   const phoneDigits=String(form.phone||"").replace(/\D/g,"").replace(/^[78]/,"").slice(0,10);if(phoneDigits.length!==10){flash("Введи полный номер телефона из 10 цифр");setBusy(false);return}const payload={...form,phone:"+7"+phoneDigits,telegramUsername:user?.username||"",service:form.service||"Не выбрано — нужна консультация"};
   if(editingRequestId){
    await jsonFetch("/api/my-requests/"+editingRequestId,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    flash("Заявка обновлена");setEditingRequestId(null);
   }else{
    const fd=new FormData();photos.forEach(f=>fd.append("photos",f));referencePhotos.forEach(f=>fd.append("referencePhotos",f));fd.set("payload",JSON.stringify(payload));
    const r=await fetch(api+"/api/requests",{method:"POST",headers,body:fd});const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(d.error||"Не удалось отправить");
    flash("Заявка отправлена мастеру");
   }
   setForm({name:"",phone:"",telegramUsername:"",city:"Саранск",preferredDate:"",service:"",history:"",henna:"",toners:"",procedures:"",darkened:"",condition:"",desired:"",contactTime:"",selectedSlotId:"",comment:"",consent:false});setPhotos([]);setReferencePhotos([]);setTab("profile");
   const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);
  }catch(e){flash(e.message+" · Проверь подключение сервера")}
  finally{setBusy(false)}
 }
 async function changeStatus(id,status){
  let payload={status};
  if(status==="completed"){
   const booking=requests.find(x=>String(x.id)===String(id));
   const entered=window.prompt("Сколько клиент фактически оплатил? Укажи сумму в рублях.",booking?.amount_paid!==null&&booking?.amount_paid!==undefined?String(booking.amount_paid):"");
   if(entered===null)return;
   const amountPaid=Number(String(entered).replace(/\s/g,"").replace(",","."));
   if(!Number.isFinite(amountPaid)||amountPaid<0||amountPaid>100000000)return flash("Укажи корректную сумму в рублях");
   payload.amountPaid=amountPaid;
  }
  await saveAdmin("/api/admin/requests/"+id,"PATCH",payload);
 }
 async function cancelAcceptedRequest(id){
  if(!window.confirm("Отменить принятую запись? Клиент получит уведомление в Telegram."))return;
  try{await jsonFetch("/api/admin/requests/"+id+"/cancel",{method:"POST"});await refreshAdmin();flash("Запись отменена, клиент уведомлён");}
  catch(e){flash(e.message)}
 }
 async function showPhotos(id){
  try{const p=await jsonFetch(`/api/admin/requests/${id}/photos`);setPhotoLinks(x=>({...x,[id]:p}))}
  catch(e){flash(e.message)}
 }
 async function uploadServicePhotos(id,files){if(!files?.length)return true;const fd=new FormData();files.forEach(f=>fd.append("photos",f));const r=await fetch(api+"/api/admin/services/"+id+"/photos",{method:"POST",headers,body:fd});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Не удалось загрузить фотографии");return true}
 async function addService(e){e.preventDefault();const value=String(draftService.price_value||"").trim();const payload={...draftService,price_label:draftService.price_mode==="exact"&&value?Number(value).toLocaleString("ru-RU")+" ₽":value?"от "+Number(value).toLocaleString("ru-RU")+" ₽":"По запросу",base_price:draftService.price_mode==="exact"&&value?Number(value):null};try{const created=await jsonFetch("/api/admin/services",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});if(draftServicePhotos.length)await uploadServicePhotos(created.id,draftServicePhotos);setDraftService(emptyService);setDraftServicePhotos([]);await refreshAdmin();flash("Услуга и фотографии сохранены")}catch(err){await refreshAdmin().catch(()=>{});flash(err.message||"Не удалось сохранить услугу")}}
 async function saveEditedService(e,id){e.preventDefault();const d=editServiceDraft;if(!d.title.trim())return flash("Укажи название услуги");if(Number(d.discount_percent)>0&&(!d.base_price||Number(d.base_price)<=0))return flash("Для скидки укажи точную цену");if(d.promo_start_at&&d.promo_end_at&&d.promo_start_at>d.promo_end_at)return flash("Дата окончания акции раньше даты начала");const saved=await saveAdmin("/api/admin/services/"+id,"PATCH",{...d,price_label:d.price_mode==="exact"&&d.price_value?Number(d.price_value).toLocaleString("ru-RU")+" ₽":d.price_value?"от "+Number(d.price_value).toLocaleString("ru-RU")+" ₽":"По запросу",base_price:d.price_mode==="exact"&&d.price_value?Number(d.price_value):null,discount_percent:d.is_free||d.price_mode==="from"?0:Number(d.discount_percent),promo_start_at:d.promo_start_at||null,promo_end_at:d.promo_end_at||null,is_free:!!d.is_free});if(saved){try{await uploadServicePhotos(id,servicePhotoFiles[id]||[]);setServicePhotoFiles(x=>({...x,[id]:[]}));setEditingServiceId(null);setEditServiceDraft(emptyService);await refreshAdmin();flash("Услуга и фотографии сохранены")}catch(err){flash("Данные услуги сохранены, но фото не загрузилось: "+err.message)}}}
 function beginEditService(s){setEditingServiceId(s.id);setEditServiceDraft({title:s.title||"",description:s.description||"",price_label:s.price_label||s.price||"",price_mode:s.base_price!==null&&s.base_price!==undefined?"exact":"from",price_value:s.base_price??String(s.price_label||s.price||"").replace(/[^0-9]/g,""),duration_label:s.duration_label||s.duration||"",base_price:s.base_price??"",discount_percent:s.discount_percent||0,promo_label:s.promo_label||"",promo_start_at:s.promo_start_at||"",promo_end_at:s.promo_end_at||"",is_free:!!s.is_free})}
 async function addPost(e){e.preventDefault();if(await saveAdmin("/api/admin/posts","POST",draftPost))setDraftPost(emptyPost)}
 async function addTier(e){
  e.preventDefault();
  const payload={name:draftTier.name.trim(),discount_percent:Number(draftTier.discount_percent)||0,visits_required:Number(draftTier.visits_required)||0};
  if(!payload.name)return flash("Укажи название уровня");
  if(payload.discount_percent<0||payload.discount_percent>100)return flash("Скидка должна быть от 0 до 100%");
  if(payload.visits_required<0)return flash("Количество визитов не может быть отрицательным");
  const duplicate=tiers.some(t=>Number(t.visits_required)===payload.visits_required&&String(t.id)!==String(editingTierId));
  if(duplicate)return flash("Для этого количества визитов уже создан уровень");
  const ok=await saveAdmin(editingTierId?"/api/admin/loyalty-tiers/"+editingTierId:"/api/admin/loyalty-tiers",editingTierId?"PATCH":"POST",payload);
  if(ok){setDraftTier(emptyTier);setEditingTierId(null)}
 }
 async function activateLoyalty(){try{const d=await jsonFetch("/api/loyalty/activate",{method:"POST"});setLoyalty(d.loyalty||{name:"NEW",discount:0,visits:0});setLoyaltyActivated(true);flash("Карта клиента активирована")}catch(e){flash(e.message||"Не удалось активировать карту")}}
 function beginEditTier(t){setEditingTierId(t.id);setDraftTier({name:t.name||"",discount_percent:Number(t.discount_percent)||0,visits_required:Number(t.visits_required)||0})}
 function cancelEditTier(){setEditingTierId(null);setDraftTier(emptyTier)}
 async function submitReview(request){const draft=ratingDrafts[request.id]||{rating:0,comment:""};if(!draft.rating)return flash("Поставь оценку от 1 до 5");const fd=new FormData();fd.append("bookingId",String(request.id));fd.append("rating",String(draft.rating));fd.append("comment",draft.comment||"");(reviewPhotoFiles[request.id]||[]).forEach(f=>fd.append("photos",f));try{const r=await fetch(api+"/api/reviews",{method:"POST",headers,body:fd});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Не удалось отправить отзыв");const history=await jsonFetch("/api/my-requests").catch(()=>[]);setMyRequests(history);const next=await jsonFetch("/api/my-reviews").catch(()=>[]);setReviews(next);setReviewPhotoFiles(x=>({...x,[request.id]:[]}));setReviewPhotoPreviews(x=>({...x,[request.id]:[]}));flash("Спасибо за отзыв!");}catch(e){flash(e.message)}}
 const profileRequests=filterClientRequests(myRequests,requestView);
 const requestCounts=getClientRequestCounts(myRequests);
 const visibleRequests=requests.filter(r=>{const q=requestQuery.trim().toLowerCase();const matchesQuery=!q||[r.name,r.phone,r.telegram_username,r.service,String(r.id)].some(v=>String(v||"").toLowerCase().includes(q));const matchesFilter=requestFilter==="all"||(requestFilter==="active"?["new","reviewing"].includes(r.status):requestFilter==="accepted"?r.status==="accepted":requestFilter==="completed"?r.status==="completed":r.status==="rejected"||r.status==="cancelled");return matchesQuery&&matchesFilter;});
 const activeBookings=requests.filter(r=>r.status==="accepted").filter(r=>{const q=bookingQuery.trim().toLowerCase();const matchesQuery=!q||[r.name,r.phone,r.telegram_username,r.service,r.city,String(r.id)].some(v=>String(v||"").toLowerCase().includes(q));const matchesFilter=bookingFilter==="all"||(bookingFilter==="accepted"?!!r.scheduled_at:bookingFilter==="pending"?!r.scheduled_at:true);return matchesQuery&&matchesFilter;}).sort((a,b)=>new Date(a.scheduled_at||a.preferred_date||a.created_at)-new Date(b.scheduled_at||b.preferred_date||b.created_at));
 const sortedLoyaltyTiers=loyaltyTiers.slice().sort((a,b)=>Number(a.visits_required)-Number(b.visits_required));
  const clientRank=Number(loyalty.visits||0)>=10?"ПРЕМИУМ-КЛИЕНТ":Number(loyalty.visits||0)>=6?"ОСОБЫЙ КЛИЕНТ":Number(loyalty.visits||0)>=3?"ПОСТОЯННЫЙ КЛИЕНТ":Number(loyalty.visits||0)>=1?"КЛИЕНТ":"НОВЫЙ КЛИЕНТ";
 const cardLevelName=({"NEW":"New","SILVER":"Silver","GOLDEN":"Golden","BLACK":"Black"})[String(loyalty.name||"NEW").trim().toUpperCase()]||"New";
 const currentLoyaltyTier=sortedLoyaltyTiers.filter(t=>Number(t.visits_required)<=Number(loyalty.visits||0)).slice(-1)[0];
 const nextLoyaltyTier=sortedLoyaltyTiers.find(t=>Number(t.visits_required)>Number(loyalty.visits||0));
 const visitsToNext=nextLoyaltyTier?Math.max(0,Number(nextLoyaltyTier.visits_required)-Number(loyalty.visits||0)):0;
 const progressToNext=nextLoyaltyTier?Math.min(100,Math.max(0,Math.round(((Number(loyalty.visits||0)-Number(currentLoyaltyTier?.visits_required||0))/Math.max(1,Number(nextLoyaltyTier.visits_required)-Number(currentLoyaltyTier?.visits_required||0)))*100))):100;
 const nav=[["home","Главная"],["services","Услуги"],["booking","Запись"],["profile","Профиль"]];





 return <div className="app">
  <a className="skip-link" href="#main-content">Перейти к содержимому</a>
  <header><div className="brand">KONAKOVA<br/>HAIR</div></header>
  {tab==="home"&&<HomePage data={{stories,viewedStories,services}} actions={{openFolder,openSingle,setTab}}/>}
  {tab==="services"&&<ServicesPage data={{services,bookingEnabled}} actions={{servicePrice,setEditingRequestId,setForm,setTab}}/>}
  {tab==="booking"&&<BookingPage
    data={{bookingEnabled,step,form,services,editingRequestId,calendarMonth,availableDates,availableSlots,photos,referencePhotos,busy}}
    actions={{setStep,flash,submit,setForm,setCalendarMonth,setPhotos,setReferencePhotos,setTab}}
  />}
  {tab==="loyalty"&&<LoyaltyPage data={{loyaltyActivated,loyalty,cardLevelName,nextLoyaltyTier,visitsToNext,progressToNext,myRequests}} actions={{activateLoyalty}}/>}
  {tab==="profile"&&<ClientProfile
    data={{user,profile,clientRank,loyaltyActivated,myRequests,profileRequests,requestCounts,requestView,reviews,ratingDrafts,reviewPhotoFiles,reviewPhotoPreviews,refreshingRequests,admin}}
    actions={{setRequestView,cancelRequest,setRatingDrafts,setReviewPhotoFiles,setReviewPhotoPreviews,submitReview,refreshMyRequests,setTab,refreshAdmin}}
  />}
  {tab==="admin"&&admin&&<AdminPage context={{adminGuideOpen,startAdminGuide,addSlot,toggleBookingMonth,activeBookings,addService,addTier,admin,adminCalendarMonth,adminSelectedDate,adminSlots,adminStories,adminTab,analytics,analyticsFrom,analyticsTo,api,applyAvailabilityTemplate,availabilityTemplates,beginEditService,beginEditTier,bookingEnabled,bookingFilter,bookingMonthBusy,bookingMonthLoading,bookingMonthOpen,bookingQuery,bookingSettingsBusy,broadcastAudience,broadcastDraft,broadcastResult,broadcastSending,broadcastTemplates,cancelAcceptedRequest,cancelEditTier,changeStatus,chooseBroadcastTemplate,createStoryFolder,deleteAvailabilityTemplate,deleteStoryFolder,draftService,draftServicePhotos,draftTier,editServiceDraft,editingServiceId,editingStoryId,editingTierId,finance,financeFrom,financeRange,financeTo,flash,form,headers,jsonFetch,loadAnalyticsRange,loadBroadcastAudience,loadFinanceRange,loyalty,members,newStoryFolder,photoLinks,photos,posts,refreshAdmin,removeSlot,renameStoryFolder,requestFilter,requestQuery,requests,reviews,saveAdmin,saveAvailabilityTemplate,saveEditedService,sendBroadcast,servicePhotoFiles,servicePrice,services,setActivePhoto,setAdminCalendarMonth,setAdminSelectedDate,setAdminTab,setAnalyticsFrom,setAnalyticsPeriod,setAnalyticsTo,setBookingFilter,setBookingQuery,setBroadcastDraft,setDraftService,setDraftServicePhotos,setDraftTier,setEditServiceDraft,setEditingServiceId,setEditingStoryId,setFinanceFrom,setFinanceRange,setFinanceTo,setNewStoryFolder,setRequestFilter,setRequestQuery,setServicePhotoFiles,setSlotDraft,setStories,setStoryActionLabel,setStoryActionUrl,setStoryBody,setStoryDuration,setStoryEditDraft,setStoryFile,setStoryFolder,setStoryTitle,setTab,setTemplateName,showPhotos,slotDraft,step,stories,storyActionLabel,storyActionUrl,storyBody,storyDuration,storyEditDraft,storyFile,storyFolder,storyFolders,storyTitle,submit,tab,templateName,tg,tiers,toggleBookingAvailability,user,visibleRequests}}/>}

  {activePhoto&&<div className="request-photo-viewer" role="dialog" aria-modal="true" aria-label={activePhoto.label} onClick={()=>setActivePhoto(null)}><button type="button" className="request-photo-close" aria-label="Закрыть фото" onClick={()=>setActivePhoto(null)}>×</button><div className="request-photo-content" onClick={e=>e.stopPropagation()}><img src={activePhoto.url} alt={activePhoto.label}/><span>{activePhoto.label}</span></div></div>}{toast&&<div className="toast" role="status" aria-live="polite" aria-atomic="true">{toast}</div>}
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);
