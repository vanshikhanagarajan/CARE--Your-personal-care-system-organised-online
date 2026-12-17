"use client";

import { useActionState, useState } from "react";
import { sections, maxLength, isList } from "@/lib/profile";
import { saveProfile } from "@/server/profile";

export function ProfileForm({ email, initial }: { email: string; initial: Record<string,string> }) {
  const [values, setValues] = useState(initial);
  const [message, submit, pending] = useActionState(saveProfile, "");
  const [dirty, setDirty] = useState(false);
  return <form className="assessment" action={submit} onSubmit={() => setDirty(false)}>
    <p>Only your full name is required. Describe concerns in your own words.</p>
    {Object.entries({...sections,General:{allergies:sections.General.allergies,avoid:sections.General.avoid},Preferences:{fragrance:sections.General.fragrance,budget:sections.General.budget,other:sections.General.other}}).map(([title, group],index) => (
      <fieldset key={title} disabled={pending} className="grid gap-4 md:grid-cols-2">
        <legend><span>0{index+1}</span>{title==="General"?"Allergies & exclusions":title==="Haircare"?"Hair & scalp care":title}</legend>
        {title === "Personal details" && <label>Account email<input value={email} readOnly /></label>}
        {Object.entries(group).map(([key, label]) => {
          const props = {
            name: key, value: values[key], maxLength: maxLength(key),
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              setDirty(true);
              setValues({ ...values, [key]: e.target.value });
            },
          };
          return <label key={key}>{label}
            {isList(key) ? <textarea {...props} rows={4} placeholder="One per line, up to 200 characters each" /> :
              <input {...props} required={key === "full_name"} />}
          </label>;
        })}
      </fieldset>
    ))}
    <div className="save-bar"><button disabled={pending} className="primary">{pending ? "Saving…" : "Save profile"}</button>
    <p role="status">{dirty ? "Unsaved changes" : pending ? "" : message}</p></div>
  </form>;
}
