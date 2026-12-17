"use client";
export default function RoutineError({reset}:{reset:()=>void}){
 return <div role="alert">Your plan could not load. <button onClick={reset}>Try again</button></div>;
}
