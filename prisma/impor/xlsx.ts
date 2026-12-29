import { strFromU8, unzipSync } from "fflate";

export type Sheet = { name: string; rows: { row: number; cells: Record<string, string> }[] };

const decode = (s: string) =>
  s.replace(/&(?:lt|gt|quot|apos|amp|#(\d+)|#x([\da-f]+));/gi, (m, dec, hex) =>
    dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&" }[m.toLowerCase()]!);
const attr = (tag: string, name: string) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

/** Pembaca .xlsx sederhana: hanya nilai sel, tanpa format atau rumus. */
export function readXlsx(bytes: Uint8Array): Sheet[] {
  const files = unzipSync(bytes, { filter: (f) => /^xl\/(workbook\.xml|_rels\/|sharedStrings|worksheets\/[^/]+\.xml)/.test(f.name) });
  const file = (name: string) => (files[name] ? strFromU8(files[name]) : "");
  const shared = [...file("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  const targets = new Map([...file("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [attr(m[1], "Id"), attr(m[1], "Target") ?? ""]));
  return [...file("xl/workbook.xml").matchAll(/<sheet\s([^>]*)>/g)].map((m) => {
    const target = targets.get(attr(m[1], "r:id")) ?? "";
    const xml = file(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    const rows = [...xml.matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)].map((r) => {
      const cells: Record<string, string> = {};
      for (const c of (r[2] ?? "").matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const body = c[2] ?? "";
        const raw = /<v[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1];
        const type = attr(c[1], "t");
        const value = type === "inlineStr" ? texts(body) : raw === undefined ? "" : type === "s" ? (shared[Number(raw)] ?? "") : decode(raw);
        if (value.trim()) cells[(attr(c[1], "r") ?? "").replace(/\d/g, "")] = value.trim();
      }
      return { row: Number(attr(r[1], "r")), cells };
    });
    return { name: decode(attr(m[1], "name") ?? ""), rows };
  });
}
