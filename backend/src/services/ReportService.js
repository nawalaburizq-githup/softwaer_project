import { HttpError } from '../utils.js';

export function createReportService(repository, transaction, logActivity) {
  return {
    async submit(userId, data) {
      if (!await repository.exists(data.productId)) throw new HttpError(404, 'الغرض غير موجود');
      let report;
      try { report = await repository.insert(userId, data); }
      catch (e) {
        if (e.code === '23505') throw new HttpError(409, 'سبق أن أبلغت عن هذا الغرض');
        throw e;
      }
      await logActivity(userId, 'REPORT_CREATED', 'report', report.id, { productId: data.productId });
      return report;
    },
    list: status => repository.list(status),
    async review(actor, id, data) {
      const report = await transaction(async repo => {
        const row = await repo.review(id, actor, data.status);
        if (!row) throw new HttpError(404, 'البلاغ غير موجود');
        if (data.hideProduct && !await repo.hideProduct(row.product_id))
          throw new HttpError(409, 'الإعلان غير متاح للإخفاء');
        return row;
      });
      await logActivity(actor, 'REPORT_REVIEWED', 'report', report.id, { status: data.status, hidden: !!data.hideProduct });
      return report;
    },
  };
}
