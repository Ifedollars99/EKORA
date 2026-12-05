import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Select } from './Field';

export default function MultiSelect({ options, value = [], onChange, placeholder = 'Add an option', emptyLabel = 'No options selected' }) {
  const [pending, setPending] = useState('');
  const selected = Array.isArray(value) ? value : [];
  const available = options.filter((option) => !selected.includes(option.value));

  const add = (optionValue) => {
    if (!optionValue) return;
    onChange?.([...selected, optionValue]);
    setPending('');
  };

  return (
    <div>
      <div className="relative">
        <Select
          value={pending}
          onChange={(event) => add(event.target.value)}
          aria-label={placeholder}
          className="pl-10"
        >
          <option value="">{placeholder}</option>
          {available.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Plus size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {selected.length ? (
          selected.map((item) => {
            const option = options.find((entry) => entry.value === item);
            return (
              <span key={item} className="chip bg-royal-50 text-royal-700">
                {option?.label || item}
                <button
                  type="button"
                  onClick={() => onChange?.(selected.filter((entry) => entry !== item))}
                  className="rounded-full p-0.5 hover:bg-royal-100"
                  aria-label={`Remove ${option?.label || item}`}
                >
                  <X size={11} />
                </button>
              </span>
            );
          })
        ) : (
          <p className="text-[11px] text-ink/35">{emptyLabel}</p>
        )}
      </div>
    </div>
  );
}
