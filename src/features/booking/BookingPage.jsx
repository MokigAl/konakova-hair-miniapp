import React from "react";
import {dateKey, monthLabel, moscowDateKey} from "../../lib/domain.js";

export default function BookingPage({data, actions}) {
  const {bookingEnabled, step, form, services, editingRequestId, calendarMonth, availableDates, availableSlots, photos, referencePhotos, busy} = data;
  const {setStep, flash, submit, setForm, setCalendarMonth, setPhotos, setReferencePhotos, setTab} = actions;
  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();
  const monthDays = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const calendarOffset = (new Date(calendarYear, calendarMonthIndex, 1).getDay() + 6) % 7;
  const calendarCells = [...Array(calendarOffset).fill(null), ...Array.from({length:monthDays}, (_, index) => new Date(calendarYear, calendarMonthIndex, index + 1))];
  const set = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => ({...current, [key]:value}));
  };
  const chips = (key, list, pick) => <div className="bk-chips">{list.map((value) => <button type="button" key={value} aria-pressed={String(form[key]).trim()===value} onClick={() => pick ? pick(value) : setForm((current) => ({...current, [key]:value}))}>{value}</button>)}</div>;
  const picker = (title, note, files, save) => <label className="bk-drop"><b>{title}</b><small>{files.length ? "Выбрано: "+files.length+". Нажми, чтобы заменить" : note}</small><input type="file" accept="image/*" multiple onChange={(event) => save(Array.from(event.target.files || []).slice(0,5))}/></label>;
  const stepError = () => {
    if (step === 0 && (!form.service || !form.city || !form.preferredDate || (!editingRequestId && !form.selectedSlotId))) return "Выбери услугу, дату и время";
    if (step === 1 && (!form.history.trim() || !form.henna || !form.toners || !form.darkened || !form.condition || !form.procedures.trim())) return "Ответь на все вопросы о волосах";
    if (step === 2 && (!form.desired.trim() || (!editingRequestId && !photos.length))) return "Опиши результат и добавь фото волос";
    return "";
  };
  return (bookingEnabled ? <main id="main-content" className="bk">
<div className="bk-top"><h1>{["Когда","О волосах","Результат","Контакты"][step]}</h1><span>{step+1} / 4</span></div>
<div className="bk-bar">{[0,1,2,3].map(i=><button type="button" key={i} aria-label={"Шаг "+(i+1)} className={i<=step?"on":""} disabled={i>step} onClick={()=>setStep(i)}/>)}</div>
<form noValidate onSubmit={e=>{e.preventDefault();if(step<3){const miss=stepError();if(miss){flash(miss);return}setStep(step+1);window.scrollTo(0,0)}else submit(e)}} className="booking">
{step===0&&<>
 <label>Услуга<select value={String(form.service||"").trim()} onChange={set("service")}><option value="">Выбери услугу</option>{services.filter(x=>x.active!==false).map(x=><option key={x.id} value={String(x.title||"").trim()}>{x.title}</option>)}</select></label>
 <div className="booking-city-card" aria-label="Город: Саранск"><span className="booking-city-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 10.2c0 5.1-8 11-8 11s-8-5.9-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg></span><b className="booking-city-name">Саранск</b></div>
 <section className="booking-calendar"><div className="calendar-head"><button type="button" onClick={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex-1,1))} aria-label="Предыдущий месяц">‹</button><strong>{monthLabel(calendarMonth)}</strong><button type="button" onClick={()=>setCalendarMonth(new Date(calendarYear,calendarMonthIndex+1,1))} aria-label="Следующий месяц">›</button></div><div className="calendar-grid calendar-weekdays">{["ПН","ВТ","СР","ЧТ","ПТ","СБ","ВС"].map(x=><span key={x}>{x}</span>)}</div><div className="calendar-grid">{calendarCells.map((d,i)=>{if(!d)return <span key={"empty"+i}/>;const key=dateKey(d),disabled=key<moscowDateKey(new Date())||!availableDates.includes(key);return <button type="button" key={key} disabled={disabled} className={[form.preferredDate===key?"selected":"",moscowDateKey(new Date())===key?"today":""].filter(Boolean).join(" ")} onClick={()=>setForm({...form,preferredDate:key,selectedSlotId:""})}>{d.getDate()}</button>})}</div><small className="hint">Выбери дату, для которой мастер открыла свободное время.</small></section>
   <section className="booking-time-section"><div className="booking-section-title"><div><b>ДОСТУПНОЕ ВРЕМЯ</b><small>{form.preferredDate?"Выбери удобное время для записи":"Сначала выбери дату в календаре"}</small></div></div>{form.preferredDate?(availableSlots.length?<div className="booking-time-grid">{availableSlots.map(slot=><button type="button" key={slot.id} className={form.selectedSlotId===slot.id?"selected":""} onClick={()=>setForm({...form,selectedSlotId:slot.id})}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>{new Date(slot.start_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"})} – {new Date(slot.end_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"})}</button>)}</div>:<p className="booking-no-slots">На эту дату свободного времени нет. Выбери другой день.</p>):null}{form.selectedSlotId&&availableSlots.some(slot=>slot.id===form.selectedSlotId)&&<div className="booking-selection-summary" role="status" aria-live="polite"><span>ВЫБРАНО ВРЕМЯ</span><b>{new Date(form.preferredDate+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long"})} · {new Date(availableSlots.find(slot=>slot.id===form.selectedSlotId).start_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"})}–{new Date(availableSlots.find(slot=>slot.id===form.selectedSlotId).end_at).toLocaleTimeString("ru-RU",{timeZone:"Europe/Moscow",hour:"2-digit",minute:"2-digit"})}</b></div>}</section>
   </>}
{step===1&&<>
 <label>Что делали с волосами за 1–1,5 года<textarea value={form.history} onChange={set("history")} placeholder="Окрашивания, осветления, домашние эксперименты"/></label>
 <fieldset><legend>Была хна?</legend>{chips("henna",["Нет","Да","Не помню"])}</fieldset>
 <fieldset><legend>Тонирующие средства?</legend>{chips("toners",["Нет","Да","Не помню"])}</fieldset>
 <fieldset><legend>Блонд затемняли или перекрашивали?</legend>{chips("darkened",["Нет","Да","Частично","Не помню"])}</fieldset>
 <fieldset><legend>Состояние волос</legend>{chips("condition",["Хорошее","Сухие","Пористые","Повреждённые / ломкие","Путаются","Не могу оценить"])}</fieldset>
 <label>Кератин, ботокс, нанопластика и другое<textarea value={form.procedures} onChange={set("procedures")} placeholder="Если не было, напиши «не было»"/></label>
</>}
{step===2&&<>
 <label>Какой результат хочешь<textarea value={form.desired} onChange={set("desired")} placeholder="Опиши результат или оттенок"/></label>
 {!editingRequestId&&picker("Фото волос сейчас","Обязательно, до 5 фото по 8 МБ",photos,setPhotos)}
 {!editingRequestId&&picker("Референсы","По желанию, до 5 фото",referencePhotos,setReferencePhotos)}
</>}
{step===3&&<>
 <label>Имя<input autoComplete="name" value={form.name} onChange={set("name")} placeholder="Как к тебе обращаться"/></label>
 <label>Телефон<div className="bk-phone"><span>+7</span><input type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={e=>{let d=e.target.value.replace(/\D/g,"");if(d.length>10&&/^[78]/.test(d))d=d.slice(1);setForm(f=>({...f,phone:d.slice(0,10)}))}} placeholder="9000000000"/></div></label>
 <label>Когда удобно связаться<input value={form.contactTime} onChange={set("contactTime")} placeholder="Например, после 18:00"/></label>
 <label>Дополнительно<textarea value={form.comment} onChange={set("comment")}/></label>
 {!editingRequestId&&<label className="bk-consent"><input type="checkbox" checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/>Согласие на обработку персональных данных для рассмотрения заявки</label>}
</>}
<div className="bk-nav">{step>0&&<button type="button" onClick={()=>setStep(step-1)}>Назад</button>}<button className="next" disabled={busy}>{step<3?"Дальше":busy?"Сохраняем…":editingRequestId?"Сохранить изменения":"Отправить заявку"}</button></div>
</form></main>:<main id="main-content" className="bk booking-disabled-page"><div className="booking-disabled-card"><span className="booking-disabled-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="4"/><path d="M8 2v4M16 2v4M3 9h18M8 14h3"/></svg></span><small>KONAKOVA HAIR</small><h1>Запись временно недоступна</h1><p>Сейчас мастер не принимает новые заявки. Пожалуйста, загляни позже или свяжись с мастером, если у тебя уже есть вопрос по записи.</p><a href="https://t.me/konakova_hair" target="_blank" rel="noreferrer">Связаться с мастером <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a><button type="button" className="booking-disabled-back" onClick={()=>setTab("home")}>Вернуться на главную</button></div></main>);
}
