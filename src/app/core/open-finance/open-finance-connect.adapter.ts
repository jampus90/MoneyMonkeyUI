// FE-3: contrato do widget de conexao com bancos. A API decide qual implementacao usar
// (OpenFinanceStatusResponse.provider -> OpenFinanceConnectAdapterResolver), nunca o ambiente do Angular.

export interface OpenFinanceConnectResult {
  itemId: string;
}

export abstract class OpenFinanceConnectAdapter {
  /**
   * Abre o widget com o token de `POST /api/open-finance/connect-token`. `null` = usuario cancelou.
   * `updateItemId`: item a atualizar, ao reconectar (ConnectTokenResponse.itemId).
   */
  abstract open(accessToken: string, updateItemId?: string | null): Promise<OpenFinanceConnectResult | null>;
}
