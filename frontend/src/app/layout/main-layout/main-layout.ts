import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Navbar } from '../navbar/navbar';

export const DEFAULT_HEADINGS = 'PristiMyth';

@Component({
  imports: [RouterOutlet, Navbar],
  selector: 'app-main-layout',
  styleUrl: './main-layout.scss',
  templateUrl: './main-layout.html',
})
export class MainLayout {
  private readonly router = inject(Router);

  readonly heading = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.currentHeading()),
    ),
    { initialValue: DEFAULT_HEADINGS },
  );

  private currentHeading(): string {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.title ?? DEFAULT_HEADINGS;
  }
}
