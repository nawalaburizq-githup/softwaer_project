import { HttpError } from '../utils.js';
import { validateBooks } from './csv.js';

function csvLines(file) {
  if (!file) throw new HttpError(400, 'الملف مطلوب');
  if (!file.originalname.toLowerCase().endsWith('.csv')) throw new HttpError(400, 'يجب أن يكون الملف بصيغة CSV');
  return file.buffer.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
}

async function preview(repo, file, adminId) {
  const lines = csvLines(file);
  const rows = await repo.existingBooks(adminId);
  try { return validateBooks(lines, rows); }
  catch (e) { throw new HttpError(400, e.message); }
}

export function createAdminService(repository, transaction, logActivity) {
  return {
    dashboard: () => repository.dashboard(),
    users: () => repository.users(),
    async updateUser(actor, id, d) {
      if (id === actor && (d.active === false || (d.role && d.role !== 'ADMIN')))
        throw new HttpError(400, 'لا يمكنك تعطيل نفسك أو إنزال صلاحيتك');
      const user = await repository.updateUser(id, d);
      if (!user) throw new HttpError(404, 'المستخدم غير موجود');
      await logActivity(actor, 'USER_UPDATED', 'user', id, { role: d.role, active: d.active });
      return user;
    },
    preview: (file, id) => preview(repository, file, id),
    async confirm(file, id) {
      const result = await transaction(async repo => {
        await repo.lockOwner(id);
        const summary = await preview(repo, file, id);
        const cat = await repo.bookCategory();
        if (!cat) throw new HttpError(409, 'تصنيف Books غير موجود');
        const job = await repo.importBooks(id, file.originalname, cat, summary);
        return { ...summary, jobId: job.id, status: job.status };
      });
      await logActivity(id, 'BULK_IMPORT', 'import_job', result.jobId, { success: result.validRows, failed: result.failedRows });
      return result;
    },
  };
}
