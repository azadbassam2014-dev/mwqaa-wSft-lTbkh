import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { Activity, Flame } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  CALORIE_ONBOARDING_DISMISSED_KEY,
  CALORIE_PROFILE_STORAGE_KEY,
  type CalorieProfile,
} from '@/lib/calorie-profile';
import './calorie-onboarding.css';

type ProfileDraft = {
  age: string;
  heightCm: string;
  weightKg: string;
  sex: CalorieProfile['sex'];
  activity: CalorieProfile['activity'];
};

const initialDraft: ProfileDraft = {
  age: '',
  heightCm: '',
  weightKg: '',
  sex: 'unspecified',
  activity: 'moderate',
};

function isSavedProfile(value: unknown): value is CalorieProfile {
  if (!value || typeof value !== 'object') return false;
  const profile = value as Partial<CalorieProfile>;
  return Number.isInteger(profile.age) && Number(profile.age) >= 10 && Number(profile.age) <= 120
    && Number.isFinite(profile.heightCm) && Number(profile.heightCm) >= 100 && Number(profile.heightCm) <= 250
    && Number.isFinite(profile.weightKg) && Number(profile.weightKg) >= 30 && Number(profile.weightKg) <= 350
    && ['male', 'female', 'unspecified'].includes(String(profile.sex))
    && ['sedentary', 'light', 'moderate', 'high', 'very-active'].includes(String(profile.activity));
}

export function CalorieOnboarding() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');

  useEffect(() => {
    if (location.startsWith('/sign-in') || location.startsWith('/sign-up')) return;
    try {
      const savedProfile = window.localStorage.getItem(CALORIE_PROFILE_STORAGE_KEY);
      if (savedProfile && isSavedProfile(JSON.parse(savedProfile))) return;
      if (window.localStorage.getItem(CALORIE_ONBOARDING_DISMISSED_KEY) === '1') return;
      setOpen(true);
    } catch {
      setStorageError('تعذّرت قراءة بيانات الجهاز المحفوظة. يمكنك متابعة التصفح أو المحاولة مرة أخرى.');
      setOpen(true);
    }
  }, [location]);

  function dismiss() {
    try {
      window.localStorage.setItem(CALORIE_ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      setStorageError('تعذّر حفظ اختيارك على هذا الجهاز.');
    }
    setOpen(false);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) dismiss();
    else setOpen(true);
  }

  function updateDraft(field: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError('');
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const age = Number(draft.age);
    const heightCm = Number(draft.heightCm);
    const weightKg = Number(draft.weightKg);
    if (!Number.isInteger(age) || age < 10 || age > 120) {
      setError('العمر المسموح به 10 سنوات أو أكثر.');
      return;
    }
    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) {
      setError('أدخل طولاً بين 100 و250 سم.');
      return;
    }
    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 350) {
      setError('أدخل وزناً بين 30 و350 كغ.');
      return;
    }

    const profile: CalorieProfile = {
      age,
      heightCm,
      weightKg,
      sex: draft.sex,
      activity: draft.activity,
    };
    try {
      window.localStorage.setItem(CALORIE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
      window.localStorage.setItem(CALORIE_ONBOARDING_DISMISSED_KEY, '1');
      setStorageError('');
      setOpen(false);
    } catch {
      setStorageError('تعذّر حفظ البيانات على هذا الجهاز. تأكد من مساحة المتصفح وحاول مرة أخرى.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent dir="rtl" className="cal-onboarding-dialog" data-testid="dialog-calorie-onboarding">
        <DialogHeader className="cal-onboarding-header">
          <span className="cal-onboarding-mark" aria-hidden="true"><Flame size={19} /></span>
          <p className="cal-onboarding-kicker">أسهل طبخة</p>
          <DialogTitle>لنبدأ بما يناسب يومك</DialogTitle>
          <DialogDescription>
            أدخل بياناتك الأساسية. نعرض تقدير الاحتياج اليومي للبالغين فقط، وأفكار وجبات عامة للجميع.
          </DialogDescription>
        </DialogHeader>

        {storageError && <p className="cal-onboarding-error" role="alert" data-testid="status-onboarding-storage-error">{storageError}</p>}

        <form className="cal-onboarding-form" onSubmit={saveProfile}>
          <label>
            <span>العمر</span>
            <input type="number" min="10" max="120" step="1" inputMode="numeric" value={draft.age} onChange={(event) => updateDraft('age', event.target.value)} placeholder="10 سنوات أو أكثر" data-testid="input-onboarding-age" />
          </label>
          <label>
            <span>الطول (سم)</span>
            <input type="number" min="100" max="250" inputMode="decimal" value={draft.heightCm} onChange={(event) => updateDraft('heightCm', event.target.value)} placeholder="مثال: 165" data-testid="input-onboarding-height" />
          </label>
          <label>
            <span>الوزن (كغ)</span>
            <input type="number" min="30" max="350" inputMode="decimal" value={draft.weightKg} onChange={(event) => updateDraft('weightKg', event.target.value)} placeholder="مثال: 68" data-testid="input-onboarding-weight" />
          </label>
          <label>
            <span>الجنس البيولوجي</span>
            <select value={draft.sex} onChange={(event) => updateDraft('sex', event.target.value)} data-testid="select-onboarding-sex">
              <option value="unspecified">أفضل عدم التحديد</option>
              <option value="female">أنثى</option>
              <option value="male">ذكر</option>
            </select>
          </label>
          <label className="cal-onboarding-wide">
            <span><Activity size={14} /> مستوى النشاط المعتاد</span>
            <select value={draft.activity} onChange={(event) => updateDraft('activity', event.target.value)} data-testid="select-onboarding-activity">
              <option value="sedentary">قليل الحركة</option>
              <option value="light">خفيف</option>
              <option value="moderate">متوسط</option>
              <option value="high">مرتفع</option>
              <option value="very-active">نشاط عالٍ جداً</option>
            </select>
          </label>
          {error && <p className="cal-onboarding-error cal-onboarding-wide" role="alert" data-testid="status-onboarding-error">{error}</p>}
          <div className="cal-onboarding-actions cal-onboarding-wide">
            <button className="cal-onboarding-save" type="submit" data-testid="button-save-onboarding-profile">حفظ ومتابعة</button>
            <button className="cal-onboarding-skip" type="button" onClick={dismiss} data-testid="button-skip-onboarding">لاحقاً</button>
          </div>
        </form>
        <p className="cal-onboarding-privacy">
          تُحفظ البيانات على هذا الجهاز فقط. لمن هم دون 18 عاماً لا نحدد هدف سعرات أو نقدم نصائح لإنقاص الوزن.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export default CalorieOnboarding;
