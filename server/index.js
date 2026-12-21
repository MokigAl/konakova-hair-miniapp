import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import crypto from "node:crypto";
import {createClient} from "@supabase/supabase-js";

const app=express(); app.use(cors()); app.use(express.json({limit:"1mb"}));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:20*1024*1024,files:10}});
const required=["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"];
const configured=required.every(k=>process.env[k]);
const db=configured?createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}}):null;
const admins=new Set((process.env.ADMIN_TELEGRAM_IDS||"").split(",").map(x=>x.trim()).filter(Boolean));
const appUrl=(process.env.APP_URL||process.env.RENDER_EXTERNAL_URL||"https://konakova-hair-miniapp.onrender.com").replace(/\/+$/,"");
const miniAppUrl=appUrl+"?v=20261221-1";
// Lightweight in-memory limiter: no paid dependency or external service.
const requestWindows=new Map();
function bookingLimit(req,res,next){
 const id=String(req.tgUser?.id||req.ip||"unknown"),now=Date.now(),windowMs=60*60*1000;
 const old=requestWindows.get(id)||[];const recent=old.filter(t=>now-t<windowMs);
 if(recent.length>=3)return res.status(429).json({error:"Можно отправить не более 3 заявок за час. Попробуй позже."});
 recent.push(now);requestWindows.set(id,recent);next();
}
app.disable("x-powered-by");
app.use((req,res,next)=>{res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Frame-Options","SAMEORIGIN");next();});
function verifyTelegram(raw){
 if(!raw||!process.env.TELEGRAM_BOT_TOKEN)return null;
 const p=new URLSearchParams(raw),hash=p.get("hash");if(!hash)return null;p.delete("hash");
 const data=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join("\n");
 const secret=crypto.createHmac("sha256","WebAppData").update(process.env.TELEGRAM_BOT_TOKEN).digest();
 const check=crypto.createHmac("sha256",secret).update(data).digest("hex");
 if(!/^[a-f0-9]{64}$/i.test(hash)||!crypto.timingSafeEqual(Buffer.from(check,"hex"),Buffer.from(hash,"hex")))return null;
 const authDate=Number(p.get("auth_date")),nowSeconds=Date.now()/1000;if(!Number.isFinite(authDate)||authDate<=0||authDate>nowSeconds+60||nowSeconds-authDate>86400)return null;
 try{return JSON.parse(p.get("user")||"{}")}catch{return null}
}
const auth=(req,res,next)=>{const u=verifyTelegram(req.get("x-telegram-init-data"));if(!u?.id)return res.status(401).json({error:"Открой приложение через Telegram"});req.tgUser=u;next()};
const admin=(req,res,next)=>{if(!admins.has(String(req.tgUser.id)))return res.status(403).json({error:"Доступ запрещён"});if(!db)return res.status(503).json({error:"База не настроена"});next()};
function formatRequestNumber(id){return String(id).padStart(6,"0");}
function isSafeRasterImage(file){
 const b=file?.buffer;if(!b||b.length<12)return false;
 if(file.mimetype==="image/jpeg")return b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
 if(file.mimetype==="image/png")return b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(file.mimetype==="image/webp")return b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
 if(["image/heic","image/heif","image/avif"].includes(file.mimetype)){const brand=b.toString("ascii",8,12);return b.toString("ascii",4,8)==="ftyp"&&["heic","heix","hevc","hevx","heim","heis","hevm","hevs","mif1","msf1","avif","avis"].includes(brand);}
 return false;
}
function isSafePublicImage(file){return ["image/jpeg","image/png","image/webp","image/avif"].includes(file?.mimetype)&&isSafeRasterImage(file);}

function escapeHtml(value=""){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
async function sendClientTelegram(chatId,message,replyMarkup){
 const token=process.env.TELEGRAM_BOT_TOKEN;if(!token||!chatId)return false;
 try{const response=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chatId,text:message,...(replyMarkup?{reply_markup:replyMarkup}:{})})});const result=await response.json().catch(()=>({ok:false}));if(!response.ok||!result.ok){console.error("Client Telegram notification failed:",result.description||response.status);return false;}return true;}catch(e){console.error("Client Telegram notification failed:",e.message);return false;}
}
async function sendConfirmationRequest(request,stage){
 const labels={initial:"после одобрения записи","24h":"за 24 часа до записи","2h":"за 2 часа до записи"};
 const when=request.scheduled_at?new Date(request.scheduled_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"}):"время уточняется";
 const cancellationNotice="\n\nВажно: если вы не подтвердите запись, мастер может её отменить.";
 const message=stage==="initial"
  ?`Мастер одобрила вашу запись в KONAKOVA HAIR.\n${request.city||""} · ${when} МСК.\n\nПожалуйста, подтвердите, что вы придёте.${cancellationNotice}`
  :`Подтвердите, пожалуйста, что вы придёте на запись в KONAKOVA HAIR.\nДо записи: ${stage==="24h"?"24 часа":"2 часа"}.\n${request.city||""} · ${when} МСК.${cancellationNotice}`;
 const keyboard={inline_keyboard:[[
  {text:"Подтвердить",callback_data:`confirm:${stage}:yes:${request.id}`},
  {text:"Не подтверждаю",callback_data:`confirm:${stage}:no:${request.id}`}
 ]]};
 return sendClientTelegram(request.telegram_id,message,keyboard);
}
async function issueInitialConfirmation(request){
 if(!request?.scheduled_at)return false;
 const sentAt=new Date().toISOString();
 await db.from("booking_requests").update({confirmation_initial_status:"pending",confirmation_initial_sent_at:sentAt,confirmation_initial_answered_at:null}).eq("id",request.id);
 const sent=await sendConfirmationRequest(request,"initial");
 if(!sent)await db.from("booking_requests").update({confirmation_initial_status:"not_sent",confirmation_initial_sent_at:null}).eq("id",request.id);
 await notify(`<b>KONAKOVA HAIR · ПОДТВЕРЖДЕНИЕ ЗАПИСИ</b>\nЗаявка №${formatRequestNumber(request.id)} · ${escapeHtml(request.name||"Клиент")}\nПервый запрос клиенту: ${sent?"отправлен, ожидаем ответ":"не удалось доставить"}.`);
 return sent;
}
function moscowDate(date){return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date));}
function isDateKey(value){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00.000Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
async function fetchAllRows(queryFactory,pageSize=1000,maxRows=50000){const rows=[];for(let offset=0;offset<maxRows;offset+=pageSize){const {data,error}=await queryFactory().range(offset,offset+pageSize-1);if(error)return {data:null,error};const page=data||[];rows.push(...page);if(page.length<pageSize)return {data:rows,error:null};}return {data:null,error:{message:"Превышен безопасный лимит выборки. Уточни период."}};}
async function notify(message,replyMarkup,photoAttachments=[]){
 const token=process.env.TELEGRAM_BOT_TOKEN;
 const chats=(process.env.ADMIN_CHAT_ID||[...admins][0]||"").split(",").map(x=>x.trim()).filter(Boolean);
 if(!token||!chats.length){console.warn("Telegram notification skipped: set ADMIN_CHAT_ID after the master starts the bot.");return;}
 await Promise.all(chats.map(async chat=>{
  try{
   const sendMessage=async(text,html=true)=>{
    const response=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text,...(html?{parse_mode:"HTML"}:{}),...(replyMarkup?{reply_markup:replyMarkup}:{})})});
    const result=await response.json().catch(()=>({ok:false,description:"Invalid Telegram response"}));
    return {ok:response.ok&&result.ok,result,status:response.status};
   };
   // Deliver the request details before photos so attachments cannot appear without the request itself.
   let sent=await sendMessage(message,true);
   if(!sent.ok){
    console.error("Telegram HTML notification failed:",sent.status,sent.result.description||"unknown error");
    const plain=String(message).replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"");
    sent=await sendMessage(plain,false);
   }
   // A restricted client-profile button must never block the actual request message.
   if(!sent.ok&&replyMarkup){
    console.error("Telegram notification retry without buttons:",sent.status,sent.result.description||"unknown error");
    const plain=String(message).replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"");
    const response=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:plain})});
    const result=await response.json().catch(()=>({ok:false,description:"Invalid Telegram response"}));
    sent={ok:response.ok&&result.ok,result,status:response.status};
   }
   if(!sent.ok){console.error("Telegram request notification failed:",sent.status,sent.result.description||"unknown error");return;}
   for(const item of photoAttachments){
    let photoResponse=await fetch(`https://api.telegram.org/bot${token}/sendPhoto`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,photo:item.url,caption:item.label})});
    let photoResult=await photoResponse.json().catch(()=>({ok:false}));
    if(!photoResponse.ok||!photoResult.ok){
     photoResponse=await fetch(`https://api.telegram.org/bot${token}/sendDocument`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,document:item.url,caption:item.label})});
     photoResult=await photoResponse.json().catch(()=>({ok:false}));
    }
    if(!photoResponse.ok||!photoResult.ok)console.error("Telegram photo delivery failed:",photoResponse.status,photoResult.description||item.label);
   }
  }catch(e){console.error("Telegram notification failed",e.message)}
 }));
}
app.get("/api/health",(req,res)=>res.json({
 ok:true,databaseConfigured:configured,telegramConfigured:!!process.env.TELEGRAM_BOT_TOKEN,
 adminChatConfigured:!!process.env.ADMIN_CHAT_ID
}));
app.post("/api/telegram/webhook",async(req,res)=>{
 const secret=process.env.TELEGRAM_WEBHOOK_SECRET;
 if(!secret||req.get("x-telegram-bot-api-secret-token")!==secret)return res.sendStatus(401);
 const callback=req.body?.callback_query;
 if(callback){
  const actorId=String(callback.from?.id||"");
  const token=process.env.TELEGRAM_BOT_TOKEN;
  const [prefix,action,requestId,extraId]=String(callback.data||"").split(":");
  let answer="Не удалось выполнить действие.";
  if(prefix==="req"&&admins.has(actorId)&&["accept","reject"].includes(action)&&requestId&&db){
   const status=action==="accept"?"accepted":"rejected";
   const {data:changed,error}=await db.from("booking_requests").update({status}).eq("id",requestId).eq("status","new").select("id").maybeSingle();
   answer=error?"Ошибка обновления заявки":(!changed?"Заявка уже обработана или отменена":(action==="accept"?"Заявка принята":"Заявка отклонена"));
   if(!error&&changed){const {data:client}=await db.from("booking_requests").select("id,telegram_id,name,service,city,scheduled_at").eq("id",requestId).maybeSingle();if(action==="accept"&&client?.scheduled_at){await issueInitialConfirmation(client);}else{const msg=action==="accept"?`Заявка №${formatRequestNumber(requestId)} принята мастером. Мастер скоро назначит время записи.`:`Заявка №${formatRequestNumber(requestId)} отклонена. Если хотите уточнить детали или обсудить другой вариант, свяжитесь с мастером.`;await sendClientTelegram(client?.telegram_id,msg,{inline_keyboard:[[{text:"СВЯЗАТЬСЯ С МАСТЕРОМ",url:"https://t.me/konakova_hair"}]]});}}
   if(error)console.error("Telegram request action failed:",error.message);
  }else if(prefix==="confirm"&&["initial","24h","2h"].includes(action)&&["yes","no"].includes(requestId)&&extraId&&db){
   const columns={initial:["confirmation_initial_status","confirmation_initial_answered_at"],"24h":["confirmation_24h_status","confirmation_24h_answered_at"],"2h":["confirmation_2h_status","confirmation_2h_answered_at"]};
   const [statusColumn,answeredColumn]=columns[action];
   const {data:booking,error:readError}=await db.from("booking_requests").select("id,telegram_id,name,service,city,scheduled_at").eq("id",extraId).maybeSingle();
   if(readError||!booking||String(booking.telegram_id)!==actorId){answer="Эта кнопка не относится к вашей записи.";}
   else{
    const nextStatus=requestId==="yes"?"confirmed":"declined";
    const {data:changed,error}=await db.from("booking_requests").update({[statusColumn]:nextStatus,[answeredColumn]:new Date().toISOString()}).eq("id",extraId).eq(statusColumn,"pending").select("id").maybeSingle();
    answer=error?"Не удалось сохранить ответ":(!changed?"Этот запрос уже обработан или устарел":(requestId==="yes"?"Запись подтверждена. Спасибо!":"Ответ отправлен мастеру."));
    if(changed){
     const at=booking.scheduled_at?new Date(booking.scheduled_at).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"}):"—";
     await notify(`<b>KONAKOVA HAIR · ОТВЕТ КЛИЕНТА</b>\nЗаявка №${formatRequestNumber(extraId)} · ${escapeHtml(booking.name)}\nУслуга: ${escapeHtml(booking.service)}\nЗапись: ${escapeHtml(at)} МСК\nЭтап: ${action==="initial"?"после одобрения":action==="24h"?"за 24 часа":"за 2 часа"}\nОтвет: <b>${requestId==="yes"?"ПОДТВЕРДИЛ(А)":"НЕ ПОДТВЕРДИЛ(А)"}</b>`);
    }
   }
  }else if(!admins.has(actorId)){answer="Нет доступа.";}
  if(token&&callback.id)await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({callback_query_id:callback.id,text:answer,show_alert:false})}).catch(()=>{});
  if(callback.message?.chat?.id&&token)await fetch(`https://api.telegram.org/bot${token}/editMessageReplyMarkup`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:callback.message.chat.id,message_id:callback.message.message_id,reply_markup:{inline_keyboard:[]}})}).catch(()=>{});
  return res.sendStatus(200);
 }
 const message=req.body?.message;
 const chatId=message?.chat?.id;
 const text=String(message?.text||"").trim();
 if(!chatId||!text.startsWith("/"))return res.sendStatus(200);
 const token=process.env.TELEGRAM_BOT_TOKEN;
 const isAdmin=admins.has(String(message.from?.id));
 let reply="KONAKOVA HAIR\n\nДобро пожаловать! Рада видеть тебя здесь.\n\nЗдесь можно рассказать о своих волосах, прикрепить фотографии и оставить заявку на окрашивание. Это поможет мастеру заранее познакомиться с историей твоих волос и понять, какого результата ты хочешь достичь.\n\nЗаполнение анкеты займёт всего несколько минут. До встречи!";
 if(text.startsWith("/id"))reply=`Ваш Telegram ID: ${message.from?.id||"неизвестен"}\nChat ID: ${chatId}`;
 let replyMarkup;
 if(text.startsWith("/start")){
  reply=isAdmin?"KONAKOVA HAIR\n\nДобро пожаловать в рабочее пространство мастера.\nЗдесь можно управлять заявками, следить за расписанием, работать с клиентами и публиковать истории.":"KONAKOVA HAIR\n\nДобро пожаловать! Рада видеть тебя здесь.\n\nРасскажи немного о своих волосах, прикрепи фотографии и оставь заявку на окрашивание. Мастер ознакомится с информацией и свяжется с тобой, чтобы обсудить пожелания и дальнейшие шаги.\n\nЗаполнение анкеты займёт всего несколько минут.";
  replyMarkup={inline_keyboard:[[{text:isAdmin?"Открыть панель мастера":"Оставить заявку",web_app:{url:miniAppUrl}}]]};
 }
 if(text.startsWith("/help"))reply="Команды: /start — запуск, /id — показать ID. Запись доступна в Mini App.";
 if(token)await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chatId,text:reply,...(replyMarkup?{reply_markup:replyMarkup}:{})})}).catch(()=>{});
 res.sendStatus(200);
});
app.get("/api/public",async(req,res)=>{
 if(!db)return res.json({services:[],posts:[],stories:[]});
 const [s,p,st,br]=await Promise.all([
  db.from("services").select("id,title,description,price_label,duration_label,photo_paths,base_price,discount_percent,promo_label,promo_start_at,promo_end_at,is_free,is_available").eq("active",true).order("sort_order"),
  db.from("posts").select("id,kind,title,body,published_at").eq("published",true).order("published_at",{ascending:false}),
  db.from("stories").select("id,title,body,action_label,action_url,folder,media_path,media_type,created_at,expires_at").eq("published",true).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).order("created_at",{ascending:false}),
  db.from("booking_requests").select("service")
 ]);
 if(s.error||p.error||st.error||br.error)return res.status(500).json({error:"Не удалось загрузить содержимое"});
 const counts={};for(const row of br.data||[]){const key=String(row.service||"");counts[key]=(counts[key]||0)+1;}
 const stories=(st.data||[]).map(x=>({...x,media_url:db.storage.from("public-media").getPublicUrl(x.media_path).data.publicUrl}));
 res.json({services:(s.data||[]).map(x=>({...x,booking_count:counts[x.title]||0,price:x.price_label,duration:x.duration_label,photo_urls:(x.photo_paths||[]).map(path=>db.storage.from("public-media").getPublicUrl(path).data.publicUrl)})),posts:p.data||[],stories});
});
app.get("/api/me",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const {data:profile}=await db.from("profiles").upsert({telegram_id:String(req.tgUser.id),telegram_username:req.tgUser.username||"",name:req.tgUser.first_name||""},{onConflict:"telegram_id"}).select("*").single();
 const [{data:loyalty},{data:loyaltyTiers}]=await Promise.all([db.from("loyalty_members").select("visits,card_number,activated_at,loyalty_tiers(name,discount_percent)").eq("telegram_id",String(req.tgUser.id)).maybeSingle(),db.from("loyalty_tiers").select("name,discount_percent,visits_required").order("visits_required")]);
 res.json({profile,loyalty:loyalty?{visits:loyalty.visits,card_number:loyalty.card_number,activated:!!loyalty.activated_at,name:loyalty.loyalty_tiers?.name||"NEW",discount:loyalty.loyalty_tiers?.discount_percent||0}:null,loyaltyTiers:loyaltyTiers||[],admin:admins.has(String(req.tgUser.id))});
});
app.post("/api/loyalty/activate",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const telegramId=String(req.tgUser.id);
 const {data:existing,error:readError}=await db.from("loyalty_members").select("visits,card_number,activated_at,tier_id").eq("telegram_id",telegramId).maybeSingle();
 if(readError)return res.status(500).json({error:"Не удалось проверить карту"});
 if(existing?.activated_at)return res.status(409).json({error:"Карта уже активирована"});
 const activatedAt=new Date().toISOString();
 if(existing){const {error}=await db.from("loyalty_members").update({activated_at:activatedAt,updated_at:activatedAt}).eq("telegram_id",telegramId);if(error)return res.status(500).json({error:"Не удалось активировать карту"});}
 else {const {data:tier}=await db.from("loyalty_tiers").select("id").lte("visits_required",0).order("visits_required",{ascending:false}).limit(1).maybeSingle();const {error}=await db.from("loyalty_members").insert({telegram_id:telegramId,visits:0,tier_id:tier?.id||null,activated_at:activatedAt,updated_at:activatedAt});if(error)return res.status(500).json({error:"Не удалось создать карту"});}
 const {data:member}=await db.from("loyalty_members").select("visits,card_number,loyalty_tiers(name,discount_percent)").eq("telegram_id",telegramId).single();
 res.json({ok:true,loyalty:{visits:member.visits,card_number:member.card_number,activated:true,name:member.loyalty_tiers?.name||"NEW",discount:member.loyalty_tiers?.discount_percent||0}});
});
app.get("/api/my-story-views",auth,async(req,res)=>{
 const {data,error}=await db.from("story_views").select("story_id").eq("telegram_id",String(req.tgUser.id));
 if(error)return res.status(500).json({error:"Не удалось загрузить просмотры"});
 res.json((data||[]).map(x=>x.story_id));
});
app.post("/api/stories/:id/view",auth,async(req,res)=>{
 const {error}=await db.from("story_views").upsert({story_id:req.params.id,telegram_id:String(req.tgUser.id),viewed_at:new Date().toISOString()},{onConflict:"story_id,telegram_id"});
 if(error)return res.status(500).json({error:"Не удалось отметить просмотр"});
 res.json({ok:true});
});
app.get("/api/my-requests",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const {data,error}=await db.from("booking_requests").select("id,telegram_id,telegram_username,name,phone,service,status,created_at,history,henna,toners,procedures,darkened,hair_condition,desired_result,contact_time,comment,photo_paths,reference_photo_paths,city,preferred_date,scheduled_at,scheduled_end_at,amount_paid").eq("telegram_id",String(req.tgUser.id)).order("created_at",{ascending:false}).limit(30);
 if(error)return res.status(500).json({error:"Не удалось загрузить историю"});
 const rows=await Promise.all((data||[]).map(async row=>{
  const paths=[...(row.photo_paths||[]).map((path,i)=>({path,kind:"hair",label:`Фото волос ${i+1}`})),...(row.reference_photo_paths||[]).map((path,i)=>({path,kind:"reference",label:`Референс ${i+1}`}))];
  const photos=await Promise.all(paths.map(async item=>{const {data:link,error}=await db.storage.from("client-hair-photos").createSignedUrl(item.path,604800);return error?null:{...item,url:link.signedUrl};}));
  return {...row,photos:photos.filter(Boolean)};
 }));
 res.json(rows);
});
app.patch("/api/my-requests/:id",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const p=req.body||{};
 const patch={};
 const fields={name:"name",phone:"phone",telegramUsername:"telegram_username",service:"service",history:"history",henna:"henna",toners:"toners",procedures:"procedures",darkened:"darkened",condition:"hair_condition",desired:"desired_result",contactTime:"contact_time",comment:"comment"};
 if(["Москва","Саранск"].includes(p.city))patch.city=p.city;
 if(typeof p.preferredDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(p.preferredDate))patch.preferred_date=p.preferredDate;
 for(const [input,column] of Object.entries(fields))if(typeof p[input]==="string"&&input!=="service")patch[column]=input==="telegramUsername"?p[input].trim().replace(/^@/,"").replace(/[^a-zA-Z0-9_]/g,"").slice(0,32):p[input].trim();
 if(typeof p.service==="string"){const {data:service,error:serviceError}=await db.from("services").select("title").eq("title",p.service.trim()).eq("active",true).eq("is_available",true).maybeSingle();if(serviceError||!service)return res.status(400).json({error:"Выбранная услуга больше недоступна"});patch.service=service.title;}
 if(!patch.name||!patch.phone||!patch.history||!patch.desired_result)return res.status(400).json({error:"Заполни имя, телефон, историю волос и желаемый результат"});
 if(Object.values(patch).some(v=>v.length>5000))return res.status(400).json({error:"Слишком длинное поле анкеты"});
 const {data,error}=await db.from("booking_requests").update(patch).eq("id",req.params.id).eq("telegram_id",String(req.tgUser.id)).eq("status","new").select("id").maybeSingle();
 if(error)return res.status(500).json({error:"Не удалось изменить заявку"});
 if(!data)return res.status(409).json({error:"Мастер уже начала обрабатывать заявку или она отменена. Изменение недоступно."});
 await notify(` <b>Клиент изменил заявку №${escapeHtml(req.params.id)}</b>\nИмя: ${escapeHtml(p.name)}\nГород: ${escapeHtml(p.city||"—")}\nЖелаемая дата: ${escapeHtml(p.preferredDate||"—")}\nУслуга: ${escapeHtml(p.service||"Не выбрано")}\nTelegram ID: ${escapeHtml(req.tgUser.id)}`);
 res.json({ok:true});
});
app.post("/api/my-requests/:id/cancel",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const {data,error}=await db.from("booking_requests").update({status:"cancelled"}).eq("id",req.params.id).eq("telegram_id",String(req.tgUser.id)).eq("status","new").select("id,slot_id").maybeSingle();
 if(error)return res.status(500).json({error:"Не удалось отменить заявку"});
 if(!data)return res.status(409).json({error:"Мастер уже начала обрабатывать заявку или она уже отменена. Самостоятельная отмена недоступна."});
 if(data.slot_id)await db.from("booking_slots").update({status:"available",booking_request_id:null}).eq("id",data.slot_id);
 await notify(`Клиент отменил заявку №${escapeHtml(req.params.id)}\nTelegram ID: ${escapeHtml(req.tgUser.id)}`);
 res.json({ok:true});
});
app.post("/api/requests",auth,bookingLimit,upload.fields([{name:"photos",maxCount:5},{name:"referencePhotos",maxCount:5}]),async(req,res)=>{
 if(!db)return res.status(503).json({error:"База пока не подключена"});
 let p;try{p=JSON.parse(req.body.payload||"{}")}catch{return res.status(400).json({error:"Некорректная анкета"})}
 const requiredText=["name","phone","service","history","procedures","desired","contactTime"];
 if(requiredText.some(k=>typeof p[k]!=="string"||!p[k].trim())||!p.henna||!p.toners||!p.darkened||!p.condition||p.consent!==true)return res.status(400).json({error:"Ответь на все обязательные вопросы анкеты"});
 if([...requiredText,"comment"].some(k=>typeof p[k]==="string"&&p[k].length>(k==="comment"?2000:1500)))return res.status(400).json({error:"Слишком длинное поле анкеты"});
 const {data:service,error:serviceError}=await db.from("services").select("id,title,price_label,base_price,discount_percent,is_free,active,is_available").eq("title",p.service.trim()).eq("active",true).eq("is_available",true).maybeSingle();
 if(serviceError||!service)return res.status(400).json({error:"Выбранная услуга больше недоступна. Обнови список услуг."});
 const currentFiles=req.files?.photos||[],referenceFiles=req.files?.referencePhotos||[];
 if(currentFiles.length<1)return res.status(400).json({error:"Прикрепи хотя бы одно фото текущих волос"});
 if([...currentFiles,...referenceFiles].some(f=>!isSafeRasterImage(f)||f.size>8*1024*1024))return res.status(400).json({error:"Загружай настоящее фото JPG, PNG, WEBP, HEIC или AVIF размером до 8 МБ"});
 const links=[],referenceLinks=[];
 try{
  for(const [files,target] of [[currentFiles,links],[referenceFiles,referenceLinks]]){
   for(const f of files){
    const path=`${req.tgUser.id}/${crypto.randomUUID()}-${f.originalname.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const up=await db.storage.from("client-hair-photos").upload(path,f.buffer,{contentType:f.mimetype,upsert:false});
    if(up.error)throw new Error("Не удалось сохранить фото");
    target.push(path);
   }
  }
  const clientUsername=String(p.telegramUsername||req.tgUser.username||"").trim().replace(/^@/,"").replace(/[^a-zA-Z0-9_]/g,"").slice(0,32);
  const city=["Москва","Саранск"].includes(p.city)?p.city:"";const preferredDate=typeof p.preferredDate==="string"?p.preferredDate:"";if(!city||!isDateKey(preferredDate))throw new Error("Выбери город и желаемую дату");const monthStart=preferredDate.slice(0,7)+"-01";const {data:monthOpen,error:monthError}=await db.from("booking_open_months").select("opened").eq("city",city).eq("month_start",monthStart).eq("opened",true).maybeSingle();if(monthError||!monthOpen)throw new Error("Запись на этот месяц пока закрыта");
  const slotId=String(p.selectedSlotId||"");if(!slotId)throw new Error("Выбери свободное время");
  const {data:slot,error:slotError}=await db.from("booking_slots").select("id,city,start_at,end_at,status").eq("id",slotId).eq("city",city).eq("status","available").maybeSingle();
  if(slotError||!slot)throw new Error("Это время уже занято. Обнови календарь и выбери другой вариант.");
  if(moscowDate(new Date(slot.start_at))!==preferredDate)throw new Error("Выбранное время не относится к выбранной дате");
  const {data:reserved,error:reserveError}=await db.from("booking_slots").update({status:"booked"}).eq("id",slotId).eq("status","available").select("id").maybeSingle();
  if(reserveError||!reserved)throw new Error("Это время только что заняли. Выбери другое.");
  const row={telegram_id:String(req.tgUser.id),telegram_username:clientUsername,name:p.name,phone:p.phone,service:service.title,history:p.history,henna:p.henna,toners:p.toners,procedures:p.procedures,darkened:p.darkened,hair_condition:p.condition,desired_result:p.desired,contact_time:p.contactTime,comment:p.comment,photo_paths:links,reference_photo_paths:referenceLinks,city,preferred_date:preferredDate,scheduled_at:slot.start_at,scheduled_end_at:slot.end_at,slot_id:slot.id,status:"new",service_price_snapshot:service.is_free?"Бесплатно":(service.price_label||"Цена уточняется")};
  const {data,error}=await db.from("booking_requests").insert(row).select("id,created_at").single();
  if(error){console.error("Booking request insert failed:",JSON.stringify({code:error.code,message:error.message,details:error.details,hint:error.hint}));await db.from("booking_slots").update({status:"available",booking_request_id:null}).eq("id",slot.id);throw new Error("Не удалось сохранить заявку. Попробуй ещё раз или сообщи мастеру.");}
  await db.from("booking_slots").update({booking_request_id:data.id}).eq("id",slot.id);
  const photoItems=[...links.map((path,i)=>({path,label:`Фото волос ${i+1}`})),...referenceLinks.map((path,i)=>({path,label:`Референс ${i+1}`}))];
  const photoLines=[],photoAttachments=[];
  for(const item of photoItems){
   const {data:signed,error:signedError}=await db.storage.from("client-hair-photos").createSignedUrl(item.path,604800);
   if(!signedError&&signed?.signedUrl){
    photoLines.push(`${item.label}: <a href="${escapeHtml(signed.signedUrl)}">Открыть фото</a>`);
    photoAttachments.push({url:signed.signedUrl,label:`ЗАЯВКА №${formatRequestNumber(data.id)} · ${item.label}`});
   }
  }
  const contact=clientUsername?`<a href="https://t.me/${encodeURIComponent(clientUsername)}">@${escapeHtml(clientUsername)}</a>`:`<a href="tg://user?id=${encodeURIComponent(String(req.tgUser.id))}">Открыть профиль Telegram</a>`;
  const submittedAt=new Date(data.created_at||Date.now()).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const message=`<b>KONAKOVA HAIR</b>\n━━━━━━━━━━━━━━━━━━\n <b>НОВАЯ ЗАЯВКА №${formatRequestNumber(data.id)}</b>\n<i>Получена ${escapeHtml(submittedAt)} · МСК</i>\n\n<b>01 / ЗАПИСЬ</b>\n ${escapeHtml(city)}\n ${escapeHtml(new Date(preferredDate+"T12:00:00+03:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}))}\nВремя: ${escapeHtml(new Date(slot.start_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"}))}–${escapeHtml(new Date(slot.end_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"}))} МСК\n${escapeHtml(p.service||"Нужна консультация")}\n\n<b>02 / КЛИЕНТ</b>\n ${escapeHtml(p.name)}\n ${escapeHtml(p.phone)}\n ${contact}\n\n<b>03 / ИСТОРИЯ ВОЛОС</b>\n${escapeHtml(p.history)}\n• Хна: ${escapeHtml(p.henna)}\n• Тонирующие средства: ${escapeHtml(p.toners)}\n• Процедуры: ${escapeHtml(p.procedures||"Не указано")}\n• Затемнение: ${escapeHtml(p.darkened||"Не указано")}\n• Состояние: ${escapeHtml(p.condition)}\n\n<b>04 / ЖЕЛАЕМЫЙ РЕЗУЛЬТАТ</b>\n${escapeHtml(p.desired)}\n\n<b>ДОПОЛНИТЕЛЬНО</b>\nУдобное время связи: ${escapeHtml(p.contactTime||"—")}\nКомментарий: ${escapeHtml(p.comment||"—")}${photoLines.length?"\n\n<b> ФОТО И РЕФЕРЕНСЫ</b>\n"+photoLines.join("\n"):"\n\n<i>Фото не прикреплены</i>"}\n\n━━━━━━━━━━━━━━━━━━\n<i>KONAKOVA HAIR · ЗАЯВКА №${formatRequestNumber(data.id)}</i>`;
  const writeUrl=clientUsername?`https://t.me/${encodeURIComponent(clientUsername)}`:`tg://user?id=${encodeURIComponent(String(req.tgUser.id))}`;
  const keyboard={inline_keyboard:[[
   {text:"ОТКЛОНИТЬ",callback_data:`req:reject:${data.id}`},
   {text:"ПРИНЯТЬ ЗАЯВКУ",callback_data:`req:accept:${data.id}`}
  ]]};
  await notify(message,keyboard,photoAttachments);
  res.json({ok:true,id:data.id});
 }catch(error){
  if(links.length||referenceLinks.length)await db.storage.from("client-hair-photos").remove([...links,...referenceLinks]).catch(()=>{});
  console.error("Booking save failed:",error.message);
  return res.status(500).json({error:error.message||"Не удалось сохранить заявку"});
 }
});

app.get("/api/availability",async(req,res)=>{
 if(!db)return res.json({busyDates:[],closedMonths:[]});
 const city=String(req.query.city||""),from=String(req.query.from||""),to=String(req.query.to||"");
 if(!["Москва","Саранск"].includes(city)||!isDateKey(from)||!isDateKey(to)||from>to)return res.status(400).json({error:"Некорректный диапазон дат"});
 const rangeStart=new Date(from+"T00:00:00+03:00"),rangeEnd=new Date(to+"T00:00:00+03:00");rangeEnd.setUTCDate(rangeEnd.getUTCDate()+1);
 const [{data:slots,error:slotError},{data:blocks,error:blockError},{data:appointments,error:appointmentError},{data:months,error:monthError}]=await Promise.all([
  db.from("booking_slots").select("start_at,end_at,status").eq("city",city).gte("start_at",rangeStart.toISOString()).lt("start_at",rangeEnd.toISOString()),
  db.from("availability_blocks").select("start_at,end_at").eq("city",city).lt("start_at",rangeEnd.toISOString()).gt("end_at",rangeStart.toISOString()),
  db.from("booking_requests").select("scheduled_at,scheduled_end_at").eq("city",city).eq("status","accepted").not("scheduled_at","is",null).lt("scheduled_at",rangeEnd.toISOString()).gte("scheduled_at",rangeStart.toISOString()),
  db.from("booking_open_months").select("month_start").eq("city",city).eq("opened",true).gte("month_start",from.slice(0,7)+"-01").lte("month_start",to.slice(0,7)+"-01")
 ]);
 if(slotError||blockError||appointmentError||monthError)return res.status(500).json({error:"Не удалось загрузить доступные даты"});
 const valid=(slots||[]).filter(s=>s.status==="available"&&!(blocks||[]).some(x=>new Date(x.start_at)<new Date(s.end_at)&&new Date(x.end_at)>new Date(s.start_at))&&!(appointments||[]).some(x=>new Date(x.scheduled_at)<new Date(s.end_at)&&new Date(x.scheduled_end_at||new Date(new Date(x.scheduled_at).getTime()+3600000))>new Date(s.start_at)));
 const available=new Set(valid.map(x=>moscowDate(new Date(x.start_at))));
 const occupiedSlots=new Set((slots||[]).filter(s=>s.status==="booked").map(x=>moscowDate(new Date(x.start_at))));
 const busyDates=[],cursor=new Date(from+"T00:00:00Z"),last=new Date(to+"T00:00:00Z");
 for(;cursor<=last;cursor.setUTCDate(cursor.getUTCDate()+1)){
  const key=cursor.toISOString().slice(0,10),dayStart=new Date(key+"T00:00:00+03:00"),dayEnd=new Date(dayStart.getTime()+86400000);
  const blocked=(blocks||[]).some(x=>new Date(x.start_at)<dayEnd&&new Date(x.end_at)>dayStart);
  if(blocked||(occupiedSlots.has(key)&&!available.has(key)))busyDates.push(key);
 }
 const opened=new Set((months||[]).map(x=>String(x.month_start).slice(0,10)));
 const closedMonths=[],mc=new Date(from.slice(0,7)+"-01T00:00:00Z"),ml=new Date(to.slice(0,7)+"-01T00:00:00Z");
 for(;mc<=ml;mc.setUTCMonth(mc.getUTCMonth()+1)){const key=mc.toISOString().slice(0,10);if(!opened.has(key))closedMonths.push(key);}
 res.json({busyDates,closedMonths});
});
app.get("/api/slots",async(req,res)=>{
 if(!db)return res.json([]);const city=String(req.query.city||""),date=String(req.query.date||"");
 if(!["Москва","Саранск"].includes(city)||!isDateKey(date))return res.status(400).json({error:"Некорректная дата"});
 const monthStart=date.slice(0,7)+"-01";const {data:monthOpen,error:monthError}=await db.from("booking_open_months").select("opened").eq("city",city).eq("month_start",monthStart).eq("opened",true).maybeSingle();if(monthError)return res.status(500).json({error:"Не удалось проверить открытие месяца"});if(!monthOpen)return res.json([]);
 const start=new Date(date+"T00:00:00+03:00"),end=new Date(date+"T00:00:00+03:00");end.setUTCDate(end.getUTCDate()+1);
 const [{data:slots,error},{data:blocks,error:blockError},{data:appointments,error:appointmentError}]=await Promise.all([
  db.from("booking_slots").select("id,city,start_at,end_at").eq("city",city).eq("status","available").gte("start_at",start.toISOString()).lt("start_at",end.toISOString()).order("start_at"),
  db.from("availability_blocks").select("start_at,end_at").eq("city",city).lt("start_at",end.toISOString()).gt("end_at",start.toISOString()),
  db.from("booking_requests").select("scheduled_at,scheduled_end_at").eq("city",city).eq("status","accepted").not("scheduled_at","is",null).lt("scheduled_at",end.toISOString()).gte("scheduled_at",start.toISOString())
 ]);
 if(error||blockError||appointmentError)return res.status(500).json({error:"Не удалось загрузить время"});
 res.json((slots||[]).filter(s=>!(blocks||[]).some(x=>new Date(x.start_at)<new Date(s.end_at)&&new Date(x.end_at)>new Date(s.start_at))&&!(appointments||[]).some(x=>new Date(x.scheduled_at)<new Date(s.end_at)&&new Date(x.scheduled_end_at||new Date(new Date(x.scheduled_at).getTime()+60*60*1000))>new Date(s.start_at))));
});
app.get("/api/admin/schedule-templates",auth,admin,async(req,res)=>{const {data,error}=await db.from("schedule_templates").select("*").order("created_at",{ascending:false});if(error)return res.status(500).json({error:"Не удалось загрузить шаблоны расписания"});res.json(data||[]);});
app.post("/api/admin/schedule-templates",auth,admin,async(req,res)=>{const p=req.body||{},name=String(p.name||"").trim(),weekdays=Array.isArray(p.weekdays)?[...new Set(p.weekdays.map(Number))]:[];if(!name||name.length>60||!["Москва","Саранск"].includes(p.city)||!weekdays.length||weekdays.some(x=>!Number.isInteger(x)||x<0||x>6)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.startTime||"")||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.endTime||"")||p.startTime>=p.endTime)return res.status(400).json({error:"Проверь название, город, дни и время"});const {data,error}=await db.from("schedule_templates").insert({name,city:p.city,weekdays,start_time:p.startTime,end_time:p.endTime,created_by:String(req.tgUser.id)}).select("*").single();if(error)return res.status(500).json({error:"Не удалось сохранить шаблон"});res.json(data);});
app.delete("/api/admin/schedule-templates/:id",auth,admin,async(req,res)=>{const {error}=await db.from("schedule_templates").delete().eq("id",req.params.id);if(error)return res.status(500).json({error:"Не удалось удалить шаблон"});res.json({ok:true});});
app.post("/api/admin/schedule-templates/:id/apply",auth,admin,async(req,res)=>{const {from,to}=req.body||{};if(!isDateKey(from)||!isDateKey(to)||from>to)return res.status(400).json({error:"Укажи корректный период"});const span=(new Date(to+"T12:00:00")-new Date(from+"T12:00:00"))/86400000;if(span>92)return res.status(400).json({error:"За один раз можно открыть не более 3 месяцев"});const {data:t,error:te}=await db.from("schedule_templates").select("*").eq("id",req.params.id).maybeSingle();if(te||!t)return res.status(404).json({error:"Шаблон не найден"});const moscowDateKey=d=>{const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);return parts.find(x=>x.type==="year").value+"-"+parts.find(x=>x.type==="month").value+"-"+parts.find(x=>x.type==="day").value;};const days=[];for(let d=new Date(from+"T12:00:00");moscowDateKey(d)<=to;d.setDate(d.getDate()+1)){const weekday=(d.getDay()+6)%7;if((t.weekdays||[]).includes(weekday)&&moscowDateKey(d)>=moscowDateKey(new Date()))days.push(moscowDateKey(d));}if(!days.length)return res.json({created:0,skipped:0});const starts=days.map(day=>new Date(day+"T"+String(t.start_time).slice(0,5)+":00+03:00")),ends=days.map(day=>new Date(day+"T"+String(t.end_time).slice(0,5)+":00+03:00"));const min=starts[0],max=ends[ends.length-1];const [{data:existing,error:ee},{data:blocks,error:be},{data:bookings,error:bo}]=await Promise.all([db.from("booking_slots").select("start_at,end_at").eq("city",t.city).lt("start_at",max.toISOString()).gt("end_at",min.toISOString()),db.from("availability_blocks").select("start_at,end_at").eq("city",t.city).lt("start_at",max.toISOString()).gt("end_at",min.toISOString()),db.from("booking_requests").select("scheduled_at,scheduled_end_at").eq("city",t.city).eq("status","accepted").not("scheduled_at","is",null).lt("scheduled_at",max.toISOString()).gt("scheduled_end_at",min.toISOString())]);if(ee||be||bo)return res.status(500).json({error:"Не удалось проверить занятость расписания"});const rows=[];let skipped=0;for(let i=0;i<days.length;i++){const a=starts[i],z=ends[i],overlap=(existing||[]).some(x=>new Date(x.start_at)<z&&new Date(x.end_at)>a)||(blocks||[]).some(x=>new Date(x.start_at)<z&&new Date(x.end_at)>a)||(bookings||[]).some(x=>new Date(x.scheduled_at)<z&&new Date(x.scheduled_end_at||new Date(new Date(x.scheduled_at).getTime()+3600000))>a);if(overlap){skipped++;continue;}rows.push({city:t.city,start_at:a.toISOString(),end_at:z.toISOString(),status:"available",created_by:String(req.tgUser.id)});}if(!rows.length)return res.json({created:0,skipped});const {data:created,error}=await db.from("booking_slots").insert(rows).select("id");if(error)return res.status(409).json({error:"Не удалось добавить расписание. Возможно, часть времени уже занята."});res.json({created:created?.length||0,skipped});});
app.get("/api/admin/slots",auth,admin,async(req,res)=>{const {data,error}=await db.from("booking_slots").select("*").order("start_at",{ascending:true}).limit(500);if(error)return res.status(500).json({error:error.message});res.json(data||[]);});
app.post("/api/admin/slots",auth,admin,async(req,res)=>{
 const {city,date,startTime,endTime}=req.body||{};
 if(!["Москва","Саранск"].includes(city)||!isDateKey(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime||"")||!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime||""))return res.status(400).json({error:"Укажи город, дату и время"});
 const startAt=new Date(date+"T"+startTime+":00+03:00"),endAt=new Date(date+"T"+endTime+":00+03:00");
 if(startAt<=new Date()||endAt<=startAt)return res.status(400).json({error:"Укажи будущее время и корректное окончание"});
 const [{data:existing,error:existingError},{data:blocks,error:blockError},{data:appointments,error:appointmentError}]=await Promise.all([
  db.from("booking_slots").select("id").eq("city",city).lt("start_at",endAt.toISOString()).gt("end_at",startAt.toISOString()).limit(1),
  db.from("availability_blocks").select("id").eq("city",city).lt("start_at",endAt.toISOString()).gt("end_at",startAt.toISOString()).limit(1),
  db.from("booking_requests").select("id").eq("city",city).eq("status","accepted").not("scheduled_at","is",null).lt("scheduled_at",endAt.toISOString()).gt("scheduled_end_at",startAt.toISOString()).limit(1)
 ]);
 if(existingError||blockError||appointmentError)return res.status(500).json({error:"Не удалось проверить расписание"});
 if(existing?.length||blocks?.length||appointments?.length)return res.status(409).json({error:"Это время пересекается с уже созданным временем, записью или блокировкой"});
 const {data,error}=await db.from("booking_slots").insert({city,start_at:startAt.toISOString(),end_at:endAt.toISOString(),status:"available",created_by:String(req.tgUser.id)}).select("*").single();
 if(error){if(error.code==="23P01")return res.status(409).json({error:"Это время пересекается с уже созданным интервалом."});return res.status(500).json({error:"Не удалось сохранить время"});}res.json(data);
});
app.delete("/api/admin/slots/:id",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("booking_slots").delete().eq("id",req.params.id).eq("status","available").select("id").maybeSingle();
 if(error)return res.status(500).json({error:error.message});if(!data)return res.status(409).json({error:"Забронированное время удалить нельзя"});res.json({ok:true});
});
app.get("/api/admin/availability",auth,admin,async(req,res)=>{const {data,error}=await db.from("availability_blocks").select("*").order("start_at",{ascending:true}).limit(300);if(error)return res.status(500).json({error:error.message});res.json(data||[]);});
app.post("/api/admin/months",auth,admin,async(req,res)=>{const {city,month,opened}=req.body||{};if(!["Москва","Саранск"].includes(city)||!/^[0-9]{4}-[0-9]{2}-01$/.test(month||"")||typeof opened!=="boolean")return res.status(400).json({error:"Укажи город, месяц и состояние"});const {data,error}=await db.from("booking_open_months").upsert({city,month_start:month,opened,created_by:String(req.tgUser.id)},{onConflict:"city,month_start"}).select("*").single();if(error)return res.status(500).json({error:"Не удалось изменить доступность месяца"});res.json(data);});
app.post("/api/admin/availability",auth,admin,async(req,res)=>{
 const {city,date,endDate,startTime,endTime,allDay,note}=req.body||{};if(!["Москва","Саранск"].includes(city)||!isDateKey(date)||!isDateKey(endDate||date))return res.status(400).json({error:"Укажи город и корректную дату"});
 let startAt,endAt;if(allDay){startAt=new Date(date+"T00:00:00+03:00");endAt=new Date((endDate||date)+"T00:00:00+03:00");endAt.setUTCDate(endAt.getUTCDate()+1);}else{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime||"")||!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime||""))return res.status(400).json({error:"Укажи время начала и окончания"});startAt=new Date(date+"T"+startTime+":00+03:00");endAt=new Date(date+"T"+endTime+":00+03:00");}
 if(!(endAt>startAt))return res.status(400).json({error:"Время окончания должно быть позже начала"});const {data,error}=await db.from("availability_blocks").insert({city,start_at:startAt.toISOString(),end_at:endAt.toISOString(),all_day:!!allDay,note:String(note||"").slice(0,250),created_by:String(req.tgUser.id)}).select("*").single();if(error)return res.status(500).json({error:error.message});res.json(data);
});
app.delete("/api/admin/availability/:id",auth,admin,async(req,res)=>{const {error}=await db.from("availability_blocks").delete().eq("id",req.params.id);if(error)return res.status(500).json({error:error.message});res.json({ok:true});});
app.patch("/api/admin/requests/:id/schedule",auth,admin,async(req,res)=>{
 const {city,date,time,endTime}=req.body||{};if(!["Москва","Саранск"].includes(city)||!isDateKey(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||""))return res.status(400).json({error:"Укажи город, дату и время записи"});
 const scheduledAt=new Date(date+"T"+time+":00+03:00");let scheduledEnd=null;if(endTime){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime))return res.status(400).json({error:"Некорректное время окончания"});scheduledEnd=new Date(date+"T"+endTime+":00+03:00");if(scheduledEnd<=scheduledAt)return res.status(400).json({error:"Окончание должно быть позже начала"});}
 const {data:request,error:readError}=await db.from("booking_requests").select("id,telegram_id,name,service,service_price_snapshot,status,slot_id").eq("id",req.params.id).maybeSingle();if(readError||!request)return res.status(404).json({error:"Заявка не найдена"});if(request.status!=="accepted")return res.status(409).json({error:"Сначала прими заявку, затем назначай дату и время."});
 const scheduledEndAt=scheduledEnd||new Date(scheduledAt.getTime()+60*60*1000);const conflictEnd=scheduledEndAt;
 const [{data:blocks,error:blockError},{data:reservedSlots,error:reservedSlotError}]=await Promise.all([
  db.from("availability_blocks").select("id").eq("city",city).lt("start_at",conflictEnd.toISOString()).gt("end_at",scheduledAt.toISOString()).limit(1),
  db.from("booking_slots").select("id,booking_request_id").eq("city",city).eq("status","booked").lt("start_at",conflictEnd.toISOString()).gt("end_at",scheduledAt.toISOString())
 ]);
 if(blockError||reservedSlotError)return res.status(500).json({error:"Не удалось проверить доступность времени"});
 if(blocks?.length)return res.status(409).json({error:"Это время отмечено как занятое в календаре. Выбери другое время."});
 if((reservedSlots||[]).some(x=>String(x.booking_request_id||"")!==String(request.id)))return res.status(409).json({error:"Это время уже зарезервировано другой заявкой."});
 const {data:appointments,error:appointmentError}=await db.from("booking_requests").select("id,scheduled_at,scheduled_end_at").eq("city",city).eq("status","accepted").not("scheduled_at","is",null).neq("id",req.params.id).gte("scheduled_at",new Date(scheduledAt.getTime()-24*60*60*1000).toISOString()).lt("scheduled_at",conflictEnd.toISOString()).limit(100);
 if(appointmentError)return res.status(500).json({error:appointmentError.message});
 const overlap=(appointments||[]).some(x=>new Date(x.scheduled_end_at||new Date(new Date(x.scheduled_at).getTime()+60*60*1000))>scheduledAt);
 if(overlap)return res.status(409).json({error:"На это время уже назначена другая запись."});
 const {data:service}=await db.from("services").select("price_label,is_free").eq("title",request.service).maybeSingle();
 const priceSnapshot=request.service_price_snapshot||(service?.is_free?"Бесплатно":service?.price_label)||"Цена уточняется";
 const {data:updatedRow,error}=await db.from("booking_requests").update({city,scheduled_at:scheduledAt.toISOString(),scheduled_end_at:scheduledEndAt.toISOString(),service_price_snapshot:priceSnapshot,reminder_24h_sent:false,reminder_2h_sent:false,confirmation_initial_status:"not_sent",confirmation_24h_status:"not_sent",confirmation_2h_status:"not_sent",confirmation_initial_sent_at:null,confirmation_24h_sent_at:null,confirmation_2h_sent_at:null,confirmation_initial_answered_at:null,confirmation_24h_answered_at:null,confirmation_2h_answered_at:null,status:"accepted",slot_id:null}).eq("id",req.params.id).eq("status","accepted").select("id").maybeSingle();if(error){if(error.code==="23P01")return res.status(409).json({error:"На это время уже назначена другая запись."});return res.status(500).json({error:"Не удалось сохранить время записи"});}if(!updatedRow)return res.status(409).json({error:"Статус заявки уже изменился. Обнови список."});
 if(request.slot_id){const {error:releaseError}=await db.from("booking_slots").update({status:"available",booking_request_id:null}).eq("id",request.slot_id).eq("booking_request_id",request.id);if(releaseError)console.error("Previous booking slot release failed:",releaseError.message);}
 const updated={...request,city,scheduled_at:scheduledAt.toISOString()};
 const sent=await issueInitialConfirmation(updated);
 res.json({ok:true,scheduled_at:scheduledAt.toISOString(),confirmation_sent:sent});
});
app.post("/api/internal/reminders",async(req,res)=>{
 const secret=process.env.REMINDER_CRON_SECRET,stamp=String(req.get("x-reminder-timestamp")||""),signature=String(req.get("x-reminder-signature")||"");
 if(!secret||!/^\d+$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>300)return res.sendStatus(401);
 const expected=crypto.createHmac("sha256",secret).update(stamp+"."+JSON.stringify(req.body||{})).digest("hex");
 if(!/^[a-f0-9]{64}$/i.test(signature)||!crypto.timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(signature,"hex")))return res.sendStatus(401);
 if(!db)return res.status(503).json({error:"База не настроена"});
 const now=new Date(),twoHours=new Date(now.getTime()+7200000),twentyFour=new Date(now.getTime()+86400000);
 const {data:due,error}=await db.from("booking_requests").select("id,telegram_id,name,service,city,scheduled_at,reminder_24h_sent,reminder_2h_sent,confirmation_24h_status,confirmation_2h_status").eq("status","accepted").neq("confirmation_initial_status","declined").not("scheduled_at","is",null).gt("scheduled_at",now.toISOString()).lte("scheduled_at",twentyFour.toISOString()).limit(200);
 if(error)return res.status(500).json({error:error.message});
 let sent24=0,sent2=0;
 for(const item of due||[]){
  const at=new Date(item.scheduled_at),formatted=at.toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"long",timeStyle:"short"});
  if(!item.reminder_24h_sent&&at>twoHours&&at<=twentyFour){
   const {data:claimed}=await db.from("booking_requests").update({reminder_24h_sent:true,confirmation_24h_status:"pending",confirmation_24h_sent_at:now.toISOString(),confirmation_24h_answered_at:null}).eq("id",item.id).eq("reminder_24h_sent",false).select("id").maybeSingle();
   if(claimed){const ok=await sendConfirmationRequest(item,"24h");if(ok){sent24++;await notify(`<b>KONAKOVA HAIR · НАПОМИНАНИЕ КЛИЕНТУ</b>\nЗаявка №${formatRequestNumber(item.id)} · ${escapeHtml(item.name)}\nОтправлен запрос подтверждения за 24 часа. Ожидаем ответ клиента.`);}else await db.from("booking_requests").update({reminder_24h_sent:false,confirmation_24h_status:"not_sent",confirmation_24h_sent_at:null}).eq("id",item.id);}
  }
  if(!item.reminder_2h_sent&&at<=twoHours){
   const {data:claimed}=await db.from("booking_requests").update({reminder_2h_sent:true,confirmation_2h_status:"pending",confirmation_2h_sent_at:now.toISOString(),confirmation_2h_answered_at:null}).eq("id",item.id).eq("reminder_2h_sent",false).select("id").maybeSingle();
   if(claimed){const ok=await sendConfirmationRequest(item,"2h");if(ok){sent2++;await notify(`<b>KONAKOVA HAIR · НАПОМИНАНИЕ КЛИЕНТУ</b>\nЗаявка №${formatRequestNumber(item.id)} · ${escapeHtml(item.name)}\nОтправлен запрос подтверждения за 2 часа. Ожидаем ответ клиента.`);}else await db.from("booking_requests").update({reminder_2h_sent:false,confirmation_2h_status:"not_sent",confirmation_2h_sent_at:null}).eq("id",item.id);}
  }
 }
 res.json({ok:true,sent24,sent2});
});

app.post("/api/analytics/view",auth,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const telegramId=String(req.tgUser.id);
 const {error}=await db.from("app_views").upsert({viewer_key:telegramId,telegram_id:telegramId,viewed_on:moscowDate(new Date())},{onConflict:"viewer_key,viewed_on",ignoreDuplicates:true});
 if(error)return res.status(500).json({error:"Не удалось сохранить просмотр"});
 res.json({ok:true});
});
app.get("/api/admin/analytics",auth,admin,async(req,res)=>{
 const today=moscowDate(new Date());const from=String(req.query.from||new Date(Date.now()-29*86400000).toISOString().slice(0,10));const to=String(req.query.to||today);if(!isDateKey(from)||!isDateKey(to)||from>to)return res.status(400).json({error:"Некорректный период"});const since=from;
 const [viewsResult,requestsResult]=await Promise.all([
  fetchAllRows(()=>db.from("app_views").select("telegram_id,viewed_on").gte("viewed_on",since).lte("viewed_on",to).order("viewed_on",{ascending:true})),
  fetchAllRows(()=>db.from("booking_requests").select("id,status,service,created_at,scheduled_at").gte("created_at",new Date(from+"T00:00:00+03:00").toISOString()).lte("created_at",new Date(to+"T23:59:59.999+03:00").toISOString()).order("created_at",{ascending:true}))
 ]);
 const {data:views,error:viewError}=viewsResult,{data:requests,error:requestError}=requestsResult;
 if(viewError||requestError){console.error("Admin analytics query failed:",viewError?.message||"",requestError?.message||"");return res.status(500).json({error:"Не удалось загрузить статистику. Проверь подключение базы данных."});}
 const rows=views||[],bookings=requests||[],services={};
 for(const item of bookings){const name=String(item.service||"Не указана");services[name]=(services[name]||0)+1;}
 const daily={};for(const item of rows)daily[item.viewed_on]=(daily[item.viewed_on]||0)+1;
 const uniqueVisitors=new Set(rows.map(x=>x.telegram_id).filter(Boolean)).size;
 const {data:ratingRows,error:ratingError}=await fetchAllRows(()=>db.from("reviews").select("rating"));if(ratingError){console.error("Admin rating query failed:",ratingError.message);return res.status(500).json({error:"Не удалось загрузить рейтинг"});}const ratingCount=(ratingRows||[]).length;const ratingAverage=ratingCount?(ratingRows.reduce((sum,x)=>sum+Number(x.rating||0),0)/ratingCount).toFixed(1):null;
 res.json({from,to,views:rows.length,uniqueVisitors,totalRequests:bookings.length,visits:bookings.filter(x=>x.status==="completed").length,accepted:bookings.filter(x=>x.status==="accepted").length,rejected:bookings.filter(x=>x.status==="rejected").length,newRequests:bookings.filter(x=>["new","reviewing"].includes(x.status)).length,ratingCount,ratingAverage,popularServices:Object.entries(services).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count).slice(0,8),dailyViews:Object.entries(daily).sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,count}))});
});
app.get("/api/admin/finance",auth,admin,async(req,res)=>{
 const today=moscowDate(new Date());const from=String(req.query.from||"");const to=String(req.query.to||today);if((from&&!isDateKey(from))||!isDateKey(to)||(from&&from>to))return res.status(400).json({error:"Некорректный период"});
 const {data,error}=await fetchAllRows(()=>db.from("booking_requests").select("id,name,service,amount_paid,completed_at,scheduled_at").eq("status","completed").not("completed_at","is",null).not("amount_paid","is",null).order("completed_at",{ascending:false}));
 if(error)return res.status(500).json({error:"Не удалось загрузить финансовую статистику"});
 const toDate=s=>new Date(s+"T00:00:00Z");
 const addDays=(s,n)=>{const d=toDate(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const dow=(toDate(today).getUTCDay()+6)%7,weekStart=addDays(today,-dow),monthStart=today.slice(0,7)+"-01",yearStart=today.slice(0,4)+"-01-01";
 const periods={day:today,week:weekStart,month:monthStart,year:yearStart};
 const selectedFrom=from||monthStart,selectedTo=to;
 const totals={};
 for(const [key,start] of Object.entries(periods)){
  const rangeStart=start;const rangeEnd=today;const rows=(data||[]).filter(x=>{const day=moscowDate(new Date(x.completed_at));return day>=rangeStart&&day<=rangeEnd;});
  const revenue=rows.reduce((sum,x)=>sum+Number(x.amount_paid||0),0);
  totals[key]={revenue,paidBookings:rows.length,averageCheck:rows.length?revenue/rows.length:0};
 }
 const monthRows=(data||[]).filter(x=>moscowDate(new Date(x.completed_at))>=selectedFrom&&moscowDate(new Date(x.completed_at))<=selectedTo);
 const byService={};for(const x of monthRows){const key=x.service||"Не указана";byService[key]??={service:key,revenue:0,count:0};byService[key].revenue+=Number(x.amount_paid||0);byService[key].count++;}
 const daily={};const days=Math.max(1,Math.min(31,Math.round((toDate(selectedTo)-toDate(selectedFrom))/86400000)+1));for(let i=days-1;i>=0;i--){const key=addDays(selectedTo,-i);if(key>=selectedFrom)daily[key]=0;}
 for(const x of data||[]){const key=moscowDate(new Date(x.completed_at));if(key in daily)daily[key]+=Number(x.amount_paid||0);}
 res.json({currency:"RUB",from:selectedFrom,to:selectedTo,periods:totals,selected:{revenue:monthRows.reduce((sum,x)=>sum+Number(x.amount_paid||0),0),paidBookings:monthRows.length,averageCheck:monthRows.length?monthRows.reduce((sum,x)=>sum+Number(x.amount_paid||0),0)/monthRows.length:0},byService:Object.values(byService).sort((a,b)=>b.revenue-a.revenue),daily:Object.entries(daily).map(([date,revenue])=>({date,revenue})),recent:(data||[]).filter(x=>moscowDate(new Date(x.completed_at))>=selectedFrom&&moscowDate(new Date(x.completed_at))<=selectedTo).slice(0,20).map(x=>({id:x.id,name:x.name,service:x.service,amount_paid:Number(x.amount_paid),completed_at:x.completed_at}))});
});
app.get("/api/my-reviews",auth,async(req,res)=>{if(!db)return res.status(503).json({error:"База не настроена"});const {data,error}=await db.from("reviews").select("booking_id").eq("telegram_id",String(req.tgUser.id));if(error)return res.status(500).json({error:"Не удалось загрузить ваши оценки"});res.json(data||[]);});
app.post("/api/reviews",auth,upload.array("photos",4),async(req,res)=>{if(!db)return res.status(503).json({error:"База не настроена"});const bookingId=String(req.body?.bookingId||"");const rating=Number(req.body?.rating);const comment=String(req.body?.comment||"").trim().slice(0,1000);const files=req.files||[];if(!bookingId||!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({error:"Выбери оценку от 1 до 5"});if(files.some(f=>!isSafeRasterImage(f)||f.size>8*1024*1024))return res.status(400).json({error:"Можно загрузить только настоящее фото JPG, PNG, WEBP, HEIC или AVIF размером до 8 МБ"});const {data:booking,error:bookingError}=await db.from("booking_requests").select("id,telegram_id,name,status").eq("id",bookingId).eq("telegram_id",String(req.tgUser.id)).maybeSingle();if(bookingError||!booking)return res.status(404).json({error:"Посещение не найдено"});if(booking.status!=="completed")return res.status(409).json({error:"Оценить можно только завершённое посещение"});const {data:existing}=await db.from("reviews").select("id").eq("booking_id",bookingId).maybeSingle();if(existing)return res.status(409).json({error:"Отзыв по этому посещению уже отправлен"});const paths=[];try{for(const f of files){const ext=({"image/png":"png","image/webp":"webp","image/heic":"heic","image/heif":"heif","image/avif":"avif"})[f.mimetype]||"jpg";const path=`reviews/${req.tgUser.id}/${bookingId}/${crypto.randomUUID()}.${ext}`;const up=await db.storage.from("client-hair-photos").upload(path,f.buffer,{contentType:f.mimetype,upsert:false});if(up.error)throw new Error("Не удалось загрузить фото отзыва");paths.push(path);}const {error}=await db.from("reviews").insert({booking_id:bookingId,telegram_id:String(req.tgUser.id),client_name:String(booking.name||"Клиент").trim().split(/\s+/)[0],rating,comment,published:true,photo_paths:paths});if(error)throw new Error("Не удалось сохранить отзыв");res.json({ok:true});}catch(e){if(paths.length)await db.storage.from("client-hair-photos").remove(paths);res.status(500).json({error:e.message||"Не удалось сохранить отзыв"});}});
app.get("/api/admin/reviews",auth,admin,async(req,res)=>{const {data,error}=await db.from("reviews").select("id,booking_id,rating,comment,client_name,created_at,published,photo_paths").order("created_at",{ascending:false}).limit(200);if(error){console.error("Admin reviews query failed:",error.message);return res.status(500).json({error:"Не удалось загрузить отзывы"});}const rows=await Promise.all((data||[]).map(async x=>{const urls=await Promise.all((x.photo_paths||[]).map(async p=>{const {data:link}=await db.storage.from("client-hair-photos").createSignedUrl(p,3600);return link?.signedUrl||null;}));return {...x,photo_urls:urls.filter(Boolean)};}));res.json(rows);});
app.get("/api/admin/requests",auth,admin,async(req,res)=>{
 const {data,error}=await fetchAllRows(()=>db.from("booking_requests").select("*").order("created_at",{ascending:false}));
 if(error)return res.status(500).json({error:"Не удалось загрузить все заявки"});res.json(data||[]);
});
app.get("/api/admin/requests/:id/photos",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("booking_requests").select("photo_paths,reference_photo_paths").eq("id",req.params.id).maybeSingle();
 if(error||!data)return res.status(404).json({error:"Заявка не найдена"});
 const paths=[...(Array.isArray(data.photo_paths)?data.photo_paths.map(path=>({path,kind:"hair"})):[]),...(Array.isArray(data.reference_photo_paths)?data.reference_photo_paths.map(path=>({path,kind:"reference"})):[])];
 const results=await Promise.all(paths.map(async item=>{
  const {data:link,error}=await db.storage.from("client-hair-photos").createSignedUrl(item.path,300);
  return error?null:{path:item.path,kind:item.kind,url:link.signedUrl,expires_in:300};
 }));
 res.json(results.filter(Boolean));
});
app.patch("/api/admin/requests/:id",auth,admin,async(req,res)=>{
 const allowed=["new","reviewing","accepted","rejected","completed","cancelled"];
 if(!allowed.includes(req.body.status))return res.status(400).json({error:"Некорректный статус"});
 const {data:request,error:readError}=await db.from("booking_requests").select("id,telegram_id,name,status,loyalty_visit_counted,city,preferred_date,slot_id,scheduled_at,amount_paid,completed_at").eq("id",req.params.id).maybeSingle();
 if(readError||!request)return res.status(404).json({error:"Заявка не найдена"});
 let paid=request.amount_paid;
 if(req.body.status==="completed"){
  if(req.body.amountPaid!==undefined){paid=Number(req.body.amountPaid);if(!Number.isFinite(paid)||paid<0||paid>100000000)return res.status(400).json({error:"Укажи корректную сумму оплаты"});}
  if(paid===null||paid===undefined)return res.status(400).json({error:"Перед завершением записи укажи фактически полученную сумму"});
 }
 const countVisit=req.body.status==="completed"&&!request.loyalty_visit_counted;
 const statusPatch={status:req.body.status,loyalty_visit_counted:request.loyalty_visit_counted||countVisit};
 if(req.body.status==="completed"){statusPatch.amount_paid=paid;statusPatch.completed_at=request.completed_at||new Date().toISOString();}
 else if(request.status==="completed"){statusPatch.completed_at=null;statusPatch.amount_paid=null;}
 if(!["accepted","completed"].includes(req.body.status))Object.assign(statusPatch,{scheduled_at:null,scheduled_end_at:null,reminder_24h_sent:false,reminder_2h_sent:false});
 const {data:changed,error}=await db.from("booking_requests").update(statusPatch).eq("id",req.params.id).eq("status",request.status).select("id").maybeSingle();
 if(error)return res.status(500).json({error:"Не удалось обновить заявку"});if(!changed)return res.status(409).json({error:"Заявка уже изменилась. Обнови список и повтори действие."});
 if(request.slot_id&&!["accepted","completed"].includes(req.body.status))await db.from("booking_slots").update({status:"available",booking_request_id:null}).eq("id",request.slot_id);
 if(countVisit){
  const {data:member}=await db.from("loyalty_members").select("visits,activated_at").eq("telegram_id",request.telegram_id).maybeSingle();
  if(member?.activated_at){const visits=(member.visits||0)+1;const {data:tier}=await db.from("loyalty_tiers").select("id").lte("visits_required",visits).order("visits_required",{ascending:false}).limit(1).maybeSingle();const {error:loyaltyError}=await db.from("loyalty_members").update({visits,tier_id:tier?.id||null,updated_at:new Date().toISOString()}).eq("telegram_id",request.telegram_id);if(loyaltyError)console.error("Loyalty visit update failed:",loyaltyError.message);}
 }
 if(request.status!==req.body.status){
  const messages={
   reviewing:`Заявка №${formatRequestNumber(req.params.id)} взята мастером в работу. Скоро вернёмся с ответом.`,
   accepted:`Заявка №${formatRequestNumber(req.params.id)} принята! Сейчас отправим запрос на подтверждение выбранного времени.`,
   rejected:`Заявка №${formatRequestNumber(req.params.id)} отклонена. Если хотите обсудить другой вариант, свяжитесь с мастером.`,
   completed:`Спасибо за визит в KONAKOVA HAIR! Ваша запись отмечена как завершённая. Будем рады видеть вас снова.`,
   cancelled:`Запись №${formatRequestNumber(req.params.id)} отменена мастером. Пожалуйста, свяжитесь с мастером, чтобы обсудить новую дату.`
  };
  const message=messages[req.body.status];
  if(req.body.status==="accepted"&&request.scheduled_at){await issueInitialConfirmation({...request,id:request.id,telegram_id:request.telegram_id,city:request.city});}
  else if(message)await sendClientTelegram(request.telegram_id,message,{inline_keyboard:[[{text:"СВЯЗАТЬСЯ С МАСТЕРОМ",url:"https://t.me/konakova_hair"}]]});
 }
 res.json({ok:true,visit_counted:countVisit,amount_paid:paid});
});


app.post("/api/admin/requests/:id/cancel",auth,admin,async(req,res)=>{
 if(!db)return res.status(503).json({error:"База не настроена"});
 const {data:request,error:readError}=await db.from("booking_requests").select("id,telegram_id,status,slot_id").eq("id",req.params.id).maybeSingle();
 if(readError||!request)return res.status(404).json({error:"Заявка не найдена"});
 if(request.status!=="accepted")return res.status(409).json({error:"Отменить можно только принятую запись."});
 const {data,error}=await db.from("booking_requests").update({status:"cancelled",scheduled_at:null,scheduled_end_at:null,reminder_24h_sent:false,reminder_2h_sent:false}).eq("id",req.params.id).eq("status","accepted").select("id").maybeSingle();
 if(error)return res.status(500).json({error:"Не удалось отменить запись"});
 if(!data)return res.status(409).json({error:"Статус записи уже изменился. Обнови список заявок."});
 if(request.slot_id)await db.from("booking_slots").update({status:"available",booking_request_id:null}).eq("id",request.slot_id);
 await sendClientTelegram(request.telegram_id,`Запись №${req.params.id} отменена мастером. Пожалуйста, свяжитесь с мастером в Telegram, чтобы обсудить новую дату.`,{inline_keyboard:[[{text:"СВЯЗАТЬСЯ С МАСТЕРОМ",url:"https://t.me/konakova_hair"}]]});
 res.json({ok:true});
});

app.get("/api/admin/services",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("services").select("*").order("sort_order");
 if(error)return res.status(500).json({error:error.message});
 res.json((data||[]).map(x=>({...x,photo_urls:(x.photo_paths||[]).map(p=>db.storage.from("public-media").getPublicUrl(p).data.publicUrl)})));
});
app.post("/api/admin/services",auth,admin,async(req,res)=>{
 const {title,description="",price_label="По запросу",duration_label="",base_price=null,discount_percent=0,promo_label="",promo_start_at=null,promo_end_at=null,is_free=false}=req.body||{};
 if(!title?.trim())return res.status(400).json({error:"Укажи название"});
 const price=base_price===null||base_price===""?null:Number(base_price),discount=Number(discount_percent);
 if(price!==null&&(!Number.isFinite(price)||price<0))return res.status(400).json({error:"Укажи корректную цену"});
 if(!Number.isFinite(discount)||discount<0||discount>100)return res.status(400).json({error:"Скидка должна быть от 0 до 100%"});
 if(discount>0&&(!price||price<=0))return res.status(400).json({error:"Для скидки укажи точную цену"});
 if(promo_start_at&&promo_end_at&&new Date(promo_start_at)>new Date(promo_end_at))return res.status(400).json({error:"Дата окончания акции раньше даты начала"});
 const {data,error}=await db.from("services").insert({title:title.trim(),description,price_label,is_free:!!is_free,base_price:price,discount_percent:is_free?0:discount,promo_label,promo_start_at:promo_start_at||null,promo_end_at:promo_end_at||null,duration_label,active:true,photo_paths:[]}).select("id").single();
 if(error)return res.status(500).json({error:error.message});res.json({ok:true,id:data.id});
});
app.patch("/api/admin/services/:id",auth,admin,async(req,res)=>{
 const allowed={};
 for(const k of ["title","description","price_label","duration_label","promo_label"])if(typeof req.body[k]==="string")allowed[k]=req.body[k].trim();
 if(req.body.base_price===null||req.body.base_price==="")allowed.base_price=null;else if(req.body.base_price!==undefined){const n=Number(req.body.base_price);if(!Number.isFinite(n)||n<0)return res.status(400).json({error:"Укажи корректную цену"});allowed.base_price=n;}
 if(req.body.discount_percent!==undefined){const n=Number(req.body.discount_percent);if(!Number.isFinite(n)||n<0||n>100)return res.status(400).json({error:"Скидка должна быть от 0 до 100%"});allowed.discount_percent=n;}
 for(const k of ["promo_start_at","promo_end_at"])if(req.body[k]!==undefined)allowed[k]=req.body[k]||null;
 if(typeof req.body.is_free==="boolean"){allowed.is_free=req.body.is_free;if(req.body.is_free)allowed.discount_percent=0;}
 if(typeof req.body.active==="boolean")allowed.active=req.body.active;
 if(typeof req.body.is_available==="boolean")allowed.is_available=req.body.is_available;
 if(!Object.keys(allowed).length)return res.status(400).json({error:"Нет изменений"});
 const {error}=await db.from("services").update(allowed).eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
app.delete("/api/admin/services/:id",auth,admin,async(req,res)=>{
 const {data:service,error:readError}=await db.from("services").select("id,photo_paths").eq("id",req.params.id).maybeSingle();
 if(readError)return res.status(500).json({error:readError.message});
 if(!service)return res.status(404).json({error:"Услуга не найдена"});
 const {error}=await db.from("services").delete().eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});
 if(service.photo_paths?.length)await db.storage.from("public-media").remove(service.photo_paths);
 res.json({ok:true});
});
app.get("/api/admin/stories/folders",auth,admin,async(req,res)=>{const {data,error}=await db.from("story_folders").select("*").order("name");if(error)return res.status(500).json({error:"Не удалось загрузить папки"});res.json(data||[]);});
app.post("/api/admin/stories/folders",auth,admin,async(req,res)=>{const name=String(req.body.name||"").trim().slice(0,60);if(!name)return res.status(400).json({error:"Укажи название папки"});const {data,error}=await db.from("story_folders").insert({name}).select("*").single();if(error)return res.status(error.code==="23505"?409:500).json({error:error.code==="23505"?"Папка с таким названием уже существует":"Не удалось создать папку"});res.json(data);});
app.patch("/api/admin/story-folders/:id",auth,admin,async(req,res)=>{const name=String(req.body.name||"").trim().slice(0,60);if(!name)return res.status(400).json({error:"Название папки не может быть пустым"});const {data:folder,error:readError}=await db.from("story_folders").select("name").eq("id",req.params.id).maybeSingle();if(readError||!folder)return res.status(404).json({error:"Папка не найдена"});const {data:duplicate}=await db.from("story_folders").select("id").eq("name",name).neq("id",req.params.id).maybeSingle();if(duplicate)return res.status(409).json({error:"Папка с таким названием уже существует"});const {error}=await db.from("stories").update({folder:name}).eq("folder",folder.name);if(error)return res.status(500).json({error:"Не удалось перенести истории в новую папку"});const {data,error:updateError}=await db.from("story_folders").update({name}).eq("id",req.params.id).select("*").maybeSingle();if(updateError)return res.status(updateError.code==="23505"?409:500).json({error:updateError.code==="23505"?"Папка с таким названием уже существует":"Не удалось переименовать папку"});res.json(data);});
app.delete("/api/admin/story-folders/:id",auth,admin,async(req,res)=>{const {data:folder,error:readError}=await db.from("story_folders").select("name").eq("id",req.params.id).maybeSingle();if(readError||!folder)return res.status(404).json({error:"Папка не найдена"});const {error:storiesError}=await db.from("stories").update({folder:null}).eq("folder",folder.name);if(storiesError)return res.status(500).json({error:"Не удалось освободить истории из папки"});const {error}=await db.from("story_folders").delete().eq("id",req.params.id);if(error)return res.status(500).json({error:"Не удалось удалить папку"});res.json({ok:true});});
app.get("/api/admin/stories",auth,admin,async(req,res)=>{const {data,error}=await db.from("stories").select("*").order("created_at",{ascending:false});if(error)return res.status(500).json({error:error.message});res.json(data||[]);});
app.post("/api/admin/stories",auth,admin,upload.single("media"),async(req,res)=>{
 const f=req.file;if(!f)return res.status(400).json({error:"Выбери фото или видео"});
 if(f.mimetype.startsWith("image/")?!isSafePublicImage(f):!["video/mp4","video/webm","video/quicktime"].includes(f.mimetype))return res.status(400).json({error:"Поддерживаются JPG, PNG, WEBP, MP4, WEBM и MOV"});
 const title=String(req.body.title||"").trim().slice(0,120),body=String(req.body.body||"").trim().slice(0,500);
 const action_label=String(req.body.action_label||"").trim().slice(0,40),action_url=String(req.body.action_url||"").trim().slice(0,500);
 if(action_url&&!/^https:\/\//i.test(action_url))return res.status(400).json({error:"Ссылка кнопки должна начинаться с https://"});
 if(Boolean(action_label)!==Boolean(action_url))return res.status(400).json({error:"Для кнопки укажи и название, и ссылку"});
 const expiresInDays=[1,2,3,7].includes(Number(req.body.expires_in_days))?Number(req.body.expires_in_days):7;
  const expiresAt=new Date(Date.now()+expiresInDays*24*60*60*1000).toISOString();
  const path="stories/"+crypto.randomUUID()+"-"+f.originalname.replace(/[^a-zA-Z0-9._-]/g,"_");
 const up=await db.storage.from("public-media").upload(path,f.buffer,{contentType:f.mimetype,upsert:false});
 if(up.error)return res.status(500).json({error:"Не удалось загрузить медиа"});
 const {error}=await db.from("stories").insert({title,body,action_label,action_url,folder:String(req.body.folder||"").trim().slice(0,60)||null,media_path:path,media_type:f.mimetype.startsWith("video/")?"video":"image",published:true,expires_at:expiresAt});
 if(error){await db.storage.from("public-media").remove([path]);return res.status(500).json({error:error.message});}
 res.json({ok:true});
});
app.patch("/api/admin/stories/:id",auth,admin,async(req,res)=>{
 const allowed={};
 if(typeof req.body.title==="string")allowed.title=req.body.title.trim().slice(0,120);
 if(typeof req.body.body==="string")allowed.body=req.body.body.trim().slice(0,500);
 if(typeof req.body.action_label==="string")allowed.action_label=req.body.action_label.trim().slice(0,40);
 if(typeof req.body.action_url==="string")allowed.action_url=req.body.action_url.trim().slice(0,500);
 if(typeof req.body.folder==="string")allowed.folder=req.body.folder.trim().slice(0,60)||null;
 if(allowed.action_url&&!/^https:\/\//i.test(allowed.action_url))return res.status(400).json({error:"Ссылка кнопки должна начинаться с https://"});
 if(allowed.action_label!==undefined||allowed.action_url!==undefined){
  const {data:current,error:readError}=await db.from("stories").select("action_label,action_url").eq("id",req.params.id).maybeSingle();
  if(readError||!current)return res.status(404).json({error:"История не найдена"});
  const label=allowed.action_label??current.action_label??"",url=allowed.action_url??current.action_url??"";
  if(Boolean(label)!==Boolean(url))return res.status(400).json({error:"Для кнопки укажи и название, и ссылку"});
 }
 if(!Object.keys(allowed).length)return res.status(400).json({error:"Нет изменений"});
 const {data,error}=await db.from("stories").update(allowed).eq("id",req.params.id).select("id").maybeSingle();
 if(error)return res.status(500).json({error:error.message});
 if(!data)return res.status(404).json({error:"История не найдена"});
 res.json({ok:true});
});
app.delete("/api/admin/stories/:id",auth,admin,async(req,res)=>{
 const {data}=await db.from("stories").select("media_path").eq("id",req.params.id).maybeSingle();if(!data)return res.status(404).json({error:"История не найдена"});
 const {error}=await db.from("stories").delete().eq("id",req.params.id);if(error)return res.status(500).json({error:error.message});
 await db.storage.from("public-media").remove([data.media_path]);res.json({ok:true});
});
app.post("/api/admin/services/:id/photos",auth,admin,upload.array("photos",10),async(req,res)=>{
 const {data:service,error:readError}=await db.from("services").select("photo_paths").eq("id",req.params.id).maybeSingle();if(readError||!service)return res.status(404).json({error:"Услуга не найдена"});
 const files=req.files||[];if(!files.length)return res.status(400).json({error:"Выбери фотографии"});
 if(files.length>10)return res.status(400).json({error:"Можно загрузить не более 10 фотографий за раз"});
 if(files.some(f=>!isSafePublicImage(f)||f.size>8*1024*1024))return res.status(400).json({error:"Поддерживаются настоящие JPG, PNG, WEBP и AVIF размером до 8 МБ"});
 if(files.some(f=>f.size>8*1024*1024))return res.status(400).json({error:"Размер каждого фото не должен превышать 8 МБ"});
 const paths=[];try{for(const f of files){const path="services/"+req.params.id+"/"+crypto.randomUUID()+"-"+f.originalname.replace(/[^a-zA-Z0-9._-]/g,"_");const up=await db.storage.from("public-media").upload(path,f.buffer,{contentType:f.mimetype,upsert:false});if(up.error)throw new Error("Не удалось загрузить одно из фото");paths.push(path);}
 const {error}=await db.from("services").update({photo_paths:[...(service.photo_paths||[]),...paths]}).eq("id",req.params.id);if(error)throw error;res.json({ok:true,added:paths.length});
 }catch(e){if(paths.length)await db.storage.from("public-media").remove(paths);res.status(500).json({error:e.message||"Ошибка сохранения фото"});}
});
app.get("/api/admin/loyalty-members",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("loyalty_members").select("telegram_id,card_number,visits,activated_at,loyalty_tiers(name,discount_percent)").not("activated_at","is",null).order("telegram_id");
 if(error)return res.status(500).json({error:error.message});
 const ids=(data||[]).map(x=>x.telegram_id);const {data:profiles}=ids.length?await db.from("profiles").select("telegram_id,name,telegram_username").in("telegram_id",ids):{data:[]};const byId=new Map((profiles||[]).map(p=>[p.telegram_id,p]));
 res.json((data||[]).map(x=>({telegram_id:x.telegram_id,card_number:x.card_number||"—",visits:x.visits,name:byId.get(x.telegram_id)?.name||byId.get(x.telegram_id)?.telegram_username||"Клиент",tier_name:x.loyalty_tiers?.name||"NEW",discount_percent:x.loyalty_tiers?.discount_percent||0})));
});
app.patch("/api/admin/loyalty-members/:telegramId",auth,admin,async(req,res)=>{
 const patch={};if(Number.isInteger(Number(req.body.visits))&&Number(req.body.visits)>=0){patch.visits=Number(req.body.visits);const {data:tier}=await db.from("loyalty_tiers").select("id").lte("visits_required",patch.visits).order("visits_required",{ascending:false}).limit(1).maybeSingle();patch.tier_id=tier?.id||null;}
 if(req.body.tier_id===null||typeof req.body.tier_id==="string")patch.tier_id=req.body.tier_id;
 patch.updated_at=new Date().toISOString();if(!Object.keys(patch).length)return res.status(400).json({error:"Нет изменений"});
 const {error}=await db.from("loyalty_members").update(patch).eq("telegram_id",req.params.telegramId);if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
async function getBroadcastRecipientIds(){
 const ids=new Set();
 for(const table of ["profiles","booking_requests"]){
  let offset=0;
  while(true){
   const {data,error}=await db.from(table).select("telegram_id").not("telegram_id","is",null).range(offset,offset+999);
   if(error)throw new Error("Не удалось получить список клиентов");
   for(const row of data||[]){const id=String(row.telegram_id||"").trim();if(/^\d{4,20}$/.test(id))ids.add(id);}
   if(!data||data.length<1000)break;
   offset+=1000;
  }
 }
 return [...ids];
}
app.get("/api/admin/broadcasts/audience",auth,admin,async(req,res)=>{
 try{const ids=await getBroadcastRecipientIds();res.json({count:ids.length})}
 catch(e){res.status(500).json({error:e.message||"Не удалось получить список клиентов"})}
});
async function processClientBroadcast(key,content,recipients){
 let sent=0,failed=0;
 const token=process.env.TELEGRAM_BOT_TOKEN;
 if(!token){await db.from("client_broadcasts").update({status:"failed",failed_count:recipients.length,finished_at:new Date().toISOString()}).eq("broadcast_key",key);return;}
 const markup=content.buttonLabel?{inline_keyboard:[[{text:content.buttonLabel,web_app:{url:appUrl+"/?entry="+(content.buttonTarget==="booking"?"booking":"home")}}]]}:null;
 for(let i=0;i<recipients.length;i+=20){
  const batch=recipients.slice(i,i+20);
  const results=await Promise.all(batch.map(id=>sendClientTelegram(id,content.message,markup)));
  sent+=results.filter(Boolean).length;failed+=results.filter(x=>!x).length;
  await db.from("client_broadcasts").update({sent_count:sent,failed_count:failed}).eq("broadcast_key",key);
  if(i+20<recipients.length)await new Promise(resolve=>setTimeout(resolve,700));
 }
 const status=failed===0?"completed":sent===0?"failed":"partial";
 await db.from("client_broadcasts").update({status,sent_count:sent,failed_count:failed,finished_at:new Date().toISOString()}).eq("broadcast_key",key);
}
app.post("/api/admin/broadcasts",auth,admin,async(req,res)=>{
 const p=req.body||{},key=String(p.broadcastKey||""),title=String(p.title||"").trim(),message=String(p.message||"").trim();
 const buttonLabel=String(p.buttonLabel||"").trim(),buttonTarget=String(p.buttonTarget||"");
 if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(key))return res.status(400).json({error:"Некорректный идентификатор рассылки"});
 if(!message||message.length>4000||title.length>100||buttonLabel.length>40)return res.status(400).json({error:"Проверь текст сообщения и название кнопки"});
 if(buttonLabel&&!["booking","home"].includes(buttonTarget))return res.status(400).json({error:"Выбери корректное назначение кнопки"});
 if(!process.env.TELEGRAM_BOT_TOKEN)return res.status(503).json({error:"Telegram-бот не настроен"});
 let recipients;
 try{recipients=await getBroadcastRecipientIds()}catch(e){return res.status(500).json({error:e.message})}
 if(!recipients.length)return res.status(400).json({error:"Пока нет клиентов, которым можно отправить сообщение"});
 const {error}=await db.from("client_broadcasts").insert({broadcast_key:key,title:title||"Рассылка клиентам",message,button_label:buttonLabel||null,button_target:buttonLabel?buttonTarget:null,recipient_count:recipients.length,status:"sending",created_by:String(req.tgUser.id)});
 if(error)return res.status(error.code==="23505"?409:500).json({error:error.code==="23505"?"Эта рассылка уже запускалась":"Не удалось создать рассылку"});
 res.status(202).json({broadcastKey:key,status:"sending",recipient_count:recipients.length});
 setImmediate(()=>processClientBroadcast(key,{message,buttonLabel,buttonTarget},recipients).catch(async e=>{console.error("Broadcast worker failed:",e.message);await db.from("client_broadcasts").update({status:"failed",finished_at:new Date().toISOString()}).eq("broadcast_key",key)}));
});
app.get("/api/admin/broadcasts/:key",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("client_broadcasts").select("broadcast_key,title,recipient_count,sent_count,failed_count,status,created_at,finished_at").eq("broadcast_key",req.params.key).maybeSingle();
 if(error)return res.status(500).json({error:"Не удалось получить статус рассылки"});
 if(!data)return res.status(404).json({error:"Рассылка не найдена"});
 res.json(data);
});

app.post("/api/admin/posts",auth,admin,async(req,res)=>{
 const {kind="NEWS",title,body,published=false}=req.body||{};
 if(!title?.trim()||!body?.trim())return res.status(400).json({error:"Заполни заголовок и текст"});
 const {error}=await db.from("posts").insert({kind,title,body,published,published_at:published?new Date().toISOString():null});
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
app.get("/api/admin/posts",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("posts").select("*").order("published_at",{ascending:false,nullsFirst:false});
 if(error)return res.status(500).json({error:error.message});res.json(data||[]);
});
app.patch("/api/admin/posts/:id",auth,admin,async(req,res)=>{
 const patch={};
 for(const k of ["kind","title","body"])if(typeof req.body[k]==="string")patch[k]=req.body[k].trim();
 if(typeof req.body.published==="boolean"){patch.published=req.body.published;patch.published_at=req.body.published?new Date().toISOString():null;}
 if(!Object.keys(patch).length)return res.status(400).json({error:"Нет изменений"});
 const {error}=await db.from("posts").update(patch).eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
app.delete("/api/admin/posts/:id",auth,admin,async(req,res)=>{
 const {error}=await db.from("posts").delete().eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
app.get("/api/admin/loyalty-tiers",auth,admin,async(req,res)=>{
 const {data,error}=await db.from("loyalty_tiers").select("*").order("sort_order");
 if(error)return res.status(500).json({error:error.message});res.json(data);
});
app.post("/api/admin/loyalty-tiers",auth,admin,async(req,res)=>{
 const {name,discount_percent=0,visits_required=0}=req.body||{};
 if(typeof name!=="string"||!name.trim()||name.trim().length>40)return res.status(400).json({error:"Укажи название уровня (до 40 символов)"});
 const discount=Number(discount_percent),visits=Number(visits_required);
 if(!Number.isInteger(discount)||discount<0||discount>100||!Number.isInteger(visits)||visits<0||visits>100000)return res.status(400).json({error:"Скидка должна быть целым числом от 0 до 100%, количество посещений — от 0 до 100 000"});
 const {error}=await db.from("loyalty_tiers").insert({name:name.trim(),discount_percent:discount,visits_required:visits});
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});



app.patch("/api/admin/loyalty-tiers/:id",auth,admin,async(req,res)=>{
 const patch={};
 if(typeof req.body.name==="string"){const name=req.body.name.trim();if(!name||name.length>40)return res.status(400).json({error:"Название уровня должно содержать до 40 символов"});patch.name=name;}
 if(req.body.discount_percent!==undefined){const n=Number(req.body.discount_percent);if(!Number.isInteger(n)||n<0||n>100)return res.status(400).json({error:"Скидка должна быть целым числом от 0 до 100%"});patch.discount_percent=n;}
 if(req.body.visits_required!==undefined){const n=Number(req.body.visits_required);if(!Number.isInteger(n)||n<0||n>100000)return res.status(400).json({error:"Количество посещений должно быть целым числом от 0 до 100 000"});patch.visits_required=n;}
 if(!Object.keys(patch).length)return res.status(400).json({error:"Нет изменений"});
 const {error}=await db.from("loyalty_tiers").update(patch).eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});
app.delete("/api/admin/loyalty-tiers/:id",auth,admin,async(req,res)=>{
 const {error}=await db.from("loyalty_tiers").delete().eq("id",req.params.id);
 if(error)return res.status(500).json({error:error.message});res.json({ok:true});
});

// Serve the Vite production build from the same web service.
import path from "node:path";
import {fileURLToPath} from "node:url";
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const distPath=path.resolve(__dirname,"../dist");
app.use((req,res,next)=>{if(req.path==="/"||req.path.endsWith(".html"))res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, proxy-revalidate");next();});
app.use(express.static(distPath,{setHeaders(res,filePath){if(filePath.endsWith(".html"))res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, proxy-revalidate");}}));
app.get("*",(req,res,next)=>{
 if(req.path.startsWith("/api/"))return next();
 res.sendFile(path.join(distPath,"index.html"),err=>{if(err)next();});
});

app.use((err,req,res,next)=>{
 if(err instanceof multer.MulterError)return res.status(400).json({error:err.code==="LIMIT_FILE_SIZE"?"Фото больше 8 МБ":"Слишком много фотографий"});
 console.error("API error",err?.message||err);res.status(500).json({error:"Внутренняя ошибка сервера"});
});
const port=Number(process.env.PORT||3001);
app.listen(port,"0.0.0.0",async()=>{
 console.log(`API listening on 0.0.0.0:${port}`);
 const token=process.env.TELEGRAM_BOT_TOKEN,secret=process.env.TELEGRAM_WEBHOOK_SECRET;
 if(!token){console.warn("Telegram bot disabled: TELEGRAM_BOT_TOKEN is missing.");return;}
 if(!secret){console.warn("Telegram webhook not registered: TELEGRAM_WEBHOOK_SECRET is missing.");return;}
 const telegramSettings=[
  ["setChatMenuButton",{menu_button:{type:"web_app",text:"Открыть запись",web_app:{url:appUrl}}}],
  ["setMyName",{name:"Konakova Hair"}],
  ["setMyDescription",{description:"KONAKOVA HAIR — запись на окрашивание и консультацию. Расскажи о своих волосах, прикрепи фотографии и выбери удобную дату. Мастер свяжется с тобой в Telegram."}],
  ["setMyShortDescription",{short_description:"Запись на окрашивание, фото волос и связь с мастером."}],
  ["setMyCommands",{commands:[
   {command:"start",description:"Открыть KONAKOVA HAIR"},
   {command:"help",description:"Помощь и список команд"},
   {command:"id",description:"Показать Telegram ID"}
  ]}]
 ];
 try{
  const response=await fetch(`https://api.telegram.org/bot${token}/setWebhook`,{
   method:"POST",headers:{"content-type":"application/json"},
   body:JSON.stringify({url:appUrl+"/api/telegram/webhook",secret_token:secret,allowed_updates:["message","callback_query"],drop_pending_updates:false})
  });
  const result=await response.json().catch(()=>({ok:false,description:"Invalid Telegram response"}));
  if(!response.ok||!result.ok)console.error("Telegram webhook setup failed:",result.description||response.status);
  else console.log("Telegram webhook registered:",appUrl+"/api/telegram/webhook");
 }catch(error){console.error("Telegram webhook setup failed:",error.message);}
 for(const [method,payload] of telegramSettings){
  try{
   const response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)
   });
   const result=await response.json().catch(()=>({ok:false,description:"Invalid Telegram response"}));
   if(!response.ok||!result.ok)console.error(`Telegram ${method} failed:`,result.description||response.status);
   else console.log(`Telegram ${method} configured.`);
  }catch(error){console.error(`Telegram ${method} failed:`,error.message);}
 }
});
