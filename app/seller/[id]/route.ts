// The old store link /seller/<id>: a permanent (301) redirect to
// the store's readable link /store/<slug>, keeping the search, category and sort filters.
import { NextResponse, type NextRequest } from "next/server";
import { getSeller } from "../../../lib/catalog";
import { isPublicId, sellerHref } from "../../../lib/catalog-model";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isPublicId(id)) return new NextResponse("Not found", { status: 404 });
  const seller = await getSeller(id);
  if (seller.error) return new NextResponse("Store temporarily unavailable", { status: 503, headers: { "Retry-After": "60" } });
  if (!seller.data?.store_slug) return new NextResponse("Not found", { status: 404 });
  const target = new URL(sellerHref(seller.data.id, seller.data.store_slug), request.nextUrl.origin);
  for (const key of ["search", "category", "family", "sub", "sort", "page", "ref"]) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  return NextResponse.redirect(target, 301);
}
