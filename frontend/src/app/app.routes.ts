import { Routes } from '@angular/router';
import { guestGuard } from './core/auth/guards/guest-guard';
import { authGuard } from './core/auth/guards/auth-guard';

const loadFocusLayout = () =>
  import('./layout/focus-layout/focus-layout').then((m) => m.FocusLayout);

const loadScenarioEditorPage = () =>
  import('./features/scenarios/pages/scenario-editor/scenario-editor').then(
    (m) => m.ScenarioEditor,
  );

export const routes: Routes = [
  // ---------------------------------------------------------------------------
  // focus layout pages
  // ---------------------------------------------------------------------------
  {
    path: 'scenarios/new',
    canActivate: [authGuard],
    loadComponent: loadFocusLayout,
    children: [{ path: '', loadComponent: loadScenarioEditorPage }],
  },
  {
    path: 'scenarios/:id/edit',
    canActivate: [authGuard],
    loadComponent: loadFocusLayout,
    children: [{ path: '', loadComponent: loadScenarioEditorPage }],
  },
  // ---------------------------------------------------------------------------
  // main layout pages
  // ---------------------------------------------------------------------------
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'login',
        title: 'Connexion',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'register',
        title: 'Inscription',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
      },
      {
        path: 'scenarios',
        loadChildren: () =>
          import('./features/scenarios/scenario.routes').then((m) => m.SCENARIOS_ROUTES),
      },
    ],
  },
  // ---------------------------------------------------------------------------
  // unknow URL redirect
  // ---------------------------------------------------------------------------
  {
    path: '**',
    redirectTo: '',
  },
];
