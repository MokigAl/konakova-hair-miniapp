import React from "react";
import {dateKey} from "./domain.js";

export const seedServices = [];
export const emptyService={title:"",description:"",price_label:"",price_mode:"from",price_value:"",duration_label:"",base_price:"",discount_percent:0,promo_label:"",promo_start_at:"",promo_end_at:"",is_free:false};
export function servicePrice(s){if(s.is_free)return "БЕСПЛАТНО";const active=Number(s.discount_percent)>0&&(!s.promo_start_at||s.promo_start_at<=dateKey(new Date()))&&(!s.promo_end_at||s.promo_end_at>=dateKey(new Date()));if(active&&Number(s.base_price)>0){const value=Math.round(Number(s.base_price)*(1-Number(s.discount_percent)/100));return <span className="service-price-promo"><del>{Number(s.base_price).toLocaleString("ru-RU")} ₽</del><b>{value.toLocaleString("ru-RU")} ₽</b>{s.promo_label&&<small>{s.promo_label}</small>}</span>}return s.price||s.price_label||"По запросу";}
export const emptyPost={kind:"NEWS",title:"",body:"",published:true};

export const emptyTier={name:"",discount_percent:0,visits_required:0};

