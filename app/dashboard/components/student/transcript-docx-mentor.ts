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
    const scale = Math.min(160 / width, 56 / height);
    return { bytes, type, extension: png ? "png" : "jpeg", cx: Math.round(width * scale * 9525), cy: Math.round(height * scale * 9525) };
  } catch {
    return null; // Missing, inaccessible or undecodable files leave an unsigned block.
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
  return new XMLSerializer().serializeToString(doc);
}
