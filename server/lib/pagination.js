export async function fetchAllRows(queryFactory, pageSize = 1000, maxRows = 50000) {
  const safePageSize = Math.max(1, Math.floor(Number(pageSize) || 1000));
  const safeMaxRows = Math.max(1, Math.floor(Number(maxRows) || 50000));
  const rows = [];
  for (let offset = 0; offset < safeMaxRows; offset += safePageSize) {
    const { data, error } = await queryFactory().range(offset, offset + safePageSize - 1);
    if (error) return { data: null, error };
    const page = data || [];
    rows.push(...page);
    if (page.length < safePageSize) return { data: rows, error: null };
  }
  return {
    data: null,
    error: { message: "Превышен безопасный лимит выборки. Уточни период." },
  };
}
