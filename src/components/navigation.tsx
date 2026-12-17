"use client";
import {usePathname} from "next/navigation";
import {CircleUserRound,ShelvingUnit,CalendarDays} from "lucide-react";
import {CareLogo} from "./brand";
import {Logout} from "./auth-form";

export function AppNavigation(){
 const path=usePathname();
 return <header className="mast"><div><a className="home" href="/profile"><CareLogo/></a>
 <nav aria-label="Main">{([["profile","My Profile",CircleUserRound],["shelf","My Shelf",ShelvingUnit],["routine","My Routine",CalendarDays]] as const).map(([slug,label,Icon])=>
 <a key={slug} href={"/"+slug} aria-current={path==="/"+slug?"page":undefined}><Icon size={18}/>{label}</a>)}</nav>
 <Logout/></div></header>;
}
