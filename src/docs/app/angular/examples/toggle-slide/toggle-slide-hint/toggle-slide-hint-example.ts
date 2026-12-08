import { Component } from '@angular/core';
import { SbbFormFieldModule } from '@sbb-esta/lyne-angular/form-field';
import { SbbTitleModule } from '@sbb-esta/lyne-angular/title';
import { SbbToggleSlideModule } from '@sbb-esta/lyne-angular/toggle-slide';

/**
 * @title toggle-slide with hint
 * @order 7
 */
@Component({
  selector: 'sbb-toggle-slide-hint-example',
  templateUrl: 'toggle-slide-hint-example.html',
  imports: [SbbToggleSlideModule, SbbFormFieldModule, SbbTitleModule],
})
export class ToggleSlideHintExample {}
