import { useEffect, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import Drawer from '../ui/Drawer';
import Button from '../ui/Button';
import { Select } from '../ui/Field';
import { ChipSelect } from '../ui/Chips';
import {
  EDUCATION_LEVELS,
  EMPTY_DISCOVERY_FILTERS,
  GENDERS,
  INTENTIONS,
  INTERESTS,
  NIGERIAN_STATES,
  RELIGIONS,
  STATE_NAMES,
} from '../../constants';

const ages = Array.from({ length: 83 }, (_, index) => 18 + index);

export function activeFilterCount(filters = {}) {
  return Object.entries(filters).filter(([, value]) => {
    if (Array.isArray(value)) return value.length > 0;
    return value !== '' && value !== null && value !== undefined;
  }).length;
}

export default function DiscoveryFilters({ open, onClose, filters, onApply }) {
  const [draft, setDraft] = useState({ ...EMPTY_DISCOVERY_FILTERS });

  useEffect(() => {
    if (!open) return;
    setDraft({ ...EMPTY_DISCOVERY_FILTERS, ...(filters || {}) });
  }, [open, filters]);

  const update = (key, value) => {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === 'state') next.city = '';
      return next;
    });
  };

  const cities = draft.state ? NIGERIAN_STATES[draft.state] || [] : [];

  const apply = () => {
    const cleaned = {};
    Object.entries(draft).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        if (value.length) cleaned[key] = value;
      } else if (value !== '' && value !== null && value !== undefined) {
        cleaned[key] = key === 'ageMin' || key === 'ageMax' ? Number(value) : value;
      }
    });
    onApply?.(cleaned);
    onClose?.();
  };

  const reset = () => setDraft({ ...EMPTY_DISCOVERY_FILTERS });

  const count = activeFilterCount(draft);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Refine your discovery"
      description="Leave anything blank to use the preferences saved on your profile."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" icon={RotateCcw} onClick={reset} className="sm:flex-1">
            Reset filters
          </Button>
          <Button icon={SlidersHorizontal} onClick={apply} className="sm:flex-[1.4]">
            Show {count ? `${count} filter${count === 1 ? '' : 's'}` : 'everyone'}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 px-5 py-5">
        <section>
          <p className="eyebrow mb-3">Age range</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Youngest</span>
              <Select value={draft.ageMin} onChange={(event) => update('ageMin', event.target.value)}>
                <option value="">Any age</option>
                {ages.map((age) => (
                  <option key={age} value={age}>
                    {age}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Oldest</span>
              <Select value={draft.ageMax} onChange={(event) => update('ageMax', event.target.value)}>
                <option value="">Any age</option>
                {ages.map((age) => (
                  <option key={age} value={age}>
                    {age}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </section>

        <section className="border-t border-ink/[0.06] pt-5">
          <p className="eyebrow mb-3">Location</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">State</span>
              <Select value={draft.state} onChange={(event) => update('state', event.target.value)}>
                <option value="">All states</option>
                {STATE_NAMES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">City</span>
              <Select
                value={draft.city}
                onChange={(event) => update('city', event.target.value)}
                disabled={!draft.state}
              >
                <option value="">All cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </section>

        <section className="border-t border-ink/[0.06] pt-5">
          <p className="eyebrow mb-3">About them</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Gender</span>
              <Select value={draft.gender} onChange={(event) => update('gender', event.target.value)}>
                <option value="">Everyone</option>
                {GENDERS.map((gender) => (
                  <option key={gender.value} value={gender.value}>
                    {gender.label}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Religion</span>
              <Select value={draft.religion} onChange={(event) => update('religion', event.target.value)}>
                <option value="">Any faith</option>
                {RELIGIONS.map((religion) => (
                  <option key={religion.value} value={religion.value}>
                    {religion.label}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Education</span>
              <Select value={draft.education} onChange={(event) => update('education', event.target.value)}>
                <option value="">Any level</option>
                {EDUCATION_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-ink/50">Looking for</span>
              <Select value={draft.intention} onChange={(event) => update('intention', event.target.value)}>
                <option value="">Any intention</option>
                {INTENTIONS.map((intention) => (
                  <option key={intention.value} value={intention.value}>
                    {intention.label}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </section>

        <section className="border-t border-ink/[0.06] pt-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="eyebrow">Shared interests</p>
            <span className="text-[10px] font-semibold text-ink/35">Choose up to 6</span>
          </div>
          <ChipSelect
            multiple
            max={6}
            size="sm"
            options={INTERESTS.map((interest) => ({ value: interest, label: interest }))}
            value={draft.interests}
            onChange={(value) => update('interests', value)}
          />
        </section>
      </div>
    </Drawer>
  );
}
