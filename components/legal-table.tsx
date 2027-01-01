import type { ReactNode } from "react"

import { subprocessors } from "@/lib/subprocessors"

export function LegalTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={`${head[0]} table`}>
      <table className="w-full min-w-[34rem] text-left">
        <thead>
          <tr className="border-b border-border text-foreground">
            {head.map((label) => <th key={label} scope="col" className="py-3 pr-4 align-top">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-border">
              {row.map((cell, column) => <td key={column} className="py-3 pr-4 align-top break-words">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function SubprocessorTable() {
  return (
    <LegalTable
      head={["Provider", "What it does", "Data it handles"]}
      rows={subprocessors.map((item) => [
        <a key={item.name} href={item.href} target="_blank" rel="noreferrer">{item.name}</a>,
        item.purpose,
        item.data,
      ])}
    />
  )
}
