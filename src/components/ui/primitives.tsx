import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium transition-[opacity,transform] active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white h-14 px-6 text-base w-full",
  secondary: "bg-surface text-ink border border-line h-12 px-5 text-[15px]",
  ghost: "text-ink h-10 px-2 text-[15px]",
  danger: "bg-surface text-danger border border-line h-12 px-5 text-[15px]",
};

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant; pending?: boolean };

export function Button({ variant = "primary", pending, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={cn(buttonBase, buttonVariants[variant], className)} disabled={disabled || pending} {...rest}>
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={cn(buttonBase, buttonVariants[variant], className)} {...rest} />;
}

type IconButtonProps = Omit<ComponentProps<"button">, "aria-label"> & { label: string };

export function IconButton({ label, className, ...rest }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors active:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ink",
        className,
      )}
      {...rest}
    />
  );
}

export function Card({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("rounded-[var(--radius-card)] bg-surface", className)} {...rest} />;
}

export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between", className)}>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {action ? (
        <Link href={action.href} className="flex items-center gap-0.5 text-sm text-ink-soft">
          {action.label}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  className,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-[var(--radius-card)] bg-surface px-6 py-10 text-center", className)}>
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-2 text-ink-soft">{icon}</div>
      <p className="text-[15px] font-medium">{title}</p>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-[15px] font-semibold">
        {label} {hint ? <span className="font-normal text-ink-soft">{hint}</span> : null}
      </label>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-[var(--radius-control)] border border-line bg-surface px-4 py-3.5 text-[15px] text-ink placeholder:text-muted focus:border-ink focus:outline-none";

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}
