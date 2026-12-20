"use client";
// A 1-5 star choice: real radio buttons (keyboard and screen readers work), shown as stars.
export default function StarInput({ name, value, onChange, label }: { name: string; value: number; onChange: (n: number) => void; label: string }) {
  return (
    <fieldset className="star-input">
      <legend>{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? "on" : undefined}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
          <span aria-hidden="true">★</span>
          <span className="visually-hidden">{n} {n === 1 ? "star" : "stars"}</span>
        </label>
      ))}
    </fieldset>
  );
}
