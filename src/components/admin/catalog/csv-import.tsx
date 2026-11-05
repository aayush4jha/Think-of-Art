"use client"

import Link from "next/link"
import Papa from "papaparse"
import { useState, useTransition } from "react"
import { FileUp, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { AdminTable } from "@/components/admin/ui"
import { importArtworksCsv, type ImportRowResult } from "@/server/actions/admin/catalog-artworks"

const TEMPLATE = "title,category_slug,subcategory_slug,price_inr,sale_price_inr,edition_type,edition_size,width_cm,height_cm,depth_cm,year,stock,material,framed,styles,mediums,subjects,colors,description\nMonsoon Study,paintings,acrylic-paintings,45000,,original,,90,120,3.8,2026,1,Canvas,no,abstract|contemporary,acrylic,,orange|brown,A new colour field work.\n"

export function CsvImport() {
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [fileName, setFileName] = useState("")
  const [results, setResults] = useState<ImportRowResult[] | null>(null)
  const [pending, start] = useTransition()

  return (
    <div className="space-y-6">
      <div className="border border-hairline bg-white p-5 text-sm">
        <p className="font-medium">Format</p>
        <p className="mt-1 text-stone">One artwork per row. Required: <code>title, category_slug, price_inr, width_cm, height_cm</code>. Multiple styles/mediums/subjects/colours are separated with <code>|</code> using their slugs. Rows are created as <strong>drafts</strong> — add images in the editor before publishing.</p>
        <a className="mt-3 inline-block underline underline-offset-4" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="artwork-import-template.csv">Download template</a>
      </div>
      <label className="flex cursor-pointer flex-col items-center gap-2 border border-dashed border-ink/30 bg-white px-6 py-10 text-center">
        <FileUp className="size-6 text-stone" />
        <span className="text-sm">{fileName || "Choose a CSV file"}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setFileName(f.name)
            setResults(null)
            Papa.parse<Record<string, string>>(f, {
              header: true,
              skipEmptyLines: true,
              transformHeader: (h) => h.trim().toLowerCase(),
              complete: (r) => {
                if (r.errors.length) toast.error(`CSV parse issue: ${r.errors[0]!.message}`)
                setRows(r.data)
              },
            })
          }}
        />
      </label>
      {rows.length > 0 && !results && (
        <div className="flex items-center gap-3">
          <p className="text-sm">{rows.length} rows ready</p>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await importArtworksCsv(rows)
            if (!res.ok) return void toast.error(res.error)
            toast.success(res.message)
            setResults(res.data.results)
          })}>{pending && <Loader2 className="animate-spin" />} Import {rows.length} rows</Button>
        </div>
      )}
      {results && (
        <AdminTable head={<tr><th>Row</th><th>Title</th><th>Result</th></tr>}>
          {results.map((r) => (
            <tr key={r.row}>
              <td className="tabular-nums">{r.row}</td>
              <td>{r.ok && r.id ? <Link href={`/admin/artworks/${r.id}`} className="underline underline-offset-4">{r.title}</Link> : r.title}</td>
              <td className={r.ok ? "text-success" : "text-destructive"}>{r.ok ? "Created as draft" : r.error}</td>
            </tr>
          ))}
        </AdminTable>
      )}
    </div>
  )
}
