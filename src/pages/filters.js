/**
 * Ընդհանուր զտման տրամաբանություն (COM-22)։ Ռիսկ. open՝ ռիսկային, առանց եզրակացության, changed՝ արդյունքը փոխվել է
 * եզրակացությունից հետո
 */
export function applyFilters(units, f, { text, year, risky, flagged, hasRule, concluded, changed }) {
  const q = f.q.trim().toLocaleLowerCase('hy');
  return units.filter((u) => {
    if (q && !text(u).toLocaleLowerCase('hy').includes(q)) return false;
    if (f.year && String(year(u)) !== String(f.year)) return false;
    if (f.risk === 'risky' && !risky(u)) return false;
    if (f.risk === 'open' && (!risky(u) || concluded(u))) return false;
    if (f.risk === 'changed' && !changed(u)) return false;
    if (f.risk === 'flagged' && !flagged(u)) return false;
    if (f.risk === 'clean' && flagged(u)) return false;
    // կանոններ (մի քանիսը). աշխատել է ընտրվածներից որևէ մեկը
    if (f.rule?.length && !f.rule.some((id) => hasRule(u, id))) return false;
    return true;
  });
}

export const firedIds = (results) => Object.values(results || {}).filter((r) => r.status === 'fired').map((r) => r.ruleId);

export function downloadCsv(filename, header, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  downloadText(filename, csv, 'text/csv;charset=utf-8');
}

/** Տեքստային ֆայլի ներբեռնում */
export function downloadText(filename, text, type = 'application/json;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
