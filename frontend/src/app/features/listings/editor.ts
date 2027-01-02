import { Component, signal, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { View } from '../../core/store';
import { Course, Product, Preferences } from '../../core/models';
@Component({ imports: [ReactiveFormsModule], templateUrl: './editor.html' })
export default class Editor extends View {
  ready = signal(false);
  old?: Product;
  courses: Course[] = [];
  form = inject(FormBuilder).nonNullable.group({
    title: '',
    cat: '',
    offer: 'BORROW',
    cond: 'GOOD',
    major: '',
    doctor: '',
    place: '',
    want: '',
    period: 'WEEK',
    uni: '',
    course: '',
    isbn: '',
    desc: '',
  });
  get c() {
    return this.form.controls;
  }
  get book() {
    return this.name(this.s.categories(), Number(this.c.cat.value)) === 'Books';
  }
  get borrow() {
    return this.c.offer.value === 'BORROW';
  }
  get options() {
    return this.book ? ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'] : ['PRINTED', 'DIGITAL'];
  }
  get choices() {
    return this.courses.filter(
      (x) =>
        (!this.c.uni.value || x.universityId === Number(this.c.uni.value)) &&
        (!this.c.major.value || x.majorId === Number(this.c.major.value)),
    );
  }
  constructor() {
    super();
    void this.run(async () => {
      const id = this.route.snapshot.params['id'],
        user = this.s.user()!;
      if (id && !/^\d+$/.test(id)) throw Error('رقم الإعلان غير صالح');
      const [courses, p, a] = await Promise.all([
        this.s.api<Course[]>('/ref/courses'),
        this.s.api<Preferences>('/preferences'),
        id ? this.s.api<Product>('/products/' + id) : undefined,
      ]);
      if (a && a.ownerId !== user.id) throw Error('لا يمكنك تعديل هذا الإعلان.');
      if (!this.s.categories().length) throw Error('لا توجد تصنيفات متاحة');
      this.courses = courses;
      this.old = a;
      this.form.patchValue({
        title: a?.title || '',
        cat: String(a?.categoryId ?? this.s.categories()[0].id),
        offer: a?.offerType || 'BORROW',
        major: String((a ? a.majorId : (p.preferredMajorId ?? user.majorId)) ?? ''),
        uni: String((a ? a.universityId : (p.preferredUniversityId ?? user.universityId)) ?? ''),
        doctor: a?.doctorName || '',
        place: a?.pickupPlace || '',
        want: a?.exchangeWant || '',
        period: a?.loanPeriod || 'WEEK',
        isbn: a?.isbn || '',
        desc: a?.description || '',
      });
      this.c.cond.setValue(a?.condition || a?.materialFormat || (this.book ? 'GOOD' : 'PRINTED'));
      const match = this.choices.find(
        (x) => x.courseName === a?.courseName && x.courseCode === a?.courseCode,
      );
      this.c.course.setValue(match ? String(match.id) : a?.courseName ? 'legacy' : '');
      this.ready.set(true);
    });
  }
  course() {
    const row = this.courses.find((x) => x.id === Number(this.c.course.value));
    if (row) this.form.patchValue({ uni: String(row.universityId), major: String(row.majorId) });
  }
  lookup() {
    void this.run(async () => {
      const isbn = this.c.isbn.value.replace(/[\s-]/g, '');
      if (!/^(\d{9}[\dXx]|\d{13})$/.test(isbn)) throw Error('ISBN غير صالح');
      const b = await this.s.api<{ title: string }>('/external/books/' + encodeURIComponent(isbn));
      if (!b.title) throw Error('لم يتم العثور على العنوان');
      this.c.title.setValue(b.title);
      this.s.toast('تم جلب العنوان');
    });
  }
  save() {
    void this.run(async () => {
      const d = this.form.getRawValue(),
        a = this.old;
      if (d.title.trim().length < 3) throw Error('عنوان الإعلان قصير جداً');
      if (d.doctor.trim().length < 3) throw Error('اكتب اسم الدكتور');
      if (!this.borrow && d.want.trim().length < 3) throw Error('اكتب ما تريده بالمقابل');
      const course = d.course === 'legacy' ? a : this.courses.find((x) => x.id === Number(d.course));
      const saved = await this.s.api<Product>(a ? '/products/' + a.id : '/products', a ? 'PUT' : 'POST', {
        title: d.title,
        categoryId: Number(d.cat),
        majorId: Number(d.major) || null,
        universityId: Number(d.uni) || null,
        doctorName: d.doctor,
        pickupPlace: d.place,
        description: d.desc,
        offerType: d.offer,
        loanPeriod: this.borrow ? d.period : null,
        exchangeWant: this.borrow ? null : d.want,
        condition: this.book ? d.cond : null,
        materialFormat: this.book ? null : d.cond,
        isbn: this.book ? d.isbn || null : null,
        courseCode: course?.courseCode ?? null,
        courseName: course?.courseName ?? null,
        author: this.book ? a?.author : null,
        coverImageUrl: this.book ? a?.coverImageUrl : null,
      });
      this.s.toast(a ? 'تم حفظ التعديلات' : 'تم نشر الإعلان');
      this.go('item/' + saved.id);
    });
  }
}
