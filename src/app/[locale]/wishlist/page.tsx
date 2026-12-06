import { WishlistClient } from "@/components/tools/wishlist-client";
import { getVisibleTools } from "@/lib/tools/visibility";

export default async function WishlistPage() {
  const tools = await getVisibleTools();

  return <WishlistClient tools={tools} />;
}
