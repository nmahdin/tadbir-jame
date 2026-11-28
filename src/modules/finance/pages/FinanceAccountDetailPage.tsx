/* ==================== Unified Treasury Account Detail (/finance/accounts/:id) ==================== */
/* Resolves both unified TreasuryAccount IDs and migrated legacyAccountId URLs cleanly */

import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Landmark } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { OceanPanel, OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { TREASURY_ACCOUNT_TYPE_LABELS } from '../types';
import { useFinance } from '../useFinance';

export const FinanceAccountDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const fin = useFinance();

  const account = fin.treasuryAccounts.find(
    (a) => a.id === id || (a.legacyAccountId && a.legacyAccountId === id)
  );

  if (!account) {
    return (
      <div className="space-y-4">
        <FinanceShellHeader
          activeGroup="treasury"
          title="حساب خزانه یافت نشد"
          actions={
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/finance/treasury')}
            >
              بازگشت به خزانه‌داری
            </Button>
          }
        />
        <OceanPanel title="خطای شناسه حساب">
          <p className="text-[13px] text-slate-600 dark:text-slate-300">
            حساب خزانه‌ای با شناسه «{id}» در فضای کاری فعلی ({fin.workspaceName}) وجود ندارد.
          </p>
        </OceanPanel>
      </div>
    );
  }

  const balance = fin.treasuryBalanceMap.get(account.id) ?? 0;
  const ledgerAcc = fin.accounts.find((a) => a.id === account.relatedLedgerAccountId);
  const ledgerRows = fin.getAccountLedger(account.relatedLedgerAccountId);
  const txs = fin.treasuryTransactions.filter((t) => t.treasuryAccountId === account.id);

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="treasury"
        title={account.name}
        subtitle={`${TREASURY_ACCOUNT_TYPE_LABELS[account.accountType]} · ${account.bankDisplayName ?? ''} · شناسه نمایشی: ${account.fictionalAccountRef ?? '—'}`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate('/finance/treasury')}
          >
            بازگشت به خزانه‌داری
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="woodsy-card p-4 space-y-1">
          <div className="text-[12px] text-slate-500 flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-blue-600" />
            مانده قطعی خزانه
          </div>
          <div className="text-[18px] font-bold tabular-nums text-slate-900 dark:text-white">
            {formatToman(balance)}
          </div>
        </div>
        <div className="woodsy-card p-4 space-y-1">
          <div className="text-[12px] text-slate-500">حساب دفتر کل متناظر</div>
          <div className="text-[14px] font-semibold text-blue-700 dark:text-blue-400">
            {ledgerAcc ? `${ledgerAcc.code} — ${ledgerAcc.name}` : account.relatedLedgerAccountId}
          </div>
        </div>
        <div className="woodsy-card p-4 space-y-1">
          <div className="text-[12px] text-slate-500">تعداد گردش‌ها</div>
          <div className="text-[16px] font-bold tabular-nums">
            {toPersianDigits(txs.length)} تراکنش خزانه · {toPersianDigits(ledgerRows.length)} ردیف دفتر کل
          </div>
        </div>
      </div>

      <OceanPanel title="گردش‌های خزانه این حساب">
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                <th className="py-2 px-2">تاریخ</th>
                <th className="py-2 px-2">شرح</th>
                <th className="py-2 px-2">مرجع</th>
                <th className="py-2 px-2">مبلغ</th>
                <th className="py-2 px-2">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {txs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    هنوز گردش مستقیمی روی این حساب ثبت نشده است.
                  </td>
                </tr>
              ) : (
                txs.map((tx) => {
                  const isIn = tx.transactionType === 'inflow' || tx.transactionType === 'transfer_in';
                  return (
                    <tr key={tx.id}>
                      <td className="py-2 px-2 tabular-nums">{toPersianDigits(tx.transactionDate)}</td>
                      <td className="py-2 px-2">{tx.description}</td>
                      <td className="py-2 px-2 font-mono text-[11.5px] text-slate-500">{tx.referenceCode}</td>
                      <td className={`py-2 px-2 font-bold tabular-nums ${isIn ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {isIn ? '+' : '−'} {formatToman(tx.amountToman)}
                      </td>
                      <td className="py-2 px-2">
                        <OceanStatusBadge
                          tone={tx.status === 'reconciled' ? 'emerald' : 'slate'}
                          label={tx.status === 'reconciled' ? 'تطبیق‌شده' : 'تأییدشده'}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </OceanPanel>
    </div>
  );
};
