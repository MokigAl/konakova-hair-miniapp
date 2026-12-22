import React from "react";

const FILTERS = [
  ["active", "Активные"],
  ["history", "История"],
  ["all", "Все"],
];

export default function RequestFilterTabs({ value, onChange, counts, total }) {
  return (
    <div className="client-request-filters" role="group" aria-label="Фильтр заявок">
      {FILTERS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={value === id ? "selected" : ""}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {label}
          <span>{id === "all" ? total : counts[id]}</span>
        </button>
      ))}
    </div>
  );
}
