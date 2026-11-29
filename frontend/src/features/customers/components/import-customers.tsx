"use client";

import { useState } from "react";
import Papa from "papaparse";
import { useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/http-client";
import { customerKeys } from "../hooks";

type Row = { display_name: string; email: string | null };

export function ImportCustomers() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();

  function load(file: File | undefined) {
    setRows([]); setError(""); setMessage("");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") || file.size > 500_000) {
      setError("Choose a CSV file smaller than 500 KB."); return;
    }
    Papa.parse<Record<string, string>>(file, {
      header: true, skipEmptyLines: "greedy", transformHeader: (header) => header.replace(/^\uFEFF/, "").trim().toLowerCase(),
      complete(result) {
        const fields = result.meta.fields ?? [];
        if (result.errors.length || !fields.includes("display_name") || fields.some((field) => !["display_name", "email"].includes(field)) || new Set(fields).size !== fields.length) {
          setError("Use the template columns: display_name and optional email. Check the CSV format."); return;
        }
        if (!result.data.length || result.data.length > 500) { setError("The file must contain 1 to 500 customers."); return; }
        const parsed = result.data.map((row) => ({ display_name: (row.display_name ?? "").trim(), email: (row.email ?? "").trim().toLowerCase() || null }));
        const bad = parsed.findIndex((row) => row.display_name.length < 2 || row.display_name.length > 100 || (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)));
        if (bad >= 0) { setError(`Row ${bad + 2}: enter a name of 2–100 characters and a valid email if provided.`); return; }
        const emails = parsed.flatMap((row) => row.email ? [row.email] : []);
        if (new Set(emails).size !== emails.length) { setError("The file contains duplicate email addresses."); return; }
        setRows(parsed);
      },
      error() { setError("Could not read the CSV file."); },
    });
  }

  async function submit() {
    setBusy(true); setError("");
    try {
      const result = await httpClient.post<{ imported: number }>("/customers/import", { customers: rows }, { timeout: 25000 });
      setMessage(`${result.data.imported} customers imported successfully.`); setRows([]);
      await client.invalidateQueries({ queryKey: customerKeys.all });
      await client.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Import failed. Please check the file and try again.");
    } finally { setBusy(false); }
  }

  return <section className="mt-4">
    <button type="button" onClick={() => setOpen(!open)} className="rounded-xl border-2 border-[#1267c9] px-5 py-3 font-black text-[#1267c9]">Import customers from CSV</button>
    {open && <div className="mt-4 rounded-3xl border-2 border-[#b7dff2] bg-white p-5 sm:p-6">
      <h2 className="text-xl font-black text-[#082d63]">Import customers</h2>
      <p className="mt-2 text-sm text-[#58718c]">Upload an Excel file saved as CSV. Review the rows before importing. Maximum 500 customers.</p>
      <a className="mt-3 inline-block font-bold text-[#1267c9] underline" href={'data:text/csv;charset=utf-8,display_name%2Cemail%0AAli%20Traders%2Cali%40example.com%0A'} download="customers-template.csv">Download CSV template</a>
      <label className="mt-4 block text-sm font-bold text-[#082d63]">Choose CSV file <input type="file" accept=".csv,text/csv" onChange={(event) => load(event.target.files?.[0])} className="mt-2 block w-full text-sm" /></label>
      {error && <p role="alert" className="mt-3 text-sm font-bold text-red-700">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm font-bold text-green-700">{message}</p>}
      {rows.length > 0 && <div className="mt-4"><p className="font-bold text-[#082d63]">Preview: {rows.length} customers</p><div className="mt-2 max-h-64 overflow-auto rounded-xl border border-[#c5e6f7]"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Name</th><th className="p-2">Email</th></tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t"><td className="p-2">{row.display_name}</td><td className="p-2">{row.email ?? "—"}</td></tr>)}</tbody></table></div><button type="button" disabled={busy} onClick={submit} className="mt-4 rounded-xl bg-[#1267c9] px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "Importing…" : `Import ${rows.length} customers`}</button></div>}
    </div>}
  </section>;
}
