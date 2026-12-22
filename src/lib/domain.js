export const statusNames = Object.freeze({
  new: "НОВАЯ",
  reviewing: "В РАБОТЕ",
  accepted: "ПРИНЯТА",
  rejected: "ОТКЛОНЕНА",
  completed: "ЗАВЕРШЕНА",
  cancelled: "ОТМЕНЕНА",
});

export const confirmationNames = Object.freeze({
  not_sent: "Не отправлено",
  pending: "Ожидает ответа",
  confirmed: "Подтверждена",
  declined: "Не подтверждена",
});

export const formatMoney = (value) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export const dateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const moscowDateKey = (date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

export const moscowToday = () => new Date(moscowDateKey(new Date()) + "T12:00:00");

export const monthLabel = (date) =>
  date.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });

export function groupStories(stories = []) {
  const groups = [];
  const folders = new Map();

  for (const story of stories) {
    if (!story.folder) {
      groups.push({ type: "story", story });
      continue;
    }

    let folder = folders.get(story.folder);
    if (!folder) {
      folder = { type: "folder", name: story.folder, items: [] };
      folders.set(story.folder, folder);
      groups.push(folder);
    }
    folder.items.push(story);
  }

  for (const group of groups) {
    if (group.type === "folder") {
      group.items.sort((a, b) => {
        const first = Date.parse(a.created_at || "") || 0;
        const second = Date.parse(b.created_at || "") || 0;
        return first - second;
      });
    }
  }

  return groups;
}
