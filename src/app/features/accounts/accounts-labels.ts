// FE-3: rotulos e textos derivados dos enums/DTOs da tela de Contas e conexoes.

import { BankAccountType, BankConnectionStatus } from '../../core/models/enums.model';
import { SyncResultResponse } from '../../core/models/open-finance.model';

export const BANK_ACCOUNT_TYPE_LABELS: Record<BankAccountType, string> = {
  [BankAccountType.Corrente]: 'Conta corrente',
  [BankAccountType.Poupanca]: 'Poupança',
  [BankAccountType.CartaoCredito]: 'Cartão de crédito',
  [BankAccountType.Outro]: 'Outra conta'
};

export const CONNECTION_STATUS_LABELS: Record<BankConnectionStatus, string> = {
  [BankConnectionStatus.Pendente]: 'Pendente',
  [BankConnectionStatus.Atualizando]: 'Atualizando',
  [BankConnectionStatus.Ativa]: 'Ativa',
  [BankConnectionStatus.AcaoNecessaria]: 'Ação necessária',
  [BankConnectionStatus.Erro]: 'Erro'
};

/** Sufixo do modificador BEM `connection__status--<sufixo>`. */
export const CONNECTION_STATUS_CLASS: Record<BankConnectionStatus, string> = {
  [BankConnectionStatus.Pendente]: 'pendente',
  [BankConnectionStatus.Atualizando]: 'atualizando',
  [BankConnectionStatus.Ativa]: 'ativa',
  [BankConnectionStatus.AcaoNecessaria]: 'acao-necessaria',
  [BankConnectionStatus.Erro]: 'erro'
};

/** Status em que a conexao precisa da atencao do usuario (statusMessage vira alerta). */
export function needsAttention(status: BankConnectionStatus): boolean {
  return status === BankConnectionStatus.AcaoNecessaria || status === BankConnectionStatus.Erro;
}

function count(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * "Sincronizado: 12 novas, 1 atualizada, 3 ignoradas." (FE-3 criterio 25). FE-6 criterio 64: com
 * algum investimento novo/atualizado/encerrado, acrescenta " Investimentos: 2 novos, 5 atualizados,
 * 1 encerrado."; os contadores de movimentacoes de investimento nao aparecem.
 */
export function formatSyncResult(result: SyncResultResponse): string {
  const transactions =
    `Sincronizado: ${count(result.transactionsCreated, 'nova', 'novas')}, ` +
    `${count(result.transactionsUpdated, 'atualizada', 'atualizadas')}, ` +
    `${count(result.transactionsSkipped, 'ignorada', 'ignoradas')}.`;
  const { investmentsCreated, investmentsUpdated, investmentsClosed } = result;
  if (investmentsCreated + investmentsUpdated + investmentsClosed === 0) return transactions;
  return (
    `${transactions} Investimentos: ${count(investmentsCreated, 'novo', 'novos')}, ` +
    `${count(investmentsUpdated, 'atualizado', 'atualizados')}, ` +
    `${count(investmentsClosed, 'encerrado', 'encerrados')}.`
  );
}
