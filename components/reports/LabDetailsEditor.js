import { LAB_CATEGORIES, LAB_SECTIONS } from "@/lib/content/contracts";
import { FindingEditor } from "./ReportForm";
export default function LabDetailsEditor({ value = {}, onChange }) {
  const set = (key, v) => onChange({ ...value, [key]: v });
  return (
    <fieldset className="border p-6 my-6">
      <legend>Laboratory context and structured findings</legend>
      {value.format !== "lab" ? (
        <button
          type="button"
          onClick={() =>
            onChange({
              format: "lab",
              category: LAB_CATEGORIES[0],
              status: "in-progress",
              findings: [],
            })
          }
        >
          Add laboratory context
        </button>
      ) : (
        <>
          <p>
            All laboratory context and findings become public when this writeup
            is published. Use Reports for a separate private working edition.
          </p>
          <label className="block">
            Security category
            <select
              className="block w-full p-2 bg-[var(--background)]"
              value={value.category}
              onChange={(e) => set("category", e.target.value)}
            >
              {LAB_CATEGORIES.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block">
            Laboratory status
            <select
              className="block w-full p-2 bg-[var(--background)]"
              value={value.status}
              onChange={(e) => set("status", e.target.value)}
            >
              {["planned", "in-progress", "complete"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {LAB_SECTIONS.map((key) => (
            <label key={key} className="block my-4">
              {key.replaceAll("_", " ")}
              <textarea
                rows={3}
                className="block w-full border p-2 bg-[var(--background)]"
                value={value[key] || ""}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
          {(value.findings || []).map((finding, i) => (
            <div key={i}>
              <FindingEditor
                value={finding}
                onChange={(v) =>
                  set(
                    "findings",
                    value.findings.map((f, j) => (j === i ? v : f)),
                  )
                }
              />
              <button
                type="button"
                onClick={() =>
                  set(
                    "findings",
                    value.findings.filter((_, j) => j !== i),
                  )
                }
              >
                Remove lab finding {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              set("findings", [
                ...(value.findings || []),
                { title: "", severity: "not-rated" },
              ])
            }
          >
            Add lab finding
          </button>
        </>
      )}
    </fieldset>
  );
}
