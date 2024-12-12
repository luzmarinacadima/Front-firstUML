import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PizarrPaintComponent } from './pizarr-paint.component';

describe('PizarrPaintComponent', () => {
  let component: PizarrPaintComponent;
  let fixture: ComponentFixture<PizarrPaintComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PizarrPaintComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PizarrPaintComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
