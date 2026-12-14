import { Routes } from '@angular/router';
import { authGuard } from '../../core/auth/guards/auth-guard';

export const SCENARIOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./catalog-layout/catalog-layout').then((m) => m.CatalogLayout),
    children: [
      {
        path: '',
        title: 'Catalogue',
        loadComponent: () => import('./pages/scenarios/scenarios').then((m) => m.Scenarios),
      },
      {
        path: 'mine',
        title: 'Mes scénarios',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/my-scenarios/my-scenarios').then((m) => m.MyScenarios),
      },
    ],
  },
  {
    path: ':id',
    title: 'Détails du scénario',
    loadComponent: () =>
      import('./pages/scenario-detail/scenario-detail').then((m) => m.ScenariosDetail),
  },
];
