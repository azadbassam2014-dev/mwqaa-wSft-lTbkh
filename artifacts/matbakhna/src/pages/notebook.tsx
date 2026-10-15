import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Check, ChefHat, CircleAlert, Clock3, FilePlus2, NotebookPen, Plus, Trash2, X } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import './notebook.css';

const STORAGE_KEY = 'ashal-tabkha-recipes-v1';

type RecipeNote = {
  id: string;
  title: string;
  ingredients: string;
  method: string;
  createdAt: string;
};

const recipeSchema = z.object({
  title: z.string().trim().min(1, 'اكتبي عنوان الوصفة أولاً.').max(100, 'العنوان طويل جداً؛ اختصريه قليلاً.'),
  ingredients: z.string().trim().min(1, 'أضيفي مكونات الوصفة قبل الحفظ.').max(15000, 'قائمة المكونات طويلة جداً.'),
  method: z.string().trim().min(1, 'أضيفي طريقة التحضير قبل الحفظ.').max(30000, 'طريقة التحضير طويلة جداً.'),
});

type RecipeFormValues = z.infer<typeof recipeSchema>;

function normalizeRecipeNote(value: unknown): RecipeNote | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string'
    || typeof candidate.title !== 'string'
    || typeof candidate.createdAt !== 'string'
  ) return null;

  if (typeof candidate.ingredients === 'string' && typeof candidate.method === 'string') {
    return {
      id: candidate.id,
      title: candidate.title,
      ingredients: candidate.ingredients,
      method: candidate.method,
      createdAt: candidate.createdAt,
    };
  }

  // Preserve recipes saved before ingredients and method became separate fields.
  if (typeof candidate.content === 'string') {
    return {
      id: candidate.id,
      title: candidate.title,
      ingredients: '',
      method: candidate.content,
      createdAt: candidate.createdAt,
    };
  }

  return null;
}

function readSavedRecipes(): { recipes: RecipeNote[]; malformed: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { recipes: [], malformed: false };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { recipes: [], malformed: true };
    const normalized = parsed.map(normalizeRecipeNote);
    return {
      recipes: normalized.filter((recipe): recipe is RecipeNote => recipe !== null),
      malformed: normalized.some((recipe) => recipe === null),
    };
  } catch {
    return { recipes: [], malformed: true };
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'تاريخ غير متاح';
  return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export function NotebookPage() {
  const [recipes, setRecipes] = useState<RecipeNote[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecipeNote | null>(null);
  const [storageIssue, setStorageIssue] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [ready, setReady] = useState(false);

  const form = useForm<RecipeFormValues>({
    resolver: zodResolver(recipeSchema),
    defaultValues: { title: '', ingredients: '', method: '' },
  });

  useEffect(() => {
    const result = readSavedRecipes();
    setRecipes(result.recipes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setStorageIssue(result.malformed);
    setReady(true);
  }, []);

  const selectedRecipe = recipes.find((recipe) => recipe.id === selectedId) ?? null;

  function persist(next: RecipeNote[]) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setRecipes(next);
      setStorageIssue(false);
      return true;
    } catch {
      setNotice({ kind: 'error', text: 'تعذّر الحفظ على هذا الجهاز. تحققي من مساحة التخزين ثم حاولي مجدداً.' });
      return false;
    }
  }

  function handleSave(values: RecipeFormValues) {
    const note: RecipeNote = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: values.title.trim(),
      ingredients: values.ingredients.trim(),
      method: values.method.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [note, ...recipes];
    if (!persist(next)) return;
    setSelectedId(note.id);
    form.reset({ title: '', ingredients: '', method: '' });
    setNotice({ kind: 'success', text: 'حُفظت وصفتك في هذا الجهاز.' });
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const next = recipes.filter((recipe) => recipe.id !== deleteTarget.id);
    if (persist(next)) {
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setNotice({ kind: 'success', text: 'حُذفت الوصفة من دفترك.' });
    }
    setDeleteTarget(null);
  }

  function startNewRecipe() {
    setSelectedId(null);
    setNotice(null);
    form.setFocus('title');
  }

  return (
    <main className="mk-notebook-page mk-shell" dir="rtl">
      <header className="mk-notebook-hero">
        <div className="mk-notebook-hero-copy">
          <p className="mk-notebook-kicker"><span className="mk-notebook-kicker-mark" /> دفتري في المطبخ</p>
          <h1>وصفاتي <span>على طريقتي</span></h1>
          <p className="mk-notebook-intro">مكان صغير للوصفات التي تحبين الرجوع إليها؛ اكتبيها كما اعتدتِ أن تطبخيها.</p>
        </div>
        <div className="mk-notebook-hero-art" aria-hidden="true">
          <div className="mk-notebook-art-sheet"><span /><span /><span /></div>
          <div className="mk-notebook-art-stamp"><ChefHat size={28} strokeWidth={1.6} /></div>
          <span className="mk-notebook-art-rule" />
        </div>
      </header>

      <div className="mk-notebook-device-note" role="note">
        <BookOpen size={17} aria-hidden="true" />
        <span>وصفاتك محفوظة في هذا المتصفح وعلى هذا الجهاز فقط، ولا تتم مزامنتها بين الأجهزة.</span>
      </div>

      {storageIssue && (
        <div className="mk-notebook-alert mk-notebook-alert-warning" role="status" data-testid="status-notebook-recovery">
          <CircleAlert size={18} aria-hidden="true" />
          <p>لم نتمكن من قراءة بعض بيانات الدفتر. يمكنك متابعة استخدامه، لكن البيانات التالفة لن تظهر هنا.</p>
          <button type="button" aria-label="إخفاء التنبيه" onClick={() => setStorageIssue(false)} data-testid="button-dismiss-storage-warning"><X size={16} /></button>
        </div>
      )}

      {notice && (
        <div className={`mk-notebook-alert ${notice.kind === 'success' ? 'mk-notebook-alert-success' : 'mk-notebook-alert-error'}`} role="status" aria-live="polite" data-testid="status-notebook-action">
          {notice.kind === 'success' ? <Check size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
          <span>{notice.text}</span>
          <button type="button" aria-label="إغلاق الرسالة" onClick={() => setNotice(null)} data-testid="button-dismiss-notice"><X size={16} /></button>
        </div>
      )}

      <div className="mk-notebook-layout">
        <section className="mk-notebook-editor" aria-labelledby="notebook-form-title">
          <div className="mk-notebook-section-heading">
            <div className="mk-notebook-section-icon"><NotebookPen size={19} /></div>
            <div>
              <p className="mk-notebook-overline">{selectedRecipe ? 'من دفتر وصفاتك' : 'اكتبيها قبل أن تنسيها'}</p>
              <h2 id="notebook-form-title">{selectedRecipe ? 'وصفة محفوظة' : 'وصفة جديدة'}</h2>
            </div>
            {selectedRecipe && (
              <button className="mk-notebook-text-action" type="button" onClick={startNewRecipe} data-testid="button-new-recipe">
                <Plus size={16} /> وصفة جديدة
              </button>
            )}
          </div>

          {selectedRecipe ? (
            <article className="mk-notebook-reading" aria-labelledby="selected-recipe-title" data-testid={`recipe-reading-${selectedRecipe.id}`}>
              <div className="mk-notebook-reading-meta"><Clock3 size={14} /> أُضيفت في {formatDate(selectedRecipe.createdAt)}</div>
              <h3 id="selected-recipe-title">{selectedRecipe.title}</h3>
              <div className="mk-notebook-reading-sections">
                <section className="mk-notebook-reading-section" aria-labelledby="saved-recipe-ingredients">
                  <h4 id="saved-recipe-ingredients" className="mk-notebook-reading-label">المكونات</h4>
                  <div className="mk-notebook-reading-content">
                    {selectedRecipe.ingredients || 'هذه الوصفة حُفظت قبل فصل المكونات عن الطريقة؛ ستجدين تفاصيلها القديمة ضمن طريقة التحضير.'}
                  </div>
                </section>
                <section className="mk-notebook-reading-section" aria-labelledby="saved-recipe-method">
                  <h4 id="saved-recipe-method" className="mk-notebook-reading-label">طريقة التحضير</h4>
                  <div className="mk-notebook-reading-content">{selectedRecipe.method}</div>
                </section>
              </div>
              <div className="mk-notebook-reading-actions">
                <button type="button" className="mk-notebook-delete-button" onClick={() => setDeleteTarget(selectedRecipe)} data-testid={`button-delete-recipe-${selectedRecipe.id}`}>
                  <Trash2 size={16} /> حذف الوصفة
                </button>
              </div>
            </article>
          ) : (
            <Form {...form}>
              <form className="mk-notebook-form" onSubmit={form.handleSubmit(handleSave)} noValidate>
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="mk-notebook-field mk-notebook-ingredients-field">
                      <FormLabel className="mk-notebook-label">اسم الوصفة</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          className="mk-notebook-input"
                          placeholder="مثلاً: ملوخية أمي"
                          maxLength={100}
                          data-testid="input-recipe-title"
                          disabled={!ready}
                        />
                      </FormControl>
                      <FormDescription className="mk-notebook-field-hint">عنوان يساعدك على تذكّرها بسرعة.</FormDescription>
                      <FormMessage className="mk-notebook-field-error" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="ingredients"
                  render={({ field }) => (
                    <FormItem className="mk-notebook-field">
                      <FormLabel className="mk-notebook-label">المكونات</FormLabel>
                      <FormControl>
                        <textarea
                          {...field}
                          className="mk-notebook-textarea"
                          placeholder={'مثلاً: كوبان من الأرز، بصلة مفرومة، ملعقة زيت...'}
                          maxLength={15000}
                          rows={5}
                          data-testid="input-recipe-ingredients"
                          disabled={!ready}
                        />
                      </FormControl>
                      <FormDescription className="mk-notebook-field-hint">اكتبي المقادير والكميات التي تحتاجينها.</FormDescription>
                      <FormMessage className="mk-notebook-field-error" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="method"
                  render={({ field }) => (
                    <FormItem className="mk-notebook-field">
                      <FormLabel className="mk-notebook-label">طريقة التحضير</FormLabel>
                      <FormControl>
                        <textarea
                          {...field}
                          className="mk-notebook-textarea"
                          placeholder={'اكتبي خطوات التحضير بالترتيب...\n\nمثلاً: سخّني الزيت، ثم أضيفي البصل وقلّبيه حتى يذبل.'}
                          maxLength={30000}
                          rows={8}
                          data-testid="input-recipe-method"
                          disabled={!ready}
                        />
                      </FormControl>
                      <FormDescription className="mk-notebook-field-hint">رتّبي الخطوات لتسهيل الرجوع إليها أثناء الطبخ.</FormDescription>
                      <FormMessage className="mk-notebook-field-error" />
                    </FormItem>
                  )}
                />
                <div className="mk-notebook-form-footer">
                  <span className="mk-notebook-private-note"><BookOpen size={15} /> لكِ وحدك على هذا الجهاز</span>
                  <Button className="mk-notebook-save-button" type="submit" disabled={!ready || form.formState.isSubmitting} data-testid="button-save-recipe">
                    <FilePlus2 size={17} /> احفظي الوصفة
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </section>

        <aside className="mk-notebook-list-panel" aria-labelledby="notebook-list-title">
          <div className="mk-notebook-list-heading">
            <div>
              <p className="mk-notebook-overline">ملاحظاتك الخاصة</p>
              <h2 id="notebook-list-title">دفتر الوصفات <span>{recipes.length}</span></h2>
            </div>
            <div className="mk-notebook-list-icon"><BookOpen size={20} /></div>
          </div>

          {!ready ? (
            <div className="mk-notebook-list-loading" role="status" aria-label="جارٍ تحميل الوصفات">
              <span /><span /><span />
            </div>
          ) : recipes.length === 0 ? (
            <div className="mk-notebook-empty" data-testid="empty-notebook">
              <div className="mk-notebook-empty-art"><NotebookPen size={27} strokeWidth={1.5} /></div>
              <h3>دفترك ما زال جديداً</h3>
              <p>أول وصفة تحفظينها هنا ستكون بداية مجموعة وصفاتك البيتية.</p>
              <button type="button" className="mk-notebook-empty-action" onClick={() => form.setFocus('title')} data-testid="button-start-first-recipe">
                <Plus size={16} /> ابدئي بأول وصفة
              </button>
            </div>
          ) : (
            <ul className="mk-notebook-recipe-list">
              {recipes.map((recipe) => (
                <li key={recipe.id}>
                  <button
                    type="button"
                    className={`mk-notebook-recipe-item ${selectedId === recipe.id ? 'is-selected' : ''}`}
                    onClick={() => { setSelectedId(recipe.id); setNotice(null); }}
                    aria-current={selectedId === recipe.id ? 'true' : undefined}
                    data-testid={`button-open-recipe-${recipe.id}`}
                  >
                    <span className="mk-notebook-recipe-marker" aria-hidden="true" />
                    <span className="mk-notebook-recipe-copy">
                      <strong>{recipe.title}</strong>
                      <small>{formatDate(recipe.createdAt)}</small>
                    </span>
                    <span className="mk-notebook-recipe-open" aria-hidden="true"><BookOpen size={16} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {recipes.length > 0 && (
            <p className="mk-notebook-list-footnote">وصفاتك مرتبة من الأحدث إلى الأقدم.</p>
          )}
        </aside>
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="mk-notebook-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف هذه الوصفة؟</AlertDialogTitle>
            <AlertDialogDescription>
              ستُحذف «{deleteTarget?.title}» من هذا الجهاز. لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="mk-notebook-confirm-cancel" data-testid="button-cancel-delete">إبقاء الوصفة</AlertDialogCancel>
            <AlertDialogAction className="mk-notebook-confirm-delete" onClick={(event) => { event.preventDefault(); handleDelete(); }} data-testid="button-confirm-delete">نعم، احذفيها</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
