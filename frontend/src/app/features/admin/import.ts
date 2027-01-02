import { Component, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { View } from '../../core/store';
interface Preview {
  valid: unknown[];
  errors: { line: number; message: string }[];
}
@Component({
  selector: 'um-import',
  imports: [ReactiveFormsModule],
  template: ` <form class="form" id="imf" (submit)="$event.preventDefault(); preview()">
      <p class="note">ملف CSV بالأعمدة: اسم الكتاب، اسم الدكتور. السطر الأول يمكن أن يكون عناوين الأعمدة.</p>
      <input
        #file
        type="file"
        id="file"
        [disabled]="busy()"
        accept=".csv,text/csv"
        (change)="read(file.files?.item(0))"
      />
      <textarea
        id="csv"
        rows="5"
        [readOnly]="busy()"
        [formControl]="csv"
        (input)="summary.set(null)"
        placeholder="هياكل البيانات,د. أحمد خالد&#10;برمجة جافا,د. سعاد علي"
      ></textarea>
      <button class="btn solid" type="submit" [disabled]="busy()">فحص البيانات</button>
      <p class="err">{{ error() }}</p>
    </form>
    @if (summary(); as r) {
      <div id="sum" class="detail">
        <h2>ملخص الفحص</h2>
        <p class="note">
          صالح للاستيراد: <b>{{ r.valid.length }}</b> - مرفوض: <b>{{ r.errors.length }}</b>
        </p>
        <ul class="errs">
          @for (e of r.errors; track $index) {
            <li>سطر {{ e.line }}: {{ e.message }}</li>
          }
        </ul>
        @if (r.valid.length) {
          <button class="btn solid" [disabled]="busy()" (click)="confirm(); file.value = ''">
            تأكيد استيراد {{ r.valid.length }} كتاب
          </button>
        }
      </div>
    }`,
})
export class ImportBooks extends View {
  csv = new FormControl('', { nonNullable: true });
  summary = signal<Preview | null>(null);
  private pending?: FormData;
  read(file?: File | null) {
    if (file)
      void this.run(async () => {
        this.summary.set(null);
        if (file.size > 2097152) throw Error('الحد الأقصى للملف 2 ميغابايت');
        this.csv.setValue(await file.text());
      });
  }
  preview() {
    void this.run(async () => {
      this.summary.set(null);
      const form = new FormData();
      form.set('file', new Blob([this.csv.value], { type: 'text/csv' }), 'books.csv');
      this.summary.set(await this.s.api<Preview>('/admin/import/books/preview', 'POST', form));
      this.pending = form;
    });
  }
  confirm() {
    if (this.pending && this.summary()?.valid.length)
      void this.run(async () => {
        const r = await this.s.api<{ validRows: number }>(
          '/admin/import/books/confirm',
          'POST',
          this.pending,
        );
        this.s.toast('تم استيراد ' + r.validRows + ' كتاب');
        this.csv.reset();
        this.summary.set(null);
        this.pending = undefined;
      });
  }
}
