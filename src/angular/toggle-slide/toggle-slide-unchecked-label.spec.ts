import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { SbbToggleSlideUncheckedLabel } from './toggle-slide-unchecked-label';

describe('sbb-toggle-slide-unchecked-label', () => {
  let fixture: ComponentFixture<TestComponent>, component: TestComponent;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', async () => {
    expect(component).toBeDefined();
  });
});

@Component({
  template: `<sbb-toggle-slide-unchecked-label></sbb-toggle-slide-unchecked-label>`,
  imports: [SbbToggleSlideUncheckedLabel],
})
class TestComponent {}
