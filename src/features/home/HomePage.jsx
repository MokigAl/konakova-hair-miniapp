import React, {useMemo} from "react";
import {groupStories} from "../../lib/domain.js";

function StoryThumb({st}) {
  return st.media_type === "video"
    ? <video src={st.media_url + "#t=0.1"} muted playsInline preload="none" />
    : <img src={st.media_url} alt="" draggable={false} loading="lazy" />;
}

export default function HomePage({data, actions}) {
  const {stories, viewedStories, services} = data;
  const groupedStories = useMemo(() => groupStories(stories), [stories]);
  const {openFolder, openSingle, setTab} = actions;
  return (
<main id="main-content"><section className="home-stories">
   
   <div className="section-head story-menu-heading"><span>ИСТОРИИ</span></div>
   {(()=>{const grouped=groupedStories;return <>{grouped.length>0&&<div className="stories-row">{grouped.map(item=>item.type==="folder"?(()=>{const n=item.items.length,cover=item.items[n-1],others=item.items.slice(0,-1).slice(-2),unseen=item.items.some(x=>!viewedStories.includes(x.id));return <button className={"folder-card "+(unseen?"unseen":"seen")} key={"f-"+item.name} onClick={()=>openFolder(item)} aria-label={"Папка: "+item.name}><span className="folder-back"/>{others.map((o,k)=><span className={"folder-sheet s"+(k+1)} key={o.id}><StoryThumb st={o}/></span>)}<span className="folder-front"><StoryThumb st={cover}/><small>{item.name}</small></span></button>})():(()=>{const st=item.story;return <button className={"story-bubble "+(viewedStories.includes(st.id)?"seen":"unseen")} key={st.id} onClick={()=>openSingle(st)}><span><StoryThumb st={st}/>{st.media_type==="video"&&<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 18 12l-9-5.5z"/></svg>}</span><small>{st.title||"KONAKOVA HAIR"}</small></button>})())}</div>}
    {!grouped.length&&<div className="empty stories-empty">НОВЫЕ ИСТОРИИ СКОРО ПОЯВЯТСЯ ЗДЕСЬ</div>}
   </>})()}
  </section><div className="hero"><h1>ЦВЕТ —<br/><em>ЭТО ИСКУССТВО.</em></h1><p>Персональная работа с цветом и качеством волос. Каждая история начинается с консультации.</p><button className="black" onClick={()=>setTab("booking")}>ОСТАВИТЬ ЗАЯВКУ <span aria-hidden="true"><svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></button></div><section className="about-intro about-redesign"><div className="about-topline"><span className="about-kicker">ЗНАКОМСТВО С МАСТЕРОМ</span></div><div className="about-brand">QWEENBLOND <span>SARANSK</span></div><div className="about-master-heading"><div><small>ВАШ МАСТЕР · КОЛОРИСТ</small><h2>Наталья<br/><em>Конакова.</em></h2></div></div><div className="about-editorial-lead">Красивый цвет — тот, который подходит именно вам.</div><p>Я Наталья Конакова, колорист. Более 13 лет работаю в бьюти-сфере и помогаю подобрать гармоничный оттенок с учётом ваших пожеланий.</p><p>В работе для меня важны индивидуальный подход, бережное отношение к волосам и результат, который красиво выглядит каждый день.</p><div className="about-proof-grid"><div className="about-proof-card"><strong>13<span>+</span></strong><b>лет в бьюти-сфере</b></div><div className="about-proof-card"><span className="about-proof-symbol">01</span><b>Индивидуальный подход</b><small>С учётом пожеланий и состояния волос</small></div></div><div className="about-approach"><div className="about-approach-heading">МОЙ ПОДХОД</div><div><b>Сначала — диалог</b><p>Уточняем пожелания и историю волос.</p></div><div><b>Бережно к волосам</b><p>Учитываю состояние волос на каждом этапе.</p></div><div><b>Результат для вас</b><p>Стремлюсь к красивому и комфортному результату.</p></div></div><div className="about-signature">НАТАЛЬЯ КОНАКОВА <span>·</span> COLOR EXPERT</div></section><section><div className="section-head"><span>УСЛУГИ</span><span>ПОПУЛЯРНЫЕ</span></div>{services.length?<><div className="service-list">{services.slice().sort((a,b)=>(b.booking_count||0)-(a.booking_count||0)).slice(0,3).map((s,i)=><div className="service-row" key={s.id}><div><strong>{s.title}</strong><small>{s.duration||s.duration_label}</small></div><span>{s.price||s.price_label}</span></div>)}</div><button className="line" onClick={()=>setTab("services")}>ВСЕ УСЛУГИ <svg className="arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button></>:<div className="empty">ПОКА НЕТ АКТУАЛЬНЫХ УСЛУГ<br/>МОЖНО ОСТАВИТЬ ЗАЯВКУ НА КОНСУЛЬТАЦИЮ</div>}</section></main>
  );
}
