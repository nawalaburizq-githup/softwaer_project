export interface User {
  whatsappPhone?: string | null;
  id: number;
  fullName: string;
  email: string;
  studentNumber?: string;
  role: 'STUDENT' | 'ADMIN' | 'MODERATOR';
  isActive: boolean;
  universityId?: number;
  majorId?: number;
}
export interface Ref {
  id: number;
  name: string;
}
export interface Course {
  id: number;
  majorId: number;
  universityId: number;
  courseName: string;
  courseCode: string;
}
export interface Preferences {
  preferredMajorId?: number;
  preferredUniversityId?: number;
  preferredCity?: string;
  emailNotifications?: boolean;
  categoryIds?: number[];
}
export interface Product {
  id: number;
  ownerId: number;
  ownerName: string;
  title: string;
  categoryId: number;
  majorId?: number;
  universityId?: number;
  doctorName: string;
  pickupPlace?: string;
  courseName?: string;
  courseCode?: string;
  condition?: string;
  materialFormat?: string;
  loanPeriod?: string;
  exchangeWant?: string;
  description?: string;
  isbn?: string;
  author?: string;
  coverImageUrl?: string;
  offerType: 'BORROW' | 'EXCHANGE';
  status: string;
}
export interface Page {
  content: Product[];
  totalPages: number;
  totalElements: number;
}
export interface Order {
  id: number;
  productId: number;
  productTitle: string;
  orderType: string;
  requesterName: string;
  ownerName: string;
  createdAt: string;
  status: string;
  exchangeOfferText?: string;
}
export interface Message {
  id: string;
  to: string;
  from: number;
  kind: string;
  text: string;
  ref?: string;
  status: string;
  reply?: string;
  createdAt: string;
}
export interface Notice {
  id: string;
  read: boolean;
  type: string;
  refId: number;
  message: string;
  createdAt: string;
}
export interface Report {
  id: number;
  productId: number;
  productTitle: string;
  reason: string;
  reporter: string;
}
export type Labels = Record<string, string>;
export const categories: Labels = { Books: 'كتاب', Slides: 'سلايدات' },
  offers: Labels = { BORROW: 'استعارة', EXCHANGE: 'تبادل' },
  conditions: Labels = {
    NEW: 'جديد',
    LIKE_NEW: 'كالجديد',
    GOOD: 'جيد',
    FAIR: 'مقبول',
    PRINTED: 'مطبوعة',
    DIGITAL: 'ملف إلكتروني',
  },
  periods: Labels = {
    WEEK: 'أسبوع',
    TWO_WEEKS: 'أسبوعان',
    MONTH: 'شهر',
    SEMESTER: 'فصل دراسي',
    AGREED: 'نتفق عليها',
  },
  reasons: Labels = {
    INAPPROPRIATE: 'إعلان مخالف',
    FAKE: 'معلومات غير صحيحة',
    SPAM: 'إعلان مكرر',
    OTHER: 'سبب آخر',
  },
  roles: Labels = { STUDENT: 'طالب', MODERATOR: 'مشرف', ADMIN: 'مدير النظام' },
  statuses: Labels = {
    CANCELLED: 'ملغي',
    PENDING: 'بانتظار الرد',
    ACCEPTED: 'تم القبول',
    REJECTED: 'تم الرفض',
    COMPLETED: 'تم التسليم',
    RETURNED: 'انتهى الطلب',
  },
  availability: Labels = {
    AVAILABLE: 'متاح',
    RESERVED: 'محجوز',
    HIDDEN: 'مخفي من الإدارة',
    BORROWED: 'مُعار حالياً',
    EXCHANGED: 'تم التبادل',
  };
export const dateOf = (s: string) => new Date(s).toLocaleDateString('ar-EG');
export const login = [
  { path: 'student', title: 'تسجيل الدخول كطالب', hint: 'بالرقم الجامعي وكلمة المرور' },
  { path: 'moderator', title: 'تسجيل الدخول كمشرف', hint: 'بالبريد الإلكتروني وكلمة المرور' },
  { path: 'admin', title: 'تسجيل الدخول كمدير نظام', hint: 'بالبريد الإلكتروني وكلمة المرور' },
];
