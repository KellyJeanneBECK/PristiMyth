import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MyScenarios } from './my-scenarios';

describe('MyScenarios', () => {
  let component: MyScenarios;
  let fixture: ComponentFixture<MyScenarios>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyScenarios],
    }).compileComponents();

    fixture = TestBed.createComponent(MyScenarios);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
