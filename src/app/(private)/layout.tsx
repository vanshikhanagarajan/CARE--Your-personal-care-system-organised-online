import {requireAccount} from "@/server/session";
import {AppNavigation} from "@/components/navigation";
export default async function PrivateLayout({children}:{children:React.ReactNode}){
 await requireAccount();
 return <><AppNavigation/><main className="account">{children}</main></>;
}
