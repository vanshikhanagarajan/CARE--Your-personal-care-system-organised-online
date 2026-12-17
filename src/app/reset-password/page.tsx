import {OpeningExperience} from "@/components/brand";
import { AuthForm } from "@/components/auth-form";
import { requireAccount } from "@/server/session";

export default async function ResetPassword() {
  await requireAccount();
  return <OpeningExperience skip><AuthForm initial="Change password" /></OpeningExperience>;
}
