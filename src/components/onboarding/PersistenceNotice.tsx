import { AlertCircle } from "lucide-react";

interface PersistenceNoticeProps {
  title?: string;
  children?: string;
}

const PersistenceNotice = ({
  title = "Profile saving is not available yet",
  children = "The live profile schema and Row Level Security policies have not been verified. This form will not save your information until that is confirmed.",
}: PersistenceNoticeProps) => (
  <div
    role="alert"
    className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
  >
    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
    <div>
      <p className="text-sm font-bold">{title}</p>
      <p className="mt-1 text-sm leading-relaxed">{children}</p>
    </div>
  </div>
);

export default PersistenceNotice;
