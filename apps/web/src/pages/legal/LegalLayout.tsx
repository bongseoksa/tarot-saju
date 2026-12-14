import { useEffect, type ReactNode } from "react";

/** Shared frame for the in-app legal pages: title, draft notice, and readable body styles. */
export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  // The footer links sit at the bottom of the home page; start legal pages at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <article className="px-5 pb-16 text-sm leading-relaxed text-on-surface [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-2 [&_table]:mt-2 [&_table]:w-full [&_table]:text-xs [&_td]:border [&_td]:border-outline-variant [&_td]:p-2 [&_td]:align-top [&_th]:border [&_th]:border-outline-variant [&_th]:bg-surface-container [&_th]:p-2 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5">
      <h1 className="mt-2 text-xl font-bold text-on-surface">{title}</h1>
      <p className="mt-1 text-xs text-on-surface-variant">시행일: [서비스 출시일]</p>
      <DraftNote>
        법률 검토 전 초안입니다. 대괄호 [ ] 항목과 &apos;초안&apos; 표시 부분은 출시 전에 전문가
        확인을 거쳐 채웁니다.
      </DraftNote>
      {children}
    </article>
  );
}

/** Visible marker for text that still needs legal review before launch. */
export function DraftNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-xl border border-dashed border-secondary bg-secondary-container px-3 py-2 text-xs text-on-surface">
      <strong className="text-secondary">초안</strong> {children}
    </p>
  );
}
