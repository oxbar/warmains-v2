import type { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
    title: 'Warmains — WotLK character planner',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
    title: 'Sign in — Warmains',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
    title: 'Create account — Warmains',
  },
  {
    path: 'characters',
    canActivate: [authGuard],
    loadComponent: () => import('./features/characters/character-list.page').then((m) => m.CharacterListPage),
    title: 'My characters — Warmains',
  },
  {
    path: 'characters/:id',
    loadComponent: () => import('./features/planner/planner.page').then((m) => m.PlannerPage),
    title: 'Planner — Warmains',
  },
  {
    path: 'armory/:owner/:name',
    loadComponent: () => import('./features/planner/planner.page').then((m) => m.PlannerPage),
    title: 'Armory — Warmains',
  },
  {
    path: 'search',
    loadComponent: () => import('./features/search/search.page').then((m) => m.SearchPage),
    title: 'Search — Warmains',
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about.page').then((m) => m.AboutPage),
    title: 'About — Warmains',
  },
  {
    path: '**',
    loadComponent: () => import('./features/about/not-found.page').then((m) => m.NotFoundPage),
    title: 'Not found — Warmains',
  },
];
