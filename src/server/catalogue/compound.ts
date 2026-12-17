import { z } from "zod";
import { DataError, request } from "./http.ts";
const pug = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/";
const ids = z.object({ IdentifierList:z.object({CID:z.array(z.number().int().positive())}) });
const property = z.object({CID:z.number(), IUPACName:z.string().optional(), MolecularFormula:z.string().optional(),
  MolecularWeight:z.union([z.string(),z.number()]).optional(),InChI:z.string().optional(),InChIKey:z.string().optional()});

export async function compound(name:string) {
  if (/extract|mixture|fragrance|parfum|blend|copolymer|polymer|polysaccharide|essential oil|\/|\boil\b|\bpeg-|\bpoly/i.test(name))
    return {status:"unresolved_mixture"} as const;
  const response = await request(pug+"name/"+encodeURIComponent(name)+"/cids/JSON","pubchem");
  if (response === null) return {status:"unresolved"} as const;
  const found = ids.safeParse(response);
  if (!found.success) throw new DataError(502,"invalid_cid_response");
  const cids = found.data.IdentifierList.CID;
  if (cids.length !== 1) return {status:"ambiguous",cids} as const;
  const cid = cids[0], path = pug+"cid/"+cid;
  const [props,syn] = await Promise.all([
    request(path+"/property/IUPACName,MolecularFormula,MolecularWeight,InChI,InChIKey/JSON","pubchem"),
    request(path+"/synonyms/JSON","pubchem")
  ]);
  const details = z.object({PropertyTable:z.object({Properties:z.array(property)})}).safeParse(props);
  const aliases = z.object({InformationList:z.object({Information:z.array(z.object({CID:z.number(),Synonym:z.array(z.string())}))})}).safeParse(syn);
  const chemical = details.data?.PropertyTable.Properties.find(p=>p.CID===cid);
  if (!chemical) throw new DataError(502,"missing_compound");
  const synonyms = aliases.data?.InformationList.Information.find(p=>p.CID===cid)?.Synonym ?? [];
  return {status:"candidate",cid,chemical,synonyms,source:"PubChem",origin:"https://pubchem.ncbi.nlm.nih.gov",
    source_url:"https://pubchem.ncbi.nlm.nih.gov/compound/"+cid,retrieved_at:new Date().toISOString(),
    license:"PubChem contributor terms vary. Review before redistribution."} as const;
}
export function confirmedMatch(candidate: Awaited<ReturnType<typeof compound>>, name:string, cas:string|null) {
  if (candidate.status !== "candidate" || !cas || !/^\d{2,7}-\d\d-\d$/.test(cas)) return false;
  return candidate.synonyms.includes(cas) && candidate.synonyms.some(s=>s.toLowerCase()===name.toLowerCase()) &&
    !!candidate.chemical.InChIKey;
}
