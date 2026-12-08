import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { academyApi } from '../../api/academy';
import { apiErrorMessage } from '../../api/apiClient';
import { container, Spinner } from '../talent/publicKit';

export default function AcademyPaymentReturn() {
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref') || '';
  const [state, setState] = useState({ loading: true, error: '', data: null });

  useEffect(() => {
    if (!reference) {
      setState({ loading: false, error: 'No payment reference was provided.', data: null });
      return;
    }
    let live = true;
    academyApi.learner
      .verifyPayment(reference)
      .then((data) => live && setState({ loading: false, error: '', data }))
      .catch((error) => live && setState({ loading: false, error: apiErrorMessage(error), data: null }));
    return () => { live = false; };
  }, [reference]);

  const paid = state.data?.status === 'paid';
  return (
    <div className={`${container} py-20`}>
      <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#141414] p-8 text-center">
        {state.loading && <div className="flex items-center justify-center gap-2 text-sm text-white/50"><Spinner /> Confirming your payment...</div>}
        {!state.loading && state.error && (
          <>
            <FiXCircle className="mx-auto text-red-400" size={40} />
            <h1 className="mt-4 text-2xl font-black">We could not confirm payment</h1>
            <p className="mt-2 text-sm text-white/55">{state.error}</p>
            <Link to="/publishing/dashboard?tab=learning" className="mt-6 inline-block rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Go to My Learning</Link>
          </>
        )}
        {!state.loading && !state.error && paid && (
          <>
            <FiCheckCircle className="mx-auto text-emerald-400" size={40} />
            <h1 className="mt-4 text-2xl font-black">You are enrolled</h1>
            <p className="mt-2 text-sm text-white/55">Your payment was confirmed and your course is ready.</p>
            {state.data?.enrollment?.courseId && (
              <Link to={`/academy/learn/${state.data.enrollment.courseId}`} className="mt-6 inline-block rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]">Start learning</Link>
            )}
          </>
        )}
        {!state.loading && !state.error && !paid && (
          <>
            <h1 className="text-2xl font-black">Payment status: {state.data?.status || 'pending'}</h1>
            <p className="mt-2 text-sm text-white/55">Paystack has not confirmed this payment yet. We will update your enrolment as soon as it settles.</p>
            <Link to="/publishing/dashboard?tab=learning" className="mt-6 inline-block rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Go to My Learning</Link>
          </>
        )}
      </div>
    </div>
  );
}
