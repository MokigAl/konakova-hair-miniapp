export function selectVisibleRequests(requests = [], query = "", filter = "active") {
  const q = String(query || "").trim().toLowerCase();
  return requests.filter((request) => {
    const matchesQuery = !q || [request.name, request.phone, request.telegram_username, request.service, String(request.id)]
      .some((value) => String(value || "").toLowerCase().includes(q));
    const matchesFilter = filter === "all"
      || (filter === "active" ? ["new", "reviewing"].includes(request.status)
        : filter === "accepted" ? request.status === "accepted"
          : filter === "completed" ? request.status === "completed"
            : ["rejected", "cancelled"].includes(request.status));
    return matchesQuery && matchesFilter;
  });
}

export function selectActiveBookings(requests = [], query = "", filter = "active") {
  const q = String(query || "").trim().toLowerCase();
  return requests.filter((request) => request.status === "accepted").filter((request) => {
    const matchesQuery = !q || [request.name, request.phone, request.telegram_username, request.service, request.city, String(request.id)]
      .some((value) => String(value || "").toLowerCase().includes(q));
    const matchesFilter = filter === "all" || (filter === "accepted" ? !!request.scheduled_at : filter === "pending" ? !request.scheduled_at : true);
    return matchesQuery && matchesFilter;
  }).sort((a, b) => new Date(a.scheduled_at || a.preferred_date || a.created_at) - new Date(b.scheduled_at || b.preferred_date || b.created_at));
}

export function sortLoyaltyTiers(tiers = []) {
  return tiers.slice().sort((a, b) => Number(a.visits_required) - Number(b.visits_required));
}

export function getLoyaltyProgress(loyalty = {}, sortedTiers = []) {
  const visits = Number(loyalty.visits || 0);
  const clientRank = visits >= 10 ? "ПРЕМИУМ-КЛИЕНТ" : visits >= 6 ? "ОСОБЫЙ КЛИЕНТ" : visits >= 3 ? "ПОСТОЯННЫЙ КЛИЕНТ" : visits >= 1 ? "КЛИЕНТ" : "НОВЫЙ КЛИЕНТ";
  const cardLevelName = ({ NEW: "New", SILVER: "Silver", GOLDEN: "Golden", BLACK: "Black" })[String(loyalty.name || "NEW").trim().toUpperCase()] || "New";
  const currentLoyaltyTier = sortedTiers.filter((tier) => Number(tier.visits_required) <= visits).slice(-1)[0];
  const nextLoyaltyTier = sortedTiers.find((tier) => Number(tier.visits_required) > visits);
  const visitsToNext = nextLoyaltyTier ? Math.max(0, Number(nextLoyaltyTier.visits_required) - visits) : 0;
  const progressToNext = nextLoyaltyTier
    ? Math.min(100, Math.max(0, Math.round(((visits - Number(currentLoyaltyTier?.visits_required || 0)) / Math.max(1, Number(nextLoyaltyTier.visits_required) - Number(currentLoyaltyTier?.visits_required || 0))) * 100)))
    : 100;
  return { clientRank, cardLevelName, currentLoyaltyTier, nextLoyaltyTier, visitsToNext, progressToNext };
}
