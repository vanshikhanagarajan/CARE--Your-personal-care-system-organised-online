export const sections = {
  "Personal details": { full_name: "Full name", age: "Age range" },
  Skincare: { skinType: "Skin type", skinConcerns: "Skin concerns", skinGoals: "Skin goals", skinSensitivity: "Skin sensitivities" },
  Haircare: { hairType: "Hair type", scalp: "Scalp type", hairConcerns: "Hair concerns", hairGoals: "Hair goals", treatments: "Hair treatments" },
  "Body care": { bodyType: "Body skin type", bodyConcerns: "Body-care concerns", bodyGoals: "Body-care goals", bodySensitivity: "Body sensitivities" },
  "Oral care": { oralGoals: "Oral-care goals", oralConcerns: "Oral-care concerns" },
  "Personal hygiene": { hygiene: "Hygiene preferences", products: "Product preferences", materials: "Material preferences" },
  General: { allergies: "Known allergies", avoid: "Ingredients to avoid", fragrance: "Fragrance preferences", budget: "Budget (include currency)", other: "Other preferences" },
};

export const fields = Object.values(sections).flatMap(group => Object.keys(group));
export const isList = (key: string) => key === "allergies" || key === "avoid";
export const maxLength = (key: string) => key === "full_name" ? 150 : isList(key) ? 4000 : 500;

export function parseProfile(form: FormData) {
  const values: Record<string, string> = {};
  for (const key of fields) {
    const value = form.get(key);
    if (typeof value !== "string" || value.length > maxLength(key)) return null;
    values[key] = value.trim();
  }
  const { full_name, allergies, avoid, ...preferences } = values;
  const lines = (text: string) => Array.from(new Set(text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)));
  const lists = { p_allergies: lines(allergies), p_avoid: lines(avoid) };
  if (!full_name || [...lists.p_allergies, ...lists.p_avoid].some(s => s.length > 200)) return null;
  return { p_name: full_name, p_preferences: preferences, ...lists };
}
