import { Component, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import type { SbbToggleSlideElement } from '@sbb-esta/lyne-elements/toggle-slide.pure.js';

import { SbbToggleSlide } from './toggle-slide';

describe('sbb-toggle-slide', () => {
  let fixture: ComponentFixture<TestComponent>,
    component: TestComponent,
    lyneElement: SbbToggleSlideElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    lyneElement = (fixture.nativeElement as HTMLElement).querySelector('sbb-toggle-slide')!;
  });

  it('should create', async () => {
    expect(component).toBeDefined();
  });

  it('should not be checked', async () => {
    expect(component.toggleSlide().checked).toBe(false);
  });

  it('should be checked', async () => {
    component.control.setValue(true);

    expect(component.toggleSlide().checked).toBe(true);
  });

  it('should uncheck', async () => {
    component.control.setValue(true);
    expect(component.toggleSlide().checked).toBe(true);

    component.control.setValue(false);
    expect(component.toggleSlide().checked).toBe(false);
  });

  it('should update the control value, touched and dirty on change', async () => {
    expect(component.control.touched).toBe(false);
    expect(component.control.dirty).toBe(false);

    lyneElement.focus();
    lyneElement.checked = true;
    lyneElement.dispatchEvent(new Event('change', { bubbles: true }));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.control.value).toBe(true);
    expect(component.control.dirty).toBe(true);

    // Simulate click away from the toggle slide
    lyneElement.dispatchEvent(new FocusEvent('blur'));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.control.touched).toBe(true);
  });

  it('should handle disabled', async () => {
    component.control.disable();
    expect(component.toggleSlide().disabled).toBe(true);

    component.control.enable();
    expect(component.toggleSlide().disabled).toBe(false);
  });

  it('should handle validation', async () => {
    component.control.addValidators(Validators.requiredTrue);
    component.control.setValue(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(lyneElement.classList.contains('ng-invalid')).toBe(true);

    component.control.setValue(true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(lyneElement.classList.contains('ng-valid')).toBe(true);
  });
});

@Component({
  template: `<sbb-toggle-slide [formControl]="control"></sbb-toggle-slide>`,
  imports: [SbbToggleSlide, ReactiveFormsModule],
})
class TestComponent {
  control = new FormControl(false);
  toggleSlide = viewChild.required(SbbToggleSlide);
}
