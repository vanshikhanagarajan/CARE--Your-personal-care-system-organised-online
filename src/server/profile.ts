"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "./session";
import { parseProfile } from "@/lib/profile";

export async function saveProfile(_: string, form: FormData) {
  const { client } = await requireAccount();
  const input = parseProfile(form);
  if (!input) return "Enter your full name and check the field lengths. Limit each exclusion to 200 characters.";
  const { error } = await client.rpc("save_profile", input);
  if (error) return "Could not save your profile. Check your connection and database setup, then retry.";
  revalidatePath("/profile");
  return "Profile saved.";
}
