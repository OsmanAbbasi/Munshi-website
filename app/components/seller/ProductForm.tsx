"use client";
import { useActionState } from "react";
import PhotoPicker from "./PhotoPicker";
import { saveProduct, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";
import type { Product } from "../../../lib/seller/api";

type Props = { product?: Product; categories: readonly string[]; maxImages: number; readOnly?: boolean };

export default function ProductForm({ product, categories, maxImages, readOnly = false }: Props) {
  const [state, act, working] = useActionState<FormState, FormData>(saveProduct, {});
  const value = (key: keyof Product) => (product?.[key] as string | null | undefined) ?? "";
  const text = (name: keyof typeof T.fields, props: { required?: boolean; inputMode?: "numeric" | "decimal"; maxLength?: number } = {}) => (
    <label>
      {T.fields[name]}
      <input className="input" name={name} defaultValue={value(name as keyof Product)} disabled={readOnly} {...props} />
    </label>
  );
  return (
    <form action={act} className="account-form dashboard-form">
      {product ? <input type="hidden" name="product_id" value={product.id} /> : null}
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="notice" role="status">{T.products.saved}</p> : null}
      {text("product_name", { required: true, maxLength: 300 })}
      <div className="field-row">
        {text("retail_price", { required: true, inputMode: "decimal", maxLength: 32 })}
        {text("quantity", { required: true, inputMode: "numeric", maxLength: 16 })}
      </div>
      <label>
        {T.fields.category}
        <select className="input" name="category" defaultValue={value("category") || "Other"} disabled={readOnly}>
          {categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label>
        {T.fields.description}
        <textarea className="input" name="description" rows={6} maxLength={3000} required defaultValue={value("description")} disabled={readOnly} />
      </label>
      <div className="field-row">
        {text("brand", { maxLength: 300 })}
        {text("color", { maxLength: 300 })}
      </div>
      <div className="field-row">
        {text("condition", { maxLength: 300 })}
        {text("wholesale_price", { inputMode: "decimal", maxLength: 32 })}
      </div>
      <fieldset disabled={readOnly}>
        <legend>{T.fields.photos}</legend>
        <PhotoPicker name="images" kind="product" initial={product?.image_urls || []} max={maxImages} />
      </fieldset>
      {readOnly ? null : product ? (
        <button className="btn btn-primary" disabled={working}>{T.products.save}</button>
      ) : (
        <div className="button-row">
          <button className="btn btn-primary" name="publish" value="yes" disabled={working}>{T.products.publish}</button>
          <button className="btn btn-outline" name="publish" value="no" disabled={working}>{T.products.saveDraft}</button>
        </div>
      )}
    </form>
  );
}
