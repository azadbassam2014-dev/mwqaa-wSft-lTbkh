import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useUser } from '@clerk/react';
import { Link } from 'wouter';
import { ArrowRight, Check, CircleAlert, Clock3, LockKeyhole, MessageCircle, Send, ShieldCheck, Sprout } from 'lucide-react';
import {
  getGetPremiumGardeningContentQueryKey,
  getGetPremiumStatusQueryKey,
  getListPremiumCommentsQueryKey,
  getListPremiumPaymentRequestsQueryKey,
  useCreatePremiumComment,
  useCreatePremiumPaymentRequest,
  useGetPremiumGardeningContent,
  useGetPremiumStatus,
  useRequestUploadUrl,
} from '@workspace/api-client-react';

const assetUrl = (fileName: string) => `${import.meta.env.BASE_URL}${fileName}`;

function formatAmount(amountFils: number, currency: string) {
  return new Intl.NumberFormat('ar', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountFils / 1000);
}

const maxReceiptSize = 5 * 1024 * 1024;
const allowedReceiptTypes = ['image/jpeg', 'image/png', 'image/webp'];

function errorStatus(error: unknown) {
  const candidate = error as { status?: number; response?: { status?: number } } | undefined;
  return candidate?.status ?? candidate?.response?.status;
}

export function GardeningPage() {
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn } = useUser();
  const statusQuery = useGetPremiumStatus({ query: { queryKey: getGetPremiumStatusQueryKey(), retry: false } });
  const status = statusQuery.data;
  const canSeeContent = !!status && (status.isPremium || status.isAdmin);
  const gardeningQuery = useGetPremiumGardeningContent({
    query: { queryKey: getGetPremiumGardeningContentQueryKey(), enabled: canSeeContent, retry: false },
  });
  const submitPayment = useCreatePremiumPaymentRequest();
  const requestUpload = useRequestUploadUrl();
  const postComment = useCreatePremiumComment();
  const [reference, setReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [comment, setComment] = useState('');
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!proofFile) {
      setProofPreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(proofFile);
    setProofPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [proofFile]);

  async function handlePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanReference = reference.trim();
    if (!cleanReference && !proofFile) {
      setNotice({ kind: 'error', text: 'أدخلي رقم العملية أو أرفقي صورة إشعار التحويل.' });
      return;
    }
    if (cleanReference && cleanReference.length < 3) {
      setNotice({ kind: 'error', text: 'يجب أن يتكوّن رقم العملية من ٣ أحرف على الأقل.' });
      return;
    }
    if (proofFile && (!allowedReceiptTypes.includes(proofFile.type) || proofFile.size > maxReceiptSize)) {
      setNotice({ kind: 'error', text: 'اختاري صورة JPG أو PNG أو WebP لا يتجاوز حجمها ٥ ميغابايت.' });
      return;
    }
    setIsSubmittingPayment(true);
    try {
      let proofObjectPath: string | undefined;
      if (proofFile) {
        const upload = await requestUpload.mutateAsync({
          data: {
            name: proofFile.name,
            size: proofFile.size,
            contentType: proofFile.type as 'image/jpeg' | 'image/png' | 'image/webp',
          },
        });
        const uploaded = await fetch(upload.uploadURL, {
          method: 'PUT',
          headers: { 'Content-Type': proofFile.type },
          body: proofFile,
        });
        if (!uploaded.ok) throw new Error('Receipt upload failed');
        proofObjectPath = upload.objectPath;
      }
      await submitPayment.mutateAsync({
        data: {
          ...(cleanReference ? { transactionReference: cleanReference } : {}),
          ...(proofObjectPath ? { proofObjectPath } : {}),
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetPremiumStatusQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListPremiumPaymentRequestsQueryKey() }),
      ]);
      setReference('');
      setProofFile(null);
      setNotice({ kind: 'success', text: 'وصل إثبات التحويل للمراجعة. يبقى المحتوى مقفلاً إلى أن تتم الموافقة.' });
    } catch (error) {
      setNotice({ kind: 'error', text: errorStatus(error) === 401 ? 'سجّلي الدخول لإرسال طلب التفعيل.' : 'تعذّر إرسال الطلب الآن. تحققي من الصورة أو الرقم وحاولي مجدداً.' });
    } finally {
      setIsSubmittingPayment(false);
    }
  }

  async function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!status?.isPremium || !comment.trim()) return;
    try {
      await postComment.mutateAsync({ data: { content: comment.trim() } });
      await queryClient.invalidateQueries({ queryKey: getListPremiumCommentsQueryKey() });
      setComment('');
      setNotice({ kind: 'success', text: 'تم إرسال تعليقك.' });
    } catch (error) {
      setNotice({ kind: 'error', text: errorStatus(error) === 403 ? 'ميزة التعليق متاحة لأعضاء Premium فقط.' : 'تعذّر إرسال التعليق. حاولي مرة أخرى.' });
    }
  }

  const signedOut = isLoaded && !isSignedIn;
  const statusForbidden = errorStatus(statusQuery.error) === 403;
  const pending = status?.hasPendingPayment;

  return (
    <main className="mk-shell mk-garden-page" dir="rtl" data-testid="page-gardening">
      <Link href="/" className="mk-back" data-testid="link-garden-home" aria-label="العودة إلى الوصفات">
        <ArrowRight size={16} aria-hidden="true" /> العودة إلى الوصفات
      </Link>

      <section className="mk-garden-hero" aria-labelledby="garden-title">
        <div>
          <p className="mk-garden-kicker"><Sprout aria-hidden="true" /> زاوية الزراعة المنزلية</p>
          <h1 id="garden-title">نزرعها معاً</h1>
          <p>تجارب بسيطة للعناية بالنباتات والاستفادة من بقايا الخضار والفاكهة في البيت.</p>
        </div>
        <div className="mk-garden-hero-icon" aria-hidden="true"><Sprout /></div>
      </section>

      {!isLoaded || statusQuery.isLoading ? (
        <section className="mk-premium-gate" aria-label="جارٍ التحقق من العضوية" data-testid="loading-premium-status">
          <div className="mk-premium-skeleton" /><div className="mk-premium-skeleton short" /><div className="mk-premium-skeleton" />
        </section>
      ) : canSeeContent ? (
        <>
          {gardeningQuery.isLoading ? (
            <section className="mk-garden-section" aria-label="جارٍ تحميل محتوى الزراعة" data-testid="loading-garden-content">
              <div className="mk-premium-skeleton" /><div className="mk-premium-skeleton short" />
            </section>
          ) : gardeningQuery.isError || !gardeningQuery.data ? (
            <section className="mk-premium-state mk-premium-error" role="alert" data-testid="error-garden-content">
              <CircleAlert aria-hidden="true" /><div><strong>لم نتمكن من تحميل محتوى الزراعة</strong><p>تحققي من اتصالك ثم حاولي مجدداً.</p></div>
              <button type="button" onClick={() => gardeningQuery.refetch()} data-testid="button-retry-garden">إعادة المحاولة</button>
            </section>
          ) : (
            <>
              <section className="mk-garden-section" aria-labelledby="carrot-title">
                <div className="mk-section-head mk-garden-section-head">
                  <div><h2 id="carrot-title">الجزر</h2><p>تجربة زراعة الجزء العلوي من الجزرة في المنزل.</p></div>
                  <span className="mk-garden-label"><Sprout size={15} aria-hidden="true" /> التجربة الأولى</span>
                </div>
                <div className="mk-garden-carrot-card">
                  <div className="mk-garden-image-wrap">
                    <img className="mk-garden-carrot-image" src={assetUrl('gardening-carrot.jpg')} alt="الجزء العلوي من جزرة في علبة ماء لبدء نمو الأوراق" data-testid="img-gardening-carrot" />
                    <span className="mk-garden-image-badge">من تجربتنا</span>
                  </div>
                  <ol className="mk-garden-steps">
                    {gardeningQuery.data.carrotSteps.map((step, index) => (
                      <li className="mk-garden-step" key={`${step.title}-${index}`} data-testid={`step-carrot-${index + 1}`}>
                        <span className="mk-garden-step-number">{index + 1}</span><div><strong>{step.title}</strong><p>{step.description}</p></div>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
              <section className="mk-garden-upcoming" aria-labelledby="garden-upcoming-title">
                <div className="mk-section-head mk-garden-section-head"><div><h2 id="garden-upcoming-title">قريباً</h2><p>أفكار وتجارب زراعة جديدة في الطريق.</p></div></div>
                <div className="mk-garden-upcoming-grid">
                  {gardeningQuery.data.upcomingPlants.map((plant, index) => (
                    <article className="mk-garden-upcoming-card" key={`${plant.name}-${index}`} data-testid={`card-upcoming-plant-${index}`}>
                      <div className="mk-garden-image-wrap"><img className="mk-garden-upcoming-image" src={assetUrl(plant.image)} alt={plant.alt} loading="lazy" data-testid={`img-gardening-plant-${index}`} /><span className="mk-garden-image-badge">قريباً</span></div>
                      <div className="mk-garden-upcoming-body"><h3>{plant.name}</h3><span className="mk-garden-coming">قريباً</span></div>
                    </article>
                  ))}
                </div>
              </section>
              <section className="mk-garden-comments" aria-labelledby="garden-comments-title">
                <div className="mk-comments-heading"><span className="mk-comments-icon"><MessageCircle size={19} /></span><div><p>من مجتمعنا</p><h2 id="garden-comments-title">شاركونا تجاربكم</h2></div></div>
                <p className="mk-comments-private-note"><ShieldCheck size={16} aria-hidden="true" /> التعليقات تصل إلى فريقنا للمراجعة، ولا تظهر قائمة التعليقات هنا.</p>
                {status.isPremium ? (
                  <form className="mk-comment-form" onSubmit={handleComment}>
                    <label htmlFor="garden-comment">تعليقك أو سؤالك</label>
                    <textarea id="garden-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={2000} rows={4} placeholder="اكتبي تجربتك مع الزراعة المنزلية..." data-testid="input-garden-comment" aria-label="اكتبي تعليقك" />
                    <div className="mk-comment-form-footer"><small>{comment.length} / 2000</small><button type="submit" disabled={!comment.trim() || postComment.isPending} data-testid="button-post-garden-comment" aria-label="إرسال التعليق"><Send size={16} />{postComment.isPending ? 'جارٍ الإرسال' : 'إرسال التعليق'}</button></div>
                  </form>
                ) : <p className="mk-comment-admin-note">يمكن للمشرف الاطلاع على التعليقات وإدارتها من لوحة المراجعة.</p>}
              </section>
            </>
          )}
        </>
      ) : statusForbidden || (statusQuery.isError && !signedOut) ? (
        <section className="mk-premium-gate" data-testid="gate-premium-error">
          <span className="mk-gate-icon"><CircleAlert size={24} /></span><p className="mk-gate-eyebrow">حسابك أولاً</p><h2>تعذّر التحقق من العضوية</h2>
          <p>حاولي تحديث الحالة. لا نعرض محتوى الزراعة قبل التأكد من صلاحية الوصول.</p>
          <button className="mk-premium-primary" type="button" onClick={() => statusQuery.refetch()} data-testid="button-retry-premium-status">إعادة المحاولة</button>
        </section>
      ) : signedOut ? (
        <section className="mk-premium-gate" data-testid="gate-sign-in">
          <span className="mk-gate-icon"><LockKeyhole size={24} /></span><p className="mk-gate-eyebrow">زاوية للأعضاء</p><h2>تسجيل الدخول يفتح لكِ الطريق</h2>
          <p>سجّلي الدخول أولاً لمعرفة حالة عضويتك وطلب الوصول إلى تجارب الزراعة.</p>
          <Link href="/sign-in" className="mk-premium-primary" data-testid="link-garden-sign-in">تسجيل الدخول</Link>
          <p className="mk-gate-footnote">بعد تسجيل الدخول، عودي إلى هذه الصفحة لمتابعة طلبك.</p>
        </section>
      ) : (
        <section className="mk-premium-gate" data-testid="gate-premium-access">
          <span className="mk-gate-icon">{pending ? <Clock3 size={24} /> : <LockKeyhole size={24} />}</span>
          <p className="mk-gate-eyebrow">عضوية أسهل طبخة</p>
          <h2>{pending ? 'طلبك قيد المراجعة' : 'حديقتك الصغيرة بانتظارك'}</h2>
          {pending ? (
            <><p>وصلنا طلب التحويل. يبقى محتوى الزراعة مقفلاً حتى يراجع المشرف العملية ويوافق عليها.</p><div className="mk-pending-banner" role="status" data-testid="status-payment-pending"><Clock3 size={17} /> جارٍ التحقق يدوياً من رقم العملية</div></>
          ) : (
            <>
              <p>افتحي تجارب الجزر والكيوي والفراولة، وشاركي مجتمعنا أفكارك بعد تفعيل عضويتك.</p>
              <div className="mk-payment-price"><span>قيمة الوصول</span><strong data-testid="text-premium-price">{formatAmount(status!.priceFils, status!.currency)}</strong></div>
              <div className="mk-transfer-instructions">
                <h3>تحويل يدوي عبر زين كاش</h3>
                <ol>
                  <li>حوّلي المبلغ من محفظتكِ أنتِ إلى رقم المحفظة الموضّح أدناه، خارج هذا الموقع.</li>
                  <li>أرفقي صورة إشعار التحويل أو اكتبي رقم العملية كما يظهر في الإيصال.</li>
                  <li>يراجع المشرف التحويل يدوياً؛ لا يُخصم أي مبلغ من الموقع ولا يُفتح الوصول فور الإرسال.</li>
                </ol>
                <div className="mk-wallet-number"><span>رقم محفظة زين كاش</span><strong dir="ltr" data-testid="text-zain-wallet">{status!.walletNumber}</strong></div>
              </div>
              <form className="mk-payment-form" onSubmit={handlePayment}>
                <label htmlFor="transaction-reference">رقم العملية (اختياري إذا أرفقتِ صورة)</label>
                <input id="transaction-reference" type="text" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={120} autoComplete="off" placeholder="أدخلي رقم العملية من الإيصال" data-testid="input-transaction-reference" aria-label="رقم عملية التحويل" />
                <span className="mk-payment-or" aria-hidden="true">أو أرفقي صورة الإشعار</span>
                <input
                  className="mk-receipt-file-input"
                  id="receipt-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const fileInput = event.currentTarget;
                    const selected = fileInput.files?.[0] ?? null;
                    setProofFile(selected);
                    fileInput.value = '';
                    if (selected && (!allowedReceiptTypes.includes(selected.type) || selected.size > maxReceiptSize)) {
                      setNotice({ kind: 'error', text: 'اختاري صورة JPG أو PNG أو WebP لا يتجاوز حجمها ٥ ميغابايت.' });
                    } else {
                      setNotice(null);
                    }
                  }}
                  data-testid="input-receipt-image"
                  aria-label="اختيار صورة إشعار التحويل"
                />
                <label className="mk-receipt-picker" htmlFor="receipt-image">
                  <span>{proofFile ? 'تغيير صورة الإشعار' : 'اختيار صورة الإشعار'}</span>
                  <small>JPG أو PNG أو WebP — حتى ٥ ميغابايت</small>
                </label>
                {proofFile && (
                  <div className="mk-receipt-preview" data-testid="preview-receipt-image">
                    {proofPreview && <img src={proofPreview} alt="معاينة صورة إشعار التحويل" />}
                    <span>{proofFile.name}</span>
                    <button type="button" onClick={() => setProofFile(null)} aria-label="إزالة صورة الإشعار">إزالة</button>
                  </div>
                )}
                <button className="mk-premium-primary" type="submit" disabled={isSubmittingPayment || submitPayment.isPending || requestUpload.isPending} data-testid="button-submit-payment-request" aria-label="إرسال إثبات التحويل للمراجعة">
                  {isSubmittingPayment || submitPayment.isPending || requestUpload.isPending ? 'جارٍ إرسال الطلب' : 'إرسال للمراجعة'}
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {notice && <div className={`mk-garden-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'} aria-live="polite" data-testid="status-garden-action"><span>{notice.kind === 'success' ? <Check size={17} /> : <CircleAlert size={17} />}</span>{notice.text}<button type="button" onClick={() => setNotice(null)} aria-label="إغلاق الرسالة" data-testid="button-dismiss-garden-notice">إغلاق</button></div>}
      {status?.isAdmin && <Link href="/premium-admin" className="mk-admin-shortcut" data-testid="link-premium-admin"><ShieldCheck size={17} aria-hidden="true" /> لوحة مراجعة Premium <span aria-hidden="true">←</span></Link>}
    </main>
  );
}
