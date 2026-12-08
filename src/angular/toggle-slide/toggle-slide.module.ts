import { NgModule } from '@angular/core';

import { SbbToggleSlide } from './toggle-slide';
import { SbbToggleSlideCheckedLabel } from './toggle-slide-checked-label';
import { SbbToggleSlideUncheckedLabel } from './toggle-slide-unchecked-label';

const SBB_TOGGLE_SLIDE_EXPORTED_DECLARATIONS = [
  SbbToggleSlide,
  SbbToggleSlideCheckedLabel,
  SbbToggleSlideUncheckedLabel,
];

@NgModule({
  imports: SBB_TOGGLE_SLIDE_EXPORTED_DECLARATIONS,
  exports: SBB_TOGGLE_SLIDE_EXPORTED_DECLARATIONS,
})
export class SbbToggleSlideModule {}
