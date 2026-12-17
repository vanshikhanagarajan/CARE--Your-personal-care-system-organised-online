const clean = (s: string) => s.trim().replace(/\s+/g, " ");
export function splitLabel(raw: string) {
  const parts: string[] = [];
  let depth = 0, start = 0;
  for (let i=0; i<raw.length; i++) {
    const c = raw[i];
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth = Math.max(0,depth-1);
    else if (!depth && /[,;\n]/.test(c)) {
      // Preserve numerical locants, e.g. 1,2-hexanediol.
      if (c === "," && /\d/.test(raw[i-1]) && /^\d+(?:,\d+)*-/.test(raw.slice(i+1))) continue;
      parts.push(raw.slice(start,i)); start = i+1;
    }
  }
  return [...parts, raw.slice(start)].map(clean).filter(Boolean);
}

