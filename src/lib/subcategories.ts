// Additional catalogue classifications where the parent is the finest
// available database category. Manual entries use the database taxonomy.
export const refinements = [
  {barcode:"0726684500062",slug:"toner",name:"Toner",parent_slug:"skincare"},
  {barcode:"8906007750349",slug:"tooth-powder",name:"Tooth powder",parent_slug:"oral-care"}
];

export function classify(code:string|null,slug:string|null) {
  return refinements.find(r=>r.barcode===code && r.parent_slug===slug)?.slug ?? slug;
}
