export type Category = {slug:string;name:string;parent_slug:string|null};
export type Item = {
  verification_status?:string;
  evidence?:{note?:string;ingredients?:string;imageStatus?:string;barcode?:string};
  id:string; name:string; brand:string|null; barcode:string|null; image_url:string|null;
  size_text:string|null; category_slug:string|null;
};
export type Owned = {
  id:string;product_id:string|null;custom_name:string|null;custom_barcode:string|null;
  custom_ingredients:string|null;category_slug:string|null;notes:string|null;products:Item|null;
};
export type Details = Item & {
  ingredient_text:string|null; markets:string[]; description:string|null; manufacturer_instructions:string|null;
  materials:string|null; ingredient_applicability:string;verification_status:string;
  product_source_records:{source_url:string;retrieved_at:string;data_sources:{name:string}}[];
  product_ingredients:{position:number;label_text:string;ingredients:{inci_name:string;cosmetic_functions:string[];pubchem_cid:number|null}|null}[];
};
export const itemFields = "id,name,brand,barcode,image_url,size_text,category_slug,verification_status,evidence";
export function ownedItem(row:Owned):Item {
  return row.products ?? {id:row.id,name:row.custom_name??"",brand:null,barcode:row.custom_barcode,
    image_url:null,size_text:null,category_slug:row.category_slug};
}
