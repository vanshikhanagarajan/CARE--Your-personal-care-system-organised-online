import { ProfileForm } from "@/components/profile-form";
import { requireAccount } from "@/server/session";
import { fields } from "@/lib/profile";

export default async function Profile() {
  const { user, client } = await requireAccount();
  const { data, error } = await client.from("user_profiles")
    .select("full_name, preferences, user_exclusions(kind,label)")
    .eq("user_id", user.id).maybeSingle();
  if (error) return <p role="alert">Unable to load your profile. Check the database migrations and <a href="/profile">retry</a>.</p>;
  const values: Record<string,string> = {};
  for (const key of fields) {
    const value = data?.preferences?.[key];
    values[key] = typeof value === "string" ? value : "";
  }
  values.full_name = data?.full_name ?? "";
  for (const key of ["allergies","avoid"]) {
    values[key] = data?.user_exclusions.filter(row => row.kind === key).map(row => row.label).sort().join("\n") ?? "";
  }
  return <><h1>My Profile</h1><ProfileForm email={user.email ?? ""} initial={values} /></>;
}
