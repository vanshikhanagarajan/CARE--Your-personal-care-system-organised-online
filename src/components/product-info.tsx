"use client";
import { useState } from "react";
import { type Details, type Item } from "@/lib/shelf";
import { splitLabel } from "@/lib/label";

export function Picture({item}:{item:Item}){
  const [failed,setFailed]=useState("");
  return <div className="pack flex h-32 flex-col items-center justify-center rounded-lg bg-white text-center text-sm">
    {item.image_url && failed!==item.image_url ?
      // eslint-disable-next-line @next/next/no-img-element
      <img className="min-h-0 h-full w-full object-contain" loading="lazy" src={item.image_url} alt={item.name} onError={()=>setFailed(item.image_url??"")} referrerPolicy="no-referrer" />
      : "No image available"}
    {item.image_url && <small>{item.evidence?.imageStatus?.includes("UK")?"UK pack · ":""}{item.evidence?.imageStatus?.includes("European")?"EU pack · ":""}OBF · CC BY-SA</small>}
  </div>;
}

export function ProductInfo({item,category,manual=false,raw}:{item:Item;category:string;manual?:boolean;raw?:string|null}){
  const d = manual ? null : item as Details;
  const original = d?.ingredient_text ?? raw;
  return <>
    <Picture item={item}/>
    <h2>{item.name}</h2>
    <p>{[item.brand,category,item.size_text].filter(Boolean).join(" · ")}<br/>Barcode {item.barcode || "unavailable"}</p>
    {d?.description && <p>{d.description}</p>}
    {d?.materials && <p>Materials — {d.materials}</p>}
    {d?.manufacturer_instructions && <p>Manufacturer instructions — {d.manufacturer_instructions}</p>}
    {manual ? <p>Private manual entry. Ingredient identities have not been verified.</p> :
      <><p>{d?.verification_status==="source_checked"?"Source record checked":d?.verification_status==="manufacturer_verified"?"Manufacturer verified":"Pending verification"} · {d?.markets.map(m=>m.replace(/^en:/,"").replaceAll("-"," ").replace(/\b\w/g,c=>c.toUpperCase())).join(", ") || "Market unknown"}</p>
      {d?.evidence?.note&&<p>{d.evidence.note} Label — {d.evidence.ingredients}. Barcode — {d.evidence.barcode}. Image — {d.evidence.imageStatus}</p>}
      {d?.product_source_records.map(s=><a className="block" key={s.source_url} target="_blank" rel="noreferrer" href={s.source_url}>{s.data_sources.name} · {s.retrieved_at.slice(0,10)}</a>)}
      <p>Community data can be incomplete or vary by market. Check your package for the current formulation.</p></>}
    <h3>Original ingredients</h3>
    <p className="whitespace-pre-wrap">{d?.ingredient_applicability==="not_applicable"?"Not applicable":original||"No label text supplied"}</p>
    {d && d.product_ingredients.length>0 && <details open><summary>Normalized ingredients</summary>
      <p>Functions are historical references from the EU 2006 inventory.</p>
      <p>In label order. EU glossary matches do not establish concentration or safety.</p>
      <ol className="list-decimal pl-6">{d.product_ingredients.map(({position,label_text,ingredients:i})=>
        <li key={position}>{label_text} — {i?.inci_name??"Unresolved"}
          {i?.cosmetic_functions.length ? " · "+i.cosmetic_functions.join(", "):""}
          {i?.pubchem_cid && <> · <a href={"https://pubchem.ncbi.nlm.nih.gov/compound/"+i.pubchem_cid} target="_blank" rel="noreferrer">PubChem {i.pubchem_cid}</a></>}
        </li>)}</ol></details>}
    {manual && original && <><h3>Parsed label · unverified</h3><ol className="list-decimal pl-6">{splitLabel(original).map((v,i)=><li key={i}>{v}</li>)}</ol></>}
  </>;
}

