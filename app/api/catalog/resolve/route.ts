import { getProductsByIds } from "../../../../lib/catalog";
import { isPublicId } from "../../../../lib/catalog-model";
import { linePrices } from "../../../../lib/sales";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (
      !Array.isArray(body.ids) ||
      body.ids.length > 100 ||
      body.ids.some((id: unknown) => typeof id !== "string" || !isPublicId(id))
    ) {
      return Response.json(
        { error: "Send up to 100 valid product IDs." },
        { status: 400 },
      );
    }
    const result = await getProductsByIds([...new Set<string>(body.ids)]);
    // Each cart line's price for its quantity, from the database's price function (bulk offers apply
    // from their minimum). Only for products found active.
    const quantities = body.quantities && typeof body.quantities === "object" ? (body.quantities as Record<string, unknown>) : {};
    const lines = result.data
      .map((p) => ({ product_id: p.id, quantity: Number(quantities[p.id]) }))
      .filter((l) => Number.isInteger(l.quantity) && l.quantity >= 1 && l.quantity <= 100);
    const prices = lines.length ? await linePrices(lines, result.data) : {};
    return Response.json({ ...result, prices }, {
      status: result.error ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Could not refresh saved products. Please retry." },
      { status: 400 },
    );
  }
}
