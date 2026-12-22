import React from "react";

export default function AdminLoyaltyTab({context}) {
  const {addTier, admin, api, beginEditTier, cancelEditTier, draftTier, editingTierId, flash, form, loyalty, members, saveAdmin, setDraftTier, step, tiers} = context;
  return (
<>
    <div className="loyalty-admin-heading"><div><small>ПРОГРАММА ЛОЯЛЬНОСТИ</small><h2>УРОВНИ КЛИЕНТОВ</h2><p>Создавай ступени программы: укажи число визитов и скидку, а система применит уровень автоматически.</p></div></div>
    <form className="admin-form tier-editor" onSubmit={addTier}>
     <div className="tier-editor-heading"><div><small>{editingTierId?"РЕДАКТИРОВАНИЕ":"НОВАЯ СТУПЕНЬ"}</small><h3>{editingTierId?"Изменить уровень":"Создать уровень"}</h3></div>{editingTierId&&<button type="button" className="tier-cancel" onClick={cancelEditTier}>ОТМЕНА</button>}</div>
     <label className="tier-field"><span>Название уровня</span><input placeholder="Например, SILVER" value={draftTier.name} onChange={e=>setDraftTier({...draftTier,name:e.target.value.toUpperCase()})} maxLength="32" required/><small>Короткое название, которое увидит клиент в своей карте.</small></label>
     <div className="tier-fields-grid">
      <label className="tier-field"><span>Визитов для получения</span><input type="number" min="0" step="1" placeholder="Например, 3" value={draftTier.visits_required} onChange={e=>setDraftTier({...draftTier,visits_required:e.target.value===""?"":Number(e.target.value)})} required/><small>Минимальное число завершённых посещений.</small></label>
      <label className="tier-field"><span>Скидка клиента</span><div className="tier-percent-input"><input type="number" min="0" max="100" step="1" placeholder="Например, 5" value={draftTier.discount_percent} onChange={e=>setDraftTier({...draftTier,discount_percent:e.target.value===""?"":Number(e.target.value)})} required/><b>%</b></div><small>Размер постоянной скидки на услуги.</small></label>
     </div>
     <div className="tier-live-preview"><div><small>ПРЕДПРОСМОТР КАРТЫ</small><b>{draftTier.name.trim()||"НОВЫЙ УРОВЕНЬ"}</b></div><strong>{Number(draftTier.discount_percent)||0}<span>%</span></strong><p>После {Number(draftTier.visits_required)||0} {Number(draftTier.visits_required)===1?"визита":"визитов"}</p></div>
     <button className="black tier-save" disabled={!draftTier.name.trim()}>{editingTierId?"СОХРАНИТЬ ИЗМЕНЕНИЯ":"СОЗДАТЬ УРОВЕНЬ"} <svg className="tier-save-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></button>
    </form>
    <div className="tier-list-heading"><h3>СОЗДАННЫЕ УРОВНИ</h3><small>{tiers.length} {tiers.length===1?"УРОВЕНЬ":"УРОВНЕЙ"}</small></div>
    {tiers.length?tiers.slice().sort((a,b)=>Number(a.visits_required)-Number(b.visits_required)).map(t=><article className={"admin-request tier-item"+(String(editingTierId)===String(t.id)?" is-editing":"")} key={t.id}><div className="tier-item-main"><div className="tier-item-name"><b>{t.name}</b><small>От {t.visits_required} {Number(t.visits_required)===1?"визита":"визитов"}</small></div><div className="tier-item-discount"><strong>{t.discount_percent}%</strong><small>СКИДКА</small></div></div><div className="tier-item-actions"><button type="button" onClick={()=>beginEditTier(t)}>РЕДАКТИРОВАТЬ</button><button type="button" className="tier-delete" onClick={()=>{if(window.confirm("Удалить уровень «"+t.name+"»?"))saveAdmin("/api/admin/loyalty-tiers/"+t.id,"DELETE",{})}}>УДАЛИТЬ</button></div></article>):<div className="tier-empty">Пока нет созданных уровней. Создай первый уровень выше.</div>}
    <div className="tier-members-divider"><h3>КАРТЫ КЛИЕНТОВ</h3><small>Индивидуальные данные и посещения</small></div>
    {members.length?members.map(mem=><article className="admin-request" key={mem.telegram_id}><div className="section-head"><b>{mem.name||"Клиент"}</b><span>{mem.telegram_id}</span></div><p>Карта: {mem.card_number} · {mem.tier_name||"NEW"} · {mem.discount_percent||0}%</p><p>Посещений: {mem.visits||0}</p><button className="line" onClick={()=>{const visits=window.prompt("Новое количество посещений",String(mem.visits||0));if(visits!==null&&/^\d+$/.test(visits))saveAdmin("/api/admin/loyalty-members/"+mem.telegram_id,"PATCH",{visits:Number(visits)});else if(visits!==null)flash("Укажи целое неотрицательное число")}}>ИЗМЕНИТЬ ПОСЕЩЕНИЯ</button></article>):<div className="tier-empty">Здесь появятся только клиенты, которые самостоятельно активировали карту.</div>}
   </>
  );
}
