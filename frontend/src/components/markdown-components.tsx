import type { MarkdownComponents } from "@tanstack/markdown/react"

// Tailwind preflight strips default element styling, so restore it here.
export const markdownComponents: MarkdownComponents = {
  h1: (props) => (
    <h1 className="mt-2 mb-2 text-xl font-bold text-slate-900" {...props} />
  ),
  h2: (props) => (
    <h2
      className="mt-2 mb-2 text-center text-lg font-bold text-slate-900"
      {...props}
    />
  ),
  h3: (props) => (
    <h3
      className="mt-3 mb-1.5 text-base font-semibold text-primary"
      {...props}
    />
  ),
  p: (props) => <p className="my-1 text-sm leading-relaxed" {...props} />,
  ul: (props) => (
    <ul className="my-1 list-disc space-y-1 pl-5 text-sm" {...props} />
  ),
  ol: (props) => (
    <ol className="my-1 list-decimal space-y-1 pl-5 text-sm" {...props} />
  ),
  li: (props) => <li className="leading-relaxed" {...props} />,
  a: (props) => (
    <a
      className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    />
  ),
  hr: (props) => <hr className="my-4 border-slate-200" {...props} />,
  blockquote: (props) => (
    <blockquote
      className="my-2 border-l-4 border-primary bg-white/60 py-1 pr-2 pl-3 text-sm text-slate-600 italic"
      {...props}
    />
  ),
  code: (props) => (
    <code
      className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[0.8em] text-slate-800"
      {...props}
    />
  ),
  // Reset the inline `code` styling for code blocks.
  pre: (props) => (
    <pre
      className="my-2 overflow-x-auto rounded-lg bg-slate-800 p-3 font-mono text-xs leading-relaxed text-slate-100 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit"
      {...props}
    />
  ),
  table: ({ children, ...props }) => (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
      <table
        className="w-full border-collapse text-left text-sm [&_tbody_tr:last-child>*]:border-b-0 [&_thead_tr>*]:border-t-0 [&_tr>*:first-child]:border-l-0 [&_tr>*:last-child]:border-r-0"
        {...props}
      >
        {children}
      </table>
    </div>
  ),
  th: (props) => (
    <th
      className="border border-slate-200 bg-slate-100 px-3 py-2 font-semibold whitespace-nowrap text-slate-800"
      {...props}
    />
  ),
  td: (props) => (
    <td
      className="border border-slate-200 px-3 py-2 align-top text-slate-700 hover:bg-blue-50"
      {...props}
    />
  ),
}
