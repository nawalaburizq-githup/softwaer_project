import { Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

export function normalizePhone(raw: string) {
  if (!raw.trim()) return null;
  const phone = raw.trim().replace(/[ ()-]/g, '').replace(/^00/, '+');
  if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) {
    throw Error('أدخل رقم واتساب بالصيغة الدولية، مثل ‎+970591234567');
  }
  return phone;
}

@Component({
  selector: 'um-whatsapp-field',
  imports: [ReactiveFormsModule],
  template: `
    <label>رقم واتساب (اختياري)
      <input type="tel" name="whatsappPhone" [formControl]="control()" dir="ltr"
        placeholder="+970591234567" maxlength="32" autocomplete="tel" aria-describedby="whatsapp-help" />
    </label>
    <p class="note" id="whatsapp-help">
      بإضافة رقمك توافق على مشاركته مع الطرف الآخر بعد قبول الطلب وحتى إتمام التبادل أو إرجاع المادة.
      يمكنك إيقاف المشاركة بحذف الرقم من الإعدادات. لن يحذف ذلك المحادثات السابقة.
    </p>
  `,
})
export class WhatsAppField {
  control = input.required<FormControl<string>>();
}
