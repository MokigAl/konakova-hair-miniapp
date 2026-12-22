import React from "react";

const SECTIONS = [
  ["requests", "Заявки", "Новые обращения"],
  ["bookings", "Записи", "Клиенты и время"],
  ["calendar", "Календарь", "Свободные даты"],
  ["analytics", "Статистика", "Клиенты и активность"],
  ["finance", "Финансы", "Выручка и поступления"],
  ["broadcasts", "Рассылка", "Сообщения клиентам"],
  ["services", "Услуги", "Прайс и фото"],
  ["stories", "Сторис", "Фото и видео"],
  ["loyalty", "Карты", "Клиенты и уровни"],
  ["reviews", "Рейтинг", "Оценки клиентов"],
];

export default function AdminNavigation({ activeTab, onSelect }) {
  return (
    <nav className="admin-tabs" aria-label="Разделы панели мастера">
      {SECTIONS.map(([id, label, description]) => (
        <button
          type="button"
          key={id}
          className={activeTab === id ? "chosen" : ""}
          aria-pressed={activeTab === id}
          onClick={() => onSelect(id)}
        >
          <span className="admin-tab-copy">
            <b>{label}</b>
            <small>{description}</small>
          </span>
          <span className="admin-tab-arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M6 18 18 6M7 6h11v11" />
            </svg>
          </span>
        </button>
      ))}
    </nav>
  );
}
