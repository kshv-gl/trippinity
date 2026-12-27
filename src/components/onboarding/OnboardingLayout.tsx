import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";

interface OnboardingLayoutProps {
  children: ReactNode;
  currentStep: number;
  steps: string[];
  title: string;
  description: string;
}

const OnboardingLayout = ({
  children,
  currentStep,
  steps,
  title,
  description,
}: OnboardingLayoutProps) => (
  <main className="min-h-screen bg-muted/30 px-4 py-8 sm:py-12">
    <div className="mx-auto max-w-3xl">
      <header className="mb-8 flex items-center justify-between gap-4">
        <Link to="/" className="font-display text-xl font-extrabold" aria-label="Trippnity home">
          Tripp<span className="text-primary">nity</span>
        </Link>
        <span className="text-xs font-medium text-muted-foreground">
          Step {currentStep} of {steps.length}
        </span>
      </header>

      <nav aria-label="Onboarding progress" className="mb-8">
        <ol className="flex items-center gap-2">
          {steps.map((step, index) => {
            const stepNumber = index + 1;
            const completed = stepNumber < currentStep;
            const active = stepNumber === currentStep;

            return (
              <li key={step} className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  aria-current={active ? "step" : undefined}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                    completed
                      ? "border-green-600 bg-green-600 text-white"
                      : active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {completed ? <CheckCircle2 className="h-4 w-4" /> : stepNumber}
                </span>
                <span
                  className={`truncate text-xs ${
                    active ? "font-semibold text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="rounded-2xl border bg-card p-5 shadow-soft sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold font-display sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
        {children}
      </section>
    </div>
  </main>
);

export default OnboardingLayout;
