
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
  if (quoted) throw new Error('علامة اقتباس غير مغلقة');
  out.push(sb);
  return out;
}

const bookKey = (title, doctor) => JSON.stringify([title.trim().toLowerCase(), doctor.trim().toLowerCase()]);
export function validateBooks(lines, existing = [], maxRows = 1000) {
  const records = lines.map((line, i) => ({ line: i + 1, text: line.trim() })).filter(r => r.text);
  if (!records.length || records[0].text.length > 4096) throw new Error('ملف CSV فارغ أو السطر الأول طويل جداً');
  const header = parseCsvLine(records[0].text).map(s => s.trim().toLowerCase());
  const titleIndex = header.findIndex(h => ['title','اسم الكتاب'].includes(h));
  const doctorIndex = header.findIndex(h => ['doctor','doctorname','doctor_name','اسم الدكتور'].includes(h));
  const isbnIndex = header.indexOf('isbn');
  const hasHeader = titleIndex >= 0 || doctorIndex >= 0 || isbnIndex >= 0;
  if (hasHeader) {
    if (titleIndex < 0 || doctorIndex < 0 || header.length !== (isbnIndex < 0 ? 2 : 3)) {
      throw new Error('الأعمدة المطلوبة title,doctorName وisbn اختياري');
    }
    records.shift();
  }
  if (!records.length || records.length > maxRows) throw new Error('عدد الصفوف المطلوب من 1 إلى ' + maxRows);
  const names = new Set(existing.map(b => bookKey(b.title, b.doctor_name ?? '')));
  const isbns = new Set(existing.map(b => b.isbn).filter(Boolean));
  const valid = [], errors = [];
  for (const { line, text } of records) {
    try {
      if (text.length > 4096) throw new Error('سطر طويل جداً');
      const cells = parseCsvLine(text).map(s => s.trim());
      if (hasHeader ? cells.length !== header.length : ![2,3].includes(cells.length)) throw new Error('عدد الأعمدة غير صحيح');
      const title = cells[hasHeader ? titleIndex : 0];
      const doctorName = cells[hasHeader ? doctorIndex : 1];
      const isbn = (cells[hasHeader ? isbnIndex : 2] || '').replace(/[\s-]/g, '').toUpperCase() || null;
      if (!title || title.length > 200 || doctorName.length < 3 || doctorName.length > 60 || text.includes('\0')) throw new Error('تحقق من اسم الكتاب والدكتور');
      if (isbn && !/^(?:\d{9}[\dX]|\d{13})$/.test(isbn)) throw new Error('ISBN غير صالح');
      const key = bookKey(title, doctorName);
      if (names.has(key) || (isbn && isbns.has(isbn))) throw new Error('كتاب مكرر');
      names.add(key);
      if (isbn) isbns.add(isbn);
      valid.push({ line, title, doctorName, isbn });
    } catch (e) {
      errors.push({ line, message: e.message });
    }
  }
  return { totalRows: records.length, validRows: valid.length, failedRows: errors.length, valid, errors };
}
