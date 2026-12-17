"use client";

import { ScanBarcode,Plus,Search } from "lucide-react";
import { useCallback, useRef, useState, useTransition } from "react";
import { ownedItem, type Category, type Details, type Item, type Owned } from "@/lib/shelf";
import { changeShelf,type ShelfChange } from "@/server/shelf";
import { Scanner } from "./scanner";
import { Picture,ProductInfo } from "./product-info";

type Panel = {kind:"detail";item:Details}|{kind:"manual";code?:string;row?:Owned}|
  {kind:"private"|"edit"|"remove";row:Owned}|{kind:"demo"};
type Props = {owned:Owned[];catalogue:Item[];categories:Category[];development:boolean};

export function ShelfView({owned,catalogue,categories,development}:Props){
  const [browse,setBrowse]=useState(false);
  const [query,setQuery]=useState("");
  const [barcode,setBarcode]=useState("");
  const [category,setCategory]=useState("");
  const [sub,setSub]=useState("");
  const [extra,setExtra]=useState<Item[]|null>(null);
  const [camera,setCamera]=useState(false);
  const [panel,setPanel]=useState<Panel|null>(null);
  const [notice,say]=useState("");
  const [error,fail]=useState("");
  const [loading,setLoading]=useState(false);
  const [pending,start]=useTransition();
  const dialog=useRef<HTMLDialogElement>(null);
  const busy=loading||pending;
  const show=useCallback((value:Panel)=>{
    fail("");setCamera(false);setPanel(value);dialog.current?.showModal();
    dialog.current?.scrollTo(0,0);
  },[]);
  function close(){dialog.current?.close();setPanel(null);fail("");}
  function reset(next:boolean){
    setBrowse(next);setCategory("");setSub("");setExtra(null);setQuery("");setCamera(false);say("");fail("");
  }
  function change(input:ShelfChange){
    fail("");say("");
    start(async()=>{
      try{
        const result=await changeShelf(input);
        if(result.error) return fail(result.error);
        close();reset(false);say(result.message??"Saved.");
      }catch{fail("Could not save. Check your connection and retry.");}
    });
  }
  const lookup=useCallback(async (path:string,code?:string)=>{
    setCamera(false);say("");fail("");setLoading(true);
    if(code)setBarcode(code);
    try{
      const res=await fetch("/api/catalogue/"+path);
      if(code && (res.status===404||res.status===422)){
        show({kind:"manual",code});fail("No complete product found. Check the barcode or add a private entry.");return;
      }
      if(!res.ok){fail(res.status===401?"Please sign in again.":res.status===400?"Check your search or barcode.":"Lookup unavailable. Retry later or add manually.");return;}
      const {data}=await res.json();
      if(data.items){
        setBrowse(true);setExtra(data.items);setCategory("");setSub("");
        say(data.items.length+" catalogue results");
      } else show({kind:"detail",item:data});
    }catch{fail("Could not connect. You can still add manually.");}
    finally{setLoading(false);}
  },[show]);
  const scanned=useCallback((code:string)=>{void lookup("barcode/"+code,code)},[lookup]);
  const taxonomy=categories;
  const cat=(slug:string|null)=>taxonomy.find(c=>c.slug===slug);
  const title=(slug:string|null)=>{
    const c=cat(slug);
    return [cat(c?.parent_slug??null)?.name,c?.name].filter(Boolean).join(" / ")||"Unclassified";
  };
  const onShelf=(item:Item)=>owned.find(r=>r.product_id===item.id||r.id===item.id||!!item.barcode&&r.custom_barcode===item.barcode);
  const items=(browse?extra??catalogue:owned.map(ownedItem)).filter(p=>{
    const slug=p.category_slug;
    return (!category||slug===category||cat(slug)?.parent_slug===category)&&(!sub||slug===sub)
      && ((browse&&extra)||query.trim().toLowerCase().split(/\s+/).every(q=>
        [p.name,p.brand,p.barcode].join(" ").toLowerCase().includes(q)));
  });
  function save(form:FormData){
    if(!panel) return;
    const get=(key:string)=>String(form.get(key)??"");
    if(panel.kind==="edit") change({kind:"notes",id:panel.row.id,notes:get("notes")});
    if(panel.kind==="manual") change({kind:"manual",id:panel.row?.id,name:get("name"),barcode:get("barcode"),
      ingredients:get("ingredients"),category:get("category"),notes:get("notes")});
  }
  const status=<>{busy&&<p role="status">{pending?"Saving…":"Looking up product…"}</p>}
    {error&&<p role="alert">{error}</p>}</>;
  return <div className="shelf">
    <h1>My Shelf</h1>
    <fieldset disabled={busy}>
      <div className="collection-tools flex flex-wrap gap-2">
        <button aria-pressed={!browse} onClick={()=>reset(false)}>Owned ({owned.length})</button>
        <button aria-pressed={browse} onClick={()=>reset(true)}>Catalogue</button>
        <button onClick={()=>show({kind:"manual",code:barcode})}><Plus size={17}/>Add manually</button>
        {development&&<button onClick={()=>show({kind:"demo"})}>Load demo shelf</button>}
      </div>
      <div className="lookup"><form className="my-4 flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();scanned(barcode)}}>
        <label className="grow">Barcode<input id="barcode" value={barcode} required pattern="[0-9]{8,14}" inputMode="numeric" placeholder="8–14 digits" onChange={e=>setBarcode(e.target.value)}/></label>
        <button className="primary">Look up</button>
        {!camera && <button type="button" title="Scan barcode" aria-label="Scan barcode" onClick={()=>setCamera(true)}><ScanBarcode size={19}/><span>Scan barcode</span></button>}
      </form>
      {camera&&<Scanner onCode={scanned} close={()=>setCamera(false)}/>}
      <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void lookup("search?q="+encodeURIComponent(query.trim()))}}>
        <label className="grow">Name or brand<input value={query} required minLength={2} maxLength={90} onChange={e=>{setQuery(e.target.value);setExtra(null)}} placeholder="Filter by name or brand"/></label>
        <button title="Search catalogue" aria-label="Search catalogue"><Search size={18}/><span>Search catalogue</span></button>
      </form>
      </div>
      <div className="chips" aria-label="Filter products">
        {[{slug:"",name:"All categories"},...categories.filter(c=>!c.parent_slug)].map(c=>
         <button key={c.slug} aria-pressed={category===c.slug} onClick={()=>{setCategory(c.slug);setSub("")}}>{c.name}</button>)}
      </div>
      <div className="filters my-4 grid gap-3 sm:grid-cols-2">
        <label>Category<select value={category} onChange={e=>{setCategory(e.target.value);setSub("")}}>
          <option value="">All categories</option>{categories.filter(c=>!c.parent_slug).map(c=><option value={c.slug} key={c.slug}>{c.name}</option>)}</select></label>
        <label>Subcategory<select value={sub} onChange={e=>setSub(e.target.value)}>
          <option value="">All subcategories</option>{taxonomy.filter(c=>c.parent_slug&&(!category||c.parent_slug===category)).map(c=><option value={c.slug} key={c.slug}>{c.name}</option>)}</select></label>
      </div>
      {!panel&&status}
      {notice&&<p role="status">{notice}</p>}
      {!items.length&&<p>{!browse&&!owned.length?"Your shelf is empty. Browse the catalogue or add your first product manually.":"No matches. Try another search or clear the filters."}</p>}
      <div className="products">
        {items.map(item=>{
          const row=onShelf(item);
          return <article key={item.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-[#cbd8cc] bg-white/60 p-4">
            <Picture item={item}/><small>{title(item.category_slug)}</small>
            <span className="maker">{item.brand}</span><strong>{item.name}</strong><small>{item.size_text} {item.barcode}</small>
            {item.verification_status==="unreviewed"&&<small>Pending verification</small>}
            {row?.notes&&<span className="whitespace-pre-wrap">{row.notes}</span>}
            <button className="mt-auto" onClick={()=>row&&!row.product_id&&!browse?show({kind:"private",row}):lookup("products/"+item.id)}>Details</button>
            {row ? browse?<span>On your shelf</span>:<div className="flex gap-2">
              <button onClick={()=>show({kind:row.product_id?"edit":"manual",row})}>Edit</button>
              <button onClick={()=>show({kind:"remove",row})}>Remove</button></div>:
              <button className="primary" onClick={()=>change({kind:"add",product:item.id})}>Add to shelf</button>}
          </article>;
        })}
      </div>
    </fieldset>
    <p className="text-sm">Product data by <a href="https://world.openbeautyfacts.org/data">Open Beauty Facts contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a> · Images <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></p>
    <dialog aria-label="Product information and actions" ref={dialog} onCancel={e=>{if(pending)e.preventDefault();else close()}}>
      <button className="float-right" disabled={pending} onClick={close}>Close</button>
      <fieldset className="clear-both" disabled={pending}>
        {panel?.kind==="detail"&&<>
          <ProductInfo item={panel.item} category={title(panel.item.category_slug)}/>
          {onShelf(panel.item)?<p>Already on your shelf.</p>:<button className="primary" onClick={()=>change({kind:"add",product:panel.item.id})}>Confirm and add</button>}
        </>}
        {panel?.kind==="private"&&<ProductInfo manual item={ownedItem(panel.row)} category={title(panel.row.category_slug)} raw={panel.row.custom_ingredients}/>}
        {panel?.kind==="demo"&&<><h2>Load demo shelf</h2><p>Add the 30 selected products to this account only. Existing entries and notes will be kept.</p>
          <button className="primary" onClick={()=>change({kind:"demo"})}>Add all 30</button></>}
        {panel?.kind==="remove"&&<><h2>Remove {ownedItem(panel.row).name}?</h2><p>This removes the entry and its notes from your shelf.</p>
          <button onClick={()=>change({kind:"remove",id:panel.row.id})}>Confirm removal</button></>}
        {(panel?.kind==="manual"||panel?.kind==="edit")&&<form className="grid gap-4" onSubmit={e=>{e.preventDefault();save(new FormData(e.currentTarget))}}>
          <h2>{panel.row?"Edit shelf entry":"Add a private product"}</h2>
          {panel.kind==="manual"&&<>
            {panel.code&&panel.code===barcode&&<span>Check the barcode and enter the product details below.</span>}
            <label>Product name including brand<input name="name" required maxLength={160} defaultValue={panel.row?.custom_name??""}/></label>
            <label>Manual barcode<input name="barcode" pattern="[0-9]{8,14}" inputMode="numeric" defaultValue={panel.row?.custom_barcode??panel.code??""}/></label>
            <label>Product category<select name="category" defaultValue={panel.row?.category_slug??""}><option value="">Unclassified</option>
              {categories.map(c=><option key={c.slug} value={c.slug}>{title(c.slug)}</option>)}</select></label>
            <label>Ingredient label<textarea name="ingredients" maxLength={10000} defaultValue={panel.row?.custom_ingredients??""}/></label>
          </>}
          <label>Personal notes<textarea name="notes" maxLength={1000} defaultValue={panel.row?.notes??""}/></label>
          <button className="primary">Save entry</button>
        </form>}
      </fieldset>
      {panel&&status}
    </dialog>
  </div>;
}
