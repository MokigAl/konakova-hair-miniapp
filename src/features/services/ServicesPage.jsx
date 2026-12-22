import React from "react";

export default function ServicesPage({data, actions}) {
  const {services, bookingEnabled} = data;
  const {servicePrice, setEditingRequestId, setForm, setTab} = actions;
  return (
<main id="main-content"><div className="page-title"><h1>УСЛУГИ<span>.</span></h1></div>{services.length?services.filter(s=>s.active!==false).map((s,i)=><article className="service-card" key={s.id}><div className="section-head"><span>{s.duration||s.duration_label}</span></div>{s.photo_urls?.length>0&&<div className="service-gallery">{s.photo_urls.map((u,j)=><img key={u} src={u} alt={s.title+" "+(j+1)}/>)}</div>}<h2>{s.title}</h2><p>{s.description}</p><strong>{servicePrice(s)}</strong>{s.is_available===false||!bookingEnabled?<div className="service-unavailable">{!bookingEnabled?"ЗАПИСЬ ВРЕМЕННО НЕДОСТУПНА":"ПОКА НЕ ДОСТУПНО"}</div>:<button className="line" onClick={()=>{setEditingRequestId(null);setForm(prev=>({...prev,service:String(s.title||"").trim()}));setTab("booking")}}>ВЫБРАТЬ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button>}</article>):<div className="empty">СЕЙЧАС НЕТ АКТУАЛЬНЫХ УСЛУГ</div>}</main>
  );
}
