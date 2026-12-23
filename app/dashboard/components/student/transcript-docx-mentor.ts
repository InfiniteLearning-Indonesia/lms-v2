import type JSZip from "jszip";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const REL = "http://schemas.openxmlformats.org/package/2006/relationships";
const IMAGE_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";
const CT = "http://schemas.openxmlformats.org/package/2006/content-types";

function parseXml(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("XML template tidak valid");
  return doc;
}

async function loadSignature(path?: string | null) {
  // Only literal files in our public signatures directory; no URLs, escapes or traversal.
  if (!path || !/^\/signatures\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(png|jpe?g)$/i.test(path) || path.includes("..")) return null;
  try {
    const response = await fetch(path, { redirect: "error", credentials: "omit" });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.size || blob.size > 5 * 1024 * 1024) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b);
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!png && !jpeg) return null;
    const type = png ? "image/png" : "image/jpeg";
    const bitmap = await createImageBitmap(new Blob([bytes], { type }));
    const { width, height } = bitmap;
    bitmap.close();
    if (!width || !height) return null;
    const scale = Math.min(140 / width, 46 / height);
    return { bytes, type, extension: png ? "png" : "jpeg", cx: Math.round(width * scale * 9525), cy: Math.round(height * scale * 9525) };
  } catch {
    return null; // Missing, inaccessible or undecodable files leave an unsigned block.
  }
}

function setParagraphSpacing(doc: Document, p: Element, line: string, after = "0", before = "0") {
  let pPr = Array.from(p.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "pPr") as Element | undefined;
  if (!pPr) {
    pPr = doc.createElementNS(W, "w:pPr");
    p.insertBefore(pPr, p.firstChild);
  }
  let spacing = Array.from(pPr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "spacing") as Element | undefined;
  if (!spacing) {
    spacing = doc.createElementNS(W, "w:spacing");
    pPr.appendChild(spacing);
  }
  spacing.setAttributeNS(W, "w:before", before);
  spacing.setAttributeNS(W, "w:after", after);
  spacing.setAttributeNS(W, "w:line", line);
  spacing.setAttributeNS(W, "w:lineRule", "auto");
}

function setRunFontSize(doc: Document, container: Element, szHalfPoints: string) {
  for (const r of Array.from(container.getElementsByTagNameNS(W, "r"))) {
    let rPr = Array.from(r.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "rPr") as Element | undefined;
    if (!rPr) {
      rPr = doc.createElementNS(W, "w:rPr");
      r.insertBefore(rPr, r.firstChild);
    }
    for (const tag of ["sz", "szCs"]) {
      let el = Array.from(rPr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === tag) as Element | undefined;
      if (!el) {
        el = doc.createElementNS(W, `w:${tag}`);
        rPr.appendChild(el);
      }
      el.setAttributeNS(W, "w:val", szHalfPoints);
    }
  }
}

function setTableRowHeights(doc: Document, tbl: Element, heightDxa: string, line: string, szHalfPoints?: string) {
  for (const tr of Array.from(tbl.getElementsByTagNameNS(W, "tr"))) {
    let trPr = Array.from(tr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "trPr") as Element | undefined;
    if (!trPr) {
      trPr = doc.createElementNS(W, "w:trPr");
      tr.insertBefore(trPr, tr.firstChild);
    }
    let trHeight = Array.from(trPr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "trHeight") as Element | undefined;
    if (!trHeight) {
      trHeight = doc.createElementNS(W, "w:trHeight");
      trPr.appendChild(trHeight);
    }
    trHeight.setAttributeNS(W, "w:val", heightDxa);
    trHeight.setAttributeNS(W, "w:hRule", "atLeast");
  }
  for (const p of Array.from(tbl.getElementsByTagNameNS(W, "p"))) {
    setParagraphSpacing(doc, p, line, "0", "0");
  }
  if (szHalfPoints) setRunFontSize(doc, tbl, szHalfPoints);
}

async function compactTranscriptHeader(zip: JSZip) {
  const headerFile = zip.file("word/header1.xml");
  if (!headerFile) return;
  const headerDoc = parseXml(await headerFile.async("string"));
  for (const t of Array.from(headerDoc.getElementsByTagNameNS(W, "t"))) {
    if (t.textContent && t.textContent.includes("FINAL ASSESSMENT")) {
      t.textContent = t.textContent.replace("FINAL ASSESSMENT", "INITIAL ASSESSMENT");
    }
  }
  for (const trHeight of Array.from(headerDoc.getElementsByTagNameNS(W, "trHeight"))) {
    trHeight.setAttributeNS(W, "w:val", "1150");
  }
  const scaleExtent = (el: Element) => {
    const cx = Number(el.getAttribute("cx") || 0);
    const cy = Number(el.getAttribute("cy") || 0);
    if (cx > 0 && cy > 720000) {
      const ratio = 720000 / cy;
      el.setAttribute("cx", String(Math.round(cx * ratio)));
      el.setAttribute("cy", "720000");
    }
  };
  for (const ext of Array.from(headerDoc.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing", "extent"))) {
    scaleExtent(ext);
  }
  for (const ext of Array.from(headerDoc.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main", "ext"))) {
    scaleExtent(ext);
  }
  for (const p of Array.from(headerDoc.getElementsByTagNameNS(W, "p"))) {
    setParagraphSpacing(headerDoc, p, "240", "0", "0");
  }
  zip.file("word/header1.xml", new XMLSerializer().serializeToString(headerDoc));
}

function compactTranscriptLayout(doc: Document) {
  const body = doc.getElementsByTagNameNS(W, "body")[0];
  if (!body) return;

  // Set page size to A4 portrait (210mm x 297mm) with balanced margins matching 9350 dxa tables.
  const sectPr = body.getElementsByTagNameNS(W, "sectPr")[0];
  if (sectPr) {
    let pgSz = sectPr.getElementsByTagNameNS(W, "pgSz")[0];
    if (!pgSz) {
      pgSz = doc.createElementNS(W, "w:pgSz");
      sectPr.appendChild(pgSz);
    }
    pgSz.setAttributeNS(W, "w:w", "11906");
    pgSz.setAttributeNS(W, "w:h", "16838");
    pgSz.removeAttributeNS(W, "orient");

    let pgMar = sectPr.getElementsByTagNameNS(W, "pgMar")[0];
    if (!pgMar) {
      pgMar = doc.createElementNS(W, "w:pgMar");
      sectPr.appendChild(pgMar);
    }
    pgMar.setAttributeNS(W, "w:top", "1600");
    pgMar.setAttributeNS(W, "w:right", "1278");
    pgMar.setAttributeNS(W, "w:bottom", "900");
    pgMar.setAttributeNS(W, "w:left", "1278");
    pgMar.setAttributeNS(W, "w:header", "420");
    pgMar.setAttributeNS(W, "w:footer", "420");
    pgMar.setAttributeNS(W, "w:gutter", "0");
  }

  // Compact top-level tables (Identity, Notes/Signature, Index Penilaian).
  const topTables = Array.from(body.childNodes).filter(
    (n) => n.nodeType === 1 && (n as Element).localName === "tbl",
  ) as Element[];
  for (const tbl of topTables) {
    const text = tbl.textContent || "";
    if (text.includes("NIM") && text.includes("Nama")) {
      setTableRowHeights(doc, tbl, "310", "220", "20");
    } else if (text.includes("INDEX PENILAIAN") || text.includes("SCORE")) {
      setTableRowHeights(doc, tbl, "230", "200", "18");
    } else if (text.includes("Catatan")) {
      for (const p of Array.from(tbl.getElementsByTagNameNS(W, "p"))) {
        setParagraphSpacing(doc, p, "220", "20", "0");
      }
      setRunFontSize(doc, tbl, "20");
    }
  }

  // Collapse empty spacer paragraphs between tables and drop leading/trailing/duplicate spacers.
  const children = Array.from(body.childNodes).filter((n) => n.nodeType === 1) as Element[];
  let prevWasEmptyP = false;
  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    if (el.localName !== "p") {
      prevWasEmptyP = false;
      continue;
    }
    const hasContent = Boolean(el.textContent?.trim()) || el.getElementsByTagNameNS(W, "drawing").length > 0;
    if (hasContent) {
      prevWasEmptyP = false;
      continue;
    }
    const isLeading = i === 0;
    const isBeforeSectPr = i === children.length - 1 || (i === children.length - 2 && children[children.length - 1].localName === "sectPr");
    // WordprocessingML requires a trailing <w:p> before <w:sectPr> after a table; collapse it instead of removing it.
    if (isLeading || (!isBeforeSectPr && prevWasEmptyP)) {
      body.removeChild(el);
      continue;
    }
    prevWasEmptyP = true;
    setParagraphSpacing(doc, el, isBeforeSectPr ? "20" : "100", isBeforeSectPr ? "0" : "40", "0");
    let pPr = Array.from(el.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "pPr") as Element | undefined;
    if (!pPr) {
      pPr = doc.createElementNS(W, "w:pPr");
      el.insertBefore(pPr, el.firstChild);
    }
    let rPr = Array.from(pPr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === "rPr") as Element | undefined;
    if (!rPr) {
      rPr = doc.createElementNS(W, "w:rPr");
      pPr.appendChild(rPr);
    }
    for (const tag of ["sz", "szCs"]) {
      let sz = Array.from(rPr.childNodes).find((n) => n.nodeType === 1 && (n as Element).localName === tag) as Element | undefined;
      if (!sz) {
        sz = doc.createElementNS(W, `w:${tag}`);
        rPr.appendChild(sz);
      }
      sz.setAttributeNS(W, "w:val", isBeforeSectPr ? "2" : "8");
    }
  }
}

export async function replaceTranscriptMentor(
  zip: JSZip,
  xml: string,
  mentor: { name: string; fullNameWithTitle: string | null; signatureUrl: string | null } | null,
  date: string,
) {
  const doc = parseXml(xml);
  // The actual template has a two-cell notes table: date, Program Director,
  // blank signature paragraphs, then Ari Nugrahanto. Replace the WHOLE cell.
  const cells = Array.from(doc.getElementsByTagNameNS(W, "tc"));
  const cell = cells.find((candidate) =>
    Array.from(candidate.getElementsByTagNameNS(W, "t")).some((text) => text.textContent === "Program Director"),
  );
  if (!cell) throw new Error("Blok penandatangan template tidak ditemukan");
  for (const child of Array.from(cell.childNodes)) {
    if (child.nodeType !== 1 || (child as Element).localName !== "tcPr") cell.removeChild(child);
  }
  const paragraph = (text?: string, bold = false) => {
    const p = doc.createElementNS(W, "w:p");
    const pr = doc.createElementNS(W, "w:pPr");
    const jc = doc.createElementNS(W, "w:jc");
    jc.setAttributeNS(W, "w:val", "center");
    pr.appendChild(jc);
    p.appendChild(pr);
    const run = doc.createElementNS(W, "w:r");
    const props = doc.createElementNS(W, "w:rPr");
    const fonts = doc.createElementNS(W, "w:rFonts");
    for (const key of ["ascii", "hAnsi", "cs"]) fonts.setAttributeNS(W, `w:${key}`, "Times New Roman");
    props.appendChild(fonts);
    if (bold) props.appendChild(doc.createElementNS(W, "w:b"));
    run.appendChild(props);
    if (text !== undefined) {
      const t = doc.createElementNS(W, "w:t");
      t.textContent = text;
      run.appendChild(t);
    }
    p.appendChild(run);
    cell.appendChild(p);
    return run;
  };
  paragraph(`Batam, ${date}`);
  paragraph("Personal Mentor", true);
  const signatureRun = paragraph();
  const image = await loadSignature(mentor?.signatureUrl);
  if (image) {
    const relPath = "word/_rels/document.xml.rels";
    const rels = parseXml(await zip.file(relPath)!.async("string"));
    const types = parseXml(await zip.file("[Content_Types].xml")!.async("string"));
    const ids = new Set(Array.from(rels.getElementsByTagNameNS(REL, "Relationship")).map((rel) => rel.getAttribute("Id")));
    let index = 1;
    while (ids.has(`rIdMentor${index}`) || zip.file(`word/media/personal-mentor-${index}.${image.extension}`)) index++;
    const id = `rIdMentor${index}`;
    const target = `media/personal-mentor-${index}.${image.extension}`;
    const rel = rels.createElementNS(REL, "Relationship");
    rel.setAttribute("Id", id);
    rel.setAttribute("Type", IMAGE_REL);
    rel.setAttribute("Target", target);
    rels.documentElement.appendChild(rel);
    const override = types.createElementNS(CT, "Override");
    override.setAttribute("PartName", `/word/${target}`);
    override.setAttribute("ContentType", image.type);
    types.documentElement.appendChild(override);
    const drawingIds = Array.from(doc.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing", "docPr"))
      .map((element) => Number(element.getAttribute("id")) || 0);
    const drawingId = Math.max(0, ...drawingIds) + 1;
    const drawing = parseXml(`<w:drawing xmlns:w="${W}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <wp:inline distT="0" distB="0" distL="0" distR="0">
        <wp:extent cx="${image.cx}" cy="${image.cy}"/>
        <wp:docPr id="${drawingId}" name="Personal Mentor signature"/>
        <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>
          <pic:nvPicPr><pic:cNvPr id="${drawingId}" name="Personal Mentor signature"/><pic:cNvPicPr/></pic:nvPicPr>
          <pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
          <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${image.cx}" cy="${image.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
        </pic:pic></a:graphicData></a:graphic>
      </wp:inline></w:drawing>`);
    signatureRun.appendChild(doc.importNode(drawing.documentElement, true));
    zip.file(`word/${target}`, image.bytes);
    const serializer = new XMLSerializer();
    zip.file(relPath, serializer.serializeToString(rels));
    zip.file("[Content_Types].xml", serializer.serializeToString(types));
  } else {
    // Leave clean blank vertical space for manual signature when no PNG asset exists.
    paragraph();
    paragraph();
  }
  paragraph(mentor?.fullNameWithTitle || mentor?.name || "-", true);
  await compactTranscriptHeader(zip);
  compactTranscriptLayout(doc);
  return new XMLSerializer().serializeToString(doc);
}
