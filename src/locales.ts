export const EN_FIRST_NAMES = [
  'Adam', 'Liam', 'Noah', 'Oliver', 'Ethan', 'Lucas', 'Mason', 'Logan',
  'Sophia', 'Emma', 'Olivia', 'Ava', 'Mia', 'Amelia', 'Harper', 'Evelyn',
  'Daniel', 'Samuel', 'Hannah', 'Grace', 'Chloe', 'Zoe', 'Leo', 'Nora'
] as const;

export const EN_LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Garcia',
  'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin', 'Lee',
  'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Scott', 'Green'
] as const;

export const AR_FIRST_NAMES = [
  'محمد', 'أحمد', 'عمر', 'يوسف', 'كريم', 'طارق', 'خالد', 'مصطفى',
  'سارة', 'نور', 'مريم', 'فاطمة', 'ليلى', 'هنا', 'ياسمين', 'دينا',
  'علي', 'حسن', 'زياد', 'آدم', 'سلمى', 'ريم', 'ندى', 'جنى'
] as const;

export const AR_LAST_NAMES = [
  'المصري', 'الشريف', 'حسن', 'إبراهيم', 'عبدالله', 'سعيد', 'منصور', 'كامل',
  'فاروق', 'النجار', 'سليمان', 'رشيد', 'حمدي', 'توفيق', 'صلاح', 'عثمان',
  'القاضي', 'فوزي', 'مجدي', 'عبدالرحمن', 'بدر', 'عامر', 'الدين', 'مرسي'
] as const;

export const EN_CITIES = [
  'Cairo', 'Alexandria', 'Riyadh', 'Dubai', 'London', 'New York',
  'Berlin', 'Toronto', 'Amman', 'Doha', 'Casablanca', 'Singapore'
] as const;

export const AR_CITIES = [
  'القاهرة', 'الإسكندرية', 'الجيزة', 'الرياض', 'جدة', 'دبي',
  'أبوظبي', 'عمان', 'الدوحة', 'الكويت', 'الدار البيضاء', 'المنامة'
] as const;

export const EN_COUNTRIES = [
  'Egypt', 'Saudi Arabia', 'United Arab Emirates', 'Jordan',
  'Qatar', 'Morocco', 'United Kingdom', 'United States', 'Germany', 'Canada'
] as const;

export const AR_COUNTRIES = [
  'مصر', 'السعودية', 'الإمارات', 'الأردن',
  'قطر', 'المغرب', 'الكويت', 'البحرين', 'عمان', 'تونس'
] as const;

export const EN_COMPANIES = [
  'NileTech', 'Pyramids Cloud', 'Oasis Systems', 'Delta Commerce',
  'Atlas Logistics', 'Crescent AI', 'Horizon Labs', 'Vertex Pay',
  'Cedar Digital', 'Falcon Analytics', 'Pulse Grid', 'Meridian Software'
] as const;

export const AR_COMPANIES = [
  'تقنية النيل', 'أنظمة الواحة', 'سحابة الأهرام', 'دلتا للتجارة',
  'أطلس للخدمات اللوجستية', 'مختبرات الأفق', 'مدار للبرمجيات', 'نبض البيانات',
  'بوابة الدفع العربية', 'رواد التحول الرقمي', 'نسر للتحليلات', 'أرز الرقمية'
] as const;

export const EMAIL_DOMAINS = [
  'example.com', 'acme.dev', 'niletech.io', 'mailtest.org', 'cloudapp.net'
] as const;

export const CURRENCIES = [
  'EGP', 'SAR', 'AED', 'USD', 'EUR', 'GBP', 'JOD', 'QAR'
] as const;

export const EN_WORDS = [
  'alpha', 'beacon', 'cloud', 'delta', 'engine', 'forge', 'gateway', 'horizon',
  'invoice', 'ledger', 'matrix', 'nexus', 'orbit', 'pilot', 'quantum', 'relay',
  'signal', 'stream', 'token', 'vector', 'workflow', 'zenith'
] as const;

export const AR_WORDS = [
  'منصة', 'بيانات', 'نظام', 'سحابة', 'فاتورة', 'عميل', 'مشروع', 'خدمة',
  'أفق', 'مدار', 'شبكة', 'تقرير', 'بوابة', 'مؤشر', 'نموذج', 'تحليل'
] as const;

export const EGYPT_GOVERNORATE_CODES = [
  '01', '02', '03', '04', '11', '12', '13', '14', '15', '16',
  '17', '18', '19', '21', '22', '23', '24', '25', '26', '27',
  '28', '29', '31', '32', '33', '34', '35'
] as const;

export const ARABIC_TRANSLIT_MAP: Record<string, string> = {
  'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th',
  'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z',
  'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a',
  'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'y', 'ؤ': 'w',
  'ء': 'a'
};
