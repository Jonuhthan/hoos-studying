// text box that suggests matching options as you type (e.g. "astron" -> Astronomy Building)
// items: [{ key, label, search }]. picking one calls onPick(item); typing calls onText(text).
// newLabel: if set, shows an "add new" row when the text doesn't match anything yet
import { useState } from "react";

export default function Combobox({ items, text, onText, onPick, placeholder, disabled, className, maxLength, newLabel }) {
  const [open, setOpen] = useState(false);
  const query = text.trim().toLowerCase();

  // names that start with what was typed come first, then names that just contain it
  const matches = items
    .filter((i) => i.search.toLowerCase().includes(query))
    .sort((a, b) => Number(b.search.toLowerCase().startsWith(query)) - Number(a.search.toLowerCase().startsWith(query)))
    .slice(0, 8);
  const exact = items.some((i) => i.search.toLowerCase() === query);
  const showNew = newLabel && query && !exact;

  return (
    <div className="relative">
      <input value={text} disabled={disabled} placeholder={placeholder} maxLength={maxLength}
        onChange={(e) => { onText(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={className} />
      {open && !disabled && (matches.length > 0 || showNew) && (
        // onMouseDown (not onClick) so the pick lands before the input loses focus and closes the list
        <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-auto border border-gray-500 bg-white shadow">
          {matches.map((i) => (
            <li key={i.key} onMouseDown={() => { onPick(i); setOpen(false); }}
              className="cursor-pointer px-3 py-2 hover:bg-orange/10">{i.label}</li>
          ))}
          {showNew && (
            <li onMouseDown={() => setOpen(false)} className="cursor-pointer px-3 py-2 italic text-orange hover:bg-orange/10">
              {newLabel(text.trim())}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
