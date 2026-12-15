import { Component } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

import { IconComponent } from '../../icon.component';
import { PRODUCTS } from '../../data/products';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [IconComponent, RouterLink, NgTemplateOutlet],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  readonly products = PRODUCTS;
}
