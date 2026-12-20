"use client";
import { useActionState } from "react";
import ImageUpload from "../media/ImageUpload";
import { saveProfile, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";
import type { Profile } from "../../../lib/seller/api";

type Props = { profile: Profile; categories: readonly string[]; phone: string; readOnly: boolean };

export default function ProfileForm({ profile, categories, phone, readOnly }: Props) {
  const [state, act, working] = useActionState<FormState, FormData>(saveProfile, {});
  return (
    <form action={act} className="account-form dashboard-form">
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="notice" role="status">{T.profile.saved}</p> : null}
      <fieldset disabled={readOnly}>
        <label>
          {T.profile.storeName}
          <input className="input" name="store_name" defaultValue={profile.store_name} required minLength={2} maxLength={80} />
        </label>
        {/* The logo (the store picture) and an optional cover, saved with the profile. */}
        <div className="profile-brand">
          <ImageUpload purpose="store_logo" name="avatar_url" label="Store logo" initial={profile.avatar_url} disabled={readOnly}
            note="Square. Shown on your store page, store cards and next to your products. Without one, buyers see your initials." />
          <ImageUpload purpose="store_cover" name="cover_url" label="Store cover (optional)" initial={profile.cover_url} disabled={readOnly}
            note="A wide picture behind your store page header, under a dark overlay. Avoid text near the edges." />
        </div>
        <p className="muted">Save the profile to use new pictures; Remove takes a picture off when you save.</p>
        <div className="field-row">
          <label>
            {T.profile.city}
            <input className="input" name="city" defaultValue={profile.city} maxLength={80} autoComplete="address-level2" />
          </label>
          <label>
            {T.profile.category}
            <select className="input" name="primary_category" defaultValue={profile.primary_category}>
              <option value="">{T.profile.noCategory}</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
        </div>
        <label>
          {T.profile.pickup}
          <textarea className="input" name="pickup_address" rows={3} maxLength={500} defaultValue={profile.pickup_address} />
          <small>{T.profile.pickupHint}</small>
        </label>
      </fieldset>
      <div className="field-block">
        <span>{T.profile.number}</span>
        <p>{phone}</p>
        <small className="muted">{T.profile.numberHint}</small>
      </div>
      {readOnly ? null : <button className="btn btn-primary" disabled={working}>{T.profile.save}</button>}
    </form>
  );
}
