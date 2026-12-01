import { useState } from "react";

export function SqOnboardingCover({ open, onDone }: { open: boolean; onDone: () => void }) {
  const [step, setStep] = useState(0);

  if (!open) return null;

  return (
    <div className="cover cover--dialog" data-on="">
      <div>
        <div className="cover__title hand">
          {step === 0 ? "Welcome to Sumdash" : "Ready for a sheet?"}
        </div>
        <p>
          {step === 0
            ? "One problem at a time on squared paper. Works completely offline."
            : "Pick a subject, tap a level, and build your daily streak."}
        </p>
        {step === 0 ? (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "center" }}
            onClick={() => setStep(1)}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: "center" }}
            onClick={onDone}
          >
            Get started
          </button>
        )}
      </div>
    </div>
  );
}
