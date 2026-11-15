import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { CALORIE_PROFILE_STORAGE_KEY, type CalorieProfile } from '@/lib/calorie-profile';
import {
  getGetCalorieUsageQueryKey,
  useEstimateMealCalories,
  useGetCalorieUsage,
} from '@workspace/api-client-react';
import { Activity, AlertCircle, CalendarDays, Camera, Check, Flame, Info, Leaf, LoaderCircle, Trash2, Utensils, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { balancedWeekMenu } from '@/lib/calorie-week-menu';
import './calories.css';

export type FoodEntry = {
  id: string;
  date: string;
  foodName: string;
  calories: number;
  portion: string;
};

const ENTRIES_KEY = 'as-hal-tabkha-food-entries-v1';
const MAX_IMAGE_BASE64 = 1_800_000;
const activityFactors: Record<CalorieProfile['activity'], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  'very-active': 1.9,
};

type LocalData = { profile: CalorieProfile | null; entries: FoodEntry[]; error: string };

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isProfile(value: unknown): value is CalorieProfile {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CalorieProfile>;
  return Number.isInteger(item.age) && Number(item.age) >= 10 && Number(item.age) <= 120
    && Number.isFinite(item.heightCm) && Number(item.heightCm) >= 100 && Number(item.heightCm) <= 250
    && Number.isFinite(item.weightKg) && Number(item.weightKg) >= 30 && Number(item.weightKg) <= 350
    && ['male', 'female', 'unspecified'].includes(String(item.sex))
    && ['sedentary', 'light', 'moderate', 'high', 'very-active'].includes(String(item.activity));
}

function isEntry(value: unknown): value is FoodEntry {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<FoodEntry>;
  return typeof item.id === 'string' && typeof item.date === 'string'
    && typeof item.foodName === 'string' && Number.isFinite(item.calories)
    && typeof item.portion === 'string';
}

function readLocalData(): LocalData {
  const fallback: LocalData = { profile: null, entries: [], error: '' };
  try {
    const rawProfile = window.localStorage.getItem(CALORIE_PROFILE_STORAGE_KEY);
    const rawEntries = window.localStorage.getItem(ENTRIES_KEY);
    let profile: CalorieProfile | null = null;
    let entries: FoodEntry[] = [];
    if (rawProfile) {
      const parsed: unknown = JSON.parse(rawProfile);
      if (isProfile(parsed)) profile = parsed;
      else throw new Error('بيانات الملف الغذائي المحفوظة غير صالحة.');
    }
    if (rawEntries) {
      const parsed: unknown = JSON.parse(rawEntries);
      if (Array.isArray(parsed) && parsed.every(isEntry)) entries = parsed;
      else throw new Error('سجل الطعام المحفوظ غير صالح.');
    }
    return { profile, entries, error: '' };
  } catch (error) {
    return { ...fallback, error: error instanceof Error ? error.message : 'تعذّر قراءة البيانات المحفوظة على هذا الجهاز.' };
  }
}

function estimateMaintenance(profile: CalorieProfile) {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  const factor = activityFactors[profile.activity];
  if (profile.sex === 'male') return { low: Math.round((base + 5) * factor), high: null as number | null };
  if (profile.sex === 'female') return { low: Math.round((base - 161) * factor), high: null as number | null };
  const maleEstimate = Math.round((base + 5) * factor);
  const femaleEstimate = Math.round((base - 161) * factor);
  return { low: Math.min(maleEstimate, femaleEstimate), high: Math.max(maleEstimate, femaleEstimate) };
}

function getReadableError(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return 'لم نتمكن من تقدير الوجبة الآن. تحقّق من اتصالك وحاول مرة أخرى.';
}

async function compressToJpeg(file: File) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageElement = new Image();
      imageElement.onload = () => resolve(imageElement);
      imageElement.onerror = () => reject(new Error('تعذّر فتح الصورة. اختر صورة أخرى من فضلك.'));
      imageElement.src = imageUrl;
    });
    let scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    let quality = 0.86;
    for (let attempt = 0; attempt < 14; attempt += 1) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('تعذّر تجهيز الصورة على هذا الجهاز.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL('image/jpeg', quality).split(',')[1] ?? '';
      if (encoded.length <= MAX_IMAGE_BASE64) return encoded;
      if (quality > 0.52) quality -= 0.12;
      else { quality = 0.68; scale *= 0.78; }
    }
    throw new Error('الصورة كبيرة جداً بعد ضغطها. اختر صورة أصغر أو جرّب وصف الوجبة بالكلمات.');
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function formatCalories(value: number) {
  return new Intl.NumberFormat('ar', { maximumFractionDigits: 0 }).format(Math.max(0, value));
}

export function CaloriesPage() {
  const { isLoaded, isSignedIn } = useUser();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const timezoneOffsetMinutes = new Date().getTimezoneOffset();
  const usageParams = { timezoneOffsetMinutes };
  const usageQuery = useGetCalorieUsage(usageParams, {
    query: {
      queryKey: getGetCalorieUsageQueryKey(usageParams),
      enabled: isLoaded && !!isSignedIn,
      retry: false,
      refetchOnWindowFocus: true,
    },
  });
  const mutation = useEstimateMealCalories();
  const [localData, setLocalData] = useState<LocalData>(readLocalData);
  const [profileDraft, setProfileDraft] = useState({
    age: localData.profile?.age.toString() ?? '',
    heightCm: localData.profile?.heightCm.toString() ?? '',
    weightKg: localData.profile?.weightKg.toString() ?? '',
    sex: localData.profile?.sex ?? 'unspecified',
    activity: localData.profile?.activity ?? 'moderate',
  });
  const [profileError, setProfileError] = useState('');
  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [estimateError, setEstimateError] = useState('');
  const [estimateNote, setEstimateNote] = useState('');
  const [today, setToday] = useState(localDateKey);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousUsageDate = useRef(today);
  const isMinor = localData.profile !== null && localData.profile.age < 18;
  const estimate = useMemo(
    () => localData.profile && localData.profile.age >= 18 ? estimateMaintenance(localData.profile) : null,
    [localData.profile],
  );
  const todayEntries = useMemo(
    () => localData.entries.filter((entry) => entry.date === today),
    [localData.entries, today],
  );
  const totalCalories = todayEntries.reduce((total, entry) => total + entry.calories, 0);
  const target = estimate ? (estimate.high === null ? estimate.low : Math.round((estimate.low + estimate.high) / 2)) : null;
  const remaining = target === null ? null : target - totalCalories;
  const progress = target ? Math.min(100, (totalCalories / target) * 100) : 0;
  const bmiBelowHealthyRange = localData.profile && localData.profile.age >= 18
    ? localData.profile.weightKg / ((localData.profile.heightCm / 100) ** 2) < 18.5
    : false;

  useEffect(() => {
    document.title = 'سجل السعرات | أسهل طبخة';
    const timer = window.setInterval(() => setToday(localDateKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (previousUsageDate.current === today) return;
    previousUsageDate.current = today;
    if (isSignedIn) void usageQuery.refetch();
  }, [today, isSignedIn, usageQuery.refetch]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  function persistEntries(nextEntries: FoodEntry[]) {
    const compactEntries = nextEntries.map(({ id, date, foodName, calories, portion }) => ({ id, date, foodName, calories, portion }));
    try {
      window.localStorage.setItem(ENTRIES_KEY, JSON.stringify(compactEntries));
      setLocalData((current) => ({ ...current, entries: compactEntries, error: '' }));
    } catch {
      setLocalData((current) => ({ ...current, entries: compactEntries, error: 'لم يتمكن المتصفح من حفظ السجل. قد تكون مساحة التخزين ممتلئة أو معطّلة.' }));
    }
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError('');
    const age = Number(profileDraft.age);
    const heightCm = Number(profileDraft.heightCm);
    const weightKg = Number(profileDraft.weightKg);
    if (!Number.isInteger(age) || age < 10 || age > 120) { setProfileError('العمر المسموح به 10 سنوات أو أكثر.'); return; }
    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) { setProfileError('أدخل طولاً بين 100 و250 سم.'); return; }
    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 350) { setProfileError('أدخل وزناً بين 30 و350 كغ.'); return; }
    const profile: CalorieProfile = {
      age, heightCm, weightKg,
      sex: profileDraft.sex as CalorieProfile['sex'],
      activity: profileDraft.activity as CalorieProfile['activity'],
    };
    try {
      window.localStorage.setItem(CALORIE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
      setLocalData((current) => ({ ...current, profile, error: '' }));
    } catch {
      setLocalData((current) => ({ ...current, profile, error: 'تعذّر حفظ الملف على هذا الجهاز. يمكنك المحاولة مجدداً.' }));
    }
  }

  function updateDraft(field: keyof typeof profileDraft, value: string) {
    setProfileDraft((current) => ({ ...current, [field]: value }));
  }

  function addEntry(foodName: string, calories: number, portion: string) {
    const entry: FoodEntry = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date: localDateKey(),
      foodName: foodName.trim(),
      calories: Math.round(calories),
      portion: portion.trim(),
    };
    persistEntries([entry, ...localData.entries]);
    setToday(entry.date);
  }

  function deleteEntry(id: string) {
    persistEntries(localData.entries.filter((entry) => entry.id !== id));
  }

  function clearPhoto() {
    setPhotoPreview('');
    setPhotoFile(null);
    setPhotoError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPhotoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('اختر ملف صورة صالحاً من فضلك.');
      event.target.value = '';
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function submitEstimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstimateError('');
    setEstimateNote('');
    const mealDescription = description.trim();
    if (!mealDescription && !photoFile) {
      setEstimateError('اكتب وصفاً للوجبة أو أرفق صورة، ويمكنك استخدام الاثنين معاً.');
      return;
    }
    if (mealDescription.length > 1200) {
      setEstimateError('اختصر وصف الوجبة إلى 1200 حرف أو أقل.');
      return;
    }
    if (!isSignedIn) return;
    const estimateKind = photoFile ? 'photo' : 'text';
    const currentUsage = usageQuery.data;
    if (currentUsage && !currentUsage.isPremium) {
      const remaining = estimateKind === 'photo' ? currentUsage.photoRemaining : currentUsage.textRemaining;
      if (remaining === 0) {
        setEstimateError(estimateKind === 'photo'
          ? 'استهلكت حد الصور المجاني اليوم. اشترك في Premium لمتابعة التقدير.'
          : 'استهلكت حد الكتابة المجاني اليوم. اشترك في Premium لمتابعة التقدير.');
        return;
      }
    }
    try {
      const imageBase64 = photoFile ? await compressToJpeg(photoFile) : undefined;
      if (imageBase64 && imageBase64.length > MAX_IMAGE_BASE64) throw new Error('تعذّر ضغط الصورة إلى الحجم المطلوب.');
      const result = await mutation.mutateAsync({
        data: {
          ...(mealDescription ? { mealDescription } : {}),
          ...(imageBase64 ? { imageBase64, imageMimeType: 'image/jpeg' as const } : {}),
          timezoneOffsetMinutes,
        },
      });
      queryClient.setQueryData(
        getGetCalorieUsageQueryKey(usageParams),
        result.usage,
      );
      addEntry(result.foodName, result.calories, result.portion);
      setEstimateNote(result.note);
      setDescription('');
      clearPhoto();
    } catch (error) {
      setEstimateError(getReadableError(error));
      await usageQuery.refetch();
    }
  }

  const selectedQuotaRemaining = usageQuery.data?.isPremium
    ? null
    : photoFile
      ? usageQuery.data?.photoRemaining
      : usageQuery.data?.textRemaining;
  const quotaBlocked = Boolean(
    isSignedIn &&
    usageQuery.data &&
    !usageQuery.data.isPremium &&
    selectedQuotaRemaining === 0,
  );

  return (
    <main className="calorie-page" dir="rtl">
      <div className="cal-shell">
        <header className="cal-topbar">
          <Link href="/" className="cal-brand" data-testid="link-calorie-brand">
            <span className="cal-brand-mark"><Utensils size={19} /></span>
            <span className="cal-brand-name">أسهل طبخة</span>
          </Link>
          <nav className="cal-topnav" aria-label="التنقل الرئيسي">
            <Link href="/" data-testid="link-calorie-home">الرئيسية</Link>
            <Link href="/calories" aria-current="page" data-testid="link-calorie-current">سجل السعرات</Link>
          </nav>
        </header>

        <section className="cal-hero" aria-labelledby="calorie-page-title">
          <div>
            <p className="cal-kicker"><Leaf size={15} /> مساحة هادئة لعاداتك اليومية</p>
            <h1 id="calorie-page-title">افهم يومك، <span>بلا أحكام.</span></h1>
            <p className="cal-hero-copy">سجّل ما تأكله بطريقتك، وخذ فكرة تقريبية عن السعرات. لا نحدد هدفاً يومياً لمن هم دون 18.</p>
          </div>
          <time className="cal-date" dateTime={today} data-testid="text-calorie-date">
            {new Intl.DateTimeFormat('ar', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${today}T12:00:00`))}
          </time>
        </section>

        {localData.error && <p className="cal-storage-alert" role="alert" data-testid="status-storage-error"><AlertCircle size={15} /> {localData.error}</p>}

        <div className="cal-layout">
          <div className="cal-main-col">
            <section className="cal-card cal-summary" aria-labelledby="cal-summary-title">
              <div className="cal-summary-head">
                <div>
                  <p className="cal-eyebrow">ملخص اليوم</p>
                  <h2 className="cal-title" id="cal-summary-title">على مهل، لقمة بلقمة</h2>
                </div>
                <span className="cal-day-label" data-testid="status-daily-progress">
                  {isMinor ? 'لا نحدد هدفاً لمن هم دون 18' : target === null ? 'أكمل ملفك لحساب التقدير' : remaining !== null && remaining >= 0 ? 'ضمن تقديرك اليومي' : 'تجاوزت التقدير اليومي'}
                </span>
              </div>
              <div className="cal-number-row">
                <strong className="cal-number" data-testid="text-calorie-total">{formatCalories(totalCalories)}</strong>
                <span className="cal-unit">سعرة مسجّلة اليوم</span>
              </div>
              {isMinor ? (
                <div className="cal-minor-note" role="note" data-testid="status-minor-calorie-guidance">
                  لا نحدد احتياجاً يومياً أو هدفاً لتقليل الوزن لمن هم دون 18؛ احتياجات النمو تختلف. استشر ولي الأمر ومختصاً صحياً.
                </div>
              ) : (
                <div className="cal-progress" role="progressbar" aria-label="التقدم نحو التقدير اليومي" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} data-testid="progress-calorie-day">
                  <div className={`cal-progress-fill ${remaining !== null && remaining < 0 ? 'over' : ''}`} style={{ width: `${progress}%` }} />
                </div>
              )}
              <div className="cal-meter-legend">
                <span>المسجّل: <strong data-testid="text-progress-total">{formatCalories(totalCalories)}</strong></span>
                <span>{isMinor ? 'لا يوجد هدف يومي لمن هم دون 18' : target === null ? 'التقدير يظهر بعد حفظ بياناتك' : `التقدير: ${formatCalories(target)} سعرة`}</span>
              </div>
              <div className="cal-mini-stats">
                <div className="cal-mini-stat">
                  <small>{isMinor ? 'الهدف اليومي' : remaining !== null && remaining < 0 ? 'فوق التقدير' : 'المتبقي من التقدير'}</small>
                  <strong data-testid="text-calorie-remaining">
                    {isMinor ? 'غير متاح' : remaining === null ? '—' : `${formatCalories(Math.abs(remaining))} سعرة`}
                  </strong>
                </div>
                <div className="cal-mini-stat">
                  <small>إجمالي اليوم</small>
                  <strong data-testid="text-calorie-total-stat">{formatCalories(totalCalories)} سعرة</strong>
                </div>
              </div>
            </section>

            <form className="cal-card cal-section-card" onSubmit={saveProfile} noValidate>
              <div className="cal-section-head">
                <div>
                  <h2>بياناتك الأساسية</h2>
                  <p>تُحفظ على هذا الجهاز فقط لعرض الميزات المناسبة لعمرك.</p>
                </div>
                <Activity size={20} color="#55733d" aria-hidden="true" />
              </div>
              <div className="cal-fields">
                <div className="cal-field">
                  <label htmlFor="cal-age">العمر</label>
                  <input id="cal-age" type="number" inputMode="numeric" min="10" max="120" step="1" value={profileDraft.age} onChange={(event) => updateDraft('age', event.target.value)} placeholder="مثال: ٣٢" aria-invalid={Boolean(profileError && !profileDraft.age)} data-testid="input-calorie-age" />
                  <span className="cal-hint">10 سنوات أو أكثر</span>
                </div>
                <div className="cal-field">
                  <label htmlFor="cal-height">الطول (سم)</label>
                  <input id="cal-height" type="number" inputMode="decimal" min="100" max="250" value={profileDraft.heightCm} onChange={(event) => updateDraft('heightCm', event.target.value)} placeholder="مثال: ١٦٥" data-testid="input-calorie-height" />
                </div>
                <div className="cal-field">
                  <label htmlFor="cal-weight">الوزن (كغ)</label>
                  <input id="cal-weight" type="number" inputMode="decimal" min="30" max="350" value={profileDraft.weightKg} onChange={(event) => updateDraft('weightKg', event.target.value)} placeholder="مثال: ٦٨" data-testid="input-calorie-weight" />
                </div>
                <div className="cal-field">
                  <label htmlFor="cal-sex">الجنس البيولوجي</label>
                  <select id="cal-sex" value={profileDraft.sex} onChange={(event) => updateDraft('sex', event.target.value)} data-testid="select-calorie-sex">
                    <option value="unspecified">أفضل عدم التحديد</option>
                    <option value="female">أنثى</option>
                    <option value="male">ذكر</option>
                  </select>
                </div>
                <div className="cal-field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="cal-activity">مستوى النشاط المعتاد</label>
                  <select id="cal-activity" value={profileDraft.activity} onChange={(event) => updateDraft('activity', event.target.value)} data-testid="select-calorie-activity">
                    <option value="sedentary">قليل الحركة — نشاط يومي محدود</option>
                    <option value="light">خفيف — حركة أو تمرين خفيف 1–3 أيام أسبوعياً</option>
                    <option value="moderate">متوسط — تمرين معتدل 3–5 أيام أسبوعياً</option>
                    <option value="high">مرتفع — تمرين قوي 6–7 أيام أسبوعياً</option>
                    <option value="very-active">نشاط عالٍ جداً — عمل بدني أو تدريب مكثف</option>
                  </select>
                </div>
              </div>
              {profileError && <p className="cal-form-error" role="alert" data-testid="status-profile-error">{profileError}</p>}
              <button className="cal-action cal-profile-submit" type="submit" data-testid="button-save-profile">
                {localData.profile ? <Check size={17} /> : <Flame size={17} />}
                {localData.profile ? 'حفظ التغييرات' : Number(profileDraft.age) >= 18 ? 'احسب تقديري اليومي' : 'حفظ البيانات'}
              </button>
              {estimate && (
                <div className="cal-estimate-result" data-testid="status-maintenance-estimate">
                  <h3>تقدير الصيانة التقريبي</h3>
                  <p data-testid="text-maintenance-estimate">
                    {estimate.high === null
                      ? `نحو ${formatCalories(estimate.low)} سعرة في اليوم`
                      : `نحو ${formatCalories(estimate.low)}–${formatCalories(estimate.high)} سعرة في اليوم؛ نستخدم المتوسط لعداد المتبقي.`}
                  </p>
                </div>
              )}
            </form>

            <section className="cal-card cal-log" aria-labelledby="cal-log-title">
              <div className="cal-log-head">
                <h2 id="cal-log-title">ما تناولته اليوم</h2>
                <span className="cal-count" data-testid="text-today-entry-count">{todayEntries.length} {todayEntries.length === 1 ? 'وجبة' : 'وجبات'}</span>
              </div>
              {todayEntries.length === 0 ? (
                <div className="cal-empty" data-testid="empty-today-log">
                  <span className="cal-empty-mark"><Utensils size={21} /></span>
                  <h3>سجلّك يبدأ من هنا</h3>
                  <p>أضف وجبة بوصفها أو بصورة، وستظهر هنا مع مجموع اليوم.</p>
                </div>
              ) : (
                <div className="cal-entry-list" data-testid="list-today-entries">
                  {todayEntries.map((entry) => (
                    <article className="cal-entry" key={entry.id} data-testid={`row-food-entry-${entry.id}`}>
                      <div className="cal-entry-info">
                        <strong data-testid={`text-food-name-${entry.id}`}>{entry.foodName}</strong>
                        <small>{entry.portion || 'حصة واحدة'}</small>
                      </div>
                      <div className="cal-entry-side">
                        <span className="cal-entry-calories" data-testid={`text-food-calories-${entry.id}`}>{formatCalories(entry.calories)} سعرة</span>
                        <button className="cal-delete" type="button" onClick={() => deleteEntry(entry.id)} aria-label={`حذف ${entry.foodName}`} title="حذف من سجل اليوم" data-testid={`button-delete-entry-${entry.id}`}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section className="cal-card cal-weekly-menu" aria-labelledby="cal-weekly-menu-title" data-testid="section-weekly-meals">
              <div className="cal-weekly-heading">
                <span className="cal-weekly-icon" aria-hidden="true"><CalendarDays size={19} /></span>
                <div>
                  <h2 id="cal-weekly-menu-title">أفكار وجبات متوازنة للأسبوع</h2>
                  <p>اقتراحات منزلية متنوعة، وليست حمية أو وصفة مضمونة لإنقاص الوزن.</p>
                </div>
              </div>
              {isMinor && (
                <div className="cal-weekly-caution" role="note" data-testid="status-minor-meal-guidance">
                  <strong>هذه أفكار عامة وليست خطة لإنقاص الوزن.</strong>
                  <p>لمن هم دون 18، لا تتبع حمية أو تقلل الطعام بهدف خسارة الوزن دون إشراف ولي الأمر ومختص صحي، فاحتياجات النمو تختلف من شخص لآخر.</p>
                </div>
              )}
              {bmiBelowHealthyRange ? (
                <div className="cal-weekly-caution" role="note" data-testid="status-weight-guidance-caution">
                  <strong>قد لا تكون إرشادات إنقاص الوزن مناسبة لك.</strong>
                  <p>مؤشر كتلة الجسم تقدير أولي فقط وليس تشخيصاً. تحدث مع مختص قبل محاولة خفض وزنك، ويمكنك الاستفادة من الوصفات المتوازنة دون هدف إنقاص.</p>
                </div>
              ) : (
                <div className="cal-week-grid">
                  {balancedWeekMenu.map((menu) => (
                    <article className="cal-week-day" key={menu.day} data-testid={`card-week-menu-${menu.day}`}>
                      <h3>{menu.day}</h3>
                      <p><strong>الفطور</strong>{menu.breakfast}</p>
                      <p><strong>الغداء</strong>{menu.lunch}</p>
                      <p><strong>العشاء</strong>{menu.dinner}</p>
                    </article>
                  ))}
                </div>
              )}
              <p className="cal-weekly-safety">
                تناول وجبات كافية ومتنوعة، ولا تمنع مجموعات غذائية أو تتبع تقليلاً شديداً للسعرات. إذا كنت حاملاً أو مرضعة أو لديك حالة صحية، استشر مختصاً قبل تغيير نمط أكلك.
              </p>
            </section>
          </div>

          <aside className="cal-side-col">
            <form className="cal-card cal-estimator" onSubmit={submitEstimate}>
              <div className="cal-section-head">
                <div>
                  <h2>قدّر وجبتك</h2>
                  <p>اكتب وصفاً، أرفق صورة، أو استخدمهما معاً.</p>
                </div>
                <Camera size={20} color="#bd4727" aria-hidden="true" />
              </div>
              <label className="cal-field" htmlFor="meal-description">
                <span>وصف الوجبة</span>
                <textarea
                  className="cal-description"
                  id="meal-description"
                  maxLength={1200}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="مثال: طبق منزلي من الأرز والدجاج مع سلطة جانبية..."
                  data-testid="input-meal-description"
                />
                <span className="cal-hint">{description.length} / 1200 حرف</span>
              </label>
              <div className="cal-upload-row">
                <button className="cal-photo-button" type="button" onClick={() => fileInputRef.current?.click()} data-testid="button-choose-meal-photo">
                  <Camera size={16} /> {photoFile ? 'تغيير الصورة' : 'أضف صورة للوجبة'}
                </button>
                <span className="cal-photo-note">يمكنك التقاط صورة مباشرة من هاتفك</span>
                <input ref={fileInputRef} className="cal-file-input" type="file" accept="image/*" capture="environment" onChange={choosePhoto} data-testid="input-meal-photo" aria-label="اختيار صورة للوجبة" />
              </div>
              {photoPreview && (
                <div className="cal-preview-wrap">
                  <img className="cal-preview" src={photoPreview} alt="معاينة صورة الوجبة المختارة" data-testid="img-meal-preview" />
                  <button className="cal-remove-photo" type="button" onClick={clearPhoto} aria-label="إزالة الصورة" data-testid="button-remove-meal-photo"><X size={17} /></button>
                </div>
              )}
              {photoError && <p className="cal-form-error" role="alert" data-testid="status-photo-error">{photoError}</p>}
              {estimateError && <p className="cal-estimate-error" role="alert" data-testid="status-estimate-error"><AlertCircle size={15} /> {estimateError}</p>}
              <div className="cal-quota-panel" aria-label="الحصة اليومية لتقدير الوجبات" data-testid="panel-daily-calorie-quota">
                <div className="cal-quota-row">
                  <span>تقديرات الصور</span>
                  <strong data-testid="text-photo-quota">
                    {!isLoaded || (isSignedIn && usageQuery.isLoading)
                      ? 'جارٍ التحميل'
                      : !isSignedIn
                        ? 'سجّل الدخول لعرض الحصة'
                        : usageQuery.data?.isPremium
                          ? 'غير محدودة مع Premium'
                          : usageQuery.data
                            ? `${usageQuery.data.photoRemaining} من ${usageQuery.data.photoLimit} متبقية`
                            : 'تعذّر تحميل الحصة'}
                  </strong>
                </div>
                <div className="cal-quota-row">
                  <span>تقديرات الكتابة</span>
                  <strong data-testid="text-text-quota">
                    {!isLoaded || (isSignedIn && usageQuery.isLoading)
                      ? 'جارٍ التحميل'
                      : !isSignedIn
                        ? 'سجّل الدخول لعرض الحصة'
                        : usageQuery.data?.isPremium
                          ? 'غير محدودة مع Premium'
                          : usageQuery.data
                            ? `${usageQuery.data.textRemaining} من ${usageQuery.data.textLimit} متبقية`
                            : 'تعذّر تحميل الحصة'}
                  </strong>
                </div>
                <p>المجاني: 3 صور و4 تقديرات بالكتابة يومياً. إذا أرفقت صورة، يُحتسب الطلب من حصة الصور فقط.</p>
              </div>
              <button className="cal-action cal-estimate-button" type="submit" disabled={mutation.isPending || !isLoaded || !isSignedIn || usageQuery.isLoading || quotaBlocked} data-testid="button-estimate-meal">
                {mutation.isPending
                  ? <span className="cal-estimating"><LoaderCircle size={17} /> جارٍ تقدير الوجبة...</span>
                  : <><Flame size={17} /> قدّر السعرات وأضف للسجل</>}
              </button>
              {quotaBlocked && (
                <div className="cal-quota-offer" role="alert" data-testid="status-quota-upgrade">
                  <p>انتهت الحصة المجانية لهذا النوع اليوم. عضوية Premium تتيح تقديرات غير محدودة بعد تفعيلها.</p>
                  <Link href="/gardening" data-testid="link-calorie-premium">اشترك في Premium</Link>
                </div>
              )}
              {isLoaded && !isSignedIn && (
                <div className="cal-signin" data-testid="status-estimator-signin">
                  <p>لأن التقدير يستخدم مساعد Gemini، سجّل الدخول أولاً ثم عد إلى هنا لإضافة وجبتك.</p>
                  <button className="cal-action" type="button" onClick={() => setLocation('/sign-in')} data-testid="button-calorie-sign-in">تسجيل الدخول</button>
                </div>
              )}
              <p className="cal-gemini-disclosure"><Info size={14} /> عند استخدام صورة، تُرسل إلى Gemini لتقدير الوجبة ولا يحفظها هذا السجل. لا تُحفظ الصورة على جهازك ضمن بيانات المتعقّب.</p>
              {estimateNote && <p className="cal-gemini-disclosure" data-testid="text-estimate-note"><Check size={14} /> {estimateNote}</p>}
            </form>
            <div className="cal-disclaimer" role="note" data-testid="text-calorie-disclaimer">
              <Info size={16} />
              <span>هدف السعرات الشخصي يُقدّر للبالغين فقط بمعادلة تقريبية، ولا نقدّم هدفاً لمن هم دون 18 لاختلاف احتياجات النمو. تقدير الوجبات ليس نصيحة طبية وقد لا يكون دقيقاً.</span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default CaloriesPage;
