import { AuthForm } from "@/components/auth-form";
import {OpeningExperience} from "@/components/brand";
import {serverClient} from "@/server/session";
import {configured} from "@/lib/config";

export default async function Login({ searchParams }: { searchParams: Promise<Record<string,string>> }) {
  const query = await searchParams;
  const signed=configured&&!!(await (await serverClient()).auth.getClaims()).data?.claims.sub;
  return <OpeningExperience signed={signed&&!query.invalid&&!query.expired} skip={!!(query.invalid||query.expired||query.signup)}>
    <AuthForm initial={query.signup ? "Register" : "Login"} notice={
      query.invalid ? "This email link is invalid or expired. Request a new link in this browser." :
      query.expired ? "Your session ended. Please log in again." : ""
    } />
  </OpeningExperience>;
}
