"use client";
import { useEffect, useRef, useState } from "react";

export function Scanner({onCode,close}:{onCode:(code:string)=>void;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const video = useRef<HTMLVideoElement>(null);
  const [status,setStatus] = useState("Allow camera access, then hold the barcode steady.");
  useEffect(()=>{
    let stopped=false;
    let stream:MediaStream|undefined;
    let controls:{stop:()=>void}|undefined;
    const release=()=>{
      stopped=true;
      controls?.stop();
      stream?.getTracks().forEach(track=>track.stop());
    };
    async function open(){
      try{
        if(!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable");
        const [{BrowserMultiFormatReader},{BarcodeFormat,DecodeHintType}]=await Promise.all([
          import("@zxing/browser"),import("@zxing/library")]);
        if(stopped) return;
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
        if(stopped || !video.current) return release();
        // UPC-A is encoded as EAN-13 with a leading zero. Keep it instead
        // of letting MultiFormatUPCEANReader silently strip that digit.
        const formats=[BarcodeFormat.EAN_13,BarcodeFormat.EAN_8,BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,BarcodeFormat.ITF,BarcodeFormat.CODE_39];
        const reader=new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS,formats]]));
        controls=await reader.decodeFromStream(stream,video.current,(result)=>{
          const text=result?.getText();
          if(stopped || !text || !/^\d{8,14}$/.test(text)) return;
          release();
          onCode(text);
        });
        if(stopped) controls.stop();
      }catch(e){
        if(stopped) return;
        release();
        setStatus(e instanceof DOMException && e.name==="NotAllowedError"
          ?"Camera permission denied. Type the barcode instead."
          :"Camera unavailable. Use HTTPS or localhost, or type the barcode instead.");
      }
    }
    void open();
    window.addEventListener("pagehide",release);
    return ()=>{window.removeEventListener("pagehide",release);release();};
  },[onCode]);
  return <dialog ref={dialog} className="scanner" aria-label="Barcode scanner" onCancel={close}><h2>Scan barcode</h2><p role="status">{status}</p><div className="preview"><video ref={video} autoPlay muted playsInline className="max-h-64"/></div>
    <button type="button" onClick={close}>Close camera</button><button type="button" onClick={()=>{close();requestAnimationFrame(()=>document.getElementById("barcode")?.focus())}}>Enter manually</button></dialog>;
}
