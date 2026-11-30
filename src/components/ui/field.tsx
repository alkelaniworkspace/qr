import { L } from "@/components/i18n/lang-provider";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full h-12 rounded-[14px] border border-edge bg-bg/60 px-4 text-[15px] text-fg placeholder:text-faint transition focus:border-brand/60 focus:outline-none focus:ring-4 focus:ring-brand/10 aria-[invalid=true]:border-rose";

export function Label({ children, htmlFor, className }: { children: React.ReactNode; htmlFor?: string; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("mb-2 block text-[12px] font-semibold text-dim", className)}>
      {children}
    </label>
  );
}

export function FieldShell({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label?: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const star = label?.endsWith(" *");
  return (
    <div className={className}>
      {label && <Label htmlFor={htmlFor}>{star ? <><L>{label.slice(0, -2)}</L> *</> : <L>{label}</L>}</Label>}
      {children}
      {error ? <p className="mt-1.5 text-xs text-rose"><L>{error}</L></p> : hint ? <p className="mt-1.5 text-xs text-faint"><L>{hint}</L></p> : null}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input dir="auto" {...props} className={cn(inputClass, props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea dir="auto" rows={3} {...props} className={cn(inputClass, "h-auto py-3 leading-relaxed", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, "appearance-none pe-8", props.className)} />;
}
