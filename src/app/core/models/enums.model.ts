// Enums do contrato de API (docs/api-contract.md).
// Trafegam como numero no JSON (nao como string) - confirmado via swagger.json e chamada real.

export enum UserType {
  Pf = 0,
  Pj = 1,
  Staff = 2,
  Admin = 3
}

export enum TransactionType {
  Entrada = 0,
  Saida = 1
}

export enum PaymentMethod {
  Pix = 0,
  Dinheiro = 1,
  CartaoCredito = 2,
  CartaoDebito = 3,
  Boleto = 4,
  Transferencia = 5,
  Outro = 6
}

export enum CardBrand {
  Visa = 0,
  Mastercard = 1,
  Elo = 2,
  Amex = 3,
  Outro = 4
}

// (novo em ARQ-1) - FE-2. Ordem dos membros e contrato (o numero e o indice).
export enum TransactionSource {
  Manual = 0,
  OpenFinance = 1
}

export enum BankAccountType {
  Corrente = 0,
  Poupanca = 1,
  CartaoCredito = 2,
  Outro = 3
}

export enum BankConnectionStatus {
  Pendente = 0,
  Atualizando = 1,
  Ativa = 2,
  AcaoNecessaria = 3,
  Erro = 4
}

export enum OpenFinanceProviderType {
  None = 0,
  Fake = 1,
  Pluggy = 2
}

// (novo em ARQ-2; ajustado em BE-4: Fii e tipo proprio) - FE-6. Ordem dos membros e contrato.
export enum InvestmentType {
  RendaFixa = 0,
  Fundo = 1,
  Fii = 2,
  Acao = 3,
  Etf = 4,
  Coe = 5,
  Previdencia = 6,
  Outro = 7
}

export enum InvestmentStatus {
  Ativo = 0,
  Encerrado = 1
}

export enum InvestmentIndexer {
  PreFixado = 0,
  Cdi = 1,
  Selic = 2,
  Ipca = 3,
  Igpm = 4,
  Outro = 5
}

export enum InvestmentTransactionType {
  Aplicacao = 0,
  Resgate = 1,
  Rendimento = 2,
  Imposto = 3,
  Outro = 4
}

export enum CardInvoiceStatus {
  Aberta = 0,
  Fechada = 1,
  Futura = 2
}
