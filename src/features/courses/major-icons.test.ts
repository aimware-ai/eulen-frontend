import {
  BriefcaseBusiness,
  FlaskConical,
  GraduationCap,
  Languages,
  Microscope,
  PenTool,
  Pill,
  Scale,
  Smile,
  Stethoscope,
  Truck,
  Trophy,
} from "lucide-react";
import { describe, expect, it } from "vitest";
import { majorIcon } from "./major-icons";

const named = (name_en: string, name_ar = name_en) => majorIcon({ name_en, name_ar });

describe("majorIcon", () => {
  it("reads the field from either language's name", () => {
    expect(named("Law", "الحقوق")).toBe(Scale);
    expect(named("القانون")).toBe(Scale);
    expect(named("Pharmacy", "الصيدلة")).toBe(Pill);
    expect(named("طب الأسنان")).toBe(Smile);
  });

  it("takes the narrower field where a name holds two", () => {
    expect(named("Medical Laboratory Sciences")).toBe(Microscope);
    expect(named("Industrial Chemistry", "الكيمياء الصناعية")).toBe(FlaskConical);
    expect(named("Graphic Design")).toBe(PenTool);
  });

  it("does not take a word inside another for the field", () => {
    // «التطبيقية», applied, holds the letters of «طبي», medical; "transport" holds "sport".
    expect(named("اللغة العربية التطبيقية")).toBe(Languages);
    expect(named("Medicine", "الطب")).toBe(Stethoscope);
    expect(named("Maritime Transport Technology")).toBe(Truck);
    expect(named("Sport Coaching")).toBe(Trophy);
  });

  it("falls back to a plain study icon, never to nothing", () => {
    expect(named("Something New")).toBe(GraduationCap);
    expect(named("Business Administration")).toBe(BriefcaseBusiness);
  });
});
