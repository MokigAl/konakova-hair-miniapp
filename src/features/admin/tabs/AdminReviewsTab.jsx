import React from "react";

export default function AdminReviewsTab({context}) {
  const {admin, reviews} = context;
  return (
<section className="admin-reviews"><div className="rating-summary"><strong>{reviews.length?(reviews.reduce((sum,r)=>sum+Number(r.rating||0),0)/reviews.length).toFixed(1):"—"}</strong><div><div className="review-stars">{Array.from({length:5},(_,i)=><svg key={i} className={i<Math.round(reviews.length?reviews.reduce((sum,r)=>sum+Number(r.rating||0),0)/reviews.length:0)?"filled":""} viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.43 1.07 6.26L12 17.1l-5.62 2.98 1.07-6.26L2.9 9.4l6.3-.9z"/></svg>)}</div><span>{reviews.length} отзывов</span></div></div>{reviews.length?reviews.map(r=><article className="admin-request" key={r.id}><div className="section-head"><b>{r.client_name||"Клиент"}</b><span>{new Date(r.created_at).toLocaleDateString("ru-RU")}</span></div><div className="review-stars">{Array.from({length:5},(_,i)=><svg key={i} className={i<Number(r.rating||0)?"filled":""} viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.43 1.07 6.26L12 17.1l-5.62 2.98 1.07-6.26L2.9 9.4l6.3-.9z"/></svg>)}</div><p>{r.comment||"Без комментария"}</p><small>Заявка №{r.booking_id}</small></article>):<div className="empty">ОТЗЫВОВ ПОКА НЕТ. ОНИ ПОЯВЯТСЯ ПОСЛЕ ЗАВЕРШЁННЫХ ПОСЕЩЕНИЙ.</div>}</section>
  );
}
