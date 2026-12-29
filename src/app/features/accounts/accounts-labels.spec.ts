// FE-6 criterio 64: resultado do sync com os contadores de investimentos.
import { BankConnectionStatus } from '../../core/models/enums.model';
import { SyncResultResponse } from '../../core/models/open-finance.model';
import { formatSyncResult } from './accounts-labels';

function result(overrides: Partial<SyncResultResponse>): SyncResultResponse {
  return {
    bankConnectionId: 1,
    status: BankConnectionStatus.Ativa,
    lastSyncAt: null,
    accountsCreated: 0,
    accountsUpdated: 0,
    transactionsCreated: 12,
    transactionsUpdated: 1,
    transactionsSkipped: 3,
    investmentsCreated: 0,
    investmentsUpdated: 0,
    investmentsClosed: 0,
    investmentTransactionsCreated: 0,
    investmentTransactionsUpdated: 0,
    ...overrides
  };
}

describe('formatSyncResult (FE-6 criterio 64)', () => {
  it('sem investimentos: exatamente a mensagem de hoje (contadores de movimentacoes nao aparecem)', () => {
    expect(formatSyncResult(result({ investmentTransactionsCreated: 4, investmentTransactionsUpdated: 2 }))).toBe(
      'Sincronizado: 12 novas, 1 atualizada, 3 ignoradas.'
    );
  });

  it('plural', () => {
    expect(formatSyncResult(result({ investmentsCreated: 2, investmentsUpdated: 5, investmentsClosed: 3 }))).toBe(
      'Sincronizado: 12 novas, 1 atualizada, 3 ignoradas. Investimentos: 2 novos, 5 atualizados, 3 encerrados.'
    );
  });

  it('singular e zeros dentro do trecho', () => {
    expect(formatSyncResult(result({ investmentsCreated: 1, investmentsUpdated: 1, investmentsClosed: 1 }))).toBe(
      'Sincronizado: 12 novas, 1 atualizada, 3 ignoradas. Investimentos: 1 novo, 1 atualizado, 1 encerrado.'
    );
    expect(formatSyncResult(result({ investmentsClosed: 1 }))).toBe(
      'Sincronizado: 12 novas, 1 atualizada, 3 ignoradas. Investimentos: 0 novos, 0 atualizados, 1 encerrado.'
    );
  });
});
