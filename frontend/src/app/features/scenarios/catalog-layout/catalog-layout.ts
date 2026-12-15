import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet, RouterLink],
  selector: 'app-catalog-layout',
  styleUrl: './catalog-layout.scss',
  templateUrl: './catalog-layout.html',
})
export class CatalogLayout {}
