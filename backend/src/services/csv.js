/** Minimal CSV line parser: commas, double-quoted fields, "" as an escaped quote. */
export function parseCsvLine(line) {
  const out = []; let sb = ''; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') { if (line[i + 1] === '"') { sb += '"'; i++; } else quoted = false; }
      else sb += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(sb); sb = ''; }
    else sb += ch;
  }
  out.push(sb);
  return out;
}

/**
 * Validates the lines of a CSV with columns isbn,title,price.
 * `existingIsbns` is a Set of ISBNs the admin already has in the database.
 */
export function validateBooks(lines, existingIsbns = new Set(), maxRows = 1000) {
  if (!lines.length) throw Object.assign(new Error('الملف لا يحتوي بيانات'), { status: 400 });
  const header = parseCsvLine(lines[0]).map((h) => h.replace('\uFEFF', '').trim().toLowerCase());
  const [iIsbn, iTitle, iPrice] = ['isbn', 'title', 'price'].map((h) => header.indexOf(h));
  if (iIsbn < 0 || iTitle < 0 || iPrice < 0) throw Object.assign(new Error('الأعمدة المطلوبة: isbn,title,price'), { status: 400 });
  if (lines.length - 1 > maxRows) throw Object.assign(new Error(`الحد الأقصى ${maxRows} سجل`), { status: 400 });

  const valid = [], errors = [], seen = new Set();
  let total = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    total++;
    const line = i + 1, c = parseCsvLine(lines[i]);
    const isbn = (c[iIsbn] ?? '').replace(/[\s-]/g, '');
    const title = (c[iTitle] ?? '').trim();
    const priceTxt = (c[iPrice] ?? '').trim();
    const price = Number(priceTxt);
    if (!/^(\d{9}[\dXx]|\d{13})$/.test(isbn)) { errors.push({ line, message: 'ISBN غير صالح' }); continue; }
    if (!title) { errors.push({ line, message: 'اسم الكتاب مطلوب' }); continue; }
    if (priceTxt === '' || !Number.isFinite(price) || price < 0) { errors.push({ line, message: 'السعر غير صالح' }); continue; }
    if (seen.has(isbn)) { errors.push({ line, message: 'ISBN مكرر داخل الملف' }); continue; }
    seen.add(isbn);
    if (existingIsbns.has(isbn)) { errors.push({ line, message: 'ISBN موجود مسبقاً في قاعدة البيانات' }); continue; }
    valid.push({ line, isbn, title, price });
  }
  return { totalRows: total, validRows: valid.length, failedRows: errors.length, valid, errors };
}
