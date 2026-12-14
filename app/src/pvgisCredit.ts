/** Official PVGIS credit, with the database and year span appended when they are known. */
export function pvgisAttribution(base: string, database: string, years: string): string {
  const stem = base.trim().replace(/\.+$/, '');
  const extra = [database.trim(), years.trim()].filter((part) => part !== '');
  return extra.length === 0 ? `${stem}.` : `${stem}. ${extra.join(', ')}.`;
}
