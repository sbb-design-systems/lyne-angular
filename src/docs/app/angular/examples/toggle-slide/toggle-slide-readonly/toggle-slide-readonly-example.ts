import { Component } from '@angular/core';
import { SbbTitleModule } from '@sbb-esta/lyne-angular/title';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title Readonly toggle-slide
 * @order 5
 */
@Component({
  selector: 'sbb-toggle-slide-readonly-example',
  templateUrl: 'toggle-slide-readonly-example.html',
  imports: [SbbToggleSlideModule, SbbTitleModule],
})
export class ToggleSlideReadonlyExample {}
