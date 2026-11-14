import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { ArrowRight, Check, CircleAlert, Clock3, MessageCircle, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  getGetPremiumStatusQueryKey,
  getListPremiumCommentsQueryKey,
  getListPremiumPaymentRequestsQueryKey,
  useDecidePremiumPaymentRequest,
  useGetPremiumStatus,
  useListPremiumComments,
  useListPremiumPaymentRequests,
} from '@workspace/api-client-react';
import './premium-admin.css';

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'تاريخ غير متاح' : new Intl.DateTimeFormat('ar', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function amountLabel(amountFils: number, currency: string) {
  return new Intl.NumberFormat('ar', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountFils / 1000);
}

function receiptUrl(objectPath: string) {
  const entityPath = objectPath.replace(/^\/objects\//, '');
  const encodedPath = entityPath.split('/').map(encodeURIComponent).join('/');
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/storage/objects/${encodedPath}`;
}

function isForbidden(error: unknown) {
  const candidate = error as { status?: number; response?: { status?: number } } | undefined;
  return candidate?.status === 403 || candidate?.response?.status === 403;
}

export function PremiumAdminPage() {
  const queryClient = useQueryClient();
  const statusQuery = useGetPremiumStatus({ query: { queryKey: getGetPremiumStatusQueryKey(), retry: false } });
  const isAdmin = statusQuery.data?.isAdmin === true;
  const paymentQuery = useListPremiumPaymentRequests({
    query: { queryKey: getListPremiumPaymentRequestsQueryKey(), enabled: isAdmin, retry: false },
  });
  const commentsQuery = useListPremiumComments({
    query: { queryKey: getListPremiumCommentsQueryKey(), enabled: isAdmin, retry: false },
  });
  const decidePayment = useDecidePremiumPaymentRequest();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [tab, setTab] = useState<'payments' | 'comments'>('payments');

  async function decide(id: number, decision: 'approve' | 'reject') {
    setBusyId(id);
    setNotice(null);
    try {
      await decidePayment.mutateAsync({ id, data: { decision } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListPremiumPaymentRequestsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetPremiumStatusQueryKey() }),
      ]);
      setNotice({ kind: 'success', message: decision === 'approve' ? 'تمت الموافقة على التحويل.' : 'تم رفض طلب التحويل.' });
    } catch (error) {
      setNotice({ kind: 'error', message: isForbidden(error) ? 'ليس لديك صلاحية تنفيذ هذا الإجراء.' : 'تعذّر تحديث الطلب. حاولي مجدداً.' });
    } finally {
      setBusyId(null);
    }
  }

  const accessDenied = !statusQuery.isLoading && !statusQuery.isFetching && (statusQuery.isError || !isAdmin);
  const unauthorized = statusQuery.isError && !isForbidden(statusQuery.error);

  return (
    <main className="mk-shell mk-premium-admin" dir="rtl" data-testid="page-premium-admin">
      <Link href="/gardening" className="mk-back mk-admin-back" data-testid="link-admin-gardening" aria-label="العودة إلى زاوية الزراعة">
        <ArrowRight size={16} aria-hidden="true" /> زاوية الزراعة
      </Link>

      <header className="mk-admin-hero">
        <div className="mk-admin-hero-mark"><ShieldCheck size={27} aria-hidden="true" /></div>
        <div><p className="mk-admin-kicker">مساحة المشرف</p><h1>مراجعة عضوية Premium</h1><p>طلبات التحويل وتعليقات مجتمعنا، في مكان واحد.</p></div>
        <span className="mk-admin-live"><span /> لوحة الإدارة</span>
      </header>

      {statusQuery.isLoading || statusQuery.isFetching ? (
        <section className="mk-admin-gate" aria-label="جارٍ التحقق من صلاحية المشرف" data-testid="loading-admin-access">
          <span className="mk-admin-skeleton" /><span className="mk-admin-skeleton" /><span className="mk-admin-skeleton short" />
        </section>
      ) : accessDenied ? (
        <section className="mk-admin-gate mk-admin-denied" role={unauthorized ? 'alert' : 'status'} data-testid="gate-admin-access">
          <span className="mk-admin-denied-icon"><CircleAlert size={25} aria-hidden="true" /></span>
          <h2>{unauthorized ? 'تعذّر التحقق من صلاحية الوصول' : 'هذه الصفحة للمشرف فقط'}</h2>
          <p>{unauthorized ? 'حاولي تحديث الحالة، ولن نعرض بيانات المراجعة قبل تأكيد الصلاحية.' : 'لا تتوفر لديكِ صلاحية مراجعة طلبات الدفع أو الاطلاع على تعليقات الأعضاء.'}</p>
          {unauthorized && <button type="button" onClick={() => statusQuery.refetch()} data-testid="button-retry-admin-access">إعادة المحاولة</button>}
          <Link href="/gardening" className="mk-admin-return" data-testid="link-admin-return-garden">العودة إلى الزراعة</Link>
        </section>
      ) : (
        <>
          <section className="mk-admin-summary" aria-label="ملخص لوحة المراجعة">
            <div className="mk-admin-summary-item"><span className="mk-admin-summary-icon"><Clock3 size={18} /></span><div><small>طلبات التحويل</small><strong data-testid="text-payment-request-count">{paymentQuery.data?.length ?? '—'}</strong></div></div>
            <div className="mk-admin-summary-item"><span className="mk-admin-summary-icon comment"><MessageCircle size={18} /></span><div><small>تعليقات المجتمع</small><strong data-testid="text-premium-comment-count">{commentsQuery.data?.length ?? '—'}</strong></div></div>
            <button type="button" className="mk-admin-refresh" onClick={() => { paymentQuery.refetch(); commentsQuery.refetch(); }} aria-label="تحديث الطلبات والتعليقات" data-testid="button-refresh-admin"><RefreshCw size={16} /> تحديث البيانات</button>
          </section>

          {notice && <div className={`mk-admin-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'} aria-live="polite" data-testid="status-admin-action"><span>{notice.kind === 'success' ? <Check size={17} /> : <CircleAlert size={17} />}</span>{notice.message}<button type="button" onClick={() => setNotice(null)} aria-label="إغلاق الرسالة" data-testid="button-dismiss-admin-notice"><X size={16} /></button></div>}

          <nav className="mk-admin-tabs" aria-label="أقسام المراجعة">
            <button type="button" className={tab === 'payments' ? 'is-active' : ''} onClick={() => setTab('payments')} aria-pressed={tab === 'payments'} data-testid="tab-payment-requests"><Clock3 size={17} /> التحويلات <span>{paymentQuery.data?.length ?? 0}</span></button>
            <button type="button" className={tab === 'comments' ? 'is-active' : ''} onClick={() => setTab('comments')} aria-pressed={tab === 'comments'} data-testid="tab-premium-comments"><MessageCircle size={17} /> التعليقات <span>{commentsQuery.data?.length ?? 0}</span></button>
          </nav>

          {tab === 'payments' ? (
            <section className="mk-admin-panel" aria-labelledby="admin-payments-title">
              <div className="mk-admin-panel-heading"><div><p>مراجعة يدوية</p><h2 id="admin-payments-title">طلبات التحويل</h2></div><span className="mk-admin-panel-count">{paymentQuery.data?.length ?? 0} طلب</span></div>
              {paymentQuery.isLoading ? (
                <div className="mk-admin-list-skeleton" role="status" aria-label="جارٍ تحميل طلبات التحويل" data-testid="loading-payment-requests"><span /><span /><span /></div>
              ) : paymentQuery.isError ? (
                <div className="mk-admin-inline-error" role="alert" data-testid="error-payment-requests"><CircleAlert size={18} />تعذّر تحميل طلبات التحويل.<button type="button" onClick={() => paymentQuery.refetch()} data-testid="button-retry-payment-requests">إعادة المحاولة</button></div>
              ) : !paymentQuery.data?.length ? (
                <div className="mk-admin-empty" data-testid="empty-payment-requests"><span><Check size={23} /></span><h3>لا توجد طلبات حالياً</h3><p>ستظهر طلبات التحويل الجديدة هنا للمراجعة.</p></div>
              ) : (
                <div className="mk-payment-table-wrap"><table className="mk-payment-table"><thead><tr><th scope="col">الإشعار أو رقم العملية</th><th scope="col">القيمة</th><th scope="col">تاريخ الإرسال</th><th scope="col">الحالة</th><th scope="col">قرار المشرف</th></tr></thead>
                  <tbody>{paymentQuery.data.map((request) => (
                    <tr key={request.id} data-testid={`row-payment-request-${request.id}`}>
                      <td className="mk-payment-proof-cell">
                        {request.transactionReference ? <strong className="mk-transaction-ref" dir="ltr" data-testid={`text-transaction-reference-${request.id}`}>{request.transactionReference}</strong> : <span className="mk-no-proof-reference">لم يُدخل رقم عملية</span>}
                        {request.proofObjectPath ? (
                          <a className="mk-receipt-link" href={receiptUrl(request.proofObjectPath)} target="_blank" rel="noreferrer" data-testid={`link-payment-receipt-${request.id}`}>
                            <img src={receiptUrl(request.proofObjectPath)} alt="إثبات التحويل المرفق" loading="lazy" />
                            <span>عرض الإيصال</span>
                          </a>
                        ) : <small className="mk-request-user">لا توجد صورة مرفقة</small>}
                        <small className="mk-request-user">معرّف العضو: <b dir="ltr">{request.userId}</b></small>
                      </td>
                      <td data-testid={`text-payment-amount-${request.id}`}>{amountLabel(request.amountFils, request.currency)}</td>
                      <td>{dateLabel(request.createdAt)}</td>
                      <td><span className={`mk-admin-status ${request.status}`} data-testid={`status-payment-${request.id}`}>{request.status === 'pending' ? 'قيد المراجعة' : request.status === 'approved' ? 'مقبول' : 'مرفوض'}</span></td>
                      <td>{request.status === 'pending' ? <div className="mk-review-actions"><button type="button" className="approve" onClick={() => decide(request.id, 'approve')} disabled={busyId === request.id} aria-label={`الموافقة على طلب التحويل ${request.id}`} data-testid={`button-approve-payment-${request.id}`}><Check size={15} />{busyId === request.id ? 'جارٍ الحفظ' : 'موافقة'}</button><button type="button" className="reject" onClick={() => decide(request.id, 'reject')} disabled={busyId === request.id} aria-label={`رفض طلب التحويل ${request.id}`} data-testid={`button-reject-payment-${request.id}`}><X size={15} />رفض</button></div> : <span className="mk-decision-complete">تمت المراجعة</span>}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}
            </section>
          ) : (
            <section className="mk-admin-panel" aria-labelledby="admin-comments-title">
              <div className="mk-admin-panel-heading"><div><p>رسائل الأعضاء</p><h2 id="admin-comments-title">تعليقات Premium</h2></div><span className="mk-admin-panel-count">{commentsQuery.data?.length ?? 0} تعليق</span></div>
              {commentsQuery.isLoading ? (
                <div className="mk-admin-list-skeleton" role="status" aria-label="جارٍ تحميل التعليقات" data-testid="loading-premium-comments"><span /><span /><span /></div>
              ) : commentsQuery.isError ? (
                <div className="mk-admin-inline-error" role="alert" data-testid="error-premium-comments"><CircleAlert size={18} />تعذّر تحميل التعليقات.<button type="button" onClick={() => commentsQuery.refetch()} data-testid="button-retry-premium-comments">إعادة المحاولة</button></div>
              ) : !commentsQuery.data?.length ? (
                <div className="mk-admin-empty" data-testid="empty-premium-comments"><span><MessageCircle size={23} /></span><h3>لا توجد تعليقات بعد</h3><p>ستظهر مساهمات أعضاء Premium هنا.</p></div>
              ) : (
                <ul className="mk-admin-comment-list">
                  {commentsQuery.data.map((entry) => <li key={entry.id} className="mk-admin-comment" data-testid={`card-premium-comment-${entry.id}`}>
                    <div className="mk-comment-avatar" aria-hidden="true">{String(entry.userId).slice(0, 1).toLocaleUpperCase('ar')}</div>
                    <div className="mk-admin-comment-main"><div className="mk-admin-comment-meta"><strong>عضو Premium</strong><span dir="ltr">#{entry.userId}</span><time dateTime={entry.createdAt}>{dateLabel(entry.createdAt)}</time></div><p data-testid={`text-premium-comment-${entry.id}`}>{entry.content}</p></div>
                  </li>)}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
