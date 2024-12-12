import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PizarraIndexComponent } from './pizarra-index.component';

describe('PizarraIndexComponent', () => {
  let component: PizarraIndexComponent;
  let fixture: ComponentFixture<PizarraIndexComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PizarraIndexComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PizarraIndexComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
