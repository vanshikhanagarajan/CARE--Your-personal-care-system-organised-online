import { requireAccount } from "@/server/session";
import { itemFields, type Owned } from "@/lib/shelf";
import { ShelfView } from "@/components/shelf-view";

export default async function Shelf() {
  const {user,client} = await requireAccount();
  const [owned,items,categories] = await Promise.all([
    client.from("user_products").select(`id,product_id,custom_name,custom_barcode,custom_ingredients,category_slug,notes,products(${itemFields})`)
      .eq("user_id",user.id).order("created_at",{ascending:false}),
    client.from("products").select(itemFields).not("seed_position","is",null).order("seed_position"),
    client.from("categories").select("name,slug,parent_slug").order("name")
  ]);
  if(!owned.data || !items.data || !categories.data)
    return <p role="alert">Your shelf could not load. <a href="/shelf">Try again</a></p>;
  return <ShelfView owned={owned.data as unknown as Owned[]} catalogue={items.data}
    categories={categories.data} development={process.env.NODE_ENV==="development"}/>;
}
