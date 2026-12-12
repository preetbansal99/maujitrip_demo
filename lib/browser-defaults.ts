"use client";
import {useSyncExternalStore} from "react";
// SSR and hydration start with a stable empty value; the browser then supplies its local calendar date.
const subscribe=()=>()=>{};
const localDate=(days:number)=>{ const d=new Date();d.setDate(d.getDate()+days);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
export function useSuggestedDate(days:number){return useSyncExternalStore(subscribe,()=>localDate(days),()=>"");}
export function useHydrated(){return useSyncExternalStore(subscribe,()=>true,()=>false);}
