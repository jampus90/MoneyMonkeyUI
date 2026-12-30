import { Routes } from '@angular/router';

import { LoginComponent } from './features/login/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { TransactionsComponent } from './features/transactions/transactions.component';
import { CategoriesComponent } from './features/categories/categories.component';
import { CreditCardsComponent } from './features/credit-cards/credit-cards.component';
import { CreditCardDetailComponent } from './features/credit-cards/credit-card-detail.component';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'login', component: LoginComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'transactions', component: TransactionsComponent, canActivate: [authGuard] },
  { path: 'categories', component: CategoriesComponent, canActivate: [authGuard] },
  { path: 'credit-cards', component: CreditCardsComponent, canActivate: [authGuard] },
  { path: 'credit-cards/:creditCardId', component: CreditCardDetailComponent, canActivate: [authGuard] },
  {
    path: 'credit-cards/imported/:bankAccountId',
    loadComponent: () =>
      import('./features/credit-cards/imported-card-invoice.component').then((m) => m.ImportedCardInvoiceComponent),
    canActivate: [authGuard]
  },
  // FE-5 (D9): Contas e Relatorios carregados sob demanda (chunks lazy).
  {
    path: 'accounts',
    loadComponent: () => import('./features/accounts/accounts.component').then((m) => m.AccountsComponent),
    canActivate: [authGuard]
  },
  // FE-6 (D1): Investimentos sob /accounts (o link "Contas" da NavBar fica ativo), chunk lazy proprio.
  {
    path: 'accounts/investments',
    loadComponent: () =>
      import('./features/investments/investments.component').then((m) => m.InvestmentsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'reports',
    loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent),
    canActivate: [authGuard]
  }
];
