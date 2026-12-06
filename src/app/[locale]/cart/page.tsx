import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";
import { getDictionary, resolveLocale } from "@/lib/i18n";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: getDictionary(resolveLocale((await params).locale)).shop.cart.title };
}

export default async function CartPage({ params }: { params: Params }) {
  const t = getDictionary(resolveLocale((await params).locale));
  return (
    <div className="shell min-h-[70svh] pb-24 pt-32 md:pt-40">
      <h1 className="display-lg mb-10">{t.shop.cart.title}</h1>
      <CartView />
    </div>
  );
}
